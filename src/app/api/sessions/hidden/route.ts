import { getHiddenSessions, setHiddenSessions } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getHiddenSessions());
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { ids?: string[]; hidden?: boolean };
  const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === "string") : [];
  if (ids.length === 0) return Response.json({ error: "no ids" }, { status: 400 });
  const next = setHiddenSessions(ids, body.hidden !== false);
  return Response.json({ ok: true, hidden: next });
}
