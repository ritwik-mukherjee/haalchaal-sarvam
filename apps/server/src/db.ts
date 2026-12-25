import { createHash } from "node:crypto";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS parents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  called_as TEXT NOT NULL,          -- how the family addresses them, e.g. "Amma"
  relation TEXT NOT NULL,
  age INTEGER NOT NULL,
  city TEXT NOT NULL,
  child_name TEXT NOT NULL,
  child_city TEXT NOT NULL,
  child_timezone TEXT NOT NULL,
  language TEXT NOT NULL,
  voice TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',   -- the parent's own number
  call_time TEXT NOT NULL,          -- HH:MM in India
  conditions TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT ''    -- context for the voice agent
);
CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS medicines (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dosage TEXT NOT NULL DEFAULT '',
  purpose TEXT NOT NULL DEFAULT '',
  aliases TEXT NOT NULL DEFAULT '[]', -- JSON array of brands and spoken names
  slots TEXT NOT NULL,              -- JSON array of morning | afternoon | night
  food TEXT NOT NULL DEFAULT 'any',
  critical INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'manual',
  start_date TEXT NOT NULL,
  end_date TEXT,                    -- last day of a fixed course, inclusive
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS calls (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  language TEXT NOT NULL,
  scenario_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('active','completed')),
  simulated INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  extraction TEXT,                  -- JSON CallExtraction from sarvam-105b
  highlights TEXT,                  -- JSON [{original, english}]
  triage TEXT,                      -- JSON final Triage from sarvam-prism
  talking_points TEXT NOT NULL DEFAULT '[]' -- JSON [{topic, why, opener: {original, english}}]
);
CREATE INDEX IF NOT EXISTS calls_by_day ON calls(parent_id, date);
CREATE TABLE IF NOT EXISTS turns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  call_id TEXT NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('parent','agent')),
  text TEXT NOT NULL,
  english TEXT,
  triage TEXT,
  telemetry TEXT NOT NULL DEFAULT '[]',
  reply_check TEXT,                 -- JSON ReplyCheck of a reply the model wrote; null when nothing needed checking
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS turns_by_call ON turns(call_id);
CREATE TABLE IF NOT EXISTS doses (
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('taken','missed')),
  call_id TEXT REFERENCES calls(id) ON DELETE SET NULL,
  PRIMARY KEY (medicine_id, date, slot)
);
CREATE INDEX IF NOT EXISTS doses_by_day ON doses(parent_id, date);
CREATE TABLE IF NOT EXISTS meals (
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  meal TEXT NOT NULL,
  eaten INTEGER NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  call_id TEXT REFERENCES calls(id) ON DELETE SET NULL,
  PRIMARY KEY (parent_id, date, meal)
);
CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  call_id TEXT NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('critical','warning','info')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  probability REAL,                 -- null when Prism did not answer
  excerpt TEXT NOT NULL,
  excerpt_english TEXT,
  created_at TEXT NOT NULL,
  resolution TEXT CHECK (resolution IN ('reviewed','called')),
  resolved_at TEXT,
  UNIQUE (call_id, kind)
);
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  call_id TEXT REFERENCES calls(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  theme TEXT NOT NULL,
  era TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL,
  original TEXT NOT NULL,
  translations TEXT NOT NULL DEFAULT '{}',  -- JSON {code: text}
  voice_turn_ids TEXT NOT NULL DEFAULT '[]', -- JSON array of turns with the parent's own voice
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS turn_audio (  -- the parent's own voice, never a made-up one
  turn_id INTEGER PRIMARY KEY REFERENCES turns(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  audio BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS asks (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  call_id TEXT REFERENCES calls(id) ON DELETE SET NULL,
  what TEXT NOT NULL,
  who TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  quote_english TEXT,
  created_at TEXT NOT NULL,
  done_at TEXT
);
CREATE TABLE IF NOT EXISTS family_calls (  -- real calls between the family and the parent
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  date TEXT NOT NULL,               -- the day in India
  who TEXT NOT NULL COLLATE NOCASE,
  source TEXT NOT NULL CHECK (source IN ('self','parent_said','alert')),
  created_at TEXT NOT NULL,
  UNIQUE (parent_id, date, who)
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  from_name TEXT NOT NULL,
  text TEXT NOT NULL,               -- as the family typed it
  spoken TEXT,                      -- null when there is no translation
  language TEXT NOT NULL,           -- the language of spoken
  created_at TEXT NOT NULL,
  call_id TEXT REFERENCES calls(id) ON DELETE SET NULL,
  delivered_at TEXT,
  reply TEXT,
  reply_english TEXT
);
CREATE INDEX IF NOT EXISTS messages_by_parent ON messages(parent_id, created_at);
CREATE TABLE IF NOT EXISTS prescriptions (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  scan TEXT NOT NULL,
  telemetry TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('scanned','confirmed')),
  created_at TEXT NOT NULL
);
`;

/** Changes whenever SCHEMA changes, so nobody has to remember to bump it. */
export const SCHEMA_VERSION = parseInt(createHash("sha1").update(SCHEMA).digest("hex").slice(0, 7), 16) || 1;

export function openDatabase(path: string, warn: (message: string) => void = console.warn): Db {
  const onDisk = path !== ":memory:";
  if (onDisk) mkdirSync(dirname(path), { recursive: true });
  let db = new DatabaseSync(path);
  const { user_version: found } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  const hasTables = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='parents'").get() !== undefined;
  if (onDisk && hasTables && found !== SCHEMA_VERSION) {
    // A file from another version of the schema. CREATE TABLE IF NOT EXISTS would leave its old tables in place.
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    db.close();
    const backup = `${path}.old-${found}.bak`;
    renameSync(path, backup);
    for (const suffix of ["-wal", "-shm"]) rmSync(path + suffix, { force: true });
    warn(`The database was made by a different version of HaalChaal. It was moved to ${backup} and a fresh one was created.`);
    db = new DatabaseSync(path);
  }
  db.exec("PRAGMA foreign_keys = ON");
  if (onDisk) db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA busy_timeout = 2000");
  db.exec(SCHEMA);
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  return db;
}

/** Runs `work` atomically. `work` must be synchronous. */
export function transaction<T>(db: Db, work: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    // If SQLite already ended the transaction, the rollback itself throws. Keep the first error.
    try { db.exec("ROLLBACK"); } catch { /* nothing to roll back */ }
    throw error;
  }
}
