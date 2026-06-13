import fs from "node:fs";
import path from "node:path";
import { paths } from "./paths";
import { totalsFromTranscriptUsage } from "./pricing";
import { getPricing } from "../store";
import type { TranscriptLine } from "./types";

/** Locate the transcript .jsonl for a session id across all project dirs. */
function findTranscript(sessionId: string): string | null {
  const safe = path.basename(sessionId);
  const root = paths.projectsDir();
  let dirs: fs.Dirent[] = [];
  try {
    dirs = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const d of dirs) {
    if (!d.isDirectory()) continue;
    const candidate = path.join(root, d.name, `${safe}.jsonl`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function textPreview(content: unknown): { text: string; tools: string[] } {
  const tools: string[] = [];
  let text = "";
  if (typeof content === "string") text = content;
  else if (Array.isArray(content)) {
    for (const block of content as Array<Record<string, unknown>>) {
      if (block?.type === "text" && typeof block.text === "string") text += block.text;
      else if (block?.type === "tool_use" && typeof block.name === "string") tools.push(block.name);
      else if (block?.type === "thinking") text += "";
    }
  }
  return { text: text.replace(/\s+/g, " ").trim().slice(0, 180), tools };
}

export interface ReplayEntry {
  seq: number;
  type: string;
  role?: string;
  model?: string;
  timestamp?: string;
  tokens: { input: number; output: number; cacheRead: number; cacheCreation: number; total: number; costUSD: number };
  cumulativeCostUSD: number;
  textPreview: string;
  tools: string[];
  title?: string;
}

const MAX_ENTRIES = 1200;

export function getTranscript(sessionId: string): { found: boolean; entries: ReplayEntry[]; truncated: boolean; totalLines: number } {
  const file = findTranscript(sessionId);
  if (!file) return { found: false, entries: [], truncated: false, totalLines: 0 };
  const pricing = getPricing();
  let raw = "";
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch {
    return { found: false, entries: [], truncated: false, totalLines: 0 };
  }
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const entries: ReplayEntry[] = [];
  let cumulative = 0;
  let seq = 0;
  for (const line of lines) {
    let obj: TranscriptLine;
    try {
      obj = JSON.parse(line) as TranscriptLine;
    } catch {
      continue;
    }
    const interesting = obj.type === "assistant" || obj.type === "user" || obj.type === "ai-title";
    if (!interesting) continue;
    const model = obj.message?.model;
    const t = obj.message?.usage ? totalsFromTranscriptUsage(obj.message.usage, model || "", pricing) : { input: 0, output: 0, cacheRead: 0, cacheCreation: 0, total: 0, costUSD: 0 };
    cumulative += t.costUSD;
    const { text, tools } = obj.message?.content ? textPreview(obj.message.content) : { text: "", tools: [] };
    entries.push({
      seq: seq++,
      type: obj.type,
      role: obj.message?.role,
      model,
      timestamp: obj.timestamp,
      tokens: { input: t.input, output: t.output, cacheRead: t.cacheRead, cacheCreation: t.cacheCreation, total: t.total, costUSD: +t.costUSD.toFixed(4) },
      cumulativeCostUSD: +cumulative.toFixed(4),
      textPreview: obj.type === "ai-title" ? "" : text,
      tools,
      title: obj.type === "ai-title" ? (obj.title as string | undefined) : undefined,
    });
    if (entries.length >= MAX_ENTRIES) return { found: true, entries, truncated: true, totalLines: lines.length };
  }
  return { found: true, entries, truncated: false, totalLines: lines.length };
}
