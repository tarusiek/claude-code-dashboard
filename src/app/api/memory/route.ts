import fs from "node:fs";
import { readMemory } from "@/lib/claude/readers";
import { paths } from "@/lib/claude/paths";

export const dynamic = "force-dynamic";

export async function GET() {
  let index = "";
  try {
    index = fs.readFileSync(paths.memoryIndex(), "utf8");
  } catch {
    /* none */
  }
  return Response.json({ entries: readMemory(), index });
}
