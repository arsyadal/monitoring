'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import type { Project } from '@/lib/db';

type Props = {
  project: Project | null;
  onClose: () => void;
  onSave: () => void | Promise<void>;
};

const PHASES = ['idea', 'building', 'mvp', 'launched', 'maintaining', 'dead'] as const;
const TYPES = ['personal', 'saas', 'opensource'] as const;

export function ProjectModal({ project, onClose, onSave }: Props) {
  const [form, setForm] = useState({
    name: project?.name ?? '',
    description: project?.description ?? '',
    type: project?.type ?? 'personal',
    github_url: project?.github_url ?? '',
    live_url: project?.live_url ?? '',
    phase: project?.phase ?? 'idea',
    next_step: project?.next_step ?? '',
    blocked_by: project?.blocked_by ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Nama project wajib diisi'); return; }
    setSaving(true);
    setError('');

    const payload = {
      ...form,
      description: form.description || null,
      github_url: form.github_url || null,
      live_url: form.live_url || null,
      next_step: form.next_step || null,
      blocked_by: form.blocked_by || null,
    };

    const loadingToast = toast.loading(project ? 'Menyimpan perubahan...' : 'Menambahkan project...');

    try {
      const res = await fetch(project ? `/api/projects/${project.id}` : '/api/projects', {
        method: project ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal menyimpan project');
      }

      await onSave();
      toast.success(project ? 'Project berhasil diperbarui' : 'Project berhasil ditambahkan', {
        description: form.name.trim(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menyimpan. Coba lagi.';
      setError(message);
      toast.error(project ? 'Gagal memperbarui project' : 'Gagal menambahkan project', {
        description: message,
      });
    } finally {
      toast.dismiss(loadingToast);
      setSaving(false);
    }
  };

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <h2 className="font-semibold text-gray-100">{project ? 'Edit Project' : 'Tambah Project'}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Nama Project *</label>
              <input
                type="text"
                value={form.name}
                onChange={set('name')}
                placeholder="e.g. My SaaS App"
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">Tipe</label>
              <select
                value={form.type}
                onChange={set('type')}
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
              >
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">Phase</label>
              <select
                value={form.phase}
                onChange={set('phase')}
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
              >
                {PHASES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>

            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Deskripsi</label>
              <textarea
                value={form.description}
                onChange={set('description')}
                rows={2}
                placeholder="Apa yang dibangun?"
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">GitHub URL</label>
              <input
                type="url"
                value={form.github_url}
                onChange={set('github_url')}
                placeholder="https://github.com/username/repo"
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Live URL</label>
              <input
                type="url"
                value={form.live_url}
                onChange={set('live_url')}
                placeholder="https://myapp.com"
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Next Step</label>
              <input
                type="text"
                value={form.next_step}
                onChange={set('next_step')}
                placeholder="e.g. Implement auth, Fix bug di checkout, ..."
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Blocked By</label>
              <input
                type="text"
                value={form.blocked_by}
                onChange={set('blocked_by')}
                placeholder="e.g. Perlu API key dari stripe, ..."
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-sm text-gray-400 border border-gray-700 rounded-lg hover:border-gray-600 hover:text-gray-200 transition-all"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
