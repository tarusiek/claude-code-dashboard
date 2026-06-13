import {
  readStatsCache,
  readAllSessionMeta,
  readAllFacets,
  readLiveSessions,
  readHistory,
  readTaskGroups,
  readProjectDirsResolved,
} from "./readers";
import { costForUsage, priceFor } from "./pricing";
import { getPricing, getHiddenSessions } from "../store";
import { projectLabel } from "./paths";
import type { ModelPrice } from "./pricing";
import type { SessionMeta, SessionFacets } from "./types";

const MS_PER_DAY = 86_400_000;

/** Longest + current consecutive-day streak from a set of YYYY-MM-DD activity dates. */
function streaks(dates: string[]): { current: number; longest: number } {
  const set = [...new Set(dates)].filter(Boolean).sort();
  if (set.length === 0) return { current: 0, longest: 0 };
  const toT = (s: string) => new Date(`${s}T00:00:00Z`).getTime();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < set.length; i++) {
    run = toT(set[i]) - toT(set[i - 1]) === MS_PER_DAY ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  let current = 1;
  for (let i = set.length - 1; i > 0; i--) {
    if (toT(set[i]) - toT(set[i - 1]) === MS_PER_DAY) current++;
    else break;
  }
  return { current, longest };
}

/** Session-meta with dashboard-hidden sessions removed (for per-session-derived views). */
function visibleSessionMeta(): SessionMeta[] {
  const hidden = new Set(getHiddenSessions());
  return readAllSessionMeta().filter((m) => !hidden.has(m.session_id));
}

// ---------- model-level rates ----------
/** Non-cache blended $/token for one model from its lifetime in/out mix. */
function modelNonCacheRate(model: string, pricing: Record<string, ModelPrice>, usage?: { inputTokens: number; outputTokens: number }): number {
  const p = priceFor(model, pricing);
  if (!usage || usage.inputTokens + usage.outputTokens <= 0) return p.output / 1_000_000;
  const cost = (usage.inputTokens * p.input + usage.outputTokens * p.output) / 1_000_000;
  return cost / (usage.inputTokens + usage.outputTokens);
}

// ---------- OVERVIEW ----------
export function getOverview() {
  const pricing = getPricing();
  const stats = readStatsCache();
  const live = readLiveSessions();

  if (!stats) {
    return { available: false } as const;
  }

  // lifetime per-model cost + token totals
  const models = Object.entries(stats.modelUsage).map(([model, u]) => {
    const cost = costForUsage(
      { input: u.inputTokens, output: u.outputTokens, cacheRead: u.cacheReadInputTokens, cacheCreation: u.cacheCreationInputTokens },
      model,
      pricing,
    );
    const tokens = u.inputTokens + u.outputTokens + u.cacheReadInputTokens + u.cacheCreationInputTokens;
    return { model, cost, tokens, ...u };
  });

  const totalCost = models.reduce((s, m) => s + m.cost, 0);
  const totalTokens = models.reduce((s, m) => s + m.tokens, 0);

  // cache savings: cacheRead tokens billed at cacheRead rate vs hypothetical full input rate
  const cacheSavings = models.reduce((s, m) => {
    const p = priceFor(m.model, pricing);
    return s + (m.cacheReadInputTokens * (p.input - p.cacheRead)) / 1_000_000;
  }, 0);
  const cacheReadTokens = models.reduce((s, m) => s + m.cacheReadInputTokens, 0);
  const cacheCreationTokens = models.reduce((s, m) => s + m.cacheCreationInputTokens, 0);
  const cacheHitRatio = cacheReadTokens + cacheCreationTokens > 0 ? cacheReadTokens / (cacheReadTokens + cacheCreationTokens) : 0;

  // per-model non-cache rate for daily cost estimation
  const rateByModel: Record<string, number> = {};
  for (const m of models) rateByModel[m.model] = modelNonCacheRate(m.model, pricing, m);

  // daily series: activity + estimated cost
  const costByDate: Record<string, number> = {};
  for (const d of stats.dailyModelTokens) {
    let c = 0;
    for (const [model, toks] of Object.entries(d.tokensByModel)) c += toks * (rateByModel[model] ?? priceFor(model, pricing).output / 1_000_000);
    costByDate[d.date] = c;
  }
  const daily = stats.dailyActivity.map((d) => ({
    date: d.date,
    messages: d.messageCount,
    sessions: d.sessionCount,
    toolCalls: d.toolCallCount,
    cost: +(costByDate[d.date] || 0).toFixed(2),
    tokens: Object.values(stats.dailyModelTokens.find((x) => x.date === d.date)?.tokensByModel || {}).reduce((s, v) => s + v, 0),
  }));

  // model mix (by cost + tokens)
  const modelMix = models
    .map((m) => ({ model: m.model, cost: +m.cost.toFixed(2), tokens: m.tokens, costShare: totalCost > 0 ? m.cost / totalCost : 0 }))
    .sort((a, b) => b.cost - a.cost);

  // model mix over time (tokens per model per day)
  const modelDates = stats.dailyModelTokens.map((d) => ({ date: d.date, ...d.tokensByModel }));

  // anomaly detection on daily total tokens
  const tokenSeries = daily.map((d) => d.tokens);
  const mean = tokenSeries.reduce((s, v) => s + v, 0) / (tokenSeries.length || 1);
  const std = Math.sqrt(tokenSeries.reduce((s, v) => s + (v - mean) ** 2, 0) / (tokenSeries.length || 1));
  const anomalies = daily
    .filter((d) => std > 0 && d.tokens > mean + 2 * std)
    .map((d) => ({ date: d.date, tokens: d.tokens, cost: d.cost, reason: `Token spike: ${(d.tokens / 1e6).toFixed(1)}M (>2σ above ${(mean / 1e6).toFixed(1)}M avg)` }));

  // burn rate from active days
  const activeCosts = daily.filter((d) => d.cost > 0).map((d) => d.cost);
  const avgDailyCost = activeCosts.length ? activeCosts.reduce((s, v) => s + v, 0) / activeCosts.length : 0;
  const burnRate = { avgActiveDayCostUSD: +avgDailyCost.toFixed(2), projectedMonthlyUSD: +(avgDailyCost * 30).toFixed(2) };

  // activity streaks (gamification)
  const activeDates = stats.dailyActivity.filter((d) => (d.messageCount || 0) > 0 || (d.sessionCount || 0) > 0).map((d) => d.date);
  const st = streaks(activeDates);
  const busiest = daily.reduce<{ date: string; tokens: number; cost: number } | null>((acc, d) => (!acc || d.tokens > acc.tokens ? { date: d.date, tokens: d.tokens, cost: d.cost } : acc), null);
  const activity = { currentStreak: st.current, longestStreak: st.longest, activeDays: activeDates.length, busiestDay: busiest };

  // weekday × hour punchcard (Mon-first) from message timestamps — "coding rhythm"
  const punch: number[][] = Array.from({ length: 7 }, () => new Array(24).fill(0));
  let punchTotal = 0;
  for (const m of readAllSessionMeta()) {
    for (const ts of m.user_message_timestamps || []) {
      const d = new Date(ts);
      if (isNaN(d.getTime())) continue;
      const dow = (d.getDay() + 6) % 7; // 0 = Monday
      punch[dow][d.getHours()] += 1;
      punchTotal += 1;
    }
  }

  // efficiency / productivity ratios from per-session meta (excludes hidden sessions)
  const vmeta = visibleSessionMeta();
  const rate = globalNonCacheRate(pricing);
  const eff = vmeta.reduce(
    (a, m) => {
      a.sessions += 1;
      a.tokens += (m.input_tokens || 0) + (m.output_tokens || 0);
      a.messages += (m.user_message_count || 0) + (m.assistant_message_count || 0);
      a.commits += m.git_commits || 0;
      a.linesAdded += m.lines_added || 0;
      a.linesRemoved += m.lines_removed || 0;
      a.filesModified += m.files_modified || 0;
      a.durationMin += m.duration_minutes || 0;
      return a;
    },
    { sessions: 0, tokens: 0, messages: 0, commits: 0, linesAdded: 0, linesRemoved: 0, filesModified: 0, durationMin: 0 },
  );
  const effCost = eff.tokens * rate;
  const efficiency = {
    costPerCommit: eff.commits > 0 ? +(effCost / eff.commits).toFixed(2) : 0,
    costPerSession: eff.sessions > 0 ? +(effCost / eff.sessions).toFixed(2) : 0,
    tokensPerMessage: eff.messages > 0 ? Math.round(eff.tokens / eff.messages) : 0,
    linesPerSession: eff.sessions > 0 ? Math.round((eff.linesAdded + eff.linesRemoved) / eff.sessions) : 0,
    minutesPerSession: eff.sessions > 0 ? Math.round(eff.durationMin / eff.sessions) : 0,
    totalCommits: eff.commits,
    totalLinesAdded: eff.linesAdded,
    totalLinesRemoved: eff.linesRemoved,
    totalFilesModified: eff.filesModified,
  };

  // milestone badges
  const badges = [
    cacheReadTokens >= 1e9 && { id: "cache-1b", label: "1B+ cache reads", value: `${(cacheReadTokens / 1e9).toFixed(2)}B` },
    stats.totalMessages >= 10000 && { id: "msg-10k", label: "Messages", value: stats.totalMessages.toLocaleString() },
    stats.totalSessions >= 50 && { id: "sessions-50", label: "Sessions", value: String(stats.totalSessions) },
    stats.longestSession && { id: "longest", label: "Longest session", value: `${Math.round(stats.longestSession.duration / 60000)} min` },
  ].filter(Boolean);

  return {
    available: true as const,
    kpis: {
      totalCostUSD: +totalCost.toFixed(2),
      totalTokens,
      totalSessions: stats.totalSessions,
      totalMessages: stats.totalMessages,
      cacheSavingsUSD: +cacheSavings.toFixed(2),
      cacheHitRatio: +cacheHitRatio.toFixed(3),
      liveSessions: live.length,
      firstSessionDate: stats.firstSessionDate,
      lastComputedDate: stats.lastComputedDate,
    },
    daily,
    modelMix,
    modelDates,
    cache: { cacheReadTokens, cacheCreationTokens, cacheHitRatio: +cacheHitRatio.toFixed(3), savingsUSD: +cacheSavings.toFixed(2), perModel: models.map((m) => ({ model: m.model, cacheRead: m.cacheReadInputTokens, cacheCreation: m.cacheCreationInputTokens })) },
    hourCounts: stats.hourCounts || {},
    punch,
    punchTotal,
    efficiency,
    anomalies,
    burnRate,
    activity,
    badges,
  };
}

// ---------- per-session estimate (no model/cache in meta → global non-cache blend) ----------
function globalNonCacheRate(pricing: Record<string, ModelPrice>): number {
  const stats = readStatsCache();
  if (!stats) return 25 / 1_000_000;
  let cost = 0;
  let toks = 0;
  for (const [model, u] of Object.entries(stats.modelUsage)) {
    const p = priceFor(model, pricing);
    cost += (u.inputTokens * p.input + u.outputTokens * p.output) / 1_000_000;
    toks += u.inputTokens + u.outputTokens;
  }
  return toks > 0 ? cost / toks : 25 / 1_000_000;
}

export interface SessionRow {
  sessionId: string;
  project: string;
  projectLabel: string;
  startTime: string;
  durationMinutes: number;
  userMessages: number;
  assistantMessages: number;
  toolCalls: number;
  tokens: number;
  estCostUSD: number;
  toolErrors: number;
  interruptions: number;
  gitCommits: number;
  linesAdded: number;
  linesRemoved: number;
  filesModified: number;
  firstPrompt: string;
  outcome?: string;
  summary?: string;
  usesTaskAgent: boolean;
  usesMcp: boolean;
  usesWebSearch: boolean;
}

function metaToRow(m: SessionMeta, f: SessionFacets | undefined, rate: number): SessionRow {
  const tokens = (m.input_tokens || 0) + (m.output_tokens || 0);
  const toolCalls = Object.values(m.tool_counts || {}).reduce((s, v) => s + v, 0);
  return {
    sessionId: m.session_id,
    project: m.project_path,
    projectLabel: projectLabel(m.project_path),
    startTime: m.start_time,
    durationMinutes: m.duration_minutes,
    userMessages: m.user_message_count,
    assistantMessages: m.assistant_message_count,
    toolCalls,
    tokens,
    estCostUSD: +(tokens * rate).toFixed(3),
    toolErrors: m.tool_errors || 0,
    interruptions: m.user_interruptions || 0,
    gitCommits: m.git_commits || 0,
    linesAdded: m.lines_added || 0,
    linesRemoved: m.lines_removed || 0,
    filesModified: m.files_modified || 0,
    firstPrompt: m.first_prompt || "",
    outcome: f?.outcome,
    summary: f?.brief_summary,
    usesTaskAgent: !!m.uses_task_agent,
    usesMcp: !!m.uses_mcp,
    usesWebSearch: !!m.uses_web_search,
  };
}

export function getSessions(): SessionRow[] {
  const pricing = getPricing();
  const rate = globalNonCacheRate(pricing);
  const facets = readAllFacets();
  return readAllSessionMeta()
    .map((m) => metaToRow(m, facets.get(m.session_id), rate))
    .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
}

/** Single-project deep dive (excludes dashboard-hidden sessions, like the projects list). */
export function getProjectDetail(path: string) {
  const pricing = getPricing();
  const rate = globalNonCacheRate(pricing);
  const facets = readAllFacets();
  const metas = visibleSessionMeta().filter((m) => m.project_path === path);

  // Transcript-only project (no usage-meta): build minimal detail from transcript files.
  if (metas.length === 0) {
    const hidden = new Set(getHiddenSessions());
    const dir = readProjectDirsResolved().find((d) => d.realPath === path);
    if (!dir) return null;
    const sessions = dir.sessions
      .filter((s) => !hidden.has(s.id))
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
      .map((s) => ({
        sessionId: s.id,
        projectLabel: projectLabel(path),
        startTime: s.startTime,
        durationMinutes: 0,
        userMessages: 0,
        assistantMessages: 0,
        toolCalls: 0,
        tokens: 0,
        estCostUSD: 0,
        toolErrors: 0,
        firstPrompt: "",
        outcome: undefined as string | undefined,
      }));
    if (sessions.length === 0) return null;
    return {
      project: path,
      label: projectLabel(path),
      partial: true,
      kpis: {
        sessions: sessions.length,
        messages: 0,
        tokens: 0,
        estCostUSD: 0,
        durationMinutes: 0,
        toolCalls: 0,
        toolErrors: 0,
        gitCommits: 0,
        linesAdded: 0,
        linesRemoved: 0,
        filesModified: 0,
        lastSeen: sessions[0]?.startTime || "",
      },
      sessions,
      topTools: [] as { tool: string; count: number }[],
      outcomes: {} as Record<string, number>,
      daily: [] as { date: string; tokens: number; cost: number; sessions: number }[],
    };
  }

  const sessions = metas
    .map((m) => metaToRow(m, facets.get(m.session_id), rate))
    .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

  const toolTotals: Record<string, number> = {};
  const outcomes: Record<string, number> = {};
  const byDay = new Map<string, { tokens: number; sessions: number }>();
  for (const m of metas) {
    for (const [t, c] of Object.entries(m.tool_counts || {})) toolTotals[t] = (toolTotals[t] || 0) + c;
    const f = facets.get(m.session_id);
    if (f?.outcome) outcomes[f.outcome] = (outcomes[f.outcome] || 0) + 1;
    const day = (m.start_time || "").slice(0, 10);
    if (day) {
      const e = byDay.get(day) || { tokens: 0, sessions: 0 };
      e.tokens += (m.input_tokens || 0) + (m.output_tokens || 0);
      e.sessions += 1;
      byDay.set(day, e);
    }
  }

  const daily = [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, e]) => ({ date, tokens: e.tokens, cost: +(e.tokens * rate).toFixed(2), sessions: e.sessions }));

  const tokens = sessions.reduce((s, r) => s + r.tokens, 0);
  const kpis = {
    sessions: sessions.length,
    messages: sessions.reduce((s, r) => s + r.userMessages + r.assistantMessages, 0),
    tokens,
    estCostUSD: +(tokens * rate).toFixed(2),
    durationMinutes: metas.reduce((s, m) => s + (m.duration_minutes || 0), 0),
    toolCalls: sessions.reduce((s, r) => s + r.toolCalls, 0),
    toolErrors: sessions.reduce((s, r) => s + r.toolErrors, 0),
    gitCommits: metas.reduce((s, m) => s + (m.git_commits || 0), 0),
    linesAdded: metas.reduce((s, m) => s + (m.lines_added || 0), 0),
    linesRemoved: metas.reduce((s, m) => s + (m.lines_removed || 0), 0),
    filesModified: metas.reduce((s, m) => s + (m.files_modified || 0), 0),
    lastSeen: sessions[0]?.startTime || "",
  };

  return {
    project: path,
    label: projectLabel(path),
    partial: false,
    kpis,
    sessions,
    topTools: Object.entries(toolTotals).sort((a, b) => b[1] - a[1]).map(([tool, count]) => ({ tool, count })),
    outcomes,
    daily,
  };
}

export function getSessionDetail(id: string) {
  const meta = readAllSessionMeta().find((m) => m.session_id === id) || null;
  const facet = readAllFacets().get(id) || null;
  return { meta, facet };
}

// ---------- PROJECTS ----------
export interface ProjectRow {
  project: string;
  label: string;
  sessions: number;
  messages: number;
  durationMinutes: number;
  tokens: number;
  estCostUSD: number;
  gitCommits: number;
  linesAdded: number;
  linesRemoved: number;
  filesModified: number;
  lastSeen: string;
  topTools: { tool: string; count: number }[];
  partial: boolean; // true = transcript-only project, no usage-meta (tokens/cost unknown)
}

export function getProjects(): ProjectRow[] {
  const pricing = getPricing();
  const rate = globalNonCacheRate(pricing);
  const hidden = new Set(getHiddenSessions());

  const byProject = new Map<string, SessionMeta[]>();
  for (const m of visibleSessionMeta()) {
    const arr = byProject.get(m.project_path) || [];
    arr.push(m);
    byProject.set(m.project_path, arr);
  }
  const rows: ProjectRow[] = [...byProject.entries()].map(([project, metas]) => {
    const tokens = metas.reduce((s, m) => s + (m.input_tokens || 0) + (m.output_tokens || 0), 0);
    const toolTotals: Record<string, number> = {};
    for (const m of metas) for (const [t, c] of Object.entries(m.tool_counts || {})) toolTotals[t] = (toolTotals[t] || 0) + c;
    return {
      project,
      label: projectLabel(project),
      sessions: metas.length,
      messages: metas.reduce((s, m) => s + m.user_message_count + m.assistant_message_count, 0),
      durationMinutes: metas.reduce((s, m) => s + (m.duration_minutes || 0), 0),
      tokens,
      estCostUSD: +(tokens * rate).toFixed(2),
      gitCommits: metas.reduce((s, m) => s + (m.git_commits || 0), 0),
      linesAdded: metas.reduce((s, m) => s + (m.lines_added || 0), 0),
      linesRemoved: metas.reduce((s, m) => s + (m.lines_removed || 0), 0),
      filesModified: metas.reduce((s, m) => s + (m.files_modified || 0), 0),
      lastSeen: metas.reduce((acc, m) => (m.start_time > acc ? m.start_time : acc), metas[0].start_time),
      topTools: Object.entries(toolTotals).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([tool, count]) => ({ tool, count })),
      partial: false,
    };
  });

  // Union in transcript-only projects (have logs in ~/.claude/projects but no usage-meta).
  const metaPaths = new Set(byProject.keys());
  for (const d of readProjectDirsResolved()) {
    if (metaPaths.has(d.realPath)) continue;
    const visible = d.sessions.filter((s) => !hidden.has(s.id));
    if (visible.length === 0) continue;
    rows.push({
      project: d.realPath,
      label: projectLabel(d.realPath),
      sessions: visible.length,
      messages: 0,
      durationMinutes: 0,
      tokens: 0,
      estCostUSD: 0,
      gitCommits: 0,
      linesAdded: 0,
      linesRemoved: 0,
      filesModified: 0,
      lastSeen: new Date(d.lastModified).toISOString(),
      topTools: [],
      partial: true,
    });
  }

  return rows.sort((a, b) => b.estCostUSD - a.estCostUSD || new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime());
}

// ---------- INSIGHTS ----------
export function getInsights() {
  const hidden = new Set(getHiddenSessions());
  const metas = readAllSessionMeta().filter((m) => !hidden.has(m.session_id));
  const facets = [...readAllFacets().values()].filter((f) => !hidden.has(f.session_id));
  const history = readHistory();

  // facet aggregation
  const outcomes: Record<string, number> = {};
  const satisfaction: Record<string, number> = {};
  const helpfulness: Record<string, number> = {};
  const sessionTypes: Record<string, number> = {};
  const friction: Record<string, number> = {};
  const frictionDetails: { sessionId: string; detail: string }[] = [];
  for (const f of facets) {
    if (f.outcome) outcomes[f.outcome] = (outcomes[f.outcome] || 0) + 1;
    for (const [k, v] of Object.entries(f.user_satisfaction_counts || {})) satisfaction[k] = (satisfaction[k] || 0) + v;
    if (f.claude_helpfulness) helpfulness[f.claude_helpfulness] = (helpfulness[f.claude_helpfulness] || 0) + 1;
    if (f.session_type) sessionTypes[f.session_type] = (sessionTypes[f.session_type] || 0) + 1;
    for (const [k, v] of Object.entries(f.friction_counts || {})) friction[k] = (friction[k] || 0) + v;
    if (f.friction_detail) frictionDetails.push({ sessionId: f.session_id, detail: f.friction_detail });
  }

  // tool usage + error attribution
  const toolCounts: Record<string, number> = {};
  const errorCats: Record<string, number> = {};
  let totalErrors = 0;
  for (const m of metas) {
    for (const [t, c] of Object.entries(m.tool_counts || {})) toolCounts[t] = (toolCounts[t] || 0) + c;
    for (const [k, v] of Object.entries(m.tool_error_categories || {})) errorCats[k] = (errorCats[k] || 0) + v;
    totalErrors += m.tool_errors || 0;
  }
  const tools = Object.entries(toolCounts).sort((a, b) => b[1] - a[1]).map(([tool, count]) => ({ tool, count }));

  // capability adoption
  const n = metas.length || 1;
  const capability = {
    taskAgent: metas.filter((m) => m.uses_task_agent).length / n,
    mcp: metas.filter((m) => m.uses_mcp).length / n,
    webSearch: metas.filter((m) => m.uses_web_search).length / n,
    webFetch: metas.filter((m) => m.uses_web_fetch).length / n,
  };

  // interruptions
  const interruptions = metas.reduce((s, m) => s + (m.user_interruptions || 0), 0);
  const allResponseTimes = metas.flatMap((m) => m.user_response_times || []);
  const avgResponseTime = allResponseTimes.length ? allResponseTimes.reduce((s, v) => s + v, 0) / allResponseTimes.length : 0;

  // slash command frequency
  const cmdFreq: Record<string, number> = {};
  for (const h of history) {
    if (h.display.startsWith("/")) {
      const cmd = h.display.split(/\s+/)[0];
      cmdFreq[cmd] = (cmdFreq[cmd] || 0) + 1;
    }
  }
  const slashCommands = Object.entries(cmdFreq).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([cmd, count]) => ({ cmd, count }));

  return {
    outcomes,
    satisfaction,
    helpfulness,
    sessionTypes,
    friction,
    frictionDetails: frictionDetails.slice(0, 12),
    tools,
    errorCategories: errorCats,
    totalErrors,
    capability,
    interruptions,
    avgResponseTimeSec: +avgResponseTime.toFixed(1),
    slashCommands,
    promptCount: history.length,
  };
}

// ---------- MODEL LEADERBOARD ----------
export interface ModelRank {
  model: string;
  label: string;
  cost: number;
  tokens: number; // billable total incl cache
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  cacheHitRatio: number;
  outputShare: number; // output / (input+output)
  costShare: number;
  blendedPerMTok: number; // effective $ per 1M billable tokens (incl cache)
}

export function getModelLeaderboard(): { available: boolean; totalCost: number; models: ModelRank[] } {
  const pricing = getPricing();
  const stats = readStatsCache();
  if (!stats) return { available: false, totalCost: 0, models: [] };

  const models: ModelRank[] = Object.entries(stats.modelUsage).map(([model, u]) => {
    const cost = costForUsage(
      { input: u.inputTokens, output: u.outputTokens, cacheRead: u.cacheReadInputTokens, cacheCreation: u.cacheCreationInputTokens },
      model,
      pricing,
    );
    const billable = u.inputTokens + u.outputTokens + u.cacheReadInputTokens + u.cacheCreationInputTokens;
    const cacheDenom = u.cacheReadInputTokens + u.cacheCreationInputTokens;
    const io = u.inputTokens + u.outputTokens;
    return {
      model,
      label: model.replace(/^claude-/, "").replace(/-\d{8}$/, ""),
      cost,
      tokens: billable,
      inputTokens: u.inputTokens,
      outputTokens: u.outputTokens,
      cacheReadTokens: u.cacheReadInputTokens,
      cacheCreationTokens: u.cacheCreationInputTokens,
      cacheHitRatio: cacheDenom > 0 ? u.cacheReadInputTokens / cacheDenom : 0,
      outputShare: io > 0 ? u.outputTokens / io : 0,
      costShare: 0,
      blendedPerMTok: billable > 0 ? (cost / billable) * 1e6 : 0,
    };
  });

  const totalCost = models.reduce((s, m) => s + m.cost, 0);
  for (const m of models) m.costShare = totalCost > 0 ? m.cost / totalCost : 0;
  models.sort((a, b) => b.cost - a.cost);
  return { available: true, totalCost, models };
}

// ---------- LIVE ----------
export function getLive(nowMs: number) {
  return readLiveSessions().map((s) => ({
    pid: s.pid,
    sessionId: s.sessionId,
    cwd: s.cwd,
    project: projectLabel(s.cwd || ""),
    status: s.status || "unknown",
    version: s.version,
    kind: s.kind,
    startedAt: s.startedAt,
    updatedAt: s.updatedAt,
    ageMinutes: s.startedAt ? Math.round((nowMs - s.startedAt) / 60000) : 0,
    idleMinutes: s.updatedAt ? Math.round((nowMs - s.updatedAt) / 60000) : 0,
  }));
}

// ---------- TASKS (with project fallback via history) ----------
export function getTasks() {
  const groups = readTaskGroups();
  // fallback: map sessionId -> project via history when session-meta lacked it
  const histProject = new Map<string, string>();
  for (const h of readHistory()) if (!histProject.has(h.sessionId)) histProject.set(h.sessionId, h.project);
  for (const g of groups) {
    if (!g.projectLabel) {
      const p = histProject.get(g.sessionId);
      if (p) {
        g.projectPath = p;
        g.projectLabel = projectLabel(p);
      }
    }
  }
  const totals = groups.reduce(
    (acc, g) => {
      acc.total += g.counts.total;
      acc.completed += g.counts.completed;
      acc.in_progress += g.counts.in_progress;
      acc.pending += g.counts.pending;
      return acc;
    },
    { total: 0, completed: 0, in_progress: 0, pending: 0 },
  );
  return { groups, totals };
}

export { MS_PER_DAY };
