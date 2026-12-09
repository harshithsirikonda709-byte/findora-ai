import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import type { AppConfig } from '../config.ts';
import { isSafeStoredFilename } from './uploadService.ts';

export interface MatchableLostItem {
  id: string;
  userId: string;
  itemName: string;
  category: string;
  brand: string;
  description: string;
  dateLost: string;
  timeLost: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  privateCharacteristics: string;
  distinctiveAttributes: string;
  photos: string[];
}

export interface MatchableFoundItem {
  id: string;
  userId: string;
  itemName: string;
  category: string;
  brand: string;
  description: string;
  dateFound: string;
  timeFound: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  custodyStatus: string;
  hiddenIdentifyingNotes: string;
  distinctiveAttributes: string;
  photos: string[];
}

export interface MatchSignal {
  label: string;
  value: number;
  note: string;
}

export interface MatchEvaluation {
  lostItemId: string;
  foundItemId: string;
  overallConfidence: number;
  visualSimilarity: number;
  descriptionSimilarity: number;
  locationProximityScore: number;
  temporalCompatibilityScore: number;
  proximitySummary: string;
  timeCompatSummary: string;
  spatialVector: string;
  temporalDelta: string;
  signals: MatchSignal[];
  explanation: string;
  engineMode: 'gemini' | 'deterministic_baseline';
  isAiConfirmed: boolean;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'with',
  'near',
  'from',
  'for',
  'was',
  'were',
  'that',
  'this',
  'have',
  'has',
  'item',
  'lost',
  'found',
  'last',
  'seen',
  'desk',
  'turn',
  'turned',
  'into',
  'area',
  'zone',
]);

const VISUAL_KEYWORDS = new Set([
  'black',
  'silver',
  'white',
  'navy',
  'blue',
  'red',
  'gold',
  'brass',
  'steel',
  'stainless',
  'brushed',
  'matte',
  'leather',
  'leatherette',
  'titanium',
  'aluminum',
  'aluminium',
  'chrome',
  'dial',
  'strap',
  'clasp',
  'lens',
  'hinge',
  'hinges',
  'over-ear',
  'compact',
  'tag',
  'fob',
  'chronograph',
  'watch',
  'camera',
  'headphones',
  'glasses',
  'eyewear',
  'case',
  'scratch',
  'scratches',
  'engraved',
]);

const CATEGORY_GROUPS: Record<string, string> = {
  'electronics & optics': 'electronics',
  'electronics & audio': 'electronics',
  'electronics': 'electronics',
  'watches & jewelry': 'personal_accessories',
  'eyewear & accessories': 'personal_accessories',
  'eyewear & bags': 'personal_accessories',
  'keys & access fobs': 'keys_wallets',
  'keys & wallets': 'keys_wallets',
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function overlapRatio(tokensA: string[], tokensB: string[]): number {
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  return intersection / Math.min(setA.size, setB.size);
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function scoreCategory(catA: string, catB: string): { score: number; note: string } {
  const a = catA.trim().toLowerCase();
  const b = catB.trim().toLowerCase();
  if (a === b) {
    return { score: 100, note: `Exact category match (${catA})` };
  }
  const gA = CATEGORY_GROUPS[a];
  const gB = CATEGORY_GROUPS[b];
  if (gA && gB && gA === gB) {
    return { score: 78, note: `Related category group (${catA} <-> ${catB})` };
  }
  const tokensA = tokenize(a);
  const tokensB = tokenize(b);
  if (overlapRatio(tokensA, tokensB) > 0) {
    return { score: 65, note: `Partial category overlap (${catA} <-> ${catB})` };
  }
  return { score: 18, note: `Category mismatch (${catA} vs ${catB})` };
}

function scoreLocation(
  lost: MatchableLostItem,
  found: MatchableFoundItem
): { score: number; proximitySummary: string; spatialVector: string; note: string } {
  if (
    lost.latitude !== null &&
    lost.longitude !== null &&
    found.latitude !== null &&
    found.longitude !== null
  ) {
    const meters = Math.round(
      haversineMeters(lost.latitude, lost.longitude, found.latitude, found.longitude)
    );
    const score =
      meters <= 100
        ? 98
        : meters <= 300
        ? 92
        : meters <= 1000
        ? 82
        : meters <= 5000
        ? 64
        : 32;
    const distLabel = meters < 1000 ? `${meters}m` : `${(meters / 1000).toFixed(1)}km`;
    return {
      score,
      proximitySummary: `${distLabel} (${lost.location} <-> ${found.location})`,
      spatialVector: `${distLabel} geodesic distance between ${lost.location} and ${found.location}`,
      note: `GPS coordinate delta ${distLabel} between reported loss and found locations`,
    };
  }

  const locA = tokenize(lost.location);
  const locB = tokenize(found.location);
  const overlap = overlapRatio(locA, locB);
  const jaccard = jaccardSimilarity(locA, locB);

  // Adjacent known transit hubs heuristic
  const combined = `${lost.location} ${found.location}`.toLowerCase();
  const sameTransitCampus =
    (combined.includes('terminal') && combined.includes('atrium')) ||
    (combined.includes('metro') && combined.includes('concourse')) ||
    (combined.includes('library') && combined.includes('quiet'));

  let score = Math.round(35 + overlap * 45 + jaccard * 20);
  if (sameTransitCampus && score < 84) {
    score = 84;
  }
  score = Math.max(20, Math.min(98, score));

  return {
    score,
    proximitySummary: `${lost.location} <-> ${found.location}`,
    spatialVector: `Zone correlation from ${lost.location} to ${found.location}`,
    note:
      overlap > 0.5
        ? `Strong location overlap (${lost.location} / ${found.location})`
        : sameTransitCampus
        ? `Adjacent campus/transit corridor (${lost.location} <-> ${found.location})`
        : `Estimated zone distance between ${lost.location} and ${found.location}`,
  };
}

function parseUtcTimestamp(dateStr: string, timeStr: string): number | null {
  const cleanTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  const iso = `${dateStr}T${cleanTime}Z`;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) ? ts : null;
}

function scoreTemporal(
  lost: MatchableLostItem,
  found: MatchableFoundItem
): { score: number; timeCompatSummary: string; temporalDelta: string; note: string } {
  const lostTs = parseUtcTimestamp(lost.dateLost, lost.timeLost);
  const foundTs = parseUtcTimestamp(found.dateFound, found.timeFound);

  if (lostTs === null || foundTs === null) {
    return {
      score: 55,
      timeCompatSummary: 'TIMESTAMP UNVERIFIED',
      temporalDelta: `${lost.dateLost} ${lost.timeLost} vs ${found.dateFound} ${found.timeFound}`,
      note: 'Unable to parse exact UTC delta; manual timestamp check advised',
    };
  }

  const diffMinutes = Math.round((foundTs - lostTs) / 60000);
  if (diffMinutes < -60) {
    const absHours = Math.abs(Math.round(diffMinutes / 60));
    return {
      score: 18,
      timeCompatSummary: `FOUND ${absHours}H BEFORE LOSS`,
      temporalDelta: `${diffMinutes} minutes (chronology conflict)`,
      note: `Found timestamp precedes reported loss by ${absHours}h`,
    };
  }
  if (diffMinutes <= 0) {
    return {
      score: 86,
      timeCompatSummary: 'NEAR-SIMULTANEOUS WINDOW',
      temporalDelta: `${diffMinutes} minutes (within 1h estimation tolerance)`,
      note: 'Found log falls within approximate loss estimation window',
    };
  }
  if (diffMinutes <= 120) {
    return {
      score: 96,
      timeCompatSummary: `+${diffMinutes} MIN AFTER LOSS`,
      temporalDelta: `+${diffMinutes} minutes from reported loss`,
      note: `Found ${diffMinutes} minutes after reported loss window`,
    };
  }
  if (diffMinutes <= 1440) {
    const hrs = Math.round(diffMinutes / 60);
    return {
      score: 88,
      timeCompatSummary: `+${hrs} HR AFTER LOSS`,
      temporalDelta: `+${hrs} hours from reported loss`,
      note: `Found ${hrs} hours after reported loss on same 24h cycle`,
    };
  }
  const days = Math.round(diffMinutes / 1440);
  const score = days <= 7 ? 74 : days <= 30 ? 55 : 35;
  return {
    score,
    timeCompatSummary: `+${days} DAY(S) AFTER LOSS`,
    temporalDelta: `+${days} day(s) after reported loss`,
    note: `Found ${days} day(s) after reported loss`,
  };
}

export function evaluateDeterministicMatch(
  lost: MatchableLostItem,
  found: MatchableFoundItem,
  fallbackReason?: string
): MatchEvaluation {
  const cat = scoreCategory(lost.category, found.category);

  const lostDescTokens = tokenize(`${lost.itemName} ${lost.description}`);
  const foundDescTokens = tokenize(`${found.itemName} ${found.description}`);
  const descOverlap = overlapRatio(lostDescTokens, foundDescTokens);
  const descJaccard = jaccardSimilarity(lostDescTokens, foundDescTokens);
  const nameOverlap = overlapRatio(tokenize(lost.itemName), tokenize(found.itemName));

  const descriptionSimilarity = Math.round(
    Math.max(15, Math.min(97, 15 + descOverlap * 45 + descJaccard * 20 + nameOverlap * 20))
  );

  // Visual characteristics based on structured visual terms & photo presence (NOT AI-vision confirmed)
  const lostVisualTokens = tokenize(
    `${lost.itemName} ${lost.description} ${lost.distinctiveAttributes}`
  ).filter((t) => VISUAL_KEYWORDS.has(t));
  const foundVisualTokens = tokenize(
    `${found.itemName} ${found.description} ${found.distinctiveAttributes}`
  ).filter((t) => VISUAL_KEYWORDS.has(t));
  const visualTokenOverlap = overlapRatio(lostVisualTokens, foundVisualTokens);
  const hasBothPhotos = lost.photos.length > 0 && found.photos.length > 0;
  const visualSimilarity = Math.round(
    Math.max(
      20,
      Math.min(93, 25 + visualTokenOverlap * 55 + (hasBothPhotos ? 8 : 0))
    )
  );

  // Brand and distinctive attributes
  const brandScore =
    lost.brand && found.brand
      ? lost.brand.toLowerCase() === found.brand.toLowerCase()
        ? 100
        : 25
      : 65;
  const attrTokensA = tokenize(
    `${lost.brand} ${lost.distinctiveAttributes} ${lost.privateCharacteristics}`
  );
  const attrTokensB = tokenize(
    `${found.brand} ${found.distinctiveAttributes} ${found.hiddenIdentifyingNotes}`
  );
  const attrOverlap = overlapRatio(attrTokensA, attrTokensB);
  const brandAndMarksScore = Math.round(
    Math.max(25, Math.min(96, brandScore * 0.45 + attrOverlap * 55))
  );

  const loc = scoreLocation(lost, found);
  const temp = scoreTemporal(lost, found);

  const weighted =
    cat.score * 0.18 +
    descriptionSimilarity * 0.25 +
    visualSimilarity * 0.17 +
    brandAndMarksScore * 0.14 +
    loc.score * 0.14 +
    temp.score * 0.12;

  const overallConfidence = Number(Math.max(12, Math.min(96.5, weighted)).toFixed(1));

  const sharedTerms = Array.from(
    new Set(lostDescTokens.filter((t) => foundDescTokens.includes(t)))
  ).slice(0, 6);

  const unverifiedPhotoNote = hasBothPhotos
    ? 'Deterministic attribute baseline only (image pixels unverified by AI vision).'
    : 'No dual photo set available; scored from visual descriptor tokens.';

  const signals: MatchSignal[] = [
    {
      label: 'VISUAL & FORM SIMILARITY (BASELINE)',
      value: visualSimilarity,
      note: `${unverifiedPhotoNote} Matched visual cues: ${
        lostVisualTokens.filter((t) => foundVisualTokens.includes(t)).join(', ') || 'category form factor'
      }.`,
    },
    {
      label: 'DESCRIPTION SIMILARITY',
      value: descriptionSimilarity,
      note: sharedTerms.length
        ? `Shared descriptor tokens: ${sharedTerms.join(', ')}`
        : `${cat.note}; low lexical overlap`,
    },
    {
      label: 'LOCATION PROXIMITY',
      value: loc.score,
      note: loc.note,
    },
    {
      label: 'DATE / TIME COMPATIBILITY',
      value: temp.score,
      note: temp.note,
    },
    {
      label: 'BRAND & DISTINCTIVE ATTRIBUTES',
      value: brandAndMarksScore,
      note:
        lost.brand && found.brand
          ? `Brand comparison: ${lost.brand} vs ${found.brand}`
          : 'Attribute & category baseline comparison',
    },
  ];

  const reasonPrefix = fallbackReason
    ? `Deterministic baseline matching engine used (${fallbackReason}). `
    : 'Deterministic baseline matching engine (Gemini API key unavailable). ';

  const explanation = `${reasonPrefix}Evaluated category (${cat.score}%), description overlap (${descriptionSimilarity}%), visual descriptors (${visualSimilarity}%, not AI-vision verified), brand/attributes (${brandAndMarksScore}%), location (${loc.score}%), and temporal order (${temp.score}%).`;

  return {
    lostItemId: lost.id,
    foundItemId: found.id,
    overallConfidence,
    visualSimilarity,
    descriptionSimilarity,
    locationProximityScore: loc.score,
    temporalCompatibilityScore: temp.score,
    proximitySummary: loc.proximitySummary,
    timeCompatSummary: temp.timeCompatSummary,
    spatialVector: loc.spatialVector,
    temporalDelta: temp.temporalDelta,
    signals,
    explanation,
    engineMode: 'deterministic_baseline',
    isAiConfirmed: false,
  };
}

function loadLocalImageInlinePart(
  photoUrl: string,
  uploadDir: string
): { inlineData: { mimeType: string; data: string } } | null {
  if (photoUrl.startsWith('/uploads/')) {
    const filename = photoUrl.replace('/uploads/', '');
    if (!isSafeStoredFilename(filename)) return null;
    const fullPath = path.join(uploadDir, filename);
    if (!fs.existsSync(fullPath)) return null;
    const ext = path.extname(filename).toLowerCase().replace('.', '');
    const mimeType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
    const data = fs.readFileSync(fullPath).toString('base64');
    return { inlineData: { mimeType, data } };
  }
  const match = photoUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (match) {
    return { inlineData: { mimeType: match[1], data: match[2] } };
  }
  return null;
}

export async function evaluateMatch(
  lost: MatchableLostItem,
  found: MatchableFoundItem,
  config: AppConfig
): Promise<MatchEvaluation> {
  // Always compute deterministic baseline first so we have accurate spatial/temporal grounding
  const baseline = evaluateDeterministicMatch(lost, found);

  if (!config.geminiApiKey) {
    return baseline;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: config.geminiApiKey,
    });

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    for (const p of lost.photos.slice(0, 1)) {
      const part = loadLocalImageInlinePart(p, config.uploadDir);
      if (part) parts.push(part);
    }
    for (const p of found.photos.slice(0, 1)) {
      const part = loadLocalImageInlinePart(p, config.uploadDir);
      if (part) parts.push(part);
    }

    const promptText = `You are the FINDORA AI Forensic Lost & Found Matching Engine.
Compare this LOST item report against this FOUND item report across:
1. Item category
2. Item description
3. Visual characteristics (and attached images if provided)
4. Brand and identifying marks / distinctive attributes
5. Location proximity
6. Lost/found dates and times

LOST ITEM (${lost.id}):
- Name: ${lost.itemName}
- Category: ${lost.category}
- Brand: ${lost.brand || 'Unspecified'}
- Description: ${lost.description}
- Distinctive Attributes: ${lost.distinctiveAttributes || 'None'}
- Date/Time Lost: ${lost.dateLost} ${lost.timeLost} UTC
- Location: ${lost.location}

FOUND ITEM (${found.id}):
- Name: ${found.itemName}
- Category: ${found.category}
- Brand: ${found.brand || 'Unspecified'}
- Description: ${found.description}
- Distinctive Attributes: ${found.distinctiveAttributes || 'None'}
- Date/Time Found: ${found.dateFound} ${found.timeFound} UTC
- Location: ${found.location}
- Custody Status: ${found.custodyStatus}

Return calibrated similarity percentages (0-100) and concise technical reasoning. Never exaggerate similarity when items belong to different categories.`;

    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: config.geminiModel,
      contents: { parts },
      config: {
        systemInstruction:
          'You are an objective forensic lost-and-found AI matching engine. Output calibrated similarity percentages (0-100) and concise transparent reasoning.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallConfidence: { type: Type.NUMBER },
            visualSimilarity: { type: Type.NUMBER },
            descriptionSimilarity: { type: Type.NUMBER },
            locationProximityScore: { type: Type.NUMBER },
            temporalCompatibilityScore: { type: Type.NUMBER },
            proximitySummary: { type: Type.STRING },
            timeCompatSummary: { type: Type.STRING },
            spatialVector: { type: Type.STRING },
            temporalDelta: { type: Type.STRING },
            visualNote: { type: Type.STRING },
            descriptionNote: { type: Type.STRING },
            locationNote: { type: Type.STRING },
            temporalNote: { type: Type.STRING },
            explanation: { type: Type.STRING },
          },
          required: [
            'overallConfidence',
            'visualSimilarity',
            'descriptionSimilarity',
            'locationProximityScore',
            'temporalCompatibilityScore',
            'proximitySummary',
            'timeCompatSummary',
            'spatialVector',
            'temporalDelta',
            'visualNote',
            'descriptionNote',
            'locationNote',
            'temporalNote',
            'explanation',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    const clamp = (v: unknown, def: number) =>
      Math.max(0, Math.min(100, Number.isFinite(Number(v)) ? Number(v) : def));

    const overallConfidence = Number(
      clamp(parsed.overallConfidence, baseline.overallConfidence).toFixed(1)
    );
    const visualSimilarity = Math.round(
      clamp(parsed.visualSimilarity, baseline.visualSimilarity)
    );
    const descriptionSimilarity = Math.round(
      clamp(parsed.descriptionSimilarity, baseline.descriptionSimilarity)
    );
    const locationProximityScore = Math.round(
      clamp(parsed.locationProximityScore, baseline.locationProximityScore)
    );
    const temporalCompatibilityScore = Math.round(
      clamp(parsed.temporalCompatibilityScore, baseline.temporalCompatibilityScore)
    );

    return {
      lostItemId: lost.id,
      foundItemId: found.id,
      overallConfidence,
      visualSimilarity,
      descriptionSimilarity,
      locationProximityScore,
      temporalCompatibilityScore,
      proximitySummary: String(parsed.proximitySummary || baseline.proximitySummary),
      timeCompatSummary: String(parsed.timeCompatSummary || baseline.timeCompatSummary),
      spatialVector: String(parsed.spatialVector || baseline.spatialVector),
      temporalDelta: String(parsed.temporalDelta || baseline.temporalDelta),
      signals: [
        {
          label: 'AI VISUAL SIMILARITY',
          value: visualSimilarity,
          note: String(parsed.visualNote || 'Gemini multimodal visual & form correlation'),
        },
        {
          label: 'DESCRIPTION SIMILARITY',
          value: descriptionSimilarity,
          note: String(parsed.descriptionNote || 'Semantic attribute & brand comparison'),
        },
        {
          label: 'LOCATION PROXIMITY',
          value: locationProximityScore,
          note: String(parsed.locationNote || baseline.signals[2].note),
        },
        {
          label: 'DATE / TIME COMPATIBILITY',
          value: temporalCompatibilityScore,
          note: String(parsed.temporalNote || baseline.signals[3].note),
        },
      ],
      explanation: String(parsed.explanation || 'Evaluated by Gemini multimodal matching engine.'),
      engineMode: 'gemini',
      isAiConfirmed: true,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gemini request failed';
    return evaluateDeterministicMatch(lost, found, msg);
  }
}
