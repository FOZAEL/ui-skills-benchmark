import Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR || "./data");
export const OUTPUT_DIR = path.join(DATA_DIR, "outputs");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS skills (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, author TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '', repo_url TEXT NOT NULL DEFAULT '', source_ref TEXT NOT NULL DEFAULT '',
  license TEXT NOT NULL DEFAULT '', install_cmd TEXT NOT NULL DEFAULT '', files_json TEXT NOT NULL DEFAULT '[]',
  files_note TEXT NOT NULL DEFAULT '', baseline INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('tested','waiting','hidden')),
  safety TEXT NOT NULL DEFAULT 'pending' CHECK (safety IN ('passed','pending','failed')),
  safety_note TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 100, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS models (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, maker TEXT NOT NULL DEFAULT '',
  api_id TEXT NOT NULL DEFAULT '', effort TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 100);
CREATE TABLE IF NOT EXISTS page_types (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, prompt TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 100);
CREATE TABLE IF NOT EXISTS outputs (
  id TEXT PRIMARY KEY, skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  model_id INTEGER NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  type_id INTEGER NOT NULL REFERENCES page_types(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'live' CHECK (state IN ('live','hidden','replaced')),
  hash TEXT NOT NULL, thumbs INTEGER NOT NULL DEFAULT 0, prompt TEXT NOT NULL DEFAULT '',
  meta_json TEXT NOT NULL DEFAULT '{}', source TEXT NOT NULL DEFAULT 'upload', created_at INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS outputs_slot ON outputs(skill_id, model_id, type_id) WHERE state <> 'replaced';
CREATE TABLE IF NOT EXISTS pairs (
  id TEXT PRIMARY KEY, type_id INTEGER NOT NULL, a_id TEXT NOT NULL REFERENCES outputs(id) ON DELETE CASCADE,
  b_id TEXT NOT NULL REFERENCES outputs(id) ON DELETE CASCADE, voter TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY, pair_id TEXT NOT NULL UNIQUE, type_id INTEGER NOT NULL REFERENCES page_types(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('light','dark')), a_id TEXT NOT NULL REFERENCES outputs(id) ON DELETE CASCADE,
  b_id TEXT NOT NULL REFERENCES outputs(id) ON DELETE CASCADE, choice TEXT NOT NULL CHECK (choice IN ('a','b','tie','bad')),
  voter TEXT NOT NULL, ip TEXT NOT NULL, removed INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS votes_voter ON votes(voter, created_at);
CREATE INDEX IF NOT EXISTS votes_ip ON votes(ip, created_at);
CREATE TABLE IF NOT EXISTS people (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL, x_name TEXT NOT NULL COLLATE NOCASE, created_at INTEGER NOT NULL, UNIQUE (email, x_name));
CREATE TABLE IF NOT EXISTS people_browsers (
  browser TEXT PRIMARY KEY, person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS people_browsers_person ON people_browsers(person_id);
CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY, url TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','accepted','rejected')),
  voter TEXT NOT NULL, ip TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS requests (
  skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE, voter TEXT NOT NULL, created_at INTEGER NOT NULL,
  PRIMARY KEY (skill_id, voter));
`;

/** Columns that came after the first version. A vote is pending while it waits for its voter's details. */
const ADDED = [["votes", "pending", "INTEGER NOT NULL DEFAULT 0"]] as const;

type Store = { db: Database.Database; secret: Buffer };
const g = globalThis as unknown as { __arena?: Store };

function open(): Store {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const db = new Database(path.join(DATA_DIR, "arena.db"));
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.exec(SCHEMA);
  for (const [table, column, kind] of ADDED)
    if (!(db.pragma(`table_info(${table})`) as { name: string }[]).some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${kind}`);
  const file = path.join(DATA_DIR, "secret.key");
  if (!existsSync(file)) writeFileSync(file, randomBytes(32), { mode: 0o600 });
  return { db, secret: readFileSync(file) };
}

const store = () => (g.__arena ??= open());
export const db = () => store().db;
/** Random key made on first start and kept with the data. Signs admin sessions and hashes visitor addresses. */
export const secret = () => store().secret;

export const newId = (bytes = 9) => randomBytes(bytes).toString("base64url");
export const now = () => Date.now();

const DEFAULTS = { site_name: "Same Prompt", voting: "open", min_votes: "20", identity: "required", round_size: "10" } as const;
export type SettingKey = keyof typeof DEFAULTS;
export function setting(key: SettingKey): string {
  const row = db().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? DEFAULTS[key];
}
export function setSetting(key: SettingKey, value: string) {
  db().prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}
