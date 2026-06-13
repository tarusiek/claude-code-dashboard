import { randomUUID } from "node:crypto";
import { getIdeas } from "@/lib/claude/ideas";
import { upsertIdea, deleteIdea } from "@/lib/store";
import type { Idea, IdeaStatus } from "@/lib/claude/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getIdeas());
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Partial<Idea>;
  if (!b.title || !b.title.trim()) return Response.json({ error: "title required" }, { status: 400 });
  const now = Date.now();
  const idea: Idea = {
    id: b.id || `manual:${randomUUID()}`,
    title: b.title.trim(),
    detail: b.detail,
    source: "manual",
    status: (b.status as IdeaStatus) || "inbox",
    projectPath: b.projectPath,
    sessionId: b.sessionId,
    createdAt: b.createdAt || now,
    updatedAt: now,
    tags: b.tags,
  };
  return Response.json({ ok: true, ideas: upsertIdea(idea) });
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "id required" }, { status: 400 });
  return Response.json({ ok: true, ideas: deleteIdea(id) });
}
