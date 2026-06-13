import { claudeHome, claudeHomeExists } from "@/lib/claude/paths";
import { readStatsCache, readAllSessionMeta, listProjectDirs } from "@/lib/claude/readers";

export const dynamic = "force-dynamic";

export async function GET() {
  const stats = readStatsCache();
  return Response.json({
    claudeHome: claudeHome(),
    exists: claudeHomeExists(),
    hasStats: !!stats,
    sessionMetaCount: readAllSessionMeta().length,
    projectDirs: listProjectDirs().length,
  });
}
