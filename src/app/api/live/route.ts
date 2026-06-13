import { getLive } from "@/lib/claude/aggregate";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getLive(Date.now()));
}
