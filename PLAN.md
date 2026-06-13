# Ultimate Dashboard — Implementation Plan

Local admin panel for Claude Code / Claude Cowork usage. Next.js 16 (App Router, TS,
Tailwind v4) on localhost. Reads **real** `~/.claude` data; supports analytics **and**
actions (manual ideas board, notes, editable pricing).

## Decisions (locked with user)
- Data: parse real `~/.claude`.
- Stack: Next.js full-stack (one localhost process).
- Scope: analytics + actions.
- Ideas: auto-detected from conversations **and** a manual kanban board.

## Data sources (verified on this machine)
| Source | Gives |
|---|---|
| `stats-cache.json` | daily activity, daily tokens/model, lifetime model usage (in/out/cacheRead/cacheCreation), totals, hour-of-day, longest session |
| `usage-data/session-meta/<sid>.json` | per-session: project, duration, msg counts, tool_counts, git, tokens, first_prompt, interruptions, response times, errors, capability flags, lines/files |
| `usage-data/facets/<sid>.json` | AI analysis: goal, outcome, satisfaction, helpfulness, session_type, friction, summary |
| `tasks/<sid>/N.json` | task items: subject, status, blocks/blockedBy |
| `sessions/<pid>.json` | live running sessions (busy/idle, cwd, version) |
| `history.jsonl` | every prompt/slash command (freq, idea candidates) |
| `plans/*.md` | saved plans |
| `memory/*.md` + `MEMORY.md` | memory facts |
| `settings.json` | hooks, permissions, models |
| `projects/<enc>/*.jsonl` | full transcripts (lazy: replay/session viewer) |

Cost is computed (source `costUSD`=0). Pricing table editable in Settings.

## Honest gaps (no local source — will be labeled in UI)
- 5h / 7d rate-limit quotas & resets — not persisted by Claude Code.
- Authoritative billing — costs are estimates.
- Live context-window % per session — `contextWindow`=0 in source.
- Per-subagent token attribution — not separable.

## Architecture
- `src/lib/claude/*` — readers (done), `pricing`, `cost`, `aggregate`, `ideas`.
- `src/lib/store.ts` — JSON persistence in `<repo>/.data/` for manual ideas, notes, pricing overrides. Never writes to `~/.claude`.
- API-first: `src/app/api/*/route.ts` return JSON; client pages fetch via SWR with a global filter (date range + project + model). Live panel polls every 3s.
- Design: dark technical IT aesthetic (#0B0E14 base, #11151F panels, hairline #1E2530, cyan/green accent, JetBrains Mono numerics). Built with taste-skill + ui-ux-pro-max.

## Pages
1. `/` Overview — KPI strip, daily activity+spend trend, model mix, cache efficiency, hour heatmap, anomalies, burn-rate, badges.
2. `/sessions` + `/sessions/[id]` — sortable table → drill-down (tools, errors, git, facet card, lazy replay timeline).
3. `/projects` — per-project cost attribution & comparison.
4. `/live` — live session monitor (busy/idle kanban, auto-refresh).
5. `/insights` — facet analytics (outcomes, satisfaction, friction), tool usage+error rates, capability adoption, slash-command freq, interruptions.
6. `/tasks` — task board (kanban) + dependency view.
7. `/ideas` — auto-detected (facets/plans/history) + manual kanban (CRUD).
8. `/plans`, `/memory`, `/settings` (config inspector + pricing editor).

## Pricing (per MTok, editable)
fable-5 10/50 · opus-4-8 5/25 · opus-4-7 5/25 · sonnet-4-6 3/15 · haiku-4-5 1/5.
cacheWrite=input×1.25, cacheRead=input×0.1.

## Verification
- `npx tsx scripts/verify-readers.ts` (done — green).
- `npm run build` + `next lint`.
- `npm run dev` smoke test of every `/api/*` endpoint + page render.
