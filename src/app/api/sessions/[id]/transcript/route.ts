import { getTranscript } from "@/lib/claude/transcripts";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return Response.json(getTranscript(id));
}
