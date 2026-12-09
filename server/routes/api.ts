import express, { type NextFunction, type Request, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AppConfig } from '../config.ts';
import { optionalAuth, requireAuth } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  attachImagesToItem,
  parseMultipartBody,
  saveDataUrlImage,
  saveImageBuffer,
  UploadError,
  type MultipartFile,
} from '../services/uploadService.ts';
import {
  createNotification,
  ensureRecoveryForVerifiedMatch,
  getItemPhotos,
  runMatchDiscovery,
  toFoundItemView,
  toLostItemView,
  toMatchView,
  type FoundItemRow,
  type LostItemRow,
  type MatchRow,
} from '../services/repository.ts';
import {
  buildVerificationPrompts,
  evaluateOwnershipVerification,
} from '../services/verificationEngine.ts';
import {
  generateHandoffCode,
  generateId,
  hashPassword,
  signToken,
  verifyPassword,
} from '../utils/crypto.ts';
import {
  parseCreateRecoveryInput,
  parseCreateVerificationInput,
  parseDiscoverMatchesInput,
  parseFoundItemInput,
  parseLoginInput,
  parseLostItemInput,
  parseLostItemUpdateInput,
  parseProfileUpdateInput,
  parseRecoveryStatusInput,
  parseRegisterInput,
  parseSubmitVerificationInput,
  ValidationError,
} from '../validation/schemas.ts';

function readRawBody(req: Request, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new UploadError(`Payload exceeds maximum size (${maxBytes} bytes).`, 413));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', (err) => reject(err));
  });
}

async function extractBodyAndFiles(
  req: Request,
  config: AppConfig
): Promise<{ body: Record<string, unknown>; files: MultipartFile[] }> {
  const ct = (req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('multipart/form-data')) {
    const maxTotal =
      config.maxUploadSizeBytes * config.maxFilesPerUpload + 512 * 1024;
    const raw = await readRawBody(req, maxTotal);
    const parsed = parseMultipartBody(raw, req.headers['content-type'] || '', config.maxFilesPerUpload);
    const body: Record<string, unknown> = { ...parsed.fields };
    if (typeof body.photos === 'string') {
      try {
        body.photos = JSON.parse(body.photos);
      } catch {
        // Ignore if not JSON
      }
    }
    if (typeof body.imageIds === 'string') {
      try {
        body.imageIds = JSON.parse(body.imageIds);
      } catch {
        // Ignore
      }
    }
    return { body, files: parsed.files };
  }
  return {
    body: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
    files: [],
  };
}

export function createApiRouter(db: DatabaseSync, config: AppConfig) {
  const router = express.Router();

  const generalLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxRequests,
    keyPrefix: 'api',
  });
  const authLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.authRateLimitMaxRequests,
    keyPrefix: 'auth',
  });

  router.use(generalLimiter);

  // Parse JSON for non-multipart requests
  router.use((req, res, next) => {
    const ct = (req.headers['content-type'] || '').toLowerCase();
    if (ct.includes('multipart/form-data')) {
      next();
      return;
    }
    express.json({ limit: '16mb' })(req, res, next);
  });

  const authRequired = requireAuth(db, config);
  const authOptional = optionalAuth(db, config);

  // ==================== SYSTEM ====================
  router.get('/health', (_req, res) => {
    let dbOk = false;
    try {
      const row = db.prepare('SELECT 1 as ok').get() as { ok: number } | undefined;
      dbOk = row?.ok === 1;
    } catch {
      dbOk = false;
    }
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ok' : 'degraded',
      service: 'findora-ai',
      database: dbOk ? 'ok' : 'error',
      aiEngine: config.geminiApiKey ? 'gemini' : 'deterministic_baseline',
      geminiConfigured: Boolean(config.geminiApiKey),
      timestamp: new Date().toISOString(),
    });
  });

  // ==================== AUTHENTICATION ====================
  router.post('/auth/register', authLimiter, (req, res, next) => {
    try {
      const input = parseRegisterInput(req.body);
      const existing = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(input.email) as { id: string } | undefined;
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const id = generateId('USR');
      const now = new Date().toISOString();
      const passwordHash = hashPassword(input.password);

      db.prepare(
        `INSERT INTO users (id, email, password_hash, display_name, contact_mode, role, is_demo, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'user', 0, ?, ?)`
      ).run(
        id,
        input.email,
        passwordHash,
        input.displayName,
        input.contactMode,
        now,
        now
      );

      createNotification(db, {
        userId: id,
        type: 'INVESTIGATION UPDATE',
        title: 'FINDORA Investigator Profile Initialized',
        detail: `Welcome ${input.displayName}. Report lost or found items to trigger AI cross-matching.`,
        targetRoute: 'selection',
        matchId: null,
        cta: 'START INVESTIGATION',
      });

      const token = signToken(
        { sub: id, email: input.email, role: 'user' },
        config.jwtSecret
      );

      res.status(201).json({
        token,
        user: {
          id,
          email: input.email,
          displayName: input.displayName,
          contactMode: input.contactMode,
          role: 'user',
          isDemo: false,
          createdAt: now,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/login', authLimiter, (req, res, next) => {
    try {
      const input = parseLoginInput(req.body);
      const user = db
        .prepare(
          'SELECT id, email, password_hash, display_name, contact_mode, role, is_demo, created_at FROM users WHERE email = ?'
        )
        .get(input.email) as
        | {
            id: string;
            email: string;
            password_hash: string;
            display_name: string;
            contact_mode: string;
            role: string;
            is_demo: number;
            created_at: string;
          }
        | undefined;

      if (!user || !verifyPassword(input.password, user.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signToken(
        { sub: user.id, email: user.email, role: user.role },
        config.jwtSecret
      );

      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          displayName: user.display_name,
          contactMode: user.contact_mode,
          role: user.role,
          isDemo: user.is_demo === 1,
          createdAt: user.created_at,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/auth/me', authRequired, (req, res) => {
    res.json({ user: req.user });
  });

  router.patch('/auth/me', authRequired, (req, res, next) => {
    try {
      const updates = parseProfileUpdateInput(req.body);
      const now = new Date().toISOString();
      const nextName = updates.displayName ?? req.user!.displayName;
      const nextMode = updates.contactMode ?? req.user!.contactMode;

      db.prepare(
        'UPDATE users SET display_name = ?, contact_mode = ?, updated_at = ? WHERE id = ?'
      ).run(nextName, nextMode, now, req.user!.id);

      res.json({
        user: {
          ...req.user!,
          displayName: nextName,
          contactMode: nextMode,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // ==================== IMAGE UPLOADS ====================
  router.post('/uploads', authRequired, async (req, res, next) => {
    try {
      const { body, files } = await extractBodyAndFiles(req, config);
      const uploaded: Array<{
        id: string;
        originalFilename: string;
        storedFilename: string;
        mimeType: string;
        sizeBytes: number;
        url: string;
      }> = [];

      const now = new Date().toISOString();
      const insertStmt = db.prepare(`
        INSERT INTO item_images (
          id, item_type, lost_item_id, found_item_id, uploaded_by,
          original_filename, stored_filename, mime_type, size_bytes, url, is_primary, created_at
        ) VALUES (?, 'lost', NULL, NULL, ?, ?, ?, ?, ?, ?, 0, ?)
      `);

      for (const file of files) {
        const meta = saveImageBuffer(
          config.uploadDir,
          file.buffer,
          file.mimeType,
          file.originalFilename,
          config.maxUploadSizeBytes
        );
        const id = generateId('IMG');
        insertStmt.run(
          id,
          req.user!.id,
          meta.originalFilename,
          meta.storedFilename,
          meta.mimeType,
          meta.sizeBytes,
          meta.url,
          now
        );
        uploaded.push({ id, ...meta });
      }

      if (Array.isArray(body.photos)) {
        const photos = body.photos.slice(0, config.maxFilesPerUpload);
        for (let i = 0; i < photos.length; i++) {
          const item = photos[i];
          if (typeof item === 'string' && item.startsWith('data:image/')) {
            const meta = saveDataUrlImage(
              config.uploadDir,
              item,
              config.maxUploadSizeBytes,
              i
            );
            const id = generateId('IMG');
            insertStmt.run(
              id,
              req.user!.id,
              meta.originalFilename,
              meta.storedFilename,
              meta.mimeType,
              meta.sizeBytes,
              meta.url,
              now
            );
            uploaded.push({ id, ...meta });
          }
        }
      }

      if (uploaded.length === 0) {
        res.status(400).json({
          error: 'No valid image files or base64 image data URLs provided.',
        });
        return;
      }

      res.status(201).json({ images: uploaded });
    } catch (err) {
      next(err);
    }
  });

  // ==================== LOST ITEMS ====================
  router.post('/lost-items', authRequired, async (req, res, next) => {
    try {
      const { body, files } = await extractBodyAndFiles(req, config);
      const input = parseLostItemInput(body);
      const id = generateId('REP-L');
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO lost_items (
          id, user_id, item_name, category, brand, description, date_lost, time_lost,
          location, latitude, longitude, private_characteristics, distinctive_attributes,
          contact_pref, status, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 0, ?, ?)`
      ).run(
        id,
        req.user!.id,
        input.itemName,
        input.category,
        input.brand,
        input.description,
        input.dateLost,
        input.timeLost,
        input.location,
        input.latitude,
        input.longitude,
        input.characteristics,
        input.distinctiveAttributes,
        input.contactPref,
        now,
        now
      );

      attachImagesToItem(db, config, {
        itemType: 'lost',
        itemId: id,
        userId: req.user!.id,
        photos: input.photos,
        uploadedFiles: files,
        imageIds: input.imageIds,
      });

      const discovery = await runMatchDiscovery(db, config, {
        userId: req.user!.id,
        lostItemId: id,
        triggerType: 'lost_report',
      });

      const createdRow = db
        .prepare('SELECT * FROM lost_items WHERE id = ?')
        .get(id) as unknown as LostItemRow;

      res.status(201).json({
        item: toLostItemView(db, createdRow, req.user!.id),
        discovery,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/lost-items', authOptional, (req, res) => {
    const mine = req.query.mine === 'true';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    if (mine && !req.user) {
      res.status(401).json({ error: 'Authentication required to filter by mine=true.' });
      return;
    }

    const conditions: string[] = [];
    const params: string[] = [];
    if (mine && req.user) {
      conditions.push('user_id = ?');
      params.push(req.user.id);
    }
    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }
    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM lost_items ${where} ORDER BY created_at DESC LIMIT 100`)
      .all(...params) as unknown as LostItemRow[];

    res.json({
      items: rows.map((r) => toLostItemView(db, r, req.user?.id)),
    });
  });

  router.get('/lost-items/:id', authOptional, (req, res) => {
    const row = db
      .prepare('SELECT * FROM lost_items WHERE id = ?')
      .get(req.params.id) as LostItemRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Lost item not found.' });
      return;
    }
    res.json({ item: toLostItemView(db, row, req.user?.id) });
  });

  router.put('/lost-items/:id', authRequired, (req, res, next) => {
    try {
      const existing = db
        .prepare('SELECT * FROM lost_items WHERE id = ?')
        .get(req.params.id) as LostItemRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Lost item not found.' });
        return;
      }
      if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'You are not authorized to modify this lost item.' });
        return;
      }

      const updates = parseLostItemUpdateInput(req.body);
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE lost_items
         SET item_name = ?,
             category = ?,
             brand = ?,
             description = ?,
             date_lost = ?,
             time_lost = ?,
             location = ?,
             private_characteristics = ?,
             distinctive_attributes = ?,
             contact_pref = ?,
             status = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(
        updates.itemName ?? existing.item_name,
        updates.category ?? existing.category,
        updates.brand ?? existing.brand,
        updates.description ?? existing.description,
        updates.dateLost ?? existing.date_lost,
        updates.timeLost ?? existing.time_lost,
        updates.location ?? existing.location,
        updates.characteristics ?? existing.private_characteristics,
        updates.distinctiveAttributes ?? existing.distinctive_attributes,
        updates.contactPref ?? existing.contact_pref,
        updates.status ?? existing.status,
        now,
        existing.id
      );

      const updated = db
        .prepare('SELECT * FROM lost_items WHERE id = ?')
        .get(existing.id) as unknown as LostItemRow;
      res.json({ item: toLostItemView(db, updated, req.user!.id) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/lost-items/:id', authRequired, (req, res) => {
    const existing = db
      .prepare('SELECT * FROM lost_items WHERE id = ?')
      .get(req.params.id) as LostItemRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Lost item not found.' });
      return;
    }
    if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You are not authorized to delete this lost item.' });
      return;
    }

    db.prepare('DELETE FROM lost_items WHERE id = ?').run(existing.id);
    res.json({ deleted: true, id: existing.id });
  });

  // ==================== FOUND ITEMS ====================
  router.post('/found-items', authRequired, async (req, res, next) => {
    try {
      const { body, files } = await extractBodyAndFiles(req, config);
      const input = parseFoundItemInput(body);
      const id = generateId('REP-F');
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO found_items (
          id, user_id, item_name, category, brand, description, date_found, time_found,
          location, latitude, longitude, custody_status, hidden_identifying_notes,
          distinctive_attributes, contact_pref, status, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 0, ?, ?)`
      ).run(
        id,
        req.user!.id,
        input.itemName,
        input.category,
        input.brand,
        input.description,
        input.dateFound,
        input.timeFound,
        input.location,
        input.latitude,
        input.longitude,
        input.custodyStatus,
        input.hiddenIdentifyingNotes,
        input.distinctiveAttributes,
        input.contactPref,
        now,
        now
      );

      attachImagesToItem(db, config, {
        itemType: 'found',
        itemId: id,
        userId: req.user!.id,
        photos: input.photos,
        uploadedFiles: files,
        imageIds: input.imageIds,
      });

      const discovery = await runMatchDiscovery(db, config, {
        userId: req.user!.id,
        foundItemId: id,
        triggerType: 'found_report',
      });

      const createdRow = db
        .prepare('SELECT * FROM found_items WHERE id = ?')
        .get(id) as unknown as FoundItemRow;

      res.status(201).json({
        item: toFoundItemView(db, createdRow, req.user!.id),
        discovery,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/found-items', authOptional, (req, res) => {
    const mine = req.query.mine === 'true';
    if (mine && !req.user) {
      res.status(401).json({ error: 'Authentication required to filter by mine=true.' });
      return;
    }

    const conditions: string[] = [];
    const params: string[] = [];
    if (mine && req.user) {
      conditions.push('user_id = ?');
      params.push(req.user.id);
    }
    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      conditions.push('category = ?');
      params.push(req.query.category.trim());
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM found_items ${where} ORDER BY created_at DESC LIMIT 100`)
      .all(...params) as unknown as FoundItemRow[];

    res.json({
      items: rows.map((r) => toFoundItemView(db, r, req.user?.id)),
    });
  });

  router.get('/found-items/:id', authOptional, (req, res) => {
    const row = db
      .prepare('SELECT * FROM found_items WHERE id = ?')
      .get(req.params.id) as FoundItemRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Found item not found.' });
      return;
    }
    res.json({ item: toFoundItemView(db, row, req.user?.id) });
  });

  // ==================== AI MATCHING ====================
  router.post('/matches/discover', authRequired, async (req, res, next) => {
    try {
      const input = parseDiscoverMatchesInput(req.body || {});
      const discovery = await runMatchDiscovery(db, config, {
        userId: req.user!.id,
        lostItemId: input.lostItemId,
        foundItemId: input.foundItemId,
        triggerType: 'manual_rescan',
        minConfidence: input.minConfidence,
      });

      res.json(discovery);
    } catch (err) {
      next(err);
    }
  });

  router.get('/matches', authOptional, (req, res) => {
    const includeDemo = req.query.includeDemo !== 'false';
    const where = includeDemo ? '' : 'WHERE is_demo = 0';
    const rows = db
      .prepare(
        `SELECT * FROM matches ${where} ORDER BY overall_confidence DESC, updated_at DESC LIMIT 50`
      )
      .all() as unknown as MatchRow[];

    res.json({
      matches: rows.map((m, idx) => toMatchView(db, m, idx, req.user?.id)),
    });
  });

  router.get('/matches/:id', authOptional, (req, res) => {
    const row = db
      .prepare('SELECT * FROM matches WHERE id = ?')
      .get(req.params.id) as MatchRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    res.json({ match: toMatchView(db, row, 0, req.user?.id) });
  });

  // ==================== OWNERSHIP VERIFICATION ====================
  router.post('/verifications', authRequired, (req, res, next) => {
    try {
      const { matchId } = parseCreateVerificationInput(req.body);
      const match = db
        .prepare('SELECT * FROM matches WHERE id = ?')
        .get(matchId) as MatchRow | undefined;
      if (!match) {
        res.status(404).json({ error: 'Match not found.' });
        return;
      }

      const lost = db
        .prepare('SELECT * FROM lost_items WHERE id = ?')
        .get(match.lost_item_id) as LostItemRow | undefined;
      if (!lost) {
        res.status(404).json({ error: 'Associated lost item not found.' });
        return;
      }

      // Check existing verification for this claimant + match
      const existing = db
        .prepare(
          'SELECT id, match_id, claimant_user_id, prompts_json, score, verified, feedback, engine_mode, status, attempt_count, created_at, updated_at FROM ownership_verifications WHERE match_id = ? AND claimant_user_id = ? ORDER BY created_at DESC LIMIT 1'
        )
        .get(matchId, req.user!.id) as
        | {
            id: string;
            match_id: string;
            claimant_user_id: string;
            prompts_json: string;
            score: number | null;
            verified: number;
            feedback: string;
            engine_mode: string | null;
            status: string;
            attempt_count: number;
            created_at: string;
            updated_at: string;
          }
        | undefined;

      if (existing) {
        res.json({
          verification: {
            id: existing.id,
            matchId: existing.match_id,
            prompts: JSON.parse(existing.prompts_json) as string[],
            score: existing.score,
            verified: existing.verified === 1,
            feedback: existing.feedback || undefined,
            engineMode: existing.engine_mode || undefined,
            status: existing.status,
            attemptCount: existing.attempt_count,
            createdAt: existing.created_at,
            updatedAt: existing.updated_at,
          },
        });
        return;
      }

      const id = generateId('VRF');
      const now = new Date().toISOString();
      const prompts = buildVerificationPrompts(lost.category, lost.item_name);

      db.prepare(
        `INSERT INTO ownership_verifications (
          id, match_id, claimant_user_id, prompts_json, answers_json,
          score, verified, feedback, engine_mode, status, attempt_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, NULL, NULL, 0, '', NULL, 'PENDING', 0, ?, ?)`
      ).run(id, matchId, req.user!.id, JSON.stringify(prompts), now, now);

      res.status(201).json({
        verification: {
          id,
          matchId,
          prompts,
          score: null,
          verified: false,
          status: 'PENDING',
          attemptCount: 0,
          createdAt: now,
          updatedAt: now,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/verifications/:id', authRequired, (req, res) => {
    const row = db
      .prepare(
        'SELECT id, match_id, claimant_user_id, prompts_json, score, verified, feedback, engine_mode, status, attempt_count, created_at, updated_at FROM ownership_verifications WHERE id = ?'
      )
      .get(req.params.id) as
      | {
          id: string;
          match_id: string;
          claimant_user_id: string;
          prompts_json: string;
          score: number | null;
          verified: number;
          feedback: string;
          engine_mode: string | null;
          status: string;
          attempt_count: number;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Verification request not found.' });
      return;
    }

    if (row.claimant_user_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({
        error: 'You are not authorized to access this private verification record.',
      });
      return;
    }

    // Never expose answers_json or confidential item reference traits
    res.json({
      verification: {
        id: row.id,
        matchId: row.match_id,
        prompts: JSON.parse(row.prompts_json) as string[],
        score: row.score,
        verified: row.verified === 1,
        feedback: row.feedback || undefined,
        engineMode: row.engine_mode || undefined,
        status: row.status,
        attemptCount: row.attempt_count,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
    });
  });

  router.post('/verifications/:id/submit', authRequired, async (req, res, next) => {
    try {
      const row = db
        .prepare('SELECT * FROM ownership_verifications WHERE id = ?')
        .get(req.params.id) as
        | {
            id: string;
            match_id: string;
            claimant_user_id: string;
            prompts_json: string;
            attempt_count: number;
          }
        | undefined;

      if (!row) {
        res.status(404).json({ error: 'Verification request not found.' });
        return;
      }

      if (row.claimant_user_id !== req.user!.id && req.user!.role !== 'admin') {
        res.status(403).json({
          error: 'You are not authorized to submit answers for this verification.',
        });
        return;
      }

      const { answers } = parseSubmitVerificationInput(req.body);
      const match = db
        .prepare('SELECT * FROM matches WHERE id = ?')
        .get(row.match_id) as MatchRow | undefined;
      if (!match) {
        res.status(404).json({ error: 'Match not found.' });
        return;
      }

      const lost = db
        .prepare('SELECT * FROM lost_items WHERE id = ?')
        .get(match.lost_item_id) as LostItemRow | undefined;
      const found = db
        .prepare('SELECT * FROM found_items WHERE id = ?')
        .get(match.found_item_id) as FoundItemRow | undefined;

      const privateReferenceTraits = [
        lost?.private_characteristics || '',
        found?.hidden_identifying_notes || '',
        lost?.distinctive_attributes || '',
        found?.distinctive_attributes || '',
      ]
        .filter(Boolean)
        .join(' | ');

      const evaluation = await evaluateOwnershipVerification(
        {
          matchId: match.id,
          itemTitle: lost?.item_name || found?.item_name || 'Item',
          category: lost?.category || found?.category || 'General',
          lostSummary: lost ? `${lost.description} (${lost.location})` : '',
          foundSummary: found ? `${found.description} (${found.location})` : '',
          privateReferenceTraits,
        },
        answers,
        config
      );

      const now = new Date().toISOString();
      const nextStatus = evaluation.verified ? 'VERIFIED' : 'REJECTED';
      const nextAttempts = row.attempt_count + 1;

      db.prepare(
        `UPDATE ownership_verifications
         SET answers_json = ?,
             score = ?,
             verified = ?,
             feedback = ?,
             engine_mode = ?,
             status = ?,
             attempt_count = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(
        JSON.stringify(answers),
        evaluation.score,
        evaluation.verified ? 1 : 0,
        evaluation.feedback,
        evaluation.engineMode,
        nextStatus,
        nextAttempts,
        now,
        row.id
      );

      let recoveryRequest: {
        id: string;
        handoff_code: string;
        pickup_point: string;
        status: string;
      } | null = null;

      if (evaluation.verified) {
        db.prepare("UPDATE matches SET status = 'VERIFIED', updated_at = ? WHERE id = ?").run(
          now,
          match.id
        );
        if (lost) {
          db.prepare("UPDATE lost_items SET status = 'VERIFIED', updated_at = ? WHERE id = ?").run(
            now,
            lost.id
          );
        }
        recoveryRequest = ensureRecoveryForVerifiedMatch(db, {
          matchId: match.id,
          verificationId: row.id,
          claimantUserId: row.claimant_user_id,
        });
      }

      createNotification(db, {
        userId: row.claimant_user_id,
        type: 'RECOVERY UPDATE',
        title: evaluation.verified
          ? `Ownership Verified (${evaluation.score}%) — ${lost?.item_name || match.id}`
          : `Additional Evidence Requested — ${lost?.item_name || match.id}`,
        detail: evaluation.feedback,
        targetRoute: evaluation.verified ? 'recovery' : 'verification',
        matchId: match.id,
        cta: evaluation.verified ? 'OPEN RECOVERY' : 'RETRY VERIFICATION',
      });

      res.json({
        verification: {
          id: row.id,
          matchId: match.id,
          verified: evaluation.verified,
          score: evaluation.score,
          feedback: evaluation.feedback,
          engineMode: evaluation.engineMode,
          status: nextStatus,
          attemptCount: nextAttempts,
        },
        handoffCode: recoveryRequest?.handoff_code,
        recovery: recoveryRequest
          ? {
              id: recoveryRequest.id,
              handoffCode: recoveryRequest.handoff_code,
              pickupPoint: recoveryRequest.pickup_point,
              status: recoveryRequest.status,
            }
          : undefined,
      });
    } catch (err) {
      next(err);
    }
  });

  // ==================== RECOVERY ====================
  router.post('/recoveries', authRequired, (req, res, next) => {
    try {
      const input = parseCreateRecoveryInput(req.body);
      const match = db
        .prepare('SELECT * FROM matches WHERE id = ?')
        .get(input.matchId) as MatchRow | undefined;
      if (!match) {
        res.status(404).json({ error: 'Match not found.' });
        return;
      }

      if (match.status !== 'VERIFIED' && match.status !== 'RECOVERED') {
        res.status(403).json({
          error: 'Ownership verification must pass before creating a recovery request.',
        });
        return;
      }

      const verif = db
        .prepare(
          'SELECT id, claimant_user_id FROM ownership_verifications WHERE match_id = ? AND claimant_user_id = ? AND verified = 1 LIMIT 1'
        )
        .get(match.id, req.user!.id) as
        | { id: string; claimant_user_id: string }
        | undefined;

      if (!verif && req.user!.role !== 'admin') {
        res.status(403).json({
          error: 'Only the verified claimant may initiate recovery for this match.',
        });
        return;
      }

      const existing = db
        .prepare('SELECT * FROM recovery_requests WHERE match_id = ? AND claimant_user_id = ?')
        .get(match.id, req.user!.id) as
        | {
            id: string;
            match_id: string;
            handoff_code: string;
            pickup_point: string;
            status: string;
            created_at: string;
            updated_at: string;
          }
        | undefined;

      if (existing) {
        res.json({
          recovery: {
            id: existing.id,
            matchId: existing.match_id,
            handoffCode: existing.handoff_code,
            pickupPoint: existing.pickup_point,
            status: existing.status,
            createdAt: existing.created_at,
            updatedAt: existing.updated_at,
          },
        });
        return;
      }

      const found = db
        .prepare('SELECT * FROM found_items WHERE id = ?')
        .get(match.found_item_id) as unknown as FoundItemRow;
      const id = generateId('RCV');
      const handoffCode = generateHandoffCode();
      const pickupPoint = input.pickupPoint || `${found.location} (${found.custody_status})`;
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO recovery_requests (
          id, match_id, verification_id, claimant_user_id, finder_user_id,
          handoff_code, pickup_point, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'READY_FOR_PICKUP', ?, ?)`
      ).run(
        id,
        match.id,
        verif?.id ?? null,
        req.user!.id,
        found.user_id,
        handoffCode,
        pickupPoint,
        now,
        now
      );

      res.status(201).json({
        recovery: {
          id,
          matchId: match.id,
          handoffCode,
          pickupPoint,
          status: 'READY_FOR_PICKUP',
          createdAt: now,
          updatedAt: now,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/recoveries', authRequired, (req, res) => {
    const rows = db
      .prepare(
        `SELECT r.*, m.lost_item_id, m.found_item_id, l.item_name
         FROM recovery_requests r
         JOIN matches m ON m.id = r.match_id
         JOIN lost_items l ON l.id = m.lost_item_id
         WHERE r.claimant_user_id = ? OR r.finder_user_id = ?
         ORDER BY r.updated_at DESC`
      )
      .all(req.user!.id, req.user!.id) as Array<{
      id: string;
      match_id: string;
      verification_id: string | null;
      claimant_user_id: string;
      finder_user_id: string;
      handoff_code: string;
      pickup_point: string;
      status: string;
      confirmed_at: string | null;
      created_at: string;
      updated_at: string;
      item_name: string;
    }>;

    res.json({
      recoveries: rows.map((r) => ({
        id: r.id,
        matchId: r.match_id,
        verificationId: r.verification_id,
        itemName: r.item_name,
        handoffCode: r.handoff_code,
        pickupPoint: r.pickup_point,
        status: r.status,
        confirmedAt: r.confirmed_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    });
  });

  router.patch('/recoveries/:id/status', authRequired, (req, res, next) => {
    try {
      const existing = db
        .prepare('SELECT * FROM recovery_requests WHERE id = ?')
        .get(req.params.id) as
        | {
            id: string;
            match_id: string;
            claimant_user_id: string;
            finder_user_id: string;
            handoff_code: string;
            pickup_point: string;
            status: string;
          }
        | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Recovery request not found.' });
        return;
      }

      const isParticipant =
        existing.claimant_user_id === req.user!.id ||
        existing.finder_user_id === req.user!.id ||
        req.user!.role === 'admin';
      if (!isParticipant) {
        res.status(403).json({ error: 'Not authorized to update this recovery request.' });
        return;
      }

      const { status, handoffCode } = parseRecoveryStatusInput(req.body);
      if (status === 'RECOVERED' && handoffCode && handoffCode !== existing.handoff_code) {
        res.status(400).json({ error: 'Invalid handoff code.' });
        return;
      }

      const now = new Date().toISOString();
      const confirmedAt = status === 'RECOVERED' ? now : null;

      db.prepare(
        `UPDATE recovery_requests
         SET status = ?, confirmed_at = COALESCE(?, confirmed_at), updated_at = ?
         WHERE id = ?`
      ).run(status, confirmedAt, now, existing.id);

      const match = db
        .prepare('SELECT * FROM matches WHERE id = ?')
        .get(existing.match_id) as MatchRow | undefined;

      if (status === 'RECOVERED' && match) {
        db.prepare("UPDATE matches SET status = 'RECOVERED', updated_at = ? WHERE id = ?").run(
          now,
          match.id
        );
        db.prepare("UPDATE lost_items SET status = 'RECOVERED', updated_at = ? WHERE id = ?").run(
          now,
          match.lost_item_id
        );
        db.prepare("UPDATE found_items SET status = 'RECOVERED', updated_at = ? WHERE id = ?").run(
          now,
          match.found_item_id
        );

        const lost = db
          .prepare('SELECT item_name FROM lost_items WHERE id = ?')
          .get(match.lost_item_id) as { item_name: string } | undefined;

        createNotification(db, {
          userId: existing.claimant_user_id,
          type: 'RECOVERY UPDATE',
          title: `Item Handover Confirmed — ${lost?.item_name || match.id}`,
          detail: `Custody released using handoff code ${existing.handoff_code}. Case closed.`,
          targetRoute: 'recovery',
          matchId: match.id,
          cta: 'VIEW RECEIPT',
        });
      }

      res.json({
        recovery: {
          id: existing.id,
          matchId: existing.match_id,
          handoffCode: existing.handoff_code,
          pickupPoint: existing.pickup_point,
          status,
          confirmedAt,
          updatedAt: now,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // ==================== DASHBOARD & NOTIFICATIONS ====================
  router.get('/dashboard', authRequired, (req, res) => {
    const uid = req.user!.id;

    const myLost = db
      .prepare('SELECT * FROM lost_items WHERE user_id = ? ORDER BY created_at DESC')
      .all(uid) as unknown as LostItemRow[];
    const myFound = db
      .prepare('SELECT * FROM found_items WHERE user_id = ? ORDER BY created_at DESC')
      .all(uid) as unknown as FoundItemRow[];

    const myMatches = db
      .prepare(
        `SELECT m.* FROM matches m
         JOIN lost_items l ON l.id = m.lost_item_id
         JOIN found_items f ON f.id = m.found_item_id
         WHERE l.user_id = ? OR f.user_id = ?
         ORDER BY m.overall_confidence DESC, m.updated_at DESC`
      )
      .all(uid, uid) as unknown as MatchRow[];

    const myRecoveries = db
      .prepare(
        `SELECT r.*, l.item_name, l.location as lost_location, m.lost_item_id
         FROM recovery_requests r
         JOIN matches m ON m.id = r.match_id
         JOIN lost_items l ON l.id = m.lost_item_id
         WHERE r.claimant_user_id = ? OR r.finder_user_id = ?
         ORDER BY r.updated_at DESC`
      )
      .all(uid, uid) as Array<{
      id: string;
      match_id: string;
      handoff_code: string;
      pickup_point: string;
      status: string;
      item_name: string;
      lost_location: string;
      lost_item_id: string;
    }>;

    const dashboardItems: Array<{
      id: string;
      matchId?: string;
      category:
        | 'MY LOST ITEMS'
        | 'MY FOUND ITEMS'
        | 'POTENTIAL MATCHES'
        | 'VERIFICATION REQUESTS'
        | 'RECOVERY HISTORY';
      title: string;
      status: string;
      location: string;
      img: string;
      targetRoute: string;
      cta: string;
      isDemo?: boolean;
    }> = [];

    for (const m of myMatches) {
      const view = toMatchView(db, m, 0, uid);
      if (m.status === 'PENDING') {
        dashboardItems.push({
          id: m.id,
          matchId: m.id,
          category: 'VERIFICATION REQUESTS',
          title: view.title,
          status: `${view.confidence} // VERIFICATION READY`,
          location: view.pickupPoint,
          img: view.foundImg || view.lostImg,
          targetRoute: 'verification',
          cta: 'VERIFY OWNERSHIP',
          isDemo: view.isDemo,
        });
        dashboardItems.push({
          id: `${m.id}-M`,
          matchId: m.id,
          category: 'POTENTIAL MATCHES',
          title: view.title,
          status: `${view.confidence} ${view.isAiConfirmed ? 'AI MATCH' : 'BASELINE'}`,
          location: view.proximity,
          img: view.lostImg || view.foundImg,
          targetRoute: 'match-details',
          cta: 'VIEW MATCH DETAILS',
          isDemo: view.isDemo,
        });
      }
    }

    for (const l of myLost) {
      const photos = getItemPhotos(db, 'lost', l.id);
      const linkedMatch = myMatches.find((m) => m.lost_item_id === l.id);
      dashboardItems.push({
        id: l.id,
        matchId: linkedMatch?.id,
        category: 'MY LOST ITEMS',
        title: l.item_name,
        status: l.status,
        location: l.location,
        img: photos[0] || '',
        targetRoute: linkedMatch ? 'match-details' : 'ai-matches',
        cta: linkedMatch ? 'VIEW MATCH DETAILS' : 'CHECK MATCHES',
        isDemo: l.is_demo === 1,
      });
    }

    for (const f of myFound) {
      const photos = getItemPhotos(db, 'found', f.id);
      const linkedMatch = myMatches.find((m) => m.found_item_id === f.id);
      dashboardItems.push({
        id: f.id,
        matchId: linkedMatch?.id,
        category: 'MY FOUND ITEMS',
        title: f.item_name,
        status: f.status,
        location: f.location,
        img: photos[0] || '',
        targetRoute: linkedMatch ? 'match-details' : 'ai-matches',
        cta: linkedMatch ? 'VIEW MATCH DETAILS' : 'CHECK MATCHES',
        isDemo: f.is_demo === 1,
      });
    }

    for (const r of myRecoveries) {
      const m = myMatches.find((mm) => mm.id === r.match_id);
      const photos = getItemPhotos(db, 'lost', r.lost_item_id);
      dashboardItems.push({
        id: r.id,
        matchId: r.match_id,
        category: 'RECOVERY HISTORY',
        title: r.item_name,
        status: r.status,
        location: r.pickup_point,
        img: photos[0] || '',
        targetRoute: 'recovery',
        cta: r.status === 'RECOVERED' ? 'VIEW RECEIPT' : 'OPEN RECOVERY',
        isDemo: m?.is_demo === 1,
      });
    }

    const unreadCountRow = db
      .prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(uid) as { cnt: number };

    res.json({
      profile: {
        displayName: req.user!.displayName,
        contactMode: req.user!.contactMode,
        email: req.user!.email,
        isDemo: req.user!.isDemo,
      },
      stats: {
        lostCount: myLost.length,
        foundCount: myFound.length,
        matchCount: myMatches.length,
        recoveryCount: myRecoveries.length,
        unreadNotifications: unreadCountRow.cnt,
      },
      dashboardItems,
      lostItems: myLost.map((l) => toLostItemView(db, l, uid)),
      foundItems: myFound.map((f) => toFoundItemView(db, f, uid)),
    });
  });

  router.get('/notifications', authRequired, (req, res) => {
    const rows = db
      .prepare(
        'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
      )
      .all(req.user!.id) as Array<{
      id: string;
      type: string;
      title: string;
      detail: string;
      target_route: string;
      match_id: string | null;
      cta: string;
      is_read: number;
      created_at: string;
    }>;

    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        detail: n.detail,
        time: n.created_at,
        unread: n.is_read === 0,
        targetRoute: n.target_route,
        matchId: n.match_id || undefined,
        cta: n.cta,
      })),
    });
  });

  router.patch('/notifications/read-all', authRequired, (req, res) => {
    const info = db
      .prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0')
      .run(req.user!.id);
    res.json({ updated: Number(info.changes) });
  });

  router.patch('/notifications/:id/read', authRequired, (req, res) => {
    const row = db
      .prepare('SELECT id, user_id FROM notifications WHERE id = ?')
      .get(req.params.id) as { id: string; user_id: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    if (row.user_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Not authorized to update this notification.' });
      return;
    }
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(row.id);
    res.json({ id: row.id, unread: false });
  });

  // ==================== ERROR HANDLER ====================
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ValidationError) {
      res.status(400).json({
        error: err.message,
        details: err.details,
      });
      return;
    }
    if (err instanceof UploadError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('Unhandled API error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected internal server error.';
    res.status(500).json({ error: message });
  });

  return router;
}
