import type { DatabaseSync } from 'node:sqlite';
import type { AppConfig } from '../config.ts';
import { generateHandoffCode, generateId } from '../utils/crypto.ts';
import {
  evaluateMatch,
  type MatchableFoundItem,
  type MatchableLostItem,
  type MatchSignal,
} from './matchingEngine.ts';

export interface LostItemRow {
  id: string;
  user_id: string;
  item_name: string;
  category: string;
  brand: string;
  description: string;
  date_lost: string;
  time_lost: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  private_characteristics: string;
  distinctive_attributes: string;
  contact_pref: string;
  status: string;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

export interface FoundItemRow {
  id: string;
  user_id: string;
  item_name: string;
  category: string;
  brand: string;
  description: string;
  date_found: string;
  time_found: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  custody_status: string;
  hidden_identifying_notes: string;
  distinctive_attributes: string;
  contact_pref: string;
  status: string;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

export interface MatchRow {
  id: string;
  investigation_id: string | null;
  lost_item_id: string;
  found_item_id: string;
  overall_confidence: number;
  visual_similarity: number;
  description_similarity: number;
  location_proximity_score: number;
  temporal_compatibility_score: number;
  proximity_summary: string;
  time_compat_summary: string;
  spatial_vector: string;
  temporal_delta: string;
  signals_json: string;
  explanation: string;
  engine_mode: 'gemini' | 'deterministic_baseline';
  is_ai_confirmed: number;
  status: 'PENDING' | 'VERIFIED' | 'RECOVERED' | 'DISMISSED';
  is_demo: number;
  created_at: string;
  updated_at: string;
}

export function getItemPhotos(
  db: DatabaseSync,
  itemType: 'lost' | 'found',
  itemId: string
): string[] {
  const col = itemType === 'lost' ? 'lost_item_id' : 'found_item_id';
  const rows = db
    .prepare(
      `SELECT url FROM item_images WHERE ${col} = ? ORDER BY is_primary DESC, created_at ASC`
    )
    .all(itemId) as Array<{ url: string }>;
  return rows.map((r) => r.url);
}

export function toLostItemView(
  db: DatabaseSync,
  row: LostItemRow,
  viewerUserId?: string
) {
  const isOwner = Boolean(viewerUserId && viewerUserId === row.user_id);
  const photos = getItemPhotos(db, 'lost', row.id);
  return {
    id: row.id,
    type: 'lost' as const,
    userId: isOwner ? row.user_id : undefined,
    isOwner,
    itemName: row.item_name,
    category: row.category,
    brand: row.brand,
    description: row.description,
    date: row.date_lost,
    time: row.time_lost,
    location: row.location,
    latitude: row.latitude,
    longitude: row.longitude,
    characteristics: isOwner ? row.private_characteristics : undefined,
    distinctiveAttributes: row.distinctive_attributes,
    contactPref: isOwner ? row.contact_pref : 'Encrypted In-App Relay',
    status: row.status,
    photos,
    isDemo: row.is_demo === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toFoundItemView(
  db: DatabaseSync,
  row: FoundItemRow,
  viewerUserId?: string
) {
  const isOwner = Boolean(viewerUserId && viewerUserId === row.user_id);
  const photos = getItemPhotos(db, 'found', row.id);
  return {
    id: row.id,
    type: 'found' as const,
    userId: isOwner ? row.user_id : undefined,
    isOwner,
    itemName: row.item_name,
    category: row.category,
    brand: row.brand,
    description: row.description,
    date: row.date_found,
    time: row.time_found,
    location: row.location,
    latitude: row.latitude,
    longitude: row.longitude,
    custodyStatus: row.custody_status,
    distinctiveAttributes: row.distinctive_attributes,
    contactPref: isOwner ? row.contact_pref : 'Encrypted In-App Relay',
    status: row.status,
    photos,
    isDemo: row.is_demo === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toMatchView(
  db: DatabaseSync,
  row: MatchRow,
  rankIndex: number,
  viewerUserId?: string
) {
  const lost = db
    .prepare('SELECT * FROM lost_items WHERE id = ?')
    .get(row.lost_item_id) as LostItemRow | undefined;
  const found = db
    .prepare('SELECT * FROM found_items WHERE id = ?')
    .get(row.found_item_id) as FoundItemRow | undefined;

  const lostPhotos = lost ? getItemPhotos(db, 'lost', lost.id) : [];
  const foundPhotos = found ? getItemPhotos(db, 'found', found.id) : [];

  let verification:
    | {
        id: string;
        status: string;
        score: number | null;
        verified: number;
        feedback: string;
      }
    | undefined;

  if (viewerUserId) {
    verification = db
      .prepare(
        'SELECT id, status, score, verified, feedback FROM ownership_verifications WHERE match_id = ? AND claimant_user_id = ? ORDER BY updated_at DESC LIMIT 1'
      )
      .get(row.id, viewerUserId) as typeof verification;
  }

  const recovery = db
    .prepare(
      'SELECT id, handoff_code, pickup_point, status, claimant_user_id, finder_user_id, confirmed_at FROM recovery_requests WHERE match_id = ? ORDER BY updated_at DESC LIMIT 1'
    )
    .get(row.id) as
    | {
        id: string;
        handoff_code: string;
        pickup_point: string;
        status: string;
        claimant_user_id: string;
        finder_user_id: string;
        confirmed_at: string | null;
      }
    | undefined;

  const isParticipant = Boolean(
    viewerUserId &&
      ((lost && lost.user_id === viewerUserId) ||
        (found && found.user_id === viewerUserId) ||
        (recovery &&
          (recovery.claimant_user_id === viewerUserId ||
            recovery.finder_user_id === viewerUserId)))
  );

  const signals = JSON.parse(row.signals_json) as MatchSignal[];
  const isAiConfirmed = row.is_ai_confirmed === 1;
  const isDemo = row.is_demo === 1;

  const rankLabel = isDemo
    ? `#${rankIndex + 1} DEMO CORRELATION`
    : isAiConfirmed
    ? `#${rankIndex + 1} AI CORRELATION`
    : `#${rankIndex + 1} BASELINE CORRELATION`;

  return {
    id: row.id,
    rank: rankLabel,
    title: lost?.item_name || found?.item_name || 'Matched Item',
    confidence: `${row.overall_confidence.toFixed(1)}%`,
    confidenceNum: row.overall_confidence,
    visualSim: `${Math.round(row.visual_similarity)}%`,
    descSim: `${Math.round(row.description_similarity)}%`,
    proximity: row.proximity_summary,
    timeCompat: row.time_compat_summary,
    spatialVector: row.spatial_vector,
    temporalDelta: row.temporal_delta,
    lostImg: lostPhotos[0] || foundPhotos[0] || '',
    foundImg: foundPhotos[0] || lostPhotos[0] || '',
    lostCaseCode: lost?.id || row.lost_item_id,
    foundCaseCode: found?.id || row.found_item_id,
    lostSummary: lost
      ? `${lost.description} Reported near ${lost.location} at ${lost.time_lost} UTC.`
      : '',
    foundSummary: found
      ? `${found.description} Logged at ${found.location}. ${found.custody_status}.`
      : '',
    signals,
    explanation: row.explanation,
    engineMode: row.engine_mode,
    aiGenerated: isAiConfirmed,
    isAiConfirmed,
    isDemo,
    verificationStatus:
      row.status === 'RECOVERED'
        ? ('RECOVERED' as const)
        : row.status === 'VERIFIED'
        ? ('VERIFIED' as const)
        : ('PENDING' as const),
    verificationId: verification?.id,
    verificationScore: verification?.score ?? undefined,
    verificationFeedback: verification?.feedback || undefined,
    recoveryId: recovery?.id,
    recoveryStatus: recovery?.status,
    // Only expose handoff code to verified participant
    handoffCode:
      recovery && isParticipant && (row.status === 'VERIFIED' || row.status === 'RECOVERED')
        ? recovery.handoff_code
        : isDemo
        ? 'DEMO-VERIFY-FIRST'
        : 'LOCKED-PENDING-VERIFICATION',
    pickupPoint: found
      ? `${found.location} (${found.custody_status})`
      : recovery?.pickup_point || 'Security Concierge Desk',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createNotification(
  db: DatabaseSync,
  params: {
    userId: string;
    type:
      | 'MATCH ALERT'
      | 'VERIFICATION REQUEST'
      | 'INVESTIGATION UPDATE'
      | 'RECOVERY UPDATE';
    title: string;
    detail: string;
    targetRoute: string;
    matchId?: string | null;
    cta: string;
  }
) {
  const id = generateId('NTF');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, detail, target_route, match_id, cta, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    id,
    params.userId,
    params.type,
    params.title,
    params.detail,
    params.targetRoute,
    params.matchId ?? null,
    params.cta,
    now
  );
  return id;
}

export async function runMatchDiscovery(
  db: DatabaseSync,
  config: AppConfig,
  params: {
    userId: string;
    lostItemId?: string;
    foundItemId?: string;
    triggerType: 'lost_report' | 'found_report' | 'manual_rescan';
    minConfidence?: number;
  }
) {
  const minConf = params.minConfidence ?? 45;

  const lostRows = params.lostItemId
    ? (db.prepare('SELECT * FROM lost_items WHERE id = ?').all(params.lostItemId) as unknown as LostItemRow[])
    : (db.prepare("SELECT * FROM lost_items WHERE status != 'CLOSED' ORDER BY created_at DESC LIMIT 15").all() as unknown as LostItemRow[]);

  const foundRows = params.foundItemId
    ? (db.prepare('SELECT * FROM found_items WHERE id = ?').all(params.foundItemId) as unknown as FoundItemRow[])
    : (db.prepare("SELECT * FROM found_items WHERE status != 'CLOSED' ORDER BY created_at DESC LIMIT 15").all() as unknown as FoundItemRow[]);

  const investigationId = generateId('INV');
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO investigations (id, user_id, lost_item_id, found_item_id, trigger_type, engine_mode, status, summary, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'SCANNING', '', ?, ?)`
  ).run(
    investigationId,
    params.userId,
    params.lostItemId ?? null,
    params.foundItemId ?? null,
    params.triggerType,
    config.geminiApiKey ? 'gemini' : 'deterministic_baseline',
    now,
    now
  );

  const discoveredMatchIds: string[] = [];
  let usedEngineMode: 'gemini' | 'deterministic_baseline' = 'deterministic_baseline';

  // Build candidate pairs
  const pairs: Array<{ lost: LostItemRow; found: FoundItemRow }> = [];
  for (const lost of lostRows) {
    for (const found of foundRows) {
      // Avoid cross-matching a user's own lost & found report against each other if same demo placeholder? No, allow matching across users or same user for testing, just evaluate all pairs!
      pairs.push({ lost, found });
    }
  }

  for (const { lost, found } of pairs.slice(0, 12)) {
    const lostInput: MatchableLostItem = {
      id: lost.id,
      userId: lost.user_id,
      itemName: lost.item_name,
      category: lost.category,
      brand: lost.brand,
      description: lost.description,
      dateLost: lost.date_lost,
      timeLost: lost.time_lost,
      location: lost.location,
      latitude: lost.latitude,
      longitude: lost.longitude,
      privateCharacteristics: lost.private_characteristics,
      distinctiveAttributes: lost.distinctive_attributes,
      photos: getItemPhotos(db, 'lost', lost.id),
    };

    const foundInput: MatchableFoundItem = {
      id: found.id,
      userId: found.user_id,
      itemName: found.item_name,
      category: found.category,
      brand: found.brand,
      description: found.description,
      dateFound: found.date_found,
      timeFound: found.time_found,
      location: found.location,
      latitude: found.latitude,
      longitude: found.longitude,
      custodyStatus: found.custody_status,
      hiddenIdentifyingNotes: found.hidden_identifying_notes,
      distinctiveAttributes: found.distinctive_attributes,
      photos: getItemPhotos(db, 'found', found.id),
    };

    const evaluation = await evaluateMatch(lostInput, foundInput, config);
    if (evaluation.engineMode === 'gemini') {
      usedEngineMode = 'gemini';
    }

    if (evaluation.overallConfidence < minConf) {
      continue;
    }

    const existing = db
      .prepare('SELECT id, status FROM matches WHERE lost_item_id = ? AND found_item_id = ?')
      .get(lost.id, found.id) as { id: string; status: string } | undefined;

    const ts = new Date().toISOString();
    const isDemoPair = lost.is_demo === 1 && found.is_demo === 1 ? 1 : 0;

    let matchId: string;
    if (existing) {
      matchId = existing.id;
      db.prepare(
        `UPDATE matches
         SET investigation_id = ?,
             overall_confidence = ?,
             visual_similarity = ?,
             description_similarity = ?,
             location_proximity_score = ?,
             temporal_compatibility_score = ?,
             proximity_summary = ?,
             time_compat_summary = ?,
             spatial_vector = ?,
             temporal_delta = ?,
             signals_json = ?,
             explanation = ?,
             engine_mode = ?,
             is_ai_confirmed = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(
        investigationId,
        evaluation.overallConfidence,
        evaluation.visualSimilarity,
        evaluation.descriptionSimilarity,
        evaluation.locationProximityScore,
        evaluation.temporalCompatibilityScore,
        evaluation.proximitySummary,
        evaluation.timeCompatSummary,
        evaluation.spatialVector,
        evaluation.temporalDelta,
        JSON.stringify(evaluation.signals),
        evaluation.explanation,
        evaluation.engineMode,
        evaluation.isAiConfirmed ? 1 : 0,
        ts,
        matchId
      );
    } else {
      matchId = generateId('MCH');
      db.prepare(
        `INSERT INTO matches (
          id, investigation_id, lost_item_id, found_item_id,
          overall_confidence, visual_similarity, description_similarity,
          location_proximity_score, temporal_compatibility_score,
          proximity_summary, time_compat_summary, spatial_vector, temporal_delta,
          signals_json, explanation, engine_mode, is_ai_confirmed, status, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)`
      ).run(
        matchId,
        investigationId,
        lost.id,
        found.id,
        evaluation.overallConfidence,
        evaluation.visualSimilarity,
        evaluation.descriptionSimilarity,
        evaluation.locationProximityScore,
        evaluation.temporalCompatibilityScore,
        evaluation.proximitySummary,
        evaluation.timeCompatSummary,
        evaluation.spatialVector,
        evaluation.temporalDelta,
        JSON.stringify(evaluation.signals),
        evaluation.explanation,
        evaluation.engineMode,
        evaluation.isAiConfirmed ? 1 : 0,
        isDemoPair,
        ts,
        ts
      );

      if (evaluation.overallConfidence >= 65) {
        if (lost.status === 'OPEN') {
          db.prepare("UPDATE lost_items SET status = 'MATCHED', updated_at = ? WHERE id = ?").run(
            ts,
            lost.id
          );
        }
        if (found.status === 'OPEN') {
          db.prepare("UPDATE found_items SET status = 'MATCHED', updated_at = ? WHERE id = ?").run(
            ts,
            found.id
          );
        }

        createNotification(db, {
          userId: lost.user_id,
          type: 'MATCH ALERT',
          title: `${evaluation.overallConfidence.toFixed(1)}% Potential Match Found — ${lost.item_name}`,
          detail: `${
            evaluation.isAiConfirmed ? 'AI Detective' : 'Deterministic Baseline'
          } correlated ${lost.item_name} with ${found.location} (${evaluation.proximitySummary}).`,
          targetRoute: 'match-details',
          matchId,
          cta: 'VIEW MATCH DETAILS',
        });

        if (found.user_id !== lost.user_id) {
          createNotification(db, {
            userId: found.user_id,
            type: 'MATCH ALERT',
            title: `${evaluation.overallConfidence.toFixed(1)}% Claimant Match — ${found.item_name}`,
            detail: `A lost item report matched your found log at ${found.location}.`,
            targetRoute: 'match-details',
            matchId,
            cta: 'VIEW MATCH DETAILS',
          });
        }
      }
    }

    discoveredMatchIds.push(matchId);
  }

  const finishedAt = new Date().toISOString();
  db.prepare(
    `UPDATE investigations
     SET engine_mode = ?, status = 'COMPLETED', summary = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    usedEngineMode,
    `Evaluated ${pairs.length} candidate pair(s); surfaced ${discoveredMatchIds.length} match(es) >= ${minConf}%.`,
    finishedAt,
    investigationId
  );

  const matchRows = discoveredMatchIds.length
    ? (db
        .prepare(
          `SELECT * FROM matches WHERE id IN (${discoveredMatchIds
            .map(() => '?')
            .join(',')}) ORDER BY overall_confidence DESC`
        )
        .all(...discoveredMatchIds) as unknown as MatchRow[])
    : [];

  return {
    investigationId,
    engineMode: usedEngineMode,
    isAiConfirmed: usedEngineMode === 'gemini',
    matches: matchRows.map((m, idx) => toMatchView(db, m, idx, params.userId)),
  };
}

export function ensureRecoveryForVerifiedMatch(
  db: DatabaseSync,
  params: {
    matchId: string;
    verificationId: string;
    claimantUserId: string;
  }
) {
  const existing = db
    .prepare('SELECT * FROM recovery_requests WHERE match_id = ? AND claimant_user_id = ?')
    .get(params.matchId, params.claimantUserId) as
    | {
        id: string;
        handoff_code: string;
        pickup_point: string;
        status: string;
      }
    | undefined;
  if (existing) {
    return existing;
  }

  const match = db
    .prepare('SELECT * FROM matches WHERE id = ?')
    .get(params.matchId) as MatchRow | undefined;
  if (!match) return null;

  const found = db
    .prepare('SELECT * FROM found_items WHERE id = ?')
    .get(match.found_item_id) as FoundItemRow | undefined;
  if (!found) return null;

  const id = generateId('RCV');
  const handoffCode = generateHandoffCode();
  const pickupPoint = `${found.location} (${found.custody_status})`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO recovery_requests (
      id, match_id, verification_id, claimant_user_id, finder_user_id,
      handoff_code, pickup_point, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'READY_FOR_PICKUP', ?, ?)`
  ).run(
    id,
    params.matchId,
    params.verificationId,
    params.claimantUserId,
    found.user_id,
    handoffCode,
    pickupPoint,
    now,
    now
  );

  return {
    id,
    handoff_code: handoffCode,
    pickup_point: pickupPoint,
    status: 'READY_FOR_PICKUP',
  };
}
