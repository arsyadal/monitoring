import { NextResponse } from 'next/server';
import { getSettingsByKeys } from '@/lib/store';

export async function GET() {
  const data = await getSettingsByKeys(['github_token', 'github_user_login', 'github_user_name', 'github_user_avatar']);
  if (!data.github_token) return NextResponse.json({ authenticated: false });

  return NextResponse.json({
    authenticated: true,
    login: data.github_user_login,
    name: data.github_user_name,
    avatar: data.github_user_avatar,
  });
}
