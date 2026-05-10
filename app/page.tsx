'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { formatDistanceToNow, parseISO, differenceInDays } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import {
  Plus, Settings, Star, GitBranch, AlertCircle,
  Clock, ExternalLink, GitFork, Bell, Filter, Search, Zap,
  ChevronDown, LogOut, CircleUserRound
} from 'lucide-react';
import { ProjectModal } from '@/components/ProjectModal';
import { ReminderModal } from '@/components/ReminderModal';
import { SettingsModal } from '@/components/SettingsModal';
import { ImportReposModal } from '@/components/ImportReposModal';
import type { Project } from '@/lib/db';

type GithubUser = {
  authenticated: boolean;
  login?: string;
  name?: string;
  avatar?: string;
};

type AutoSyncResult = {
  eligible?: number;
  synced?: number;
  failed?: number;
};

const PHASE_CONFIG = {
  idea:        { label: 'Idea',        color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  building:    { label: 'Building',    color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  mvp:         { label: 'MVP',         color: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' },
  launched:    { label: 'Launched',    color: 'bg-green-500/20 text-green-300 border-green-500/30' },
  maintaining: { label: 'Maintaining', color: 'bg-teal-500/20 text-teal-300 border-teal-500/30' },
  dead:        { label: 'Dead',        color: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
};

const TYPE_CONFIG = {
  saas:       { label: 'SaaS',       color: 'text-violet-400' },
  opensource: { label: 'Open Source', color: 'text-orange-400' },
  personal:   { label: 'Personal',   color: 'text-sky-400' },
};

const AUTO_SYNC_INTERVAL_MS = 10 * 60 * 1000;

function parseAppDate(dateString: string): Date {
  if (dateString.includes('T')) return parseISO(dateString);
  return new Date(`${dateString.replace(' ', 'T')}Z`);
}

function getRelativeTime(dateString: string): string {
  return formatDistanceToNow(parseAppDate(dateString), { locale: localeId, addSuffix: true });
}

function getIdleDays(project: Project): number | null {
  if (!project.gh_last_commit) return null;
  return differenceInDays(new Date(), parseISO(project.gh_last_commit));
}

function IdleWarning({ days }: { days: number }) {
  if (days < 14) return null;
  const level = days >= 30 ? 'text-red-400' : 'text-yellow-400';
  return (
    <span className={`flex items-center gap-1 text-xs ${level}`}>
      <AlertCircle size={12} />
      Idle {days}d
    </span>
  );
}

function ProjectCard({
  project,
  onEdit,
  onReminder,
  onDelete,
}: {
  project: Project;
  onEdit: (p: Project) => void;
  onReminder: (p: Project) => void;
  onDelete: (id: number) => void;
}) {
  const lastSyncedText = project.gh_last_synced ? getRelativeTime(project.gh_last_synced) : null;
  const phase = PHASE_CONFIG[project.phase] ?? PHASE_CONFIG.idea;
  const type = TYPE_CONFIG[project.type] ?? TYPE_CONFIG.personal;
  const idleDays = getIdleDays(project);
  const isDead = project.phase === 'dead';

  return (
    <div className={`relative flex flex-col gap-3 rounded-xl border p-4 transition-all hover:border-gray-600
      ${isDead ? 'border-gray-800 bg-gray-900/30 opacity-60' : 'border-gray-800 bg-gray-900/70'}
      ${idleDays && idleDays >= 30 ? 'border-red-900/50' : ''}
      ${idleDays && idleDays >= 14 && idleDays < 30 ? 'border-yellow-900/50' : ''}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-gray-100 truncate">{project.name}</h3>
            <span className={`text-xs font-medium ${type.color}`}>{type.label}</span>
          </div>
          {(project.description || project.gh_description) && (
            <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">
              {project.description || project.gh_description}
            </p>
          )}
        </div>
        <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full border font-medium ${phase.color}`}>
          {phase.label}
        </span>
      </div>

      {/* GitHub stats */}
      {project.github_url && (
        <div className="flex items-center gap-3 text-xs text-gray-400">
          {project.gh_stars > 0 && (
            <span className="flex items-center gap-1">
              <Star size={11} className="text-yellow-400" />
              {project.gh_stars}
            </span>
          )}
          {project.gh_open_issues > 0 && (
            <span className="flex items-center gap-1">
              <GitBranch size={11} className="text-blue-400" />
              {project.gh_open_issues} issues
            </span>
          )}
          {project.gh_language && (
            <span className="text-gray-500">{project.gh_language}</span>
          )}
          {project.gh_last_commit && (
            <span className="flex items-center gap-1 ml-auto">
              <Clock size={11} />
              {formatDistanceToNow(parseISO(project.gh_last_commit), { locale: localeId, addSuffix: true })}
            </span>
          )}
          {idleDays !== null && <IdleWarning days={idleDays} />}
        </div>
      )}

      {/* Next step */}
      {project.next_step && (
        <div className="text-xs text-gray-300 bg-gray-800/50 rounded-lg px-3 py-2 border border-gray-700/50">
          <span className="text-gray-500 mr-1">→</span>
          {project.next_step}
        </div>
      )}
      {project.blocked_by && (
        <div className="text-xs text-red-300 bg-red-950/30 rounded-lg px-3 py-2 border border-red-900/30">
          <span className="text-red-500 mr-1">⚠ Blocked:</span>
          {project.blocked_by}
        </div>
      )}

      {project.github_url && (
        <div className="text-[11px] text-gray-500 -mt-1">
          {lastSyncedText ? `Last synced ${lastSyncedText}` : 'Belum pernah sync'}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1 border-t border-gray-800">
        <button
          onClick={() => onEdit(project)}
          className="text-xs text-gray-400 hover:text-gray-200 transition-colors px-2 py-1 rounded hover:bg-gray-800"
        >
          Edit
        </button>
        <button
          onClick={() => onReminder(project)}
          className="text-xs text-gray-400 hover:text-blue-300 transition-colors px-2 py-1 rounded hover:bg-gray-800"
        >
          <Bell size={11} className="inline mr-1" />
          Reminder
        </button>
        <div className="flex items-center gap-1 ml-auto">
          {project.github_url && (
            <a
              href={project.github_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-500 hover:text-gray-300 transition-colors p-1 rounded hover:bg-gray-800"
            >
              <GitFork size={13} />
            </a>
          )}
          {project.live_url && (
            <a
              href={project.live_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-500 hover:text-gray-300 transition-colors p-1 rounded hover:bg-gray-800"
            >
              <ExternalLink size={13} />
            </a>
          )}
          <button
            onClick={() => onDelete(project.id)}
            className="text-gray-600 hover:text-red-400 transition-colors p-1 rounded hover:bg-gray-800 ml-1"
            title="Delete project"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterPhase, setFilterPhase] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [reminderProject, setReminderProject] = useState<Project | null>(null);
  const [ghUser, setGhUser] = useState<GithubUser | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const autoSyncInFlightRef = useRef(false);

  const fetchProjects = useCallback(async () => {
    const res = await fetch('/api/projects');
    const data = await res.json();
    setProjects(data);
    setLoading(false);
  }, []);

  const fetchGhUser = useCallback(async () => {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    setGhUser(data);
  }, []);

  useEffect(() => { fetchProjects(); fetchGhUser(); }, [fetchProjects, fetchGhUser]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const auth = params.get('auth');
    if (!auth) return;

    if (auth === 'success') {
      toast.success('Login GitHub berhasil');
    } else if (auth === 'missing_config') {
      toast.error('Konfigurasi GitHub belum lengkap');
    } else if (auth === 'token_error') {
      toast.error('Gagal menukar code GitHub menjadi token');
    } else {
      toast.error('Login GitHub gagal');
    }

    params.delete('auth');
    const query = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const autoSync = useCallback(async ({ showErrorToast = false }: { showErrorToast?: boolean } = {}) => {
    if (autoSyncInFlightRef.current) return;

    autoSyncInFlightRef.current = true;
    setSyncing(true);

    try {
      const res = await fetch('/api/cron', { method: 'POST' });
      const data = await res.json().catch(() => null) as AutoSyncResult | null;
      if (!res.ok) {
        throw new Error((data as { error?: string } | null)?.error || 'Gagal auto sync project');
      }

      if ((data?.eligible ?? 0) > 0) {
        await fetchProjects();
      }
    } catch (error) {
      if (showErrorToast) {
        toast.error('Auto sync gagal', {
          description: error instanceof Error ? error.message : 'Terjadi kesalahan.',
        });
      }
    } finally {
      autoSyncInFlightRef.current = false;
      setSyncing(false);
    }
  }, [fetchProjects]);

  useEffect(() => {
    autoSync();

    const intervalId = window.setInterval(() => {
      autoSync();
    }, AUTO_SYNC_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        autoSync();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [autoSync]);

  const handleLogout = async () => {
    const loadingToast = toast.loading('Logout GitHub...');
    setShowProfileMenu(false);

    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal logout GitHub');
      }

      setGhUser({ authenticated: false });
      toast.success('Logout GitHub berhasil');
    } catch (error) {
      toast.error('Logout GitHub gagal', {
        description: error instanceof Error ? error.message : 'Terjadi kesalahan.',
      });
    } finally {
      toast.dismiss(loadingToast);
    }
  };

  const handleDelete = async (id: number) => {
    const projectName = projects.find((p) => p.id === id)?.name ?? 'Project';
    if (!confirm(`Hapus ${projectName}?`)) return;

    const loadingToast = toast.loading(`Menghapus ${projectName}...`);

    try {
      const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal menghapus project');
      }

      setProjects((prev) => prev.filter((p) => p.id !== id));
      toast.success('Project dihapus', { description: projectName });
    } catch (error) {
      toast.error('Gagal menghapus project', {
        description: error instanceof Error ? error.message : 'Terjadi kesalahan.',
      });
    } finally {
      toast.dismiss(loadingToast);
    }
  };

  const filtered = projects.filter((p) => {
    const matchSearch = !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.description ?? '').toLowerCase().includes(search.toLowerCase());
    const matchPhase = filterPhase === 'all' || p.phase === filterPhase;
    const matchType = filterType === 'all' || p.type === filterType;
    return matchSearch && matchPhase && matchType;
  });

  const stats = {
    total: projects.length,
    active: projects.filter((p) => ['building', 'mvp', 'launched', 'maintaining'].includes(p.phase)).length,
    idle: projects.filter((p) => {
      const d = getIdleDays(p);
      return d !== null && d >= 14 && p.phase !== 'dead';
    }).length,
  };

  const latestSyncedProject = projects
    .filter((p) => p.gh_last_synced)
    .sort((a, b) => parseAppDate(b.gh_last_synced!).getTime() - parseAppDate(a.gh_last_synced!).getTime())[0];

  const lastSyncedSummary = syncing
    ? 'Auto syncing...'
    : latestSyncedProject?.gh_last_synced
      ? `Last synced ${getRelativeTime(latestSyncedProject.gh_last_synced)}`
      : 'Belum pernah sync';

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
              <Zap size={16} className="text-white" />
            </div>
            <div>
              <h1 className="font-bold text-gray-100">Project Monitor</h1>
              <p className="text-xs text-gray-500">{stats.total} projects · {stats.active} active · {stats.idle} idle</p>
              <p className="text-[11px] text-gray-600">{lastSyncedSummary} · auto sync 10m</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative" ref={profileMenuRef}>
              <button
                onClick={() => setShowProfileMenu((prev) => !prev)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-gray-700 hover:border-gray-600 transition-all text-gray-300 hover:text-white"
                title={syncing ? 'Auto syncing...' : 'Menu'}
              >
                {ghUser?.authenticated && ghUser.avatar ? (
                  <img src={ghUser.avatar} alt={ghUser.login} className="w-6 h-6 rounded-full" />
                ) : (
                  <CircleUserRound size={16} className="text-gray-500" />
                )}
                <span className="text-sm max-w-28 truncate">{ghUser?.authenticated ? ghUser.login : 'Menu'}</span>
                <div className="flex items-center gap-1">
                  {syncing && <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />}
                  <ChevronDown size={14} className={`text-gray-500 transition-transform ${showProfileMenu ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-gray-700 bg-gray-900 shadow-2xl overflow-hidden z-20">
                  <div className="px-3 py-2 border-b border-gray-800">
                    <p className="text-sm text-gray-200">{ghUser?.authenticated ? ghUser.name || ghUser.login : 'Belum login'}</p>
                    <p className="text-xs text-gray-500">{ghUser?.authenticated ? '@' + ghUser.login : 'Masuk dengan GitHub untuk import repo'}</p>
                  </div>

                  {ghUser?.authenticated ? (
                    <>
                      <button
                        onClick={() => { setShowProfileMenu(false); setShowImportModal(true); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
                      >
                        <GitFork size={14} />
                        Import Repo
                      </button>
                      <button
                        onClick={() => { setShowProfileMenu(false); setShowSettingsModal(true); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
                      >
                        <Settings size={14} />
                        Settings
                      </button>
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left text-red-300 hover:bg-red-950/40 hover:text-red-200 transition-colors"
                      >
                        <LogOut size={14} />
                        Logout GitHub
                      </button>
                    </>
                  ) : (
                    <>
                      <a
                        href="/api/auth/login"
                        onClick={() => { setShowProfileMenu(false); toast.message('Mengarahkan ke GitHub...'); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
                      >
                        <GitFork size={14} />
                        Login GitHub
                      </a>
                      <button
                        onClick={() => { setShowProfileMenu(false); setShowSettingsModal(true); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
                      >
                        <Settings size={14} />
                        Settings
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => { setEditingProject(null); setShowProjectModal(true); }}
              className="flex items-center gap-1.5 text-sm bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg transition-colors"
            >
              <Plus size={14} />
              Add Project
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="relative flex-1 min-w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Cari project..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-gray-900 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={13} className="text-gray-500" />
            <select
              value={filterPhase}
              onChange={(e) => setFilterPhase(e.target.value)}
              className="text-sm bg-gray-900 border border-gray-700 rounded-lg px-2 py-2 text-gray-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All phases</option>
              {Object.entries(PHASE_CONFIG).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="text-sm bg-gray-900 border border-gray-700 rounded-lg px-2 py-2 text-gray-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All types</option>
              {Object.entries(TYPE_CONFIG).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-40 rounded-xl bg-gray-900 animate-pulse border border-gray-800" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-900 border border-gray-800 flex items-center justify-center mb-4">
              <Zap size={24} className="text-gray-600" />
            </div>
            <p className="text-gray-400 font-medium">
              {projects.length === 0 ? 'Belum ada project' : 'Tidak ada yang cocok'}
            </p>
            <p className="text-gray-600 text-sm mt-1">
              {projects.length === 0 ? 'Klik "Add Project" untuk mulai' : 'Coba ubah filter'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onEdit={(p) => { setEditingProject(p); setShowProjectModal(true); }}
                onReminder={(p) => setReminderProject(p)}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </main>

      {showProjectModal && (
        <ProjectModal
          project={editingProject}
          onClose={() => setShowProjectModal(false)}
          onSave={async () => { await fetchProjects(); setShowProjectModal(false); }}
        />
      )}
      {reminderProject && (
        <ReminderModal
          project={reminderProject}
          onClose={() => setReminderProject(null)}
        />
      )}
      {showSettingsModal && (
        <SettingsModal onClose={() => setShowSettingsModal(false)} />
      )}
      {showImportModal && (
        <ImportReposModal
          onClose={() => setShowImportModal(false)}
          onImported={async () => { await fetchProjects(); }}
        />
      )}
    </div>
  );
}
