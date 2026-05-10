import { NextRequest, NextResponse } from 'next/server';
import { deleteProject, getProject, updateProject } from '@/lib/store';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await getProject(Number(id));
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(project);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();

  const allowed = ['name', 'description', 'type', 'github_url', 'live_url', 'phase', 'next_step', 'blocked_by'];
  const fields = Object.keys(body).filter((k) => allowed.includes(k));

  if (fields.length === 0) return NextResponse.json({ error: 'no valid fields' }, { status: 400 });

  const updates = Object.fromEntries(fields.map((f) => [f, body[f]]));
  const project = await updateProject(Number(id), updates);
  return NextResponse.json(project);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await deleteProject(Number(id));
  return NextResponse.json({ ok: true });
}
