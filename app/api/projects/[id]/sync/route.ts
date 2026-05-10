import { NextRequest, NextResponse } from 'next/server';
import { fetchGithubData } from '@/lib/github';
import { getProject, updateProjectGithubData } from '@/lib/store';

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await getProject(Number(id));

  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (!project.github_url) return NextResponse.json({ error: 'no github_url' }, { status: 400 });

  const data = await fetchGithubData(project.github_url);
  if (!data) return NextResponse.json({ error: 'github fetch failed' }, { status: 502 });

  const updated = await updateProjectGithubData(Number(id), data);
  return NextResponse.json(updated);
}
