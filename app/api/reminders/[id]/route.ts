import { NextRequest, NextResponse } from 'next/server';
import { deleteReminder, updateReminder } from '@/lib/store';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();

  const allowed = ['active', 'message', 'channels', 'config'];
  const fields = Object.keys(body).filter((k) => allowed.includes(k));
  if (fields.length === 0) return NextResponse.json({ error: 'no valid fields' }, { status: 400 });

  const processedBody: Record<string, unknown> = { ...body };
  if (body.channels) processedBody.channels = JSON.stringify(body.channels);
  if (body.config) processedBody.config = JSON.stringify(body.config);

  const reminder = await updateReminder(Number(id), Object.fromEntries(fields.map((f) => [f, processedBody[f]])));
  return NextResponse.json(reminder);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await deleteReminder(Number(id));
  return NextResponse.json({ ok: true });
}
