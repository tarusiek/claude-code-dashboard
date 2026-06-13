import { readPlans } from "@/lib/claude/readers";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(readPlans());
}
