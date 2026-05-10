import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'monitor.db');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initSchema(db);
  }
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      type TEXT DEFAULT 'personal',
      github_url TEXT,
      live_url TEXT,
      phase TEXT DEFAULT 'idea',
      next_step TEXT,
      blocked_by TEXT,
      gh_last_commit TEXT,
      gh_open_issues INTEGER DEFAULT 0,
      gh_stars INTEGER DEFAULT 0,
      gh_language TEXT,
      gh_commit_count_30d INTEGER DEFAULT 0,
      gh_last_synced TEXT,
      gh_default_branch TEXT DEFAULT 'main',
      gh_description TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      config TEXT NOT NULL DEFAULT '{}',
      message TEXT,
      channels TEXT NOT NULL DEFAULT '["macos"]',
      active INTEGER DEFAULT 1,
      last_sent TEXT,
      next_send TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notification_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER,
      reminder_id INTEGER,
      channel TEXT NOT NULL,
      message TEXT,
      status TEXT,
      error TEXT,
      sent_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

export type Project = {
  id: number;
  name: string;
  description: string | null;
  type: 'saas' | 'opensource' | 'personal';
  github_url: string | null;
  live_url: string | null;
  phase: 'idea' | 'building' | 'mvp' | 'launched' | 'maintaining' | 'dead';
  next_step: string | null;
  blocked_by: string | null;
  gh_last_commit: string | null;
  gh_open_issues: number;
  gh_stars: number;
  gh_language: string | null;
  gh_commit_count_30d: number;
  gh_last_synced: string | null;
  gh_default_branch: string | null;
  gh_description: string | null;
  created_at: string;
  updated_at: string;
};

export type Reminder = {
  id: number;
  project_id: number;
  type: 'auto_idle' | 'scheduled' | 'manual';
  config: string;
  message: string | null;
  channels: string;
  active: number;
  last_sent: string | null;
  next_send: string | null;
  created_at: string;
};

export type NotificationLog = {
  id: number;
  project_id: number | null;
  reminder_id: number | null;
  channel: string;
  message: string | null;
  status: 'sent' | 'failed';
  error: string | null;
  sent_at: string;
};
