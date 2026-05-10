'use client';

import { useState, useEffect } from 'react';
import { X, Bell, Trash2 } from 'lucide-react';
import type { Project, Reminder } from '@/lib/db';

type Props = {
  project: Project;
  onClose: () => void;
};

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const CHANNELS = ['macos', 'telegram', 'email'] as const;

type Channel = typeof CHANNELS[number];

export function ReminderModal({ project, onClose }: Props) {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [type, setType] = useState<'auto_idle' | 'scheduled' | 'manual'>('auto_idle');
  const [channels, setChannels] = useState<Channel[]>(['macos']);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  // auto_idle config
  const [idleDays, setIdleDays] = useState(14);

  // scheduled config
  const [schedDay, setSchedDay] = useState(1); // Senin
  const [schedHour, setSchedHour] = useState(9);
  const [schedMin, setSchedMin] = useState(0);

  // manual config
  const [manualDate, setManualDate] = useState('');

  useEffect(() => {
    fetch(`/api/reminders?project_id=${project.id}`)
      .then((r) => r.json())
      .then(setReminders);
  }, [project.id]);

  const toggleChannel = (ch: Channel) => {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  };

  const handleAdd = async () => {
    if (channels.length === 0) { alert('Pilih minimal 1 channel'); return; }
    setSaving(true);

    let config: Record<string, unknown> = {};
    if (type === 'auto_idle') config = { threshold_days: idleDays };
    if (type === 'scheduled') config = { day: schedDay, hour: schedHour, minute: schedMin };
    if (type === 'manual') {
      if (!manualDate) { alert('Pilih tanggal'); setSaving(false); return; }
      config = { datetime: new Date(manualDate).toISOString() };
    }

    const res = await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project_id: project.id, type, config, message: message || null, channels }),
    });
    const newReminder = await res.json();
    setReminders((prev) => [...prev, newReminder]);
    setMessage('');
    setSaving(false);
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/reminders/${id}`, { method: 'DELETE' });
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const toggleActive = async (reminder: Reminder) => {
    await fetch(`/api/reminders/${reminder.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: reminder.active ? 0 : 1 }),
    });
    setReminders((prev) =>
      prev.map((r) => r.id === reminder.id ? { ...r, active: r.active ? 0 : 1 } : r)
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <div>
            <h2 className="font-semibold text-gray-100">Reminders</h2>
            <p className="text-xs text-gray-500">{project.name}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300"><X size={18} /></button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Existing reminders */}
          {reminders.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-gray-500 uppercase tracking-wide">Active Reminders</p>
              {reminders.map((r) => {
                const cfg = JSON.parse(r.config) as Record<string, unknown>;
                const chs = JSON.parse(r.channels) as string[];
                let label = '';
                if (r.type === 'auto_idle') label = `Idle > ${cfg.threshold_days} hari`;
                if (r.type === 'scheduled') label = `Tiap ${DAYS[cfg.day as number]} ${String(cfg.hour).padStart(2,'0')}:${String(cfg.minute).padStart(2,'0')}`;
                if (r.type === 'manual') label = `Sekali: ${new Date(cfg.datetime as string).toLocaleString('id-ID')}`;
                return (
                  <div key={r.id} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-gray-800/50 border border-gray-700/50">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-200">{label}</p>
                      <p className="text-xs text-gray-500">{chs.join(', ')}</p>
                      {r.message && <p className="text-xs text-gray-400 truncate">{r.message}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => toggleActive(r)}
                        className={`text-xs px-2 py-1 rounded-full border transition-all ${
                          r.active
                            ? 'text-green-300 border-green-800 bg-green-950/30'
                            : 'text-gray-500 border-gray-700'
                        }`}
                      >
                        {r.active ? 'ON' : 'OFF'}
                      </button>
                      <button onClick={() => handleDelete(r.id)} className="text-gray-600 hover:text-red-400 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add new reminder */}
          <div className="space-y-4 pt-2 border-t border-gray-800">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Tambah Reminder</p>

            {/* Type */}
            <div className="grid grid-cols-3 gap-2">
              {(['auto_idle', 'scheduled', 'manual'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`py-2 text-xs rounded-lg border transition-all ${
                    type === t
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                      : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                  }`}
                >
                  {t === 'auto_idle' ? 'Auto Idle' : t === 'scheduled' ? 'Terjadwal' : 'Manual'}
                </button>
              ))}
            </div>

            {/* Config by type */}
            {type === 'auto_idle' && (
              <div>
                <label className="block text-xs text-gray-400 mb-1">Kirim notif kalau idle lebih dari...</label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={7} max={60} step={1}
                    value={idleDays}
                    onChange={(e) => setIdleDays(Number(e.target.value))}
                    className="flex-1"
                  />
                  <span className="text-sm text-gray-300 w-16">{idleDays} hari</span>
                </div>
              </div>
            )}

            {type === 'scheduled' && (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Hari</label>
                  <select
                    value={schedDay}
                    onChange={(e) => setSchedDay(Number(e.target.value))}
                    className="w-full px-2 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
                  >
                    {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Jam</label>
                  <input
                    type="number" min={0} max={23}
                    value={schedHour}
                    onChange={(e) => setSchedHour(Number(e.target.value))}
                    className="w-full px-2 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Menit</label>
                  <input
                    type="number" min={0} max={59} step={5}
                    value={schedMin}
                    onChange={(e) => setSchedMin(Number(e.target.value))}
                    className="w-full px-2 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {type === 'manual' && (
              <div>
                <label className="block text-xs text-gray-400 mb-1">Tanggal & Waktu</label>
                <input
                  type="datetime-local"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            {/* Channels */}
            <div>
              <label className="block text-xs text-gray-400 mb-2">Channel Notifikasi</label>
              <div className="flex gap-2">
                {CHANNELS.map((ch) => (
                  <button
                    key={ch}
                    onClick={() => toggleChannel(ch)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${
                      channels.includes(ch)
                        ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                        : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    {ch === 'macos' ? 'macOS' : ch === 'telegram' ? 'Telegram' : 'Email'}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom message */}
            <div>
              <label className="block text-xs text-gray-400 mb-1">Pesan Custom (opsional)</label>
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Biarkan kosong untuk pesan otomatis"
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              onClick={handleAdd}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-2.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors disabled:opacity-50"
            >
              <Bell size={14} />
              {saving ? 'Menyimpan...' : 'Tambah Reminder'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
