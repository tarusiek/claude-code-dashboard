import { readAllSessionMeta, readPlans, readProjectDirsResolved } from "./readers";
import { projectLabel } from "./paths";
import { b64urlEncode } from "../format";

export interface SearchHit {
  type: "session" | "project" | "plan";
  title: string;
  sub?: string;
  href: string;
}

/** Lightweight global search over local Claude data for the command palette. */
export function searchAll(qRaw: string, perGroup = 6): SearchHit[] {
  const q = (qRaw || "").trim().toLowerCase();
  if (!q) return [];
  const metas = readAllSessionMeta();
  const hits: SearchHit[] = [];

  // sessions — deep-linkable
  const sessions = metas
    .filter((m) => projectLabel(m.project_path).toLowerCase().includes(q) || (m.first_prompt || "").toLowerCase().includes(q))
    .sort((a, b) => (b.start_time || "").localeCompare(a.start_time || ""))
    .slice(0, perGroup)
    .map((m) => ({ type: "session" as const, title: projectLabel(m.project_path), sub: m.first_prompt || "", href: `/sessions/${m.session_id}` }));
  hits.push(...sessions);

  // projects — union of usage-meta + transcript-only dirs
  const projects = new Map<string, string>();
  for (const m of metas) if (!projects.has(m.project_path)) projects.set(m.project_path, projectLabel(m.project_path));
  for (const d of readProjectDirsResolved()) if (!projects.has(d.realPath)) projects.set(d.realPath, projectLabel(d.realPath));
  hits.push(
    ...[...projects.entries()]
      .filter(([p, label]) => label.toLowerCase().includes(q) || p.toLowerCase().includes(q))
      .slice(0, perGroup)
      .map(([p, label]) => ({ type: "project" as const, title: label, sub: p, href: `/projects/${b64urlEncode(p)}` })),
  );

  // plans — link to list
  hits.push(
    ...readPlans()
      .filter((pl) => pl.title.toLowerCase().includes(q) || pl.preview.toLowerCase().includes(q))
      .slice(0, perGroup)
      .map((pl) => ({ type: "plan" as const, title: pl.title, sub: pl.preview.slice(0, 80), href: "/plans" })),
  );

  return hits;
}
