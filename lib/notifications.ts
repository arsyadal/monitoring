import { exec } from 'child_process';
import { promisify } from 'util';
import { getSetting } from './store';

const execAsync = promisify(exec);

async function env(envKey: string, dbKey: string): Promise<string> {
  return process.env[envKey] || (await getSetting(dbKey)) || '';
}

export type Channel = 'macos' | 'telegram' | 'email';

export type NotificationPayload = {
  title: string;
  message: string;
  projectName?: string;
};

export async function sendNotification(
  channels: Channel[],
  payload: NotificationPayload
): Promise<Record<Channel, { success: boolean; error?: string }>> {
  const results = await Promise.allSettled(
    channels.map(async (channel) => {
      switch (channel) {
        case 'macos':
          return sendMacOS(payload);
        case 'telegram':
          return sendTelegram(payload);
        case 'email':
          return sendEmail(payload);
        default:
          throw new Error(`Unknown channel: ${channel}`);
      }
    })
  );

  return Object.fromEntries(
    channels.map((channel, i) => {
      const result = results[i];
      return [
        channel,
        result.status === 'fulfilled'
          ? { success: true }
          : { success: false, error: String(result.reason) },
      ];
    })
  ) as Record<Channel, { success: boolean; error?: string }>;
}

async function sendMacOS(payload: NotificationPayload): Promise<void> {
  const title = payload.title.replace(/"/g, '\\"');
  const message = payload.message.replace(/"/g, '\\"');
  const script = `display notification "${message}" with title "${title}" sound name "Default"`;
  await execAsync(`osascript -e '${script}'`);
}

async function sendTelegram(payload: NotificationPayload): Promise<void> {
  const token = await env('TELEGRAM_BOT_TOKEN', 'telegram_bot_token');
  const chatId = await env('TELEGRAM_CHAT_ID', 'telegram_chat_id');

  if (!token || !chatId) throw new Error('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not set');

  const text = `*${payload.title}*\n\n${payload.message}`;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`Telegram error: ${err.description}`);
  }
}

async function sendEmail(payload: NotificationPayload): Promise<void> {
  const { createTransport } = await import('nodemailer');

  const user = await env('GMAIL_USER', 'gmail_user');
  const pass = await env('GMAIL_APP_PASSWORD', 'gmail_app_password');
  const to = (await env('GMAIL_TO', 'gmail_to')) || user;

  if (!user || !pass) throw new Error('GMAIL_USER or GMAIL_APP_PASSWORD not set');

  const transporter = createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"Project Monitor" <${user}>`,
    to,
    subject: payload.title,
    text: payload.message,
    html: `<h2>${payload.title}</h2><p>${payload.message.replace(/\n/g, '<br>')}</p>`,
  });
}
