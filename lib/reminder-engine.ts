import { type Project, type Reminder } from './db';
import { sendNotification, type Channel } from './notifications';
import { differenceInDays, parseISO, addWeeks, nextDay, setHours, setMinutes } from 'date-fns';
import { getProject, insertNotificationLog, listActiveReminders, updateReminder } from './store';

type IdleConfig = { threshold_days: number };
type ScheduledConfig = { day: number; hour: number; minute: number }; // day: 0=Sun..6=Sat
type ManualConfig = { datetime: string };

function getDaysSinceLastCommit(project: Project): number | null {
  if (!project.gh_last_commit) return null;
  return differenceInDays(new Date(), parseISO(project.gh_last_commit));
}

function buildIdleMessage(project: Project, days: number): string {
  return [
    `🔔 Project "${project.name}" belum disentuh ${days} hari.`,
    project.next_step ? `Next step: ${project.next_step}` : '',
    project.github_url ? `Repo: ${project.github_url}` : '',
  ].filter(Boolean).join('\n');
}

function buildScheduledMessage(project: Project): string {
  return [
    `📅 Reminder: cek project "${project.name}"`,
    project.next_step ? `Next step: ${project.next_step}` : 'Belum ada next step yang dicatat.',
    project.blocked_by ? `Blocked by: ${project.blocked_by}` : '',
  ].filter(Boolean).join('\n');
}

function calcNextScheduled(config: ScheduledConfig): Date {
  const now = new Date();
  // Find next occurrence of the target day
  const target = nextDay(now, config.day as 0 | 1 | 2 | 3 | 4 | 5 | 6);
  const result = setMinutes(setHours(target, config.hour), config.minute);
  if (result <= now) {
    return addWeeks(result, 1);
  }
  return result;
}

export async function runReminderEngine(): Promise<void> {
  const now = new Date();

  const reminders = await listActiveReminders();

  for (const reminder of reminders) {
    const project = await getProject(reminder.project_id) as Project | null;
    if (!project) continue;
    const channels = JSON.parse(reminder.channels) as Channel[];
    let shouldSend = false;
    let message = reminder.message || '';
    let title = `Project Monitor: ${project.name}`;

    if (reminder.type === 'auto_idle') {
      const config = JSON.parse(reminder.config) as IdleConfig;
      const days = getDaysSinceLastCommit(project);
      if (days !== null && days >= config.threshold_days) {
        // Don't spam — only send once per threshold period
        const lastSent = reminder.last_sent ? parseISO(reminder.last_sent) : null;
        const daysSinceLastSent = lastSent ? differenceInDays(now, lastSent) : Infinity;
        if (daysSinceLastSent >= config.threshold_days) {
          shouldSend = true;
          message = buildIdleMessage(project, days);
          title = `⚠️ Project idle: ${project.name}`;
        }
      }
    }

    if (reminder.type === 'scheduled') {
      const nextSend = reminder.next_send ? parseISO(reminder.next_send) : null;
      if (!nextSend || now >= nextSend) {
        shouldSend = true;
        message = message || buildScheduledMessage(project);
        const config = JSON.parse(reminder.config) as ScheduledConfig;
        const next = calcNextScheduled(config);
        await updateReminder(reminder.id, { next_send: next.toISOString() });
      }
    }

    if (reminder.type === 'manual') {
      const config = JSON.parse(reminder.config) as ManualConfig;
      const targetDate = parseISO(config.datetime);
      if (now >= targetDate && !reminder.last_sent) {
        shouldSend = true;
        message = message || buildScheduledMessage(project);
        // Deactivate after sending
        await updateReminder(reminder.id, { active: 0 });
      }
    }

    if (shouldSend && message) {
      const results = await sendNotification(channels, { title, message, projectName: project.name });

      for (const [channel, result] of Object.entries(results)) {
        await insertNotificationLog({
          project_id: reminder.project_id,
          reminder_id: reminder.id,
          channel,
          message,
          status: result.success ? 'sent' : 'failed',
          error: result.error ?? null,
        });
      }

      await updateReminder(reminder.id, { last_sent: now.toISOString() });
    }
  }
}
