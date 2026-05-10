import { NextRequest, NextResponse } from 'next/server';
import { getSetting, listTrackedGithubUrls } from '@/lib/store';

type GHRepo = {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  private: boolean;
  language: string | null;
  stargazers_count: number;
  open_issues_count: number;
  pushed_at: string;
  created_at: string;
  fork: boolean;
  archived: boolean;
  default_branch: string;
};

async function getToken(): Promise<string | null> {
  return (await getSetting('github_token')) || process.env.GITHUB_TOKEN || null;
}

async function fetchAllRepos(token: string): Promise<GHRepo[]> {
  const repos: GHRepo[] = [];
  let page = 1;

  while (true) {
    const res = await fetch(
      `https://api.github.com/user/repos?per_page=100&page=${page}&sort=pushed&affiliation=owner`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'project-monitor/1.0',
        },
      }
    );
    if (!res.ok) break;
    const batch: GHRepo[] = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    repos.push(...batch);
    if (batch.length < 100) break;
    page++;
  }

  return repos;
}

export async function GET(req: NextRequest) {
  const token = await getToken();
  if (!token) return NextResponse.json({ error: 'not authenticated' }, { status: 401 });

  const sort = req.nextUrl.searchParams.get('sort') || 'pushed'; // pushed | created | stars
  const includeForked = req.nextUrl.searchParams.get('forks') === 'true';
  const includeArchived = req.nextUrl.searchParams.get('archived') === 'true';

  let repos = await fetchAllRepos(token);

  // Filter
  if (!includeForked) repos = repos.filter((r) => !r.fork);
  if (!includeArchived) repos = repos.filter((r) => !r.archived);

  // Sort
  if (sort === 'stars') repos.sort((a, b) => b.stargazers_count - a.stargazers_count);
  else if (sort === 'created') repos.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  else repos.sort((a, b) => new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime());

  // Mark which repos already tracked
  const trackedUrls = new Set(await listTrackedGithubUrls());

  return NextResponse.json(
    repos.map((r) => ({
      id: r.id,
      name: r.name,
      full_name: r.full_name,
      description: r.description,
      html_url: r.html_url,
      private: r.private,
      language: r.language,
      stars: r.stargazers_count,
      open_issues: r.open_issues_count,
      pushed_at: r.pushed_at,
      created_at: r.created_at,
      default_branch: r.default_branch,
      already_tracked: trackedUrls.has(r.html_url),
    }))
  );
}
