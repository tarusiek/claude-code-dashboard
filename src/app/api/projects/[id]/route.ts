import { getProjectDetail } from "@/lib/claude/aggregate";
import { b64urlDecode } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let path = "";
  try {
    path = b64urlDecode(id);
  } catch {
    return Response.json({ error: "bad id" }, { status: 400 });
  }
  const detail = getProjectDetail(path);
  if (!detail) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json(detail);
}
