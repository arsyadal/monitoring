'use client';

import { useState, useEffect, useMemo } from 'react';
import { X, Search, GitFork, Star, Lock, Check, Loader2, SortAsc } from 'lucide-react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { toast } from 'sonner';

type GHRepo = {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  private: boolean;
  language: string | null;
  stars: number;
  open_issues: number;
  pushed_at: string;
  created_at: string;
  default_branch: string;
  already_tracked: boolean;
};

type Props = {
  onClose: () => void;
  onImported: () => void | Promise<void>;
};

const SORT_OPTIONS = [
  { value: 'pushed', label: 'Terakhir disentuh' },
  { value: 'created', label: 'Terbaru dibuat' },
  { value: 'stars', label: 'Paling banyak stars' },
];

const LANG_COLORS: Record<string, string> = {
  TypeScript: 'bg-blue-400',
  JavaScript: 'bg-yellow-400',
  Python: 'bg-green-400',
  Rust: 'bg-orange-500',
  Go: 'bg-cyan-400',
  Java: 'bg-red-500',
  'C++': 'bg-pink-500',
  CSS: 'bg-purple-400',
  HTML: 'bg-orange-400',
  Swift: 'bg-orange-500',
  Kotlin: 'bg-violet-500',
  Dart: 'bg-sky-400',
};

export function ImportReposModal({ onClose, onImported }: Props) {
  const [repos, setRepos] = useState<GHRepo[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('pushed');
  const [search, setSearch] = useState('');
  const [showForks, setShowForks] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const loadRepos = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/github/repos?sort=${sort}&forks=${showForks}`);
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data?.error || 'Gagal memuat repo GitHub');
        }

        setRepos(Array.isArray(data) ? data : []);
      } catch (error) {
        setRepos([]);
        toast.error('Gagal memuat repo GitHub', {
          description: error instanceof Error ? error.message : 'Coba lagi sebentar.',
        });
      } finally {
        setLoading(false);
      }
    };

    loadRepos();
  }, [sort, showForks]);

  const filtered = useMemo(() => {
    if (!search) return repos;
    const q = search.toLowerCase();
    return repos.filter(
      (r) => r.name.toLowerCase().includes(q) || (r.description ?? '').toLowerCase().includes(q)
    );
  }, [repos, search]);

  const toggle = (url: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  const selectAll = () => {
    const untracked = filtered.filter((r) => !r.already_tracked).map((r) => r.html_url);
    setSelected(new Set(untracked));
  };

  const handleImport = async () => {
    if (selected.size === 0) return;

    const toImport = repos.filter((r) => selected.has(r.html_url));
    const loadingToast = toast.loading(`Mengimpor ${toImport.length} repo...`);

    setImporting(true);

    let successCount = 0;
    let failedCount = 0;

    try {
      for (const repo of toImport) {
        try {
          const res = await fetch('/api/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: repo.name,
              description: repo.description,
              type: 'personal',
              github_url: repo.html_url,
              phase: 'building',
            }),
          });

          const data = await res.json().catch(() => null);
          if (!res.ok) {
            throw new Error(data?.error || `HTTP ${res.status}`);
          }

          successCount++;
          toast.success(`${repo.name} berhasil diimport`);
        } catch (error) {
          failedCount++;
          toast.error(`Gagal import ${repo.name}`, {
            description: error instanceof Error ? error.message : 'Terjadi kesalahan.',
          });
        }
      }

      toast.dismiss(loadingToast);
      await onImported();

      if (successCount > 0) {
        toast.success(`Import selesai`, {
          description: `${successCount} repo berhasil ditambahkan${failedCount > 0 ? `, ${failedCount} gagal` : ''}.`,
        });
      } else {
        toast.error('Import gagal', {
          description: 'Tidak ada repo yang berhasil diimport.',
        });
      }

      setSelected(new Set());
      onClose();
    } finally {
      toast.dismiss(loadingToast);
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 shrink-0">
          <div>
            <h2 className="font-semibold text-gray-100">Import dari GitHub</h2>
            <p className="text-xs text-gray-500">
              {loading ? 'Memuat repo...' : `${repos.length} repo ditemukan`}
              {selected.size > 0 && ` · ${selected.size} dipilih`}
            </p>
          </div>
          <button onClick={onClose} disabled={importing} className="text-gray-500 hover:text-gray-300 transition-colors disabled:opacity-40">
            <X size={18} />
          </button>
        </div>

        {/* Controls */}
        <div className="px-6 py-3 border-b border-gray-800 flex flex-wrap items-center gap-3 shrink-0">
          <div className="relative flex-1 min-w-40">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Cari repo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <SortAsc size={13} className="text-gray-500" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="text-sm bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-gray-300 focus:outline-none focus:border-blue-500"
            >
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showForks}
              onChange={(e) => setShowForks(e.target.checked)}
              className="rounded"
            />
            Tampilkan fork
          </label>
          <button
            onClick={selectAll}
            className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
          >
            Pilih semua
          </button>
        </div>

        {/* Repo list */}
        <div className="flex-1 overflow-y-auto px-6 py-3 space-y-2">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 size={24} className="animate-spin text-gray-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500 text-sm">Tidak ada repo ditemukan</div>
          ) : (
            filtered.map((repo) => {
              const isSelected = selected.has(repo.html_url);
              const isTracked = repo.already_tracked;
              return (
                <div
                  key={repo.id}
                  onClick={() => !isTracked && toggle(repo.html_url)}
                  className={`flex items-start gap-3 p-3 rounded-xl border transition-all
                    ${isTracked ? 'border-gray-800 bg-gray-900/30 opacity-50 cursor-not-allowed' :
                    isSelected ? 'border-blue-500/60 bg-blue-950/20 cursor-pointer' :
                    'border-gray-800 bg-gray-800/30 hover:border-gray-700 cursor-pointer'}`}
                >
                  {/* Checkbox */}
                  <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all
                    ${isTracked ? 'border-green-700 bg-green-900/40' :
                    isSelected ? 'border-blue-500 bg-blue-600' :
                    'border-gray-600'}`}
                  >
                    {isTracked ? <Check size={10} className="text-green-400" /> :
                     isSelected ? <Check size={10} className="text-white" /> : null}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-gray-200 truncate">{repo.name}</span>
                      {repo.private && <Lock size={11} className="text-gray-500 shrink-0" />}
                      {isTracked && <span className="text-xs text-green-500">sudah ditambahkan</span>}
                    </div>
                    {repo.description && (
                      <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{repo.description}</p>
                    )}
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-500">
                      {repo.language && (
                        <span className="flex items-center gap-1">
                          <span className={`w-2 h-2 rounded-full ${LANG_COLORS[repo.language] ?? 'bg-gray-500'}`} />
                          {repo.language}
                        </span>
                      )}
                      {repo.stars > 0 && (
                        <span className="flex items-center gap-1">
                          <Star size={11} className="text-yellow-500" />
                          {repo.stars}
                        </span>
                      )}
                      {repo.open_issues > 0 && (
                        <span className="flex items-center gap-1">
                          <GitFork size={11} />
                          {repo.open_issues} issues
                        </span>
                      )}
                      <span className="ml-auto">
                        {formatDistanceToNow(parseISO(repo.pushed_at), { locale: localeId, addSuffix: true })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 ml-auto">
            <button
              onClick={onClose}
              disabled={importing}
              className="px-4 py-2 text-sm text-gray-400 border border-gray-700 rounded-lg hover:border-gray-600 hover:text-gray-200 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Tutup
            </button>
            <button
              onClick={handleImport}
              disabled={selected.size === 0 || importing}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {importing && <Loader2 size={13} className="animate-spin" />}
              Import {selected.size > 0 ? `${selected.size} repo` : 'repo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
