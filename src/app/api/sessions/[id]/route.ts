import { getSessionDetail } from "@/lib/claude/aggregate";
import { getNotes, setNote } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const detail = getSessionDetail(id);
  if (!detail.meta && !detail.facet) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json({ ...detail, note: getNotes()[id] || "" });
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { note?: string };
  const notes = setNote(id, body.note || "");
  return Response.json({ ok: true, note: notes[id] || "" });
}
