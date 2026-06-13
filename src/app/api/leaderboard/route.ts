import { getModelLeaderboard } from "@/lib/claude/aggregate";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getModelLeaderboard());
}
