import { readPlan } from "@/lib/claude/readers";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const plan = readPlan(slug);
  if (!plan) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json(plan);
}
