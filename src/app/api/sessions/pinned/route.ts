import { getPinnedSessions, setPinnedSessions } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getPinnedSessions());
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { ids?: string[]; pinned?: boolean };
  const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === "string") : [];
  if (ids.length === 0) return Response.json({ error: "no ids" }, { status: 400 });
  const next = setPinnedSessions(ids, body.pinned !== false);
  return Response.json({ ok: true, pinned: next });
}
