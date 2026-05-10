import { NextRequest, NextResponse } from 'next/server';
import { upsertSettings } from '@/lib/store';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  if (!code) return NextResponse.redirect(new URL('/?auth=error', req.url));

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/?auth=missing_config', req.url));
  }

  // Exchange code for access token
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    return NextResponse.redirect(new URL('/?auth=token_error', req.url));
  }

  // Fetch user info
  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      'User-Agent': 'project-monitor/1.0',
    },
  });
  const user = await userRes.json();

  // Store token + user in DB
  await upsertSettings({
    github_token: tokenData.access_token,
    github_user_login: user.login ?? '',
    github_user_name: user.name ?? user.login ?? '',
    github_user_avatar: user.avatar_url ?? '',
  });

  return NextResponse.redirect(new URL('/?auth=success', req.url));
}
