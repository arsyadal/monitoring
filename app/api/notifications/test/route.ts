import { NextRequest, NextResponse } from 'next/server';
import { sendNotification, type Channel } from '@/lib/notifications';

export async function POST(req: NextRequest) {
  const { channels } = await req.json() as { channels: Channel[] };

  const results = await sendNotification(channels, {
    title: 'Project Monitor — Test Notifikasi',
    message: 'Notifikasi berhasil! Semua channel bekerja dengan baik.',
  });

  return NextResponse.json(results);
}
