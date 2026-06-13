<div align="center">

![Claude Code Dashboard](docs/banner.svg)

# Claude Code Dashboard

**A local-first analytics dashboard for [Claude Code](https://claude.com/claude-code).**
See your token usage, estimated costs, sessions, projects and model efficiency — all parsed from your own `~/.claude` directory, all on your machine.

[![License: MIT](https://img.shields.io/badge/License-MIT-2dd4bf.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-38bdf8.svg)](#contributing)
[![GitHub stars](https://img.shields.io/github/stars/tarusiek/claude-code-dashboard?style=social)](https://github.com/tarusiek/claude-code-dashboard/stargazers)

</div>

---

## Why

Claude Code quietly writes a rich trove of data to `~/.claude` — every session, every token, every tool call, per-project usage, plans, memory and quality signals. But there's no built-in way to **see** any of it.

**Claude Code Dashboard** turns that local data into a fast, beautiful admin panel. No accounts, no cloud, no telemetry. It reads your files, computes the numbers locally, and shows you where your tokens and money actually go.

> **Private by design.** The dashboard only ever *reads* `~/.claude`. It never modifies it and never makes a network request with your data. Anything the dashboard saves (pinned/hidden sessions, notes, pricing overrides) goes into a local `.data/` folder in the project — never into your Claude config.

## Features

- 📊 **Overview** — lifetime spend, tokens, sessions, cache savings; daily activity & cost trends; period-over-period deltas with sparklines.
- 🔥 **Streaks & activity** — current streak, longest streak, active days, busiest day, plus a GitHub-style yearly activity calendar.
- ⏱️ **Coding rhythm** — a weekday × hour punchcard that shows exactly *when* you ship, built from your message timestamps.
- ⚡ **Efficiency metrics** — cost per commit, cost per session, tokens per message, lines per session and minutes per session, so you can see output per dollar at a glance.
- 💬 **Sessions** — every session with computed cost and a quality outcome. **Pin** the important ones, **hide** the junk (auto-detected), bulk-select, and export to CSV.
- 📁 **Projects** — cost attribution per project, code-delivery signals, tool usage. Click through to a per-project deep dive. Detects *every* project — even ones Claude never aggregated.
- 🏆 **Model leaderboard** — rank models by spend and effective `$ / 1M tokens` (cache-aware) to see which model gives you the most for your money.
- 🧠 **Insights** — outcomes, satisfaction, friction signals, tool usage, error categories, slash-command frequency, feature adoption.
- 🟢 **Live** — sessions running right now, polled in real time.
- ✅ **Tasks · 💡 Ideas · 📋 Plans · 🗂 Memory** — todo boards, auto-detected ideas, plan documents and persistent memory, all surfaced from local data.
- ⌘ **Command palette** (`Ctrl/⌘ K`) — jump to any page, session, project or plan instantly. Plus a `?` shortcuts overlay.
- 🎨 **Personalization** — 6 accent themes and a comfortable/compact density toggle, saved locally.
- 🌍 **4 languages** — English, Polski, Deutsch, Español. Pick one on first launch; switch anytime.
- 📤 **Export** — sessions & projects to CSV, overview to a Markdown report.

## Quick start

```bash
git clone https://github.com/tarusiek/claude-code-dashboard.git
cd claude-code-dashboard
npm install
npm run dev
```

Open **http://localhost:3000**, choose your language, and you're in. The dashboard auto-discovers `~/.claude` (override with `CLAUDE_DASHBOARD_HOME` if your config lives elsewhere).

Build for production:

```bash
npm run build && npm run start
```

## Self-host / Deploy

The dashboard reads your local `~/.claude`, so it runs where that data lives (your machine or a box you control). The production build is fully self-contained (`output: "standalone"`).

**Docker** (mount your Claude config read-only):

```bash
docker build -t claude-code-dashboard .
docker run -p 3000:3000 \
  -v "$HOME/.claude:/claude:ro" -e CLAUDE_DASHBOARD_HOME=/claude \
  -v claude-dashboard-data:/app/.data \
  claude-code-dashboard
```

`CLAUDE_DASHBOARD_HOME` points the dashboard at any `~/.claude` location; the writable `.data/` volume keeps your pins, hidden sessions and pricing overrides across restarts.

## How it works

| What | Where it comes from |
|------|---------------------|
| Lifetime totals, daily series, model mix | `~/.claude/stats-cache.json` (Claude's own aggregates) |
| Per-session & per-project metrics | `~/.claude/usage-data/session-meta` + `facets` |
| Projects without usage data | discovered from transcript dirs in `~/.claude/projects` |
| Live sessions, tasks, plans, memory, history | the matching files under `~/.claude` |
| **Costs** | computed locally from an editable price table (Claude Code stores `costUSD: 0`) |

> Costs are **estimates**. Claude Code doesn't persist real billing or rate limits locally, so spend figures are derived from a built-in pricing table you can edit in **Settings**. Rate-limit quotas (5h / 7d) aren't in the local data, so the dashboard shows a spend *forecast*, not a limit.

## Tech stack

- **Next.js 16** (App Router, Turbopack) · **React 19** · **TypeScript 5**
- **Tailwind CSS v4** · **Recharts** · **SWR** · **lucide-react**
- 100% local filesystem reads — no database, no backend service, no external calls.

## Privacy & security

- ✅ Reads `~/.claude`; **never writes to it**.
- ✅ No network requests carry your data — everything renders from local files.
- ✅ Secrets in `settings.json` are redacted server-side before they ever reach the UI.
- ✅ Dashboard-owned data (pins, hidden sessions, notes, pricing) lives in a git-ignored `.data/` folder.

## Roadmap

- [ ] Full localization of every secondary page
- [ ] Monthly budget goals with progress ring
- [ ] Session tags & saved filters
- [ ] Light theme
- [ ] One-command Docker run

Have an idea? [Open an issue](https://github.com/tarusiek/claude-code-dashboard/issues).

## Contributing

PRs are welcome. To get started: fork, `npm install`, `npm run dev`, make your change, run `npx tsc --noEmit && npm run build`, and open a pull request. For larger features, open an issue first so we can align.

## License

[MIT](LICENSE) © tarusiek

---

<div align="center">

If this saved you a few dollars (or just a few clicks), **give it a ⭐** — it helps other Claude Code users find it.

</div>
