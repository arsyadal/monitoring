#!/bin/bash
# Setup cron job untuk auto-sync GitHub dan kirim reminders

APP_URL="http://localhost:3002"
CRON_JOB="0 * * * * curl -s -X POST ${APP_URL}/api/cron >> /tmp/project-monitor-cron.log 2>&1"

# Check if already exists
if crontab -l 2>/dev/null | grep -q "project-monitor"; then
  echo "Cron job sudah ada."
else
  (crontab -l 2>/dev/null; echo "# project-monitor: sync GitHub + send reminders"; echo "$CRON_JOB") | crontab -
  echo "Cron job berhasil ditambahkan!"
  echo "Akan berjalan setiap jam."
fi

echo ""
echo "Cron jobs aktif:"
crontab -l | grep "project-monitor" -A 1
