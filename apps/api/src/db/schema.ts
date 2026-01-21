import Database, { type Database as DatabaseType } from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '../../data/cs2analyzer.db');

export const db: DatabaseType = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS demos (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      map_name TEXT,
      duration_seconds INTEGER,
      tick_rate INTEGER,
      played_at TEXT,
      uploaded_at TEXT DEFAULT (datetime('now')),
      status TEXT DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'parsing', 'ready', 'error')),
      file_path TEXT NOT NULL,
      parsed_path TEXT,
      error_message TEXT
    );

    CREATE TABLE IF NOT EXISTS demo_players (
      id TEXT PRIMARY KEY,
      demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
      steam_id TEXT NOT NULL,
      name TEXT NOT NULL,
      team TEXT CHECK (team IN ('CT', 'T')),
      kills INTEGER DEFAULT 0,
      deaths INTEGER DEFAULT 0,
      assists INTEGER DEFAULT 0,
      adr REAL DEFAULT 0,
      hltv_rating REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS rounds (
      id TEXT PRIMARY KEY,
      demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
      round_number INTEGER NOT NULL,
      winner TEXT CHECK (winner IN ('CT', 'T')),
      win_reason TEXT,
      ct_score INTEGER,
      t_score INTEGER,
      start_tick INTEGER,
      end_tick INTEGER,
      freeze_time_end_tick INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_demo_players_demo_id ON demo_players(demo_id);
    CREATE INDEX IF NOT EXISTS idx_rounds_demo_id ON rounds(demo_id);
  `);

  console.log('Database initialized');
}
