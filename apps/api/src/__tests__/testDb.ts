import Database from 'better-sqlite3';

export const testDb = new Database(':memory:');

testDb.exec(`
  CREATE TABLE demos (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    map_name TEXT,
    duration_seconds INTEGER,
    tick_rate INTEGER,
    played_at TEXT,
    uploaded_at TEXT,
    status TEXT,
    file_path TEXT NOT NULL,
    parsed_path TEXT,
    error_message TEXT
  );

  CREATE TABLE review_flags (
    id TEXT PRIMARY KEY,
    demo_id TEXT NOT NULL,
    tick INTEGER NOT NULL,
    round_number INTEGER NOT NULL,
    category TEXT NOT NULL,
    note TEXT NOT NULL,
    status TEXT NOT NULL,
    created_by TEXT,
    created_at TEXT
  );

  CREATE TABLE review_replies (
    id TEXT PRIMARY KEY,
    flag_id TEXT NOT NULL,
    author_id TEXT,
    body TEXT NOT NULL,
    created_at TEXT
  );
`);

export function resetTestDb() {
  testDb.exec(`
    DELETE FROM review_replies;
    DELETE FROM review_flags;
    DELETE FROM demos;
  `);
}
