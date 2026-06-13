import fs from "node:fs";
import path from "node:path";
import { paths, projectLabel, prettifyProjectDir } from "./paths";
import type {
  StatsCache,
  SessionMeta,
  SessionFacets,
  TaskItem,
  TaskGroup,
  LiveSession,
  HistoryEntry,
  PlanDoc,
  MemoryEntry,
} from "./types";

// ---------- low-level helpers ----------
function safeReadJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
}

function safeReadText(file: string): string | null {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function listDir(dir: string): fs.Dirent[] {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

function mtimeMs(file: string): number {
  try {
    return fs.statSync(file).mtimeMs;
  } catch {
    return 0;
  }
}

// ---------- stats-cache.json ----------
export function readStatsCache(): StatsCache | null {
  return safeReadJson<StatsCache>(paths.statsCache());
}

// ---------- session-meta ----------
export function readAllSessionMeta(): SessionMeta[] {
  const dir = paths.sessionMetaDir();
  const out: SessionMeta[] = [];
  for (const ent of listDir(dir)) {
    if (!ent.isFile() || !ent.name.endsWith(".json")) continue;
    const m = safeReadJson<SessionMeta>(path.join(dir, ent.name));
    if (m && m.session_id) out.push(m);
  }
  return out;
}

// ---------- facets ----------
export function readAllFacets(): Map<string, SessionFacets> {
  const dir = paths.facetsDir();
  const map = new Map<string, SessionFacets>();
  for (const ent of listDir(dir)) {
    if (!ent.isFile() || !ent.name.endsWith(".json")) continue;
    const f = safeReadJson<SessionFacets>(path.join(dir, ent.name));
    const sid = f?.session_id || ent.name.replace(/\.json$/, "");
    if (f) map.set(sid, { ...f, session_id: sid });
  }
  return map;
}

// ---------- tasks ----------
export function readTaskGroups(): TaskGroup[] {
  const dir = paths.tasksDir();
  // map session_id -> project_path for labelling
  const metaBySession = new Map<string, string>();
  for (const m of readAllSessionMeta()) metaBySession.set(m.session_id, m.project_path);

  const groups: TaskGroup[] = [];
  for (const ent of listDir(dir)) {
    if (!ent.isDirectory()) continue;
    const groupDir = path.join(dir, ent.name);
    const tasks: TaskItem[] = [];
    let updatedAt = 0;
    const files = listDir(groupDir)
      .filter((f) => f.isFile() && /^\d+\.json$/.test(f.name))
      .sort((a, b) => parseInt(a.name) - parseInt(b.name));
    for (const f of files) {
      const full = path.join(groupDir, f.name);
      const t = safeReadJson<TaskItem>(full);
      if (t && t.subject) {
        tasks.push(t);
        updatedAt = Math.max(updatedAt, mtimeMs(full));
      }
    }
    if (tasks.length === 0) continue;
    const counts = { total: tasks.length, completed: 0, in_progress: 0, pending: 0 };
    for (const t of tasks) {
      if (t.status === "completed") counts.completed++;
      else if (t.status === "in_progress") counts.in_progress++;
      else counts.pending++;
    }
    const projectPath = metaBySession.get(ent.name);
    groups.push({
      groupId: ent.name,
      sessionId: ent.name,
      projectPath,
      projectLabel: projectPath ? projectLabel(projectPath) : undefined,
      tasks,
      updatedAt,
      counts,
    });
  }
  return groups.sort((a, b) => b.updatedAt - a.updatedAt);
}

// ---------- live sessions ----------
export function readLiveSessions(): LiveSession[] {
  const dir = paths.sessionsDir();
  const out: LiveSession[] = [];
  for (const ent of listDir(dir)) {
    if (!ent.isFile() || !ent.name.endsWith(".json")) continue;
    const s = safeReadJson<LiveSession>(path.join(dir, ent.name));
    if (s && s.sessionId) out.push(s);
  }
  return out.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

// ---------- history.jsonl ----------
export function readHistory(limit?: number): HistoryEntry[] {
  const raw = safeReadText(paths.history());
  if (!raw) return [];
  const lines = raw.split(/\r?\n/);
  const out: HistoryEntry[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line) as HistoryEntry;
      if (e && typeof e.display === "string") out.push(e);
    } catch {
      /* skip malformed */
    }
  }
  out.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  return typeof limit === "number" ? out.slice(0, limit) : out;
}

// ---------- plans ----------
function stripMarkdown(s: string): string {
  return s
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`>#-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function readPlans(): PlanDoc[] {
  const dir = paths.plansDir();
  const out: PlanDoc[] = [];
  for (const ent of listDir(dir)) {
    if (!ent.isFile() || !ent.name.endsWith(".md")) continue;
    const full = path.join(dir, ent.name);
    const text = safeReadText(full) || "";
    const slug = ent.name.replace(/\.md$/, "");
    const h1 = text.match(/^#\s+(.+)$/m);
    const title = (h1?.[1] || slug).trim();
    out.push({
      slug,
      title,
      bytes: Buffer.byteLength(text, "utf8"),
      updatedAt: mtimeMs(full),
      preview: stripMarkdown(text).slice(0, 280),
    });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function readPlan(slug: string): { slug: string; title: string; content: string } | null {
  const safe = path.basename(slug).replace(/\.md$/, "");
  const full = path.join(paths.plansDir(), `${safe}.md`);
  const text = safeReadText(full);
  if (text == null) return null;
  const h1 = text.match(/^#\s+(.+)$/m);
  return { slug: safe, title: (h1?.[1] || safe).trim(), content: text };
}

// ---------- memory ----------
function parseFrontmatter(text: string): { meta: Record<string, string>; body: string } {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^\s*([\w.]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  return { meta, body: m[2] };
}

export function readMemory(): MemoryEntry[] {
  const dir = paths.memoryDir();
  const out: MemoryEntry[] = [];
  for (const ent of listDir(dir)) {
    if (!ent.isFile() || !ent.name.endsWith(".md")) continue;
    if (ent.name === "MEMORY.md") continue;
    const full = path.join(dir, ent.name);
    const text = safeReadText(full) || "";
    const { meta, body } = parseFrontmatter(text);
    out.push({
      slug: meta.name || ent.name.replace(/\.md$/, ""),
      title: meta.name || ent.name.replace(/\.md$/, ""),
      description: meta.description,
      type: meta["metadata.type"] || meta.type,
      bytes: Buffer.byteLength(text, "utf8"),
      updatedAt: mtimeMs(full),
      body: body.trim(),
    });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

// ---------- settings ----------
export function readSettings(): Record<string, unknown> | null {
  return safeReadJson<Record<string, unknown>>(paths.settings());
}

// ---------- project transcript dirs ----------
export interface ProjectDirInfo {
  encoded: string;
  transcriptCount: number;
  totalBytes: number;
  lastModified: number;
}

/** Read up to maxBytes from the start of a file (cheap header read for big transcripts). */
function readHead(file: string, maxBytes = 65536): string {
  try {
    const fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(maxBytes);
    const n = fs.readSync(fd, buf, 0, maxBytes, 0);
    fs.closeSync(fd);
    return buf.toString("utf8", 0, n);
  } catch {
    return "";
  }
}

/** First `cwd` found in the head of a transcript jsonl — the project's real absolute path. */
function cwdFromHead(text: string): string | null {
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const o = JSON.parse(line) as { cwd?: unknown };
      if (typeof o.cwd === "string" && o.cwd) return o.cwd;
    } catch {
      /* partial/last line */
    }
  }
  return null;
}

export interface ResolvedSession {
  id: string;
  startTime: string; // ISO, from transcript file mtime (no session-meta available)
  bytes: number;
}

export interface ResolvedProjectDir {
  encoded: string;
  realPath: string; // accurate when resolved from transcript cwd, else best-effort decode
  resolved: boolean;
  sessions: ResolvedSession[];
  transcriptCount: number;
  lastModified: number;
  bytes: number;
}

/**
 * Every project transcript dir under ~/.claude/projects, resolved to its real path
 * via the transcript `cwd`. This is the authoritative project list — broader than
 * session-meta, which only covers usage-aggregated sessions.
 */
export function readProjectDirsResolved(): ResolvedProjectDir[] {
  const dir = paths.projectsDir();
  const out: ResolvedProjectDir[] = [];
  for (const ent of listDir(dir)) {
    if (!ent.isDirectory()) continue;
    const pdir = path.join(dir, ent.name);
    const sessions: ResolvedSession[] = [];
    let bytes = 0;
    let last = 0;
    let newestFile = "";
    let newestMtime = 0;
    for (const f of listDir(pdir)) {
      if (!f.isFile() || !f.name.endsWith(".jsonl")) continue;
      const full = path.join(pdir, f.name);
      let st;
      try {
        st = fs.statSync(full);
      } catch {
        continue;
      }
      bytes += st.size;
      last = Math.max(last, st.mtimeMs);
      if (st.mtimeMs > newestMtime) {
        newestMtime = st.mtimeMs;
        newestFile = full;
      }
      sessions.push({ id: f.name.replace(/\.jsonl$/, ""), startTime: new Date(st.mtimeMs).toISOString(), bytes: st.size });
    }
    if (sessions.length === 0) continue;
    const cwd = newestFile ? cwdFromHead(readHead(newestFile)) : null;
    out.push({
      encoded: ent.name,
      realPath: cwd || prettifyProjectDir(ent.name),
      resolved: !!cwd,
      sessions,
      transcriptCount: sessions.length,
      lastModified: last,
      bytes,
    });
  }
  return out.sort((a, b) => b.lastModified - a.lastModified);
}

export function listProjectDirs(): ProjectDirInfo[] {
  const dir = paths.projectsDir();
  const out: ProjectDirInfo[] = [];
  for (const ent of listDir(dir)) {
    if (!ent.isDirectory()) continue;
    const pdir = path.join(dir, ent.name);
    let count = 0;
    let bytes = 0;
    let last = 0;
    for (const f of listDir(pdir)) {
      if (f.isFile() && f.name.endsWith(".jsonl")) {
        count++;
        const full = path.join(pdir, f.name);
        try {
          const st = fs.statSync(full);
          bytes += st.size;
          last = Math.max(last, st.mtimeMs);
        } catch {
          /* ignore */
        }
      }
    }
    out.push({ encoded: ent.name, transcriptCount: count, totalBytes: bytes, lastModified: last });
  }
  return out.sort((a, b) => b.lastModified - a.lastModified);
}
