-- FINDORA AI Relational SQLite Schema
-- Migration: 001_initial_schema.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  contact_mode TEXT NOT NULL DEFAULT 'Encrypted In-App Relay',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'staff', 'admin')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lost_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  date_lost TEXT NOT NULL,
  time_lost TEXT NOT NULL,
  location TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  private_characteristics TEXT NOT NULL DEFAULT '',
  distinctive_attributes TEXT NOT NULL DEFAULT '',
  contact_pref TEXT NOT NULL DEFAULT 'Encrypted In-App Relay',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'MATCHED', 'VERIFIED', 'RECOVERED', 'CLOSED')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS found_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  date_found TEXT NOT NULL,
  time_found TEXT NOT NULL,
  location TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  custody_status TEXT NOT NULL DEFAULT 'Turned in to Security Concierge Desk',
  hidden_identifying_notes TEXT NOT NULL DEFAULT '',
  distinctive_attributes TEXT NOT NULL DEFAULT '',
  contact_pref TEXT NOT NULL DEFAULT 'Encrypted In-App Relay',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'MATCHED', 'CLAIMED', 'RECOVERED', 'CLOSED')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS item_images (
  id TEXT PRIMARY KEY,
  item_type TEXT NOT NULL CHECK (item_type IN ('lost', 'found')),
  lost_item_id TEXT REFERENCES lost_items(id) ON DELETE CASCADE,
  found_item_id TEXT REFERENCES found_items(id) ON DELETE CASCADE,
  uploaded_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  stored_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  url TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS investigations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lost_item_id TEXT REFERENCES lost_items(id) ON DELETE CASCADE,
  found_item_id TEXT REFERENCES found_items(id) ON DELETE CASCADE,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('lost_report', 'found_report', 'manual_rescan')),
  engine_mode TEXT NOT NULL CHECK (engine_mode IN ('gemini', 'deterministic_baseline')),
  status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('PENDING', 'SCANNING', 'COMPLETED', 'FAILED')),
  summary TEXT NOT NULL DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_matches (
  id TEXT PRIMARY KEY,
  investigation_id TEXT REFERENCES investigations(id) ON DELETE SET NULL,
  lost_item_id TEXT NOT NULL REFERENCES lost_items(id) ON DELETE CASCADE,
  found_item_id TEXT NOT NULL REFERENCES found_items(id) ON DELETE CASCADE,
  overall_confidence REAL NOT NULL,
  visual_similarity REAL NOT NULL,
  description_similarity REAL NOT NULL,
  location_proximity_score REAL NOT NULL,
  temporal_compatibility_score REAL NOT NULL,
  proximity_summary TEXT NOT NULL,
  time_compat_summary TEXT NOT NULL,
  spatial_vector TEXT NOT NULL,
  temporal_delta TEXT NOT NULL,
  signals_json TEXT NOT NULL,
  explanation TEXT NOT NULL,
  engine_mode TEXT NOT NULL CHECK (engine_mode IN ('gemini', 'deterministic_baseline')),
  is_ai_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (is_ai_confirmed IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'RECOVERED', 'DISMISSED')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (lost_item_id, found_item_id)
);

CREATE TABLE IF NOT EXISTS ownership_verifications (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES ai_matches(id) ON DELETE CASCADE,
  claimant_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prompts_json TEXT NOT NULL,
  answers_json TEXT,
  score REAL,
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1)),
  feedback TEXT NOT NULL DEFAULT '',
  engine_mode TEXT CHECK (engine_mode IN ('gemini', 'deterministic_baseline')),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recovery_records (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES ai_matches(id) ON DELETE CASCADE,
  verification_id TEXT REFERENCES ownership_verifications(id) ON DELETE SET NULL,
  claimant_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  finder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  handoff_code TEXT NOT NULL,
  pickup_point TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'READY_FOR_PICKUP' CHECK (status IN ('READY_FOR_PICKUP', 'SCHEDULED', 'RECOVERED', 'CANCELLED')),
  confirmed_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('MATCH ALERT', 'VERIFICATION REQUEST', 'INVESTIGATION UPDATE', 'RECOVERY UPDATE')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  target_route TEXT NOT NULL,
  match_id TEXT REFERENCES ai_matches(id) ON DELETE SET NULL,
  cta TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE INDEX IF NOT EXISTS idx_lost_items_user ON lost_items(user_id);
CREATE INDEX IF NOT EXISTS idx_lost_items_category ON lost_items(category);
CREATE INDEX IF NOT EXISTS idx_lost_items_status ON lost_items(status);
CREATE INDEX IF NOT EXISTS idx_lost_items_demo ON lost_items(is_demo);
CREATE INDEX IF NOT EXISTS idx_lost_items_created ON lost_items(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_found_items_user ON found_items(user_id);
CREATE INDEX IF NOT EXISTS idx_found_items_category ON found_items(category);
CREATE INDEX IF NOT EXISTS idx_found_items_status ON found_items(status);
CREATE INDEX IF NOT EXISTS idx_found_items_demo ON found_items(is_demo);
CREATE INDEX IF NOT EXISTS idx_found_items_created ON found_items(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_item_images_lost ON item_images(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_item_images_found ON item_images(found_item_id);
CREATE INDEX IF NOT EXISTS idx_item_images_uploader ON item_images(uploaded_by);

CREATE INDEX IF NOT EXISTS idx_investigations_user ON investigations(user_id);
CREATE INDEX IF NOT EXISTS idx_investigations_lost ON investigations(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_investigations_found ON investigations(found_item_id);

CREATE INDEX IF NOT EXISTS idx_ai_matches_lost ON ai_matches(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_ai_matches_found ON ai_matches(found_item_id);
CREATE INDEX IF NOT EXISTS idx_ai_matches_confidence ON ai_matches(overall_confidence DESC);
CREATE INDEX IF NOT EXISTS idx_ai_matches_status ON ai_matches(status);
CREATE INDEX IF NOT EXISTS idx_ai_matches_demo ON ai_matches(is_demo);

CREATE INDEX IF NOT EXISTS idx_verifications_match ON ownership_verifications(match_id);
CREATE INDEX IF NOT EXISTS idx_verifications_claimant ON ownership_verifications(claimant_user_id);

CREATE INDEX IF NOT EXISTS idx_recovery_records_match ON recovery_records(match_id);
CREATE INDEX IF NOT EXISTS idx_recovery_records_claimant ON recovery_records(claimant_user_id);
CREATE INDEX IF NOT EXISTS idx_recovery_records_finder ON recovery_records(finder_user_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
