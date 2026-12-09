import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { Socket } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
import { createBackendApp } from '../server.ts';
import { evaluateDeterministicMatch } from '../server/services/matchingEngine.ts';

function createTinyPngBuffer(): Buffer {
  // Valid 1x1 transparent PNG
  return Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
}

interface TestResponse {
  status: number;
  headers: Record<string, string>;
  body: Buffer;
  json<T = Record<string, unknown>>(): T;
}

async function invokeApp(
  app: Express,
  urlPath: string,
  opts: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer | FormData;
  } = {}
): Promise<TestResponse> {
  let payload: Buffer | null = null;
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(opts.headers || {})) {
    headers[k.toLowerCase()] = v;
  }

  if (opts.body instanceof FormData) {
    const tempReq = new Request('http://localhost' + urlPath, {
      method: opts.method || 'POST',
      body: opts.body,
    });
    headers['content-type'] = tempReq.headers.get('content-type') || '';
    payload = Buffer.from(await tempReq.arrayBuffer());
  } else if (typeof opts.body === 'string') {
    payload = Buffer.from(opts.body, 'utf8');
  } else if (Buffer.isBuffer(opts.body)) {
    payload = opts.body;
  }

  if (payload) {
    headers['content-length'] = String(payload.length);
  }

  return new Promise<TestResponse>((resolve, reject) => {
    const socket = new Socket();
    const req = new http.IncomingMessage(socket);
    req.method = (opts.method || 'GET').toUpperCase();
    req.url = urlPath;
    req.headers = headers;

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];

    const origWrite = res.write.bind(res);
    res.write = ((
      chunk: unknown,
      encodingOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
      cb?: (error: Error | null | undefined) => void
    ) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      if (typeof encodingOrCb === 'function') {
        encodingOrCb(null);
        return true;
      }
      if (typeof cb === 'function') {
        cb(null);
      }
      return Boolean(origWrite);
    }) as typeof res.write;

    const origEnd = res.end.bind(res);
    res.end = ((
      chunk?: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const outHeaders: Record<string, string> = {};
      const rawHeaders = res.getHeaders();
      for (const [k, v] of Object.entries(rawHeaders)) {
        if (v !== undefined) outHeaders[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v);
      }
      const fullBody = Buffer.concat(chunks);
      resolve({
        status: res.statusCode,
        headers: outHeaders,
        body: fullBody,
        json<T = Record<string, unknown>>() {
          return JSON.parse(fullBody.toString('utf8')) as T;
        },
      });
      if (typeof chunk === 'function') chunk();
      else if (typeof encodingOrCb === 'function') encodingOrCb();
      else if (typeof cb === 'function') cb();
      return res;
    }) as typeof res.end;

    res.on('error', reject);
    app(req, res);

    queueMicrotask(() => {
      if (payload) {
        req.push(payload);
      }
      req.push(null);
    });
  });
}

test('FINDORA AI Complete Backend End-to-End Integration Suite', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'findora-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const uploadDir = path.join(tmpDir, 'uploads');

  const { app, db } = createBackendApp({
    dbPath,
    uploadDir,
    geminiApiKey: null,
    jwtSecret: 'test-secret-findora-key-at-least-32-chars',
    rateLimitMaxRequests: 500,
    authRateLimitMaxRequests: 100,
  });

  t.after(() => {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  let userAToken = '';
  let userBToken = '';
  let uploadedImageUrl = '';
  let lostItemId = '';
  let foundItemId = '';
  let matchId = '';
  let verificationId = '';
  let recoveryId = '';
  let handoffCode = '';
  let notificationId = '';

  await t.test('GET /api/health returns healthy SQLite and baseline engine status', async () => {
    const res = await invokeApp(app, '/api/health');
    assert.equal(res.status, 200);
    const body = res.json<{
      status: string;
      database: string;
      aiEngine: string;
      geminiConfigured: boolean;
    }>();
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'ok');
    assert.equal(body.aiEngine, 'deterministic_baseline');
    assert.equal(body.geminiConfigured, false);
  });

  await t.test('Auth: register, duplicate prevention, login, and /api/auth/me', async () => {
    const badRes = await invokeApp(app, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad', password: '123', displayName: 'A' }),
    });
    assert.equal(badRes.status, 400);

    const regA = await invokeApp(app, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'StrongPassword!123',
        displayName: 'Alice Mercer',
        contactMode: 'Encrypted In-App Relay',
      }),
    });
    assert.equal(regA.status, 201);
    const regAData = regA.json<{ token: string; user: { email: string } }>();
    assert.ok(regAData.token);
    assert.equal(regAData.user.email, 'alice@example.com');
    assert.equal('password_hash' in regAData.user, false);
    userAToken = regAData.token;

    const dupRes = await invokeApp(app, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'StrongPassword!123',
        displayName: 'Alice Clone',
      }),
    });
    assert.equal(dupRes.status, 409);

    const regB = await invokeApp(app, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'bob@example.com',
        password: 'FinderPassword!123',
        displayName: 'Bob Finder',
      }),
    });
    assert.equal(regB.status, 201);
    userBToken = regB.json<{ token: string }>().token;

    const badLogin = await invokeApp(app, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'WrongPassword' }),
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await invokeApp(app, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'StrongPassword!123' }),
    });
    assert.equal(loginRes.status, 200);

    const meUnauth = await invokeApp(app, '/api/auth/me');
    assert.equal(meUnauth.status, 401);

    const meRes = await invokeApp(app, '/api/auth/me', {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal(
      meRes.json<{ user: { displayName: string } }>().user.displayName,
      'Alice Mercer'
    );

    const patchMe = await invokeApp(app, '/api/auth/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ displayName: 'Alice Mercer-Updated' }),
    });
    assert.equal(patchMe.status, 200);
    assert.equal(
      patchMe.json<{ user: { displayName: string } }>().user.displayName,
      'Alice Mercer-Updated'
    );
  });

  await t.test('Uploads: multipart image upload, file validation, and serving', async () => {
    const png = createTinyPngBuffer();
    const form = new FormData();
    form.append('photos', new Blob([new Uint8Array(png)], { type: 'image/png' }), 'camera.png');

    const uploadRes = await invokeApp(app, '/api/uploads', {
      method: 'POST',
      headers: { Authorization: `Bearer ${userAToken}` },
      body: form,
    });
    assert.equal(uploadRes.status, 201);
    const uploadData = uploadRes.json<{ images: Array<{ url: string }> }>();
    assert.equal(uploadData.images.length, 1);
    uploadedImageUrl = uploadData.images[0].url;
    assert.match(uploadedImageUrl, /^\/uploads\/img-.*\.png$/);

    // Verify stored file exists on disk and /uploads endpoint serves it cleanly
    const storedName = uploadedImageUrl.replace('/uploads/', '');
    assert.equal(fs.existsSync(path.join(uploadDir, storedName)), true);

    const imgFetch = await invokeApp(app, uploadedImageUrl);
    assert.equal(imgFetch.status, 200);
    assert.equal(imgFetch.headers['x-content-type-options'], 'nosniff');

    // Reject non-image spoofed payload
    const badForm = new FormData();
    badForm.append(
      'photos',
      new Blob([Buffer.from('not a real image binary')], { type: 'text/plain' }),
      'malware.exe'
    );
    const badUpload = await invokeApp(app, '/api/uploads', {
      method: 'POST',
      headers: { Authorization: `Bearer ${userAToken}` },
      body: badForm,
    });
    assert.equal(badUpload.status, 415);
  });

  await t.test('Lost & Found Items: create, read, privacy protection, update, delete, authz', async () => {
    const unauthPost = await invokeApp(app, '/api/lost-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemName: 'Test' }),
    });
    assert.equal(unauthPost.status, 401);

    const createLost = await invokeApp(app, '/api/lost-items', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        itemName: 'Matte Black Mirrorless Camera',
        category: 'Electronics & Optics',
        brand: 'Sony',
        description: 'Matte black mirrorless camera with 35mm lens and braided wrist strap.',
        date: '2026-12-09',
        time: '10:00',
        location: 'Terminal 2 — Gate C4',
        latitude: 37.615,
        longitude: -122.39,
        characteristics: 'Serial ending in 7741, small scuff on baseplate, Peak Design anchor',
        distinctiveAttributes: 'Matte black body, 35mm lens, braided strap',
        photos: [uploadedImageUrl],
      }),
    });
    assert.equal(createLost.status, 201);
    const lostBody = createLost.json<{ item: { id: string; characteristics: string } }>();
    lostItemId = lostBody.item.id;
    assert.ok(lostItemId.startsWith('REP-L-'));
    assert.equal(lostBody.item.characteristics.includes('7741'), true);

    // User B MUST NOT see User A's private characteristics
    const publicGet = await invokeApp(app, `/api/lost-items/${lostItemId}`, {
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    assert.equal(publicGet.status, 200);
    const publicLost = publicGet.json<{ item: { characteristics?: string; isOwner: boolean } }>();
    assert.equal(publicLost.item.characteristics, undefined);
    assert.equal(publicLost.item.isOwner, false);

    // User B cannot PUT or DELETE User A's lost item
    const forbiddenPut = await invokeApp(app, `/api/lost-items/${lostItemId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userBToken}`,
      },
      body: JSON.stringify({ itemName: 'Hijacked' }),
    });
    assert.equal(forbiddenPut.status, 403);

    const forbiddenDel = await invokeApp(app, `/api/lost-items/${lostItemId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    assert.equal(forbiddenDel.status, 403);

    // User A updates lost item
    const validPut = await invokeApp(app, `/api/lost-items/${lostItemId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ brand: 'Sony Alpha' }),
    });
    assert.equal(validPut.status, 200);
    assert.equal(validPut.json<{ item: { brand: string } }>().item.brand, 'Sony Alpha');

    // User B submits matching found item
    const createFound = await invokeApp(app, '/api/found-items', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userBToken}`,
      },
      body: JSON.stringify({
        itemName: 'Sony Mirrorless Camera',
        category: 'Electronics & Optics',
        brand: 'Sony Alpha',
        description: 'Found matte black mirrorless camera with 35mm prime lens and braided wrist strap.',
        date: '2026-12-09',
        time: '10:25',
        location: 'Terminal 2 — Security Desk',
        latitude: 37.6156,
        longitude: -122.3895,
        custodyStatus: 'Turned in to Security Concierge Desk',
        hiddenIdentifyingNotes: 'Baseplate scuff, Peak Design anchor, serial 7741',
        distinctiveAttributes: 'Matte black, 35mm lens, braided strap',
        photos: [uploadedImageUrl],
      }),
    });
    assert.equal(createFound.status, 201);
    const foundBody = createFound.json<{
      item: { id: string };
      discovery: { matches: Array<{ id: string }> };
    }>();
    foundItemId = foundBody.item.id;
    assert.ok(foundItemId.startsWith('REP-F-'));
    assert.ok(foundBody.discovery.matches.length >= 1);

    const listLost = await invokeApp(app, '/api/lost-items');
    assert.equal(listLost.status, 200);
    assert.ok(
      listLost.json<{ items: Array<{ id: string }> }>().items.some((i) => i.id === lostItemId)
    );

    const listFound = await invokeApp(app, '/api/found-items');
    assert.equal(listFound.status, 200);
    assert.ok(
      listFound.json<{ items: Array<{ id: string }> }>().items.some((i) => i.id === foundItemId)
    );

    const getFound = await invokeApp(app, `/api/found-items/${foundItemId}`);
    assert.equal(getFound.status, 200);
    assert.equal(
      getFound.json<{ item: { hiddenIdentifyingNotes?: string } }>().item.hiddenIdentifyingNotes,
      undefined
    );
  });

  await t.test('AI Matching Engine: discover, list, get details, transparent deterministic scoring', async () => {
    const discoverRes = await invokeApp(app, '/api/matches/discover', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ lostItemId, foundItemId }),
    });
    assert.equal(discoverRes.status, 200);
    const discData = discoverRes.json<{
      engineMode: string;
      isAiConfirmed: boolean;
      matches: Array<{
        id: string;
        isAiConfirmed: boolean;
        confidenceNum: number;
        explanation: string;
      }>;
    }>();
    assert.equal(discData.engineMode, 'deterministic_baseline');
    assert.equal(discData.isAiConfirmed, false);
    assert.equal(discData.matches.length, 1);

    matchId = discData.matches[0].id;
    assert.equal(discData.matches[0].isAiConfirmed, false);
    assert.ok(discData.matches[0].confidenceNum >= 75);
    assert.ok(discData.matches[0].explanation.includes('Deterministic baseline'));

    const allMatches = await invokeApp(app, '/api/matches');
    assert.equal(allMatches.status, 200);
    assert.ok(
      allMatches.json<{ matches: Array<{ id: string }> }>().matches.some((m) => m.id === matchId)
    );

    const singleMatch = await invokeApp(app, `/api/matches/${matchId}`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(singleMatch.status, 200);
    const singleData = singleMatch.json<{ match: { id: string; handoffCode: string } }>();
    assert.equal(singleData.match.id, matchId);
    assert.equal(singleData.match.handoffCode, 'LOCKED-PENDING-VERIFICATION');

    const mismatchEval = evaluateDeterministicMatch(
      {
        id: 'L1',
        userId: 'U1',
        itemName: 'Gold Wedding Ring',
        category: 'Watches & Jewelry',
        brand: 'Tiffany',
        description: 'Plain 18k gold band ring',
        dateLost: '2026-12-09',
        timeLost: '15:00',
        location: 'North Garage',
        latitude: null,
        longitude: null,
        privateCharacteristics: 'Engraved A&B',
        distinctiveAttributes: 'Gold band',
        photos: [],
      },
      {
        id: 'F1',
        userId: 'U2',
        itemName: 'Blue Hiking Backpack',
        category: 'Eyewear & Bags',
        brand: 'Osprey',
        description: 'Large blue nylon backpack with rain cover',
        dateFound: '2026-12-08',
        timeFound: '09:00',
        location: 'South Train Platform',
        latitude: null,
        longitude: null,
        custodyStatus: 'Desk',
        hiddenIdentifyingNotes: 'Water bottle inside',
        distinctiveAttributes: 'Blue nylon',
        photos: [],
      }
    );
    assert.ok(mismatchEval.overallConfidence < 45);
    assert.equal(mismatchEval.isAiConfirmed, false);
  });

  await t.test('Verification & Recovery: private verification, no answer leaks, handoff lifecycle', async () => {
    const createVerif = await invokeApp(app, '/api/verifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ matchId }),
    });
    assert.equal(createVerif.status, 201);
    const verifData = createVerif.json<{ verification: { id: string; prompts: string[] } }>();
    verificationId = verifData.verification.id;
    assert.equal(verifData.verification.prompts.length, 4);

    // User B cannot view User A's private verification
    const forbiddenVerif = await invokeApp(app, `/api/verifications/${verificationId}`, {
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    assert.equal(forbiddenVerif.status, 403);

    // Reject weak/wrong answers
    const weakSubmit = await invokeApp(app, `/api/verifications/${verificationId}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        answers: { q1: 'no idea', q2: 'none', q3: 'nothing', q4: 'lost it' },
      }),
    });
    assert.equal(weakSubmit.status, 200);
    const weakBody = weakSubmit.json<{ verification: { verified: boolean; score: number } }>();
    assert.equal(weakBody.verification.verified, false);
    assert.ok(weakBody.verification.score < 70);

    // Submit corroborating ownership evidence
    const strongSubmit = await invokeApp(app, `/api/verifications/${verificationId}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        answers: {
          q1: 'Matte black Sony Alpha body with 35mm lens and Peak Design anchor',
          q2: 'Small scuff on the bottom baseplate near tripod mount',
          q3: 'Braided wrist strap attached to right lug',
          q4: 'Serial ending in 7741 on bottom label',
        },
      }),
    });
    assert.equal(strongSubmit.status, 200);
    const strongBody = strongSubmit.json<{
      verification: { verified: boolean; score: number };
      handoffCode: string;
    }>();
    assert.equal(strongBody.verification.verified, true);
    assert.ok(strongBody.verification.score >= 70);
    assert.ok(strongBody.handoffCode.startsWith('FND-'));
    handoffCode = strongBody.handoffCode;

    // GET /api/verifications/:id never exposes raw answers
    const getVerif = await invokeApp(app, `/api/verifications/${verificationId}`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(getVerif.status, 200);
    const getVerifBody = getVerif.json<{ verification: Record<string, unknown> }>();
    assert.equal('answers' in getVerifBody.verification, false);
    assert.equal('answers_json' in getVerifBody.verification, false);

    // Recovery endpoints
    const createRec = await invokeApp(app, '/api/recoveries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ matchId }),
    });
    assert.equal(createRec.status, 200);
    recoveryId = createRec.json<{ recovery: { id: string } }>().recovery.id;

    const listRec = await invokeApp(app, '/api/recoveries', {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(listRec.status, 200);
    assert.equal(listRec.json<{ recoveries: unknown[] }>().recoveries.length, 1);

    const badHandoff = await invokeApp(app, `/api/recoveries/${recoveryId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ status: 'RECOVERED', handoffCode: 'FND-000-000' }),
    });
    assert.equal(badHandoff.status, 400);

    const okHandoff = await invokeApp(app, `/api/recoveries/${recoveryId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ status: 'RECOVERED', handoffCode }),
    });
    assert.equal(okHandoff.status, 200);
    assert.equal(okHandoff.json<{ recovery: { status: string } }>().recovery.status, 'RECOVERED');
  });

  await t.test('Dashboard, Notifications & SQLite Persistence', async () => {
    const dashRes = await invokeApp(app, '/api/dashboard', {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(dashRes.status, 200);
    const dash = dashRes.json<{
      stats: { lostCount: number; recoveryCount: number };
      dashboardItems: Array<{ category: string }>;
    }>();
    assert.equal(dash.stats.lostCount, 1);
    assert.equal(dash.stats.recoveryCount, 1);
    assert.ok(dash.dashboardItems.some((d) => d.category === 'RECOVERY HISTORY'));

    const notifRes = await invokeApp(app, '/api/notifications', {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(notifRes.status, 200);
    const notifs = notifRes.json<{ notifications: Array<{ id: string }> }>();
    assert.ok(notifs.notifications.length >= 2);
    notificationId = notifs.notifications[0].id;

    const markRead = await invokeApp(app, `/api/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(markRead.status, 200);
    assert.equal(markRead.json<{ unread: boolean }>().unread, false);

    // Delete disposable lost item works for owner
    const tempCreate = await invokeApp(app, '/api/lost-items', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        itemName: 'Disposable Umbrella',
        category: 'Eyewear & Accessories',
        description: 'Black folding umbrella left near cafe.',
        date: '2026-12-09',
        time: '12:00',
        location: 'Concourse Cafe',
        characteristics: 'Wood handle',
      }),
    });
    assert.equal(tempCreate.status, 201);
    const tempId = tempCreate.json<{ item: { id: string } }>().item.id;

    const delRes = await invokeApp(app, `/api/lost-items/${tempId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(delRes.status, 200);

    // Reopen SQLite database from disk to verify persistence
    const reopened = createBackendApp({ dbPath, uploadDir, geminiApiKey: null });
    const persistedLost = reopened.db
      .prepare('SELECT id, status FROM lost_items WHERE id = ?')
      .get(lostItemId) as { id: string; status: string } | undefined;
    assert.equal(persistedLost?.status, 'RECOVERED');
    reopened.db.close();
  });
});
