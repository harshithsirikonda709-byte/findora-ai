import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  upgradeLegacySchemaIfNeeded(db);
  runMigrations(db);
  return db;
}

function tableExists(db: DatabaseSync, tableName: string): boolean {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(tableName) as { name: string } | undefined;
  return Boolean(row);
}

function columnExists(db: DatabaseSync, tableName: string, columnName: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === columnName);
}

function upgradeLegacySchemaIfNeeded(db: DatabaseSync): void {
  if (tableExists(db, 'matches') && !tableExists(db, 'ai_matches')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec('ALTER TABLE matches RENAME TO ai_matches;');
      if (tableExists(db, 'recovery_requests') && !tableExists(db, 'recovery_records')) {
        db.exec('ALTER TABLE recovery_requests RENAME TO recovery_records;');
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  const addColIfMissing = (table: string, col: string, ddl: string) => {
    if (tableExists(db, table) && !columnExists(db, table, col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${ddl};`);
    }
  };

  addColIfMissing('lost_items', 'color', "TEXT NOT NULL DEFAULT ''");
  addColIfMissing('found_items', 'color', "TEXT NOT NULL DEFAULT ''");
  addColIfMissing('item_images', 'is_demo', 'INTEGER NOT NULL DEFAULT 0');
  addColIfMissing('investigations', 'is_demo', 'INTEGER NOT NULL DEFAULT 0');
  addColIfMissing('ownership_verifications', 'is_demo', 'INTEGER NOT NULL DEFAULT 0');
  addColIfMissing('recovery_records', 'is_demo', 'INTEGER NOT NULL DEFAULT 0');
  addColIfMissing('notifications', 'is_demo', 'INTEGER NOT NULL DEFAULT 0');
}

export function runMigrations(db: DatabaseSync): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  if (!fs.existsSync(MIGRATIONS_DIR)) {
    return [];
  }

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const applied: string[] = [];
  const checkStmt = db.prepare('SELECT id FROM schema_migrations WHERE id = ?');
  const insertStmt = db.prepare(
    'INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)'
  );

  for (const file of files) {
    const existing = checkStmt.get(file) as { id: string } | undefined;
    if (existing) continue;

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.exec('BEGIN;');
    try {
      db.exec(sql);
      insertStmt.run(file, new Date().toISOString());
      db.exec('COMMIT;');
      applied.push(file);
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  return applied;
}
