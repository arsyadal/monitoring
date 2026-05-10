import { NextResponse } from 'next/server';
import { deleteSettings } from '@/lib/store';

export async function POST() {
  await deleteSettings(['github_token', 'github_user_login', 'github_user_name', 'github_user_avatar']);
  return NextResponse.json({ ok: true });
}
