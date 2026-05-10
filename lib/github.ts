import { getSetting } from './store';

const GH_API = 'https://api.github.com';

async function getGithubToken(): Promise<string | undefined> {
  const envToken = process.env.GITHUB_TOKEN;
  if (envToken) return envToken;
  try {
    return (await getSetting('github_token')) || undefined;
  } catch {
    return undefined;
  }
}

async function getHeaders() {
  const token = await getGithubToken();
  return {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'project-monitor/1.0',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function extractRepoPath(url: string): string | null {
  const match = url.match(/github\.com\/([^/]+\/[^/]+?)(?:\.git)?(?:\/.*)?$/);
  return match ? match[1] : null;
}

export type GithubData = {
  last_commit: string | null;
  open_issues: number;
  stars: number;
  language: string | null;
  commit_count_30d: number;
  default_branch: string;
  description: string | null;
};

export async function fetchGithubData(githubUrl: string): Promise<GithubData | null> {
  const repoPath = extractRepoPath(githubUrl);
  if (!repoPath) return null;

  try {
    const headers = await getHeaders();
    const [repoRes, commitsRes] = await Promise.all([
      fetch(`${GH_API}/repos/${repoPath}`, { headers }),
      fetch(`${GH_API}/repos/${repoPath}/commits?per_page=1`, { headers }),
    ]);

    if (!repoRes.ok) return null;

    const repo = await repoRes.json();
    const commits = commitsRes.ok ? await commitsRes.json() : [];

    // Count commits in last 30 days
    const since = new Date();
    since.setDate(since.getDate() - 30);
    const commitCountRes = await fetch(
      `${GH_API}/repos/${repoPath}/commits?since=${since.toISOString()}&per_page=100`,
      { headers }
    );
    const recentCommits = commitCountRes.ok ? await commitCountRes.json() : [];

    const lastCommit = Array.isArray(commits) && commits.length > 0
      ? commits[0]?.commit?.author?.date ?? null
      : null;

    return {
      last_commit: lastCommit,
      open_issues: repo.open_issues_count ?? 0,
      stars: repo.stargazers_count ?? 0,
      language: repo.language ?? null,
      commit_count_30d: Array.isArray(recentCommits) ? recentCommits.length : 0,
      default_branch: repo.default_branch ?? 'main',
      description: repo.description ?? null,
    };
  } catch {
    return null;
  }
}
