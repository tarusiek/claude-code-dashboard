import { readAllFacets, readAllSessionMeta, readPlans } from "./readers";
import { projectLabel } from "./paths";
import { getManualIdeas } from "../store";
import type { Idea } from "./types";

/**
 * Auto-detect "ideas / plans being worked on" from AI session facets (underlying_goal)
 * and saved plan files. High-signal sources only — raw prompt history is too noisy.
 */
export function getAutoIdeas(): Idea[] {
  const facets = readAllFacets();
  const metaBySession = new Map(readAllSessionMeta().map((m) => [m.session_id, m]));
  const out: Idea[] = [];

  for (const f of facets.values()) {
    const goal = f.underlying_goal?.trim();
    if (!goal) continue;
    const meta = metaBySession.get(f.session_id);
    const ts = meta ? new Date(meta.start_time).getTime() : 0;
    out.push({
      id: `facet:${f.session_id}`,
      title: goal.length > 110 ? goal.slice(0, 107) + "…" : goal,
      detail: f.brief_summary,
      source: "facet",
      status: f.outcome === "fully_achieved" || f.outcome === "mostly_achieved" ? "shipped" : "exploring",
      projectPath: meta?.project_path,
      sessionId: f.session_id,
      createdAt: ts,
      updatedAt: ts,
      tags: [f.outcome, f.session_type].filter(Boolean) as string[],
    });
  }

  for (const p of readPlans()) {
    out.push({
      id: `plan:${p.slug}`,
      title: p.title,
      detail: p.preview,
      source: "plan",
      status: "building",
      createdAt: p.updatedAt,
      updatedAt: p.updatedAt,
      tags: ["plan"],
    });
  }

  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getIdeas() {
  const manual = getManualIdeas();
  const manualSessionIds = new Set(manual.map((m) => m.sessionId).filter(Boolean));
  // hide auto ideas the user already promoted to a manual card (same session)
  const auto = getAutoIdeas().filter((a) => !(a.sessionId && manualSessionIds.has(a.sessionId)));
  return { auto, manual };
}

export { projectLabel };
