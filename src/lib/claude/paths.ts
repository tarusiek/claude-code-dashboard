import os from "node:os";
import path from "node:path";
import fs from "node:fs";

/**
 * Resolve the Claude config directory (~/.claude by default).
 * Override with CLAUDE_DASHBOARD_HOME or the standard CLAUDE_CONFIG_DIR.
 */
export function claudeHome(): string {
  const override =
    process.env.CLAUDE_DASHBOARD_HOME || process.env.CLAUDE_CONFIG_DIR;
  if (override && override.trim()) return path.resolve(override.trim());
  return path.join(os.homedir(), ".claude");
}

export const paths = {
  home: () => claudeHome(),
  statsCache: () => path.join(claudeHome(), "stats-cache.json"),
  settings: () => path.join(claudeHome(), "settings.json"),
  memoryIndex: () => path.join(claudeHome(), "MEMORY.md"),
  memoryDir: () => path.join(claudeHome(), "memory"),
  history: () => path.join(claudeHome(), "history.jsonl"),
  plansDir: () => path.join(claudeHome(), "plans"),
  projectsDir: () => path.join(claudeHome(), "projects"),
  tasksDir: () => path.join(claudeHome(), "tasks"),
  sessionsDir: () => path.join(claudeHome(), "sessions"),
  jobsDir: () => path.join(claudeHome(), "jobs"),
  sessionMetaDir: () => path.join(claudeHome(), "usage-data", "session-meta"),
  facetsDir: () => path.join(claudeHome(), "usage-data", "facets"),
};

/** Does the resolved Claude home actually exist? */
export function claudeHomeExists(): boolean {
  try {
    return fs.statSync(claudeHome()).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Claude Code encodes a project's absolute path into its transcript dir name by
 * replacing every path separator / drive colon with `-` (lossy: dots, spaces and
 * underscores also collapse to `-`). Decoding is therefore unreliable, so we only
 * use this for a best-effort *display* label. The authoritative real path comes
 * from session-meta.project_path or a transcript's `cwd`.
 */
export function prettifyProjectDir(encoded: string): string {
  // "D--APKI-CLAUDEMASTER" -> "D:/APKI/CLAUDEMASTER" (heuristic display only)
  const withDrive = encoded.replace(/^([A-Za-z])--/, "$1:/");
  return withDrive.replace(/-/g, "/");
}

/** Short, human label for a project given its real path or encoded dir name. */
export function projectLabel(realPathOrEncoded: string): string {
  const normalized = realPathOrEncoded.replace(/\\/g, "/").replace(/\/+$/, "");
  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] || normalized;
}
