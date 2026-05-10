# PRD: Project Monitor

## Problem

Developer dengan banyak project (SaaS, opensource, personal) sering lupa project yang pernah dibuat, tidak tahu sudah sampai mana, dan tidak ada sistem yang mengingatkan untuk kembali mengerjakan project yang terbengkalai.

## Goal

Web app lokal untuk tracking semua project — termasuk status GitHub, phase development, dan sistem reminder otomatis ke beberapa channel notifikasi.

## Users

Satu orang (owner sendiri). Tidak perlu auth, tidak perlu multi-user.

---

## Features

### F1 — Project Management
- [ ] Tambah / edit / hapus project
- [ ] Field: nama, deskripsi, tipe (SaaS / opensource / personal), phase, next_step, blocked_by, github_url, live_url
- [ ] Phase: `idea → building → mvp → launched → maintaining → dead`

**Status**: UI selesai, API selesai.

---

### F2 — GitHub Integration
- [ ] Sync otomatis data dari GitHub API tiap 6 jam
- [ ] Data yang ditarik: last commit date, open issues, stars, language, commit count 30 hari, default branch
- [ ] Sync manual per-project (tombol di card)
- [ ] Support GitHub token untuk private repo dan rate limit lebih tinggi

**Status**: API + lib selesai. Perlu GitHub token untuk private repos.

---

### F3 — Idle Detection
- [ ] Project aktif (bukan `dead`) tapi >14 hari no commit → kuning warning di card
- [ ] >30 hari no commit → merah warning di card
- [ ] Auto-reminder kirim notifikasi jika idle melewati threshold

**Status**: UI warning selesai. Reminder engine selesai.

---

### F4 — Reminder System

**3 tipe reminder:**

| Tipe | Kapan kirim |
|------|------------|
| `auto_idle` | Otomatis kalau project tidak disentuh > X hari |
| `scheduled` | Terjadwal mingguan, contoh: setiap Senin jam 09:00 |
| `manual` | Sekali pada tanggal & jam tertentu |

**Channel notifikasi:**

| Channel | Status |
|---------|--------|
| macOS native notification | Siap, tanpa konfigurasi |
| Telegram bot | Perlu bot token + chat ID |
| Email (Gmail SMTP) | Perlu Gmail App Password |

**Status**: Engine selesai. Perlu konfigurasi credentials di Settings.

---

### F5 — Dashboard UI
- [ ] Grid card semua project
- [ ] Filter by phase, type
- [ ] Search by nama / deskripsi
- [ ] Stats: total project, berapa aktif, berapa idle
- [ ] Sort by last updated (default)

**Status**: Selesai.

---

### F6 — Settings
- [ ] Simpan credentials: Telegram token/chat ID, Gmail user/password
- [ ] Test notifikasi per channel
- [ ] GitHub token

**Status**: Selesai.

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Framework | Next.js 15 (App Router) |
| Database | SQLite (better-sqlite3) |
| UI | Tailwind CSS + lucide-react |
| Notifikasi | osascript, Telegram API, nodemailer |
| GitHub | GitHub REST API v3 |
| Cron | System crontab → POST /api/cron tiap jam |

---

## File Structure

```
monitoring/
├── app/
│   ├── page.tsx              # Dashboard utama
│   ├── layout.tsx
│   └── api/
│       ├── projects/         # CRUD + sync
│       ├── reminders/        # CRUD reminders
│       ├── notifications/    # Test notifikasi
│       ├── cron/             # Trigger sync + reminder engine
│       └── settings/         # Read/write settings
├── components/
│   ├── ProjectModal.tsx      # Add/edit project
│   ├── ReminderModal.tsx     # Manage reminders
│   └── SettingsModal.tsx     # Notification settings
├── lib/
│   ├── db.ts                 # SQLite schema + types
│   ├── github.ts             # GitHub API client
│   ├── notifications.ts      # macOS / Telegram / Email sender
│   └── reminder-engine.ts   # Cek dan kirim reminder
├── scripts/
│   └── setup-cron.sh         # Setup system crontab
├── data/
│   └── monitor.db            # Database (auto-created)
└── .env.local                # Credentials (tidak di-commit)
```

---

## Setup Steps

1. **Jalankan app**: `npm run dev` → buka `http://localhost:3000`
2. **Buka Settings** → masukkan credentials Telegram dan Gmail
3. **Test notifikasi** di Settings sebelum buat reminder
4. **Setup cron**: `bash scripts/setup-cron.sh` → auto-sync tiap jam
5. **Tambah project** → pasang GitHub URL → sync

---

## Telegram Setup (belum punya bot)

1. Buka Telegram → cari `@BotFather` → `/newbot`
2. Ikuti instruksi → copy bot token
3. Buka bot kamu → kirim pesan apapun
4. Chat `@userinfobot` → copy angka "Id" (itu chat ID kamu)
5. Masukkan keduanya di Settings

---

## Backlog (tidak di MVP ini)

- [ ] Apple Calendar integration (generate .ics / CalDAV)
- [ ] Notion integration (create task via API)
- [ ] Mobile view optimization
- [ ] Project tags / labels
- [ ] Activity timeline per project
- [ ] Export data ke CSV
- [ ] Deploy ke VPS (dengan PM2 + nginx)
