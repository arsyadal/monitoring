'use client';

import { useState, useEffect } from 'react';
import { X, Send } from 'lucide-react';

type Props = { onClose: () => void };

type Settings = {
  telegram_bot_token?: string;
  telegram_chat_id?: string;
  gmail_user?: string;
  gmail_app_password?: string;
  gmail_to?: string;
  github_token?: string;
};

export function SettingsModal({ onClose }: Props) {
  const [settings, setSettings] = useState<Settings>({});
  const [saving, setSaving] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, boolean | null>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch('/api/settings').then((r) => r.json()).then(setSettings);
  }, []);

  const set = (key: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setSettings((s) => ({ ...s, [key]: e.target.value }));

  const handleSave = async () => {
    setSaving(true);
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        telegram_bot_token: settings.telegram_bot_token ?? '',
        telegram_chat_id: settings.telegram_chat_id ?? '',
        gmail_user: settings.gmail_user ?? '',
        gmail_app_password: settings.gmail_app_password ?? '',
        gmail_to: settings.gmail_to ?? '',
        github_token: settings.github_token ?? '',
      }),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const testChannel = async (channel: 'macos' | 'telegram' | 'email') => {
    setTestResults((p) => ({ ...p, [channel]: null }));
    const res = await fetch('/api/notifications/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channels: [channel] }),
    });
    const data = await res.json();
    setTestResults((p) => ({ ...p, [channel]: data[channel]?.success ?? false }));
  };

  const TestButton = ({ channel }: { channel: 'macos' | 'telegram' | 'email' }) => {
    const result = testResults[channel];
    return (
      <button
        type="button"
        onClick={() => testChannel(channel)}
        className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg border transition-all ${
          result === true ? 'text-green-300 border-green-700 bg-green-950/30' :
          result === false ? 'text-red-300 border-red-700 bg-red-950/30' :
          result === null ? 'text-yellow-300 border-yellow-700 opacity-70' :
          'text-gray-400 border-gray-700 hover:border-gray-600'
        }`}
      >
        <Send size={10} />
        {result === null ? '...' : result === true ? 'OK!' : result === false ? 'Gagal' : 'Test'}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <h2 className="font-semibold text-gray-100">Settings</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300"><X size={18} /></button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* macOS */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-200">macOS Notification</h3>
              <TestButton channel="macos" />
            </div>
            <p className="text-xs text-gray-500">Tidak perlu konfigurasi. Langsung jalan.</p>
          </section>

          {/* Telegram */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-200">Telegram</h3>
              <TestButton channel="telegram" />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Bot Token</label>
                <input
                  type="password"
                  value={settings.telegram_bot_token ?? ''}
                  onChange={set('telegram_bot_token')}
                  placeholder="123456789:ABCdef..."
                  className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Chat ID</label>
                <input
                  type="text"
                  value={settings.telegram_chat_id ?? ''}
                  onChange={set('telegram_chat_id')}
                  placeholder="Dapatkan dari @userinfobot"
                  className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <p className="text-xs text-gray-500">
                1. Buka bot kamu di Telegram → kirim pesan apapun<br />
                2. Chat dengan @userinfobot → copy &ldquo;Id&rdquo; ke sini
              </p>
            </div>
          </section>

          {/* Gmail */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-200">Gmail</h3>
              <TestButton channel="email" />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Gmail Address</label>
                <input
                  type="email"
                  value={settings.gmail_user ?? ''}
                  onChange={set('gmail_user')}
                  placeholder="kamu@gmail.com"
                  className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">App Password (16 digit)</label>
                <input
                  type="password"
                  value={settings.gmail_app_password ?? ''}
                  onChange={set('gmail_app_password')}
                  placeholder="xxxx xxxx xxxx xxxx"
                  className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Kirim Ke (kosongkan = kirim ke diri sendiri)</label>
                <input
                  type="email"
                  value={settings.gmail_to ?? ''}
                  onChange={set('gmail_to')}
                  placeholder="tujuan@gmail.com"
                  className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </section>

          {/* GitHub */}
          <section>
            <h3 className="text-sm font-medium text-gray-200 mb-3">GitHub Token (opsional)</h3>
            <input
              type="password"
              value={settings.github_token ?? ''}
              onChange={set('github_token')}
              placeholder="ghp_... (untuk private repos & rate limit lebih tinggi)"
              className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />
          </section>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-2.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : saved ? 'Tersimpan!' : 'Simpan Settings'}
          </button>
        </div>
      </div>
    </div>
  );
}
