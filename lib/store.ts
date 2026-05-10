import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getDb, type NotificationLog, type Project, type Reminder } from './db';
import type { GithubData } from './github';

type ProjectInsert = {
  name: string;
  description?: string | null;
  type?: string;
  github_url?: string | null;
  live_url?: string | null;
  phase?: string;
  next_step?: string | null;
  blocked_by?: string | null;
};

type ReminderInsert = {
  project_id: number;
  type: string;
  config: string;
  message?: string | null;
  channels: string;
  next_send?: string | null;
};

type ReminderUpdate = Partial<Pick<Reminder, 'active' | 'message' | 'channels' | 'config' | 'next_send' | 'last_sent'>>;
type ProjectUpdate = Partial<Pick<Project, 'name' | 'description' | 'type' | 'github_url' | 'live_url' | 'phase' | 'next_step' | 'blocked_by'>>;

type NotificationLogInsert = Omit<NotificationLog, 'id' | 'sent_at'> & { sent_at?: string };

let supabase: SupabaseClient | null = null;

function isPlaceholder(value?: string) {
  return !value || value.includes('PASTE_SUPABASE_');
}

export function isSupabaseConfigured() {
  return !isPlaceholder(process.env.SUPABASE_URL) && !isPlaceholder(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function getSupabase() {
  if (!isSupabaseConfigured()) return null;
  if (!supabase) {
    supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabase;
}

function mapProject(row: Record<string, unknown>): Project {
  return {
    ...(row as unknown as Project),
    id: Number(row.id),
    gh_open_issues: Number(row.gh_open_issues ?? 0),
    gh_stars: Number(row.gh_stars ?? 0),
    gh_commit_count_30d: Number(row.gh_commit_count_30d ?? 0),
  };
}

function mapReminder(row: Record<string, unknown>): Reminder {
  return {
    ...(row as unknown as Reminder),
    id: Number(row.id),
    project_id: Number(row.project_id),
    active: Number(row.active ?? 0),
  };
}

function mapNotificationLog(row: Record<string, unknown>): NotificationLog {
  return {
    ...(row as unknown as NotificationLog),
    id: Number(row.id),
    project_id: row.project_id === null ? null : Number(row.project_id),
    reminder_id: row.reminder_id === null ? null : Number(row.reminder_id),
  };
}

async function requireSingle<T>(promise: PromiseLike<{ data: T | null; error: { message: string } | null }>) {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data;
}

async function requireMany<T>(promise: PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listSettings(): Promise<Record<string, string>> {
  const sb = getSupabase();
  if (sb) {
    const rows = await requireMany(sb.from('settings').select('key,value'));
    return Object.fromEntries(rows.map((r: { key: string; value: string }) => [r.key, r.value]));
  }

  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function getSetting(key: string): Promise<string | null> {
  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('settings').select('value').eq('key', key).maybeSingle());
    return (row as { value: string } | null)?.value ?? null;
  }

  const db = getDb();
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export async function getSettingsByKeys(keys: string[]): Promise<Record<string, string>> {
  const sb = getSupabase();
  if (sb) {
    const rows = await requireMany(sb.from('settings').select('key,value').in('key', keys));
    return Object.fromEntries(rows.map((r: { key: string; value: string }) => [r.key, r.value]));
  }

  const db = getDb();
  const placeholders = keys.map(() => '?').join(',');
  const rows = db.prepare(`SELECT key, value FROM settings WHERE key IN (${placeholders})`).all(...keys) as { key: string; value: string }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function upsertSettings(entries: Record<string, string>): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const payload = Object.entries(entries).map(([key, value]) => ({ key, value }));
    const { error } = await sb.from('settings').upsert(payload, { onConflict: 'key' });
    if (error) throw new Error(error.message);
    return;
  }

  const db = getDb();
  const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const upsertMany = db.transaction((pairs: [string, string][]) => {
    for (const [key, value] of pairs) upsert.run(key, value);
  });
  upsertMany(Object.entries(entries));
}

export async function deleteSettings(keys: string[]): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from('settings').delete().in('key', keys);
    if (error) throw new Error(error.message);
    return;
  }

  const db = getDb();
  const placeholders = keys.map(() => '?').join(',');
  db.prepare(`DELETE FROM settings WHERE key IN (${placeholders})`).run(...keys);
}

export async function listProjects(): Promise<Project[]> {
  const sb = getSupabase();
  if (sb) {
    const rows = await requireMany(sb.from('projects').select('*').order('updated_at', { ascending: false }));
    return rows.map((r) => mapProject(r as Record<string, unknown>));
  }

  const db = getDb();
  return db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all() as Project[];
}

export async function getProject(id: number): Promise<Project | null> {
  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('projects').select('*').eq('id', id).maybeSingle());
    return row ? mapProject(row as Record<string, unknown>) : null;
  }

  const db = getDb();
  return (db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Project | undefined) ?? null;
}

export async function createProject(payload: ProjectInsert): Promise<Project> {
  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('projects').insert(payload).select('*').single());
    if (!row) throw new Error('Failed to create project');
    return mapProject(row as Record<string, unknown>);
  }

  const db = getDb();
  const result = db.prepare(`
    INSERT INTO projects (name, description, type, github_url, live_url, phase, next_step, blocked_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    payload.name,
    payload.description ?? null,
    payload.type ?? 'personal',
    payload.github_url ?? null,
    payload.live_url ?? null,
    payload.phase ?? 'idea',
    payload.next_step ?? null,
    payload.blocked_by ?? null,
  );
  return db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid) as Project;
}

export async function updateProject(id: number, updates: ProjectUpdate): Promise<Project | null> {
  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('projects').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id).select('*').maybeSingle());
    return row ? mapProject(row as Record<string, unknown>) : null;
  }

  const db = getDb();
  const fields = Object.keys(updates);
  if (fields.length === 0) return getProject(id);
  const setClauses = fields.map((f) => `${f} = ?`).join(', ');
  const values = fields.map((f) => updates[f as keyof ProjectUpdate]);
  db.prepare(`UPDATE projects SET ${setClauses}, updated_at = datetime('now') WHERE id = ?`).run(...values, id);
  return getProject(id);
}

export async function deleteProject(id: number): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from('projects').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = getDb();
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
}

export async function updateProjectGithubData(id: number, data: GithubData): Promise<Project | null> {
  const patch = {
    gh_last_commit: data.last_commit,
    gh_open_issues: data.open_issues,
    gh_stars: data.stars,
    gh_language: data.language,
    gh_commit_count_30d: data.commit_count_30d,
    gh_default_branch: data.default_branch,
    gh_description: data.description,
    gh_last_synced: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('projects').update(patch).eq('id', id).select('*').maybeSingle());
    return row ? mapProject(row as Record<string, unknown>) : null;
  }

  const db = getDb();
  db.prepare(`
    UPDATE projects SET
      gh_last_commit = ?, gh_open_issues = ?, gh_stars = ?,
      gh_language = ?, gh_commit_count_30d = ?, gh_default_branch = ?,
      gh_description = ?, gh_last_synced = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(
    data.last_commit, data.open_issues, data.stars,
    data.language, data.commit_count_30d, data.default_branch,
    data.description, id
  );
  return getProject(id);
}

export async function listTrackedGithubUrls(): Promise<string[]> {
  const sb = getSupabase();
  if (sb) {
    const rows = await requireMany(sb.from('projects').select('github_url').not('github_url', 'is', null));
    return rows.map((r: { github_url: string }) => r.github_url).filter(Boolean);
  }

  const db = getDb();
  return (db.prepare('SELECT github_url FROM projects WHERE github_url IS NOT NULL').all() as { github_url: string }[])
    .map((r) => r.github_url)
    .filter(Boolean);
}

export async function listProjectsNeedingSync(minutes = 10): Promise<Project[]> {
  const sb = getSupabase();
  if (sb) {
    const threshold = new Date(Date.now() - minutes * 60 * 1000).toISOString();
    const rows = await requireMany(
      sb.from('projects')
        .select('*')
        .not('github_url', 'is', null)
        .or(`gh_last_synced.is.null,gh_last_synced.lt.${threshold}`)
    );
    return rows.map((r) => mapProject(r as Record<string, unknown>));
  }

  const db = getDb();
  return db.prepare(`
    SELECT * FROM projects WHERE github_url IS NOT NULL
    AND (gh_last_synced IS NULL OR gh_last_synced < datetime('now', '-${minutes} minutes'))
  `).all() as Project[];
}

export async function listReminders(projectId?: number): Promise<Reminder[]> {
  const sb = getSupabase();
  if (sb) {
    let query = sb.from('reminders').select('*');
    if (typeof projectId === 'number') query = query.eq('project_id', projectId);
    const rows = await requireMany(query.order('created_at', { ascending: true }));
    return rows.map((r) => mapReminder(r as Record<string, unknown>));
  }

  const db = getDb();
  return projectId
    ? db.prepare('SELECT * FROM reminders WHERE project_id = ?').all(projectId) as Reminder[]
    : db.prepare('SELECT * FROM reminders').all() as Reminder[];
}

export async function createReminder(payload: ReminderInsert): Promise<Reminder> {
  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('reminders').insert(payload).select('*').single());
    if (!row) throw new Error('Failed to create reminder');
    return mapReminder(row as Record<string, unknown>);
  }

  const db = getDb();
  const result = db.prepare(`
    INSERT INTO reminders (project_id, type, config, message, channels, next_send)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(payload.project_id, payload.type, payload.config, payload.message ?? null, payload.channels, payload.next_send ?? null);
  return db.prepare('SELECT * FROM reminders WHERE id = ?').get(result.lastInsertRowid) as Reminder;
}

export async function updateReminder(id: number, updates: ReminderUpdate): Promise<Reminder | null> {
  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('reminders').update(updates).eq('id', id).select('*').maybeSingle());
    return row ? mapReminder(row as Record<string, unknown>) : null;
  }

  const db = getDb();
  const fields = Object.keys(updates);
  if (fields.length === 0) return getReminder(id);
  const setClauses = fields.map((f) => `${f} = ?`).join(', ');
  const values = fields.map((f) => updates[f as keyof ReminderUpdate]);
  db.prepare(`UPDATE reminders SET ${setClauses} WHERE id = ?`).run(...values, id);
  return getReminder(id);
}

export async function getReminder(id: number): Promise<Reminder | null> {
  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('reminders').select('*').eq('id', id).maybeSingle());
    return row ? mapReminder(row as Record<string, unknown>) : null;
  }

  const db = getDb();
  return (db.prepare('SELECT * FROM reminders WHERE id = ?').get(id) as Reminder | undefined) ?? null;
}

export async function deleteReminder(id: number): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from('reminders').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = getDb();
  db.prepare('DELETE FROM reminders WHERE id = ?').run(id);
}

export async function listActiveReminders(): Promise<Reminder[]> {
  const sb = getSupabase();
  if (sb) {
    const rows = await requireMany(sb.from('reminders').select('*').eq('active', 1));
    return rows.map((r) => mapReminder(r as Record<string, unknown>));
  }

  const db = getDb();
  return db.prepare('SELECT * FROM reminders WHERE active = 1').all() as Reminder[];
}

export async function insertNotificationLog(payload: NotificationLogInsert): Promise<NotificationLog | null> {
  const sb = getSupabase();
  if (sb) {
    const row = await requireSingle(sb.from('notification_log').insert(payload).select('*').maybeSingle());
    return row ? mapNotificationLog(row as Record<string, unknown>) : null;
  }

  const db = getDb();
  const result = db.prepare(`
    INSERT INTO notification_log (project_id, reminder_id, channel, message, status, error)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(payload.project_id, payload.reminder_id, payload.channel, payload.message, payload.status, payload.error);
  return db.prepare('SELECT * FROM notification_log WHERE id = ?').get(result.lastInsertRowid) as NotificationLog;
}
