import { NextRequest, NextResponse } from 'next/server';
import { listSettings, upsertSettings } from '@/lib/store';

export async function GET() {
  const settings = await listSettings();
  return NextResponse.json(settings);
}

export async function POST(req: NextRequest) {
  const body = await req.json() as Record<string, string>;
  await upsertSettings(body);
  return NextResponse.json({ ok: true });
}
