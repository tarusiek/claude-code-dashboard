import { readSettings } from "@/lib/claude/readers";

export const dynamic = "force-dynamic";

const SECRET_RE = /(key|token|secret|password|credential|apikey|auth)/i;

// Recursively redact secret-looking values so we never expose credentials in the UI.
function redact(value: unknown, keyHint = ""): unknown {
  if (Array.isArray(value)) return value.map((v) => redact(v));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.toLowerCase() === "env" && v && typeof v === "object") {
        out[k] = Object.fromEntries(Object.keys(v).map((ek) => [ek, "‹redacted›"]));
      } else {
        out[k] = redact(v, k);
      }
    }
    return out;
  }
  if (typeof value === "string" && SECRET_RE.test(keyHint)) return "‹redacted›";
  return value;
}

export async function GET() {
  const settings = readSettings();
  return Response.json({ settings: settings ? redact(settings) : null });
}
