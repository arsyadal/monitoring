import { NextRequest, NextResponse } from 'next/server';
import { createReminder, listReminders } from '@/lib/store';
import { addWeeks, nextDay, setHours, setMinutes } from 'date-fns';

function calcNextScheduled(config: { day: number; hour: number; minute: number }): Date {
  const now = new Date();
  const target = nextDay(now, config.day as 0 | 1 | 2 | 3 | 4 | 5 | 6);
  const result = setMinutes(setHours(target, config.hour), config.minute);
  return result <= now ? addWeeks(result, 1) : result;
}

export async function GET(req: NextRequest) {
  const projectId = req.nextUrl.searchParams.get('project_id');
  const reminders = await listReminders(projectId ? Number(projectId) : undefined);
  return NextResponse.json(reminders);
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  const { project_id, type, config, message, channels = ['macos'] } = body;
  if (!project_id || !type || !config) {
    return NextResponse.json({ error: 'project_id, type, config required' }, { status: 400 });
  }

  let next_send: string | null = null;
  if (type === 'scheduled') {
    next_send = calcNextScheduled(config).toISOString();
  }
  if (type === 'manual') {
    next_send = config.datetime;
  }

  const reminder = await createReminder({
    project_id,
    type,
    config: JSON.stringify(config),
    message: message ?? null,
    channels: JSON.stringify(channels),
    next_send,
  });

  return NextResponse.json(reminder, { status: 201 });
}
