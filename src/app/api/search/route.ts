import { searchAll } from "@/lib/claude/search";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") || "";
  return Response.json(searchAll(q));
}
