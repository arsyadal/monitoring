import { NextRequest, NextResponse } from 'next/server';
import { fetchGithubData } from '@/lib/github';
import { createProject, listProjects, updateProjectGithubData } from '@/lib/store';

export async function GET() {
  const projects = await listProjects();
  return NextResponse.json(projects);
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  const {
    name, description, type = 'personal', github_url, live_url,
    phase = 'idea', next_step, blocked_by,
  } = body;

  if (!name) return NextResponse.json({ error: 'name required' }, { status: 400 });

  const project = await createProject({
    name,
    description: description ?? null,
    type,
    github_url: github_url ?? null,
    live_url: live_url ?? null,
    phase,
    next_step: next_step ?? null,
    blocked_by: blocked_by ?? null,
  });

  if (github_url) {
    fetchGithubData(github_url).then(async (data) => {
      if (!data) return;
      await updateProjectGithubData(project.id, data);
    }).catch(() => undefined);
  }

  return NextResponse.json(project, { status: 201 });
}
