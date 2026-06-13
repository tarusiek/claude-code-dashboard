import { getPricing, savePricing } from "@/lib/store";
import type { ModelPrice } from "@/lib/claude/pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getPricing());
}

export async function PUT(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, ModelPrice> | null;
  if (!body || typeof body !== "object") return Response.json({ error: "invalid body" }, { status: 400 });
  savePricing(body);
  return Response.json({ ok: true, pricing: getPricing() });
}
