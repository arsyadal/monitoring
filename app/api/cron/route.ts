import { NextRequest, NextResponse } from 'next/server';
import { fetchGithubData } from '@/lib/github';
import { runReminderEngine } from '@/lib/reminder-engine';
import { listProjectsNeedingSync, updateProjectGithubData } from '@/lib/store';

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const projects = await listProjectsNeedingSync(10);

  const syncResults = await Promise.all(
    projects.map(async (project) => {
      try {
        const data = await fetchGithubData(project.github_url!);
        if (!data) return { id: project.id, status: 'failed' as const };

        await updateProjectGithubData(project.id, data);

        return { id: project.id, status: 'synced' as const };
      } catch {
        return { id: project.id, status: 'failed' as const };
      }
    })
  );

  // Run reminder engine
  await runReminderEngine();

  return NextResponse.json({
    eligible: projects.length,
    synced: syncResults.filter((r) => r.status === 'synced').length,
    failed: syncResults.filter((r) => r.status === 'failed').length,
    reminders: 'processed',
  });
}
