export class ValidationError extends Error {
  public readonly details: Array<{ field: string; message: string }>;

  constructor(details: Array<{ field: string; message: string }>) {
    super(details.map((d) => `${d.field}: ${d.message}`).join('; '));
    this.name = 'ValidationError';
    this.details = details;
  }
}

export interface Validator<T> {
  parse(input: unknown, field?: string): T;
}

function asRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError([{ field: 'body', message: 'Expected a JSON object.' }]);
  }
  return input as Record<string, unknown>;
}

export function reqString(
  value: unknown,
  field: string,
  opts: { min?: number; max?: number; pattern?: RegExp; patternMsg?: string } = {}
): string {
  if (typeof value !== 'string') {
    throw new ValidationError([{ field, message: 'Must be a string.' }]);
  }
  const trimmed = value.trim();
  const min = opts.min ?? 1;
  const max = opts.max ?? 2000;
  if (trimmed.length < min) {
    throw new ValidationError([{ field, message: `Must be at least ${min} character(s).` }]);
  }
  if (trimmed.length > max) {
    throw new ValidationError([{ field, message: `Must be at most ${max} characters.` }]);
  }
  if (opts.pattern && !opts.pattern.test(trimmed)) {
    throw new ValidationError([
      { field, message: opts.patternMsg || 'Invalid format.' },
    ]);
  }
  return trimmed;
}

export function optString(
  value: unknown,
  field: string,
  opts: { max?: number; fallback?: string } = {}
): string {
  if (value === undefined || value === null || value === '') {
    return opts.fallback ?? '';
  }
  if (typeof value !== 'string') {
    throw new ValidationError([{ field, message: 'Must be a string.' }]);
  }
  const trimmed = value.trim();
  const max = opts.max ?? 2000;
  if (trimmed.length > max) {
    throw new ValidationError([{ field, message: `Must be at most ${max} characters.` }]);
  }
  return trimmed;
}

export function optNumber(
  value: unknown,
  field: string,
  opts: { min?: number; max?: number } = {}
): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    throw new ValidationError([{ field, message: 'Must be a finite number.' }]);
  }
  if (opts.min !== undefined && num < opts.min) {
    throw new ValidationError([{ field, message: `Must be >= ${opts.min}.` }]);
  }
  if (opts.max !== undefined && num > opts.max) {
    throw new ValidationError([{ field, message: `Must be <= ${opts.max}.` }]);
  }
  return num;
}

export function optStringArray(
  value: unknown,
  field: string,
  maxItems = 6
): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new ValidationError([{ field, message: 'Must be an array.' }]);
  }
  if (value.length > maxItems) {
    throw new ValidationError([{ field, message: `Maximum ${maxItems} items allowed.` }]);
  }
  return value.map((item, idx) => {
    if (typeof item !== 'string' || !item.trim()) {
      throw new ValidationError([{ field: `${field}[${idx}]`, message: 'Must be a non-empty string.' }]);
    }
    return item.trim();
  });
}

export function enumValue<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[]
): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ValidationError([
      { field, message: `Must be one of: ${allowed.join(', ')}.` },
    ]);
  }
  return value as T;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  contactMode: string;
}

export function parseRegisterInput(body: unknown): RegisterInput {
  const obj = asRecord(body);
  const errors: Array<{ field: string; message: string }> = [];
  let email = '';
  let password = '';
  let displayName = '';
  let contactMode = 'Encrypted In-App Relay';

  try {
    email = reqString(obj.email, 'email', {
      min: 5,
      max: 254,
      pattern: EMAIL_RE,
      patternMsg: 'Must be a valid email address.',
    }).toLowerCase();
  } catch (e) {
    if (e instanceof ValidationError) errors.push(...e.details);
  }
  try {
    password = reqString(obj.password, 'password', { min: 8, max: 128 });
  } catch (e) {
    if (e instanceof ValidationError) errors.push(...e.details);
  }
  try {
    displayName = reqString(obj.displayName ?? obj.display_name, 'displayName', {
      min: 2,
      max: 80,
    });
  } catch (e) {
    if (e instanceof ValidationError) errors.push(...e.details);
  }
  try {
    contactMode = optString(obj.contactMode ?? obj.contact_mode, 'contactMode', {
      max: 120,
      fallback: 'Encrypted In-App Relay',
    });
  } catch (e) {
    if (e instanceof ValidationError) errors.push(...e.details);
  }

  if (errors.length) throw new ValidationError(errors);
  return { email, password, displayName, contactMode };
}

export interface LoginInput {
  email: string;
  password: string;
}

export function parseLoginInput(body: unknown): LoginInput {
  const obj = asRecord(body);
  const email = reqString(obj.email, 'email', {
    min: 5,
    max: 254,
    pattern: EMAIL_RE,
    patternMsg: 'Must be a valid email address.',
  }).toLowerCase();
  const password = reqString(obj.password, 'password', { min: 1, max: 128 });
  return { email, password };
}

export function parseProfileUpdateInput(body: unknown): {
  displayName?: string;
  contactMode?: string;
} {
  const obj = asRecord(body);
  const result: { displayName?: string; contactMode?: string } = {};
  if (obj.displayName !== undefined) {
    result.displayName = reqString(obj.displayName, 'displayName', { min: 2, max: 80 });
  }
  if (obj.contactMode !== undefined) {
    result.contactMode = reqString(obj.contactMode, 'contactMode', { min: 2, max: 120 });
  }
  if (!result.displayName && !result.contactMode) {
    throw new ValidationError([
      { field: 'body', message: 'Provide displayName or contactMode to update.' },
    ]);
  }
  return result;
}

export interface LostItemInput {
  itemName: string;
  category: string;
  brand: string;
  color: string;
  description: string;
  dateLost: string;
  timeLost: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  characteristics: string;
  distinctiveAttributes: string;
  contactPref: string;
  photos: string[];
  imageIds: string[];
}

export function parseLostItemInput(body: unknown): LostItemInput {
  const obj = asRecord(body);
  const errors: Array<{ field: string; message: string }> = [];

  const collect = <T>(fn: () => T, fallback: T): T => {
    try {
      return fn();
    } catch (e) {
      if (e instanceof ValidationError) errors.push(...e.details);
      return fallback;
    }
  };

  const itemName = collect(
    () => reqString(obj.itemName ?? obj.item_name, 'itemName', { min: 2, max: 160 }),
    ''
  );
  const category = collect(
    () => reqString(obj.category, 'category', { min: 2, max: 100 }),
    ''
  );
  const brand = collect(
    () => optString(obj.brand, 'brand', { max: 100 }),
    ''
  );
  const color = collect(
    () => optString(obj.color, 'color', { max: 80 }),
    ''
  );
  const description = collect(
    () => reqString(obj.description, 'description', { min: 5, max: 2000 }),
    ''
  );
  const dateLost = collect(
    () =>
      reqString(obj.dateLost ?? obj.date ?? obj.date_lost, 'date', {
        min: 10,
        max: 10,
        pattern: DATE_RE,
        patternMsg: 'Must be YYYY-MM-DD.',
      }),
    ''
  );
  const timeLost = collect(
    () =>
      reqString(obj.timeLost ?? obj.time ?? obj.time_lost ?? '12:00', 'time', {
        min: 5,
        max: 8,
        pattern: TIME_RE,
        patternMsg: 'Must be HH:MM.',
      }),
    '12:00'
  );
  const location = collect(
    () => reqString(obj.location, 'location', { min: 2, max: 250 }),
    ''
  );
  const latitude = collect(
    () => optNumber(obj.latitude, 'latitude', { min: -90, max: 90 }),
    null
  );
  const longitude = collect(
    () => optNumber(obj.longitude, 'longitude', { min: -180, max: 180 }),
    null
  );
  const characteristics = collect(
    () =>
      optString(obj.characteristics ?? obj.private_characteristics, 'characteristics', {
        max: 1500,
      }),
    ''
  );
  const distinctiveAttributes = collect(
    () =>
      optString(obj.distinctiveAttributes ?? obj.distinctive_attributes, 'distinctiveAttributes', {
        max: 1000,
      }),
    ''
  );
  const contactPref = collect(
    () =>
      optString(obj.contactPref ?? obj.contact_pref, 'contactPref', {
        max: 120,
        fallback: 'Encrypted In-App Relay',
      }),
    'Encrypted In-App Relay'
  );
  const photos = collect(() => optStringArray(obj.photos, 'photos', 6), []);
  const imageIds = collect(() => optStringArray(obj.imageIds, 'imageIds', 6), []);

  if (errors.length) throw new ValidationError(errors);
  return {
    itemName,
    category,
    brand,
    color,
    description,
    dateLost,
    timeLost,
    location,
    latitude,
    longitude,
    characteristics,
    distinctiveAttributes,
    contactPref,
    photos,
    imageIds,
  };
}

export interface LostItemUpdateInput {
  itemName?: string;
  category?: string;
  brand?: string;
  color?: string;
  description?: string;
  dateLost?: string;
  timeLost?: string;
  location?: string;
  characteristics?: string;
  distinctiveAttributes?: string;
  contactPref?: string;
  status?: 'OPEN' | 'MATCHED' | 'VERIFIED' | 'RECOVERED' | 'CLOSED';
}

export function parseLostItemUpdateInput(body: unknown): LostItemUpdateInput {
  const obj = asRecord(body);
  const out: LostItemUpdateInput = {};
  if (obj.itemName !== undefined || obj.item_name !== undefined) {
    out.itemName = reqString(obj.itemName ?? obj.item_name, 'itemName', { min: 2, max: 160 });
  }
  if (obj.category !== undefined) {
    out.category = reqString(obj.category, 'category', { min: 2, max: 100 });
  }
  if (obj.brand !== undefined) {
    out.brand = optString(obj.brand, 'brand', { max: 100 });
  }
  if (obj.color !== undefined) {
    out.color = optString(obj.color, 'color', { max: 80 });
  }
  if (obj.description !== undefined) {
    out.description = reqString(obj.description, 'description', { min: 5, max: 2000 });
  }
  if (obj.dateLost !== undefined || obj.date !== undefined) {
    out.dateLost = reqString(obj.dateLost ?? obj.date, 'date', {
      min: 10,
      max: 10,
      pattern: DATE_RE,
      patternMsg: 'Must be YYYY-MM-DD.',
    });
  }
  if (obj.timeLost !== undefined || obj.time !== undefined) {
    out.timeLost = reqString(obj.timeLost ?? obj.time, 'time', {
      min: 5,
      max: 8,
      pattern: TIME_RE,
      patternMsg: 'Must be HH:MM.',
    });
  }
  if (obj.location !== undefined) {
    out.location = reqString(obj.location, 'location', { min: 2, max: 250 });
  }
  if (obj.characteristics !== undefined) {
    out.characteristics = optString(obj.characteristics, 'characteristics', { max: 1500 });
  }
  if (obj.distinctiveAttributes !== undefined) {
    out.distinctiveAttributes = optString(obj.distinctiveAttributes, 'distinctiveAttributes', {
      max: 1000,
    });
  }
  if (obj.contactPref !== undefined) {
    out.contactPref = reqString(obj.contactPref, 'contactPref', { min: 2, max: 120 });
  }
  if (obj.status !== undefined) {
    out.status = enumValue(obj.status, 'status', [
      'OPEN',
      'MATCHED',
      'VERIFIED',
      'RECOVERED',
      'CLOSED',
    ] as const);
  }
  if (Object.keys(out).length === 0) {
    throw new ValidationError([{ field: 'body', message: 'No updatable fields provided.' }]);
  }
  return out;
}

export interface FoundItemInput {
  itemName: string;
  category: string;
  brand: string;
  color: string;
  description: string;
  dateFound: string;
  timeFound: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  custodyStatus: string;
  hiddenIdentifyingNotes: string;
  distinctiveAttributes: string;
  contactPref: string;
  photos: string[];
  imageIds: string[];
}

export function parseFoundItemInput(body: unknown): FoundItemInput {
  const obj = asRecord(body);
  const errors: Array<{ field: string; message: string }> = [];

  const collect = <T>(fn: () => T, fallback: T): T => {
    try {
      return fn();
    } catch (e) {
      if (e instanceof ValidationError) errors.push(...e.details);
      return fallback;
    }
  };

  const itemName = collect(
    () => reqString(obj.itemName ?? obj.item_name, 'itemName', { min: 2, max: 160 }),
    ''
  );
  const category = collect(
    () => reqString(obj.category, 'category', { min: 2, max: 100 }),
    ''
  );
  const brand = collect(
    () => optString(obj.brand, 'brand', { max: 100 }),
    ''
  );
  const color = collect(
    () => optString(obj.color, 'color', { max: 80 }),
    ''
  );
  const description = collect(
    () => reqString(obj.description, 'description', { min: 5, max: 2000 }),
    ''
  );
  const dateFound = collect(
    () =>
      reqString(obj.dateFound ?? obj.date ?? obj.date_found, 'date', {
        min: 10,
        max: 10,
        pattern: DATE_RE,
        patternMsg: 'Must be YYYY-MM-DD.',
      }),
    ''
  );
  const timeFound = collect(
    () =>
      reqString(obj.timeFound ?? obj.time ?? obj.time_found ?? '12:00', 'time', {
        min: 5,
        max: 8,
        pattern: TIME_RE,
        patternMsg: 'Must be HH:MM.',
      }),
    '12:00'
  );
  const location = collect(
    () => reqString(obj.location, 'location', { min: 2, max: 250 }),
    ''
  );
  const latitude = collect(
    () => optNumber(obj.latitude, 'latitude', { min: -90, max: 90 }),
    null
  );
  const longitude = collect(
    () => optNumber(obj.longitude, 'longitude', { min: -180, max: 180 }),
    null
  );
  const custodyStatus = collect(
    () =>
      optString(obj.custodyStatus ?? obj.custody_status, 'custodyStatus', {
        max: 160,
        fallback: 'Turned in to Security Concierge Desk',
      }),
    'Turned in to Security Concierge Desk'
  );
  const hiddenIdentifyingNotes = collect(
    () =>
      optString(
        obj.hiddenIdentifyingNotes ?? obj.hidden_identifying_notes ?? obj.characteristics,
        'hiddenIdentifyingNotes',
        { max: 1500 }
      ),
    ''
  );
  const distinctiveAttributes = collect(
    () =>
      optString(obj.distinctiveAttributes ?? obj.distinctive_attributes, 'distinctiveAttributes', {
        max: 1000,
      }),
    ''
  );
  const contactPref = collect(
    () =>
      optString(obj.contactPref ?? obj.contact_pref, 'contactPref', {
        max: 120,
        fallback: 'Encrypted In-App Relay',
      }),
    'Encrypted In-App Relay'
  );
  const photos = collect(() => optStringArray(obj.photos, 'photos', 6), []);
  const imageIds = collect(() => optStringArray(obj.imageIds, 'imageIds', 6), []);

  if (errors.length) throw new ValidationError(errors);
  return {
    itemName,
    category,
    brand,
    color,
    description,
    dateFound,
    timeFound,
    location,
    latitude,
    longitude,
    custodyStatus,
    hiddenIdentifyingNotes,
    distinctiveAttributes,
    contactPref,
    photos,
    imageIds,
  };
}

export interface FoundItemUpdateInput {
  itemName?: string;
  category?: string;
  brand?: string;
  color?: string;
  description?: string;
  dateFound?: string;
  timeFound?: string;
  location?: string;
  custodyStatus?: string;
  hiddenIdentifyingNotes?: string;
  distinctiveAttributes?: string;
  contactPref?: string;
  status?: 'OPEN' | 'MATCHED' | 'CLAIMED' | 'RECOVERED' | 'CLOSED';
}

export function parseFoundItemUpdateInput(body: unknown): FoundItemUpdateInput {
  const obj = asRecord(body);
  const out: FoundItemUpdateInput = {};
  if (obj.itemName !== undefined || obj.item_name !== undefined) {
    out.itemName = reqString(obj.itemName ?? obj.item_name, 'itemName', { min: 2, max: 160 });
  }
  if (obj.category !== undefined) {
    out.category = reqString(obj.category, 'category', { min: 2, max: 100 });
  }
  if (obj.brand !== undefined) {
    out.brand = optString(obj.brand, 'brand', { max: 100 });
  }
  if (obj.color !== undefined) {
    out.color = optString(obj.color, 'color', { max: 80 });
  }
  if (obj.description !== undefined) {
    out.description = reqString(obj.description, 'description', { min: 5, max: 2000 });
  }
  if (obj.dateFound !== undefined || obj.date !== undefined) {
    out.dateFound = reqString(obj.dateFound ?? obj.date, 'date', {
      min: 10,
      max: 10,
      pattern: DATE_RE,
      patternMsg: 'Must be YYYY-MM-DD.',
    });
  }
  if (obj.timeFound !== undefined || obj.time !== undefined) {
    out.timeFound = reqString(obj.timeFound ?? obj.time, 'time', {
      min: 5,
      max: 8,
      pattern: TIME_RE,
      patternMsg: 'Must be HH:MM.',
    });
  }
  if (obj.location !== undefined) {
    out.location = reqString(obj.location, 'location', { min: 2, max: 250 });
  }
  if (obj.custodyStatus !== undefined) {
    out.custodyStatus = reqString(obj.custodyStatus, 'custodyStatus', { min: 2, max: 160 });
  }
  if (obj.hiddenIdentifyingNotes !== undefined) {
    out.hiddenIdentifyingNotes = optString(obj.hiddenIdentifyingNotes, 'hiddenIdentifyingNotes', {
      max: 1500,
    });
  }
  if (obj.distinctiveAttributes !== undefined) {
    out.distinctiveAttributes = optString(obj.distinctiveAttributes, 'distinctiveAttributes', {
      max: 1000,
    });
  }
  if (obj.contactPref !== undefined) {
    out.contactPref = reqString(obj.contactPref, 'contactPref', { min: 2, max: 120 });
  }
  if (obj.status !== undefined) {
    out.status = enumValue(obj.status, 'status', [
      'OPEN',
      'MATCHED',
      'CLAIMED',
      'RECOVERED',
      'CLOSED',
    ] as const);
  }
  if (Object.keys(out).length === 0) {
    throw new ValidationError([{ field: 'body', message: 'No updatable fields provided.' }]);
  }
  return out;
}

export function parseDiscoverMatchesInput(body: unknown): {
  lostItemId?: string;
  foundItemId?: string;
  minConfidence?: number;
} {
  const obj = asRecord(body);
  const lostItemId = obj.lostItemId ? reqString(obj.lostItemId, 'lostItemId', { max: 80 }) : undefined;
  const foundItemId = obj.foundItemId ? reqString(obj.foundItemId, 'foundItemId', { max: 80 }) : undefined;
  const minConfidence = optNumber(obj.minConfidence, 'minConfidence', { min: 0, max: 100 }) ?? undefined;
  return { lostItemId, foundItemId, minConfidence };
}

export function parseCreateVerificationInput(body: unknown): { matchId: string } {
  const obj = asRecord(body);
  return {
    matchId: reqString(obj.matchId ?? obj.match_id, 'matchId', { min: 2, max: 80 }),
  };
}

export function parseSubmitVerificationInput(body: unknown): {
  answers: { q1: string; q2: string; q3: string; q4: string };
} {
  const obj = asRecord(body);
  const rawAnswers = asRecord(obj.answers ?? obj);
  return {
    answers: {
      q1: reqString(rawAnswers.q1, 'answers.q1', { min: 2, max: 1000 }),
      q2: reqString(rawAnswers.q2, 'answers.q2', { min: 2, max: 1000 }),
      q3: reqString(rawAnswers.q3, 'answers.q3', { min: 2, max: 1000 }),
      q4: reqString(rawAnswers.q4, 'answers.q4', { min: 2, max: 1000 }),
    },
  };
}

export function parseCreateRecoveryInput(body: unknown): {
  matchId: string;
  pickupPoint?: string;
} {
  const obj = asRecord(body);
  return {
    matchId: reqString(obj.matchId ?? obj.match_id, 'matchId', { min: 2, max: 80 }),
    pickupPoint: obj.pickupPoint
      ? reqString(obj.pickupPoint, 'pickupPoint', { min: 2, max: 250 })
      : undefined,
  };
}

export function parseRecoveryStatusInput(body: unknown): {
  status: 'READY_FOR_PICKUP' | 'SCHEDULED' | 'RECOVERED' | 'CANCELLED';
  handoffCode?: string;
} {
  const obj = asRecord(body);
  const status = enumValue(obj.status, 'status', [
    'READY_FOR_PICKUP',
    'SCHEDULED',
    'RECOVERED',
    'CANCELLED',
  ]);
  const handoffCode = obj.handoffCode
    ? reqString(obj.handoffCode, 'handoffCode', { min: 4, max: 40 })
    : undefined;
  return { status, handoffCode };
}
