import 'dotenv/config';
import { loadConfig } from '../config.ts';
import { openDatabase } from './database.ts';
import { seedDemoDataIfEmpty } from './seed.ts';

const config = loadConfig();
const db = openDatabase(config.dbPath);
seedDemoDataIfEmpty(db);
const counts = {
  users: (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c,
  lost_items: (db.prepare('SELECT COUNT(*) as c FROM lost_items').get() as { c: number }).c,
  found_items: (db.prepare('SELECT COUNT(*) as c FROM found_items').get() as { c: number }).c,
  matches: (db.prepare('SELECT COUNT(*) as c FROM matches').get() as { c: number }).c,
};
db.close();
console.log(`Database initialized at ${config.dbPath}`, counts);
