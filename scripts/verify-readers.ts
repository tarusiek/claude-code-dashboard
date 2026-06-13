// Standalone sanity check for the Claude data readers against real ~/.claude data.
// Run: npx --yes tsx scripts/verify-readers.ts
import {
  readStatsCache,
  readAllSessionMeta,
  readAllFacets,
  readTaskGroups,
  readLiveSessions,
  readHistory,
  readPlans,
  readMemory,
  readSettings,
  listProjectDirs,
} from "../src/lib/claude/readers";
import { claudeHome, claudeHomeExists } from "../src/lib/claude/paths";

function line(label: string, val: unknown) {
  console.log(`  ${label.padEnd(26)} ${val}`);
}

console.log(`claudeHome = ${claudeHome()} (exists=${claudeHomeExists()})`);

const stats = readStatsCache();
console.log("\n[stats-cache]");
line("totalSessions", stats?.totalSessions);
line("totalMessages", stats?.totalMessages);
line("models", stats ? Object.keys(stats.modelUsage).join(", ") : "—");
line("dailyActivity days", stats?.dailyActivity.length);
line("hourCounts buckets", stats?.hourCounts ? Object.keys(stats.hourCounts).length : 0);

const meta = readAllSessionMeta();
console.log("\n[session-meta]");
line("count", meta.length);
const projects = new Set(meta.map((m) => m.project_path));
line("distinct projects", projects.size);
const totInTok = meta.reduce((s, m) => s + (m.input_tokens || 0), 0);
const totOutTok = meta.reduce((s, m) => s + (m.output_tokens || 0), 0);
line("sum input_tokens", totInTok);
line("sum output_tokens", totOutTok);
if (meta[0]) line("sample first_prompt", JSON.stringify(meta[0].first_prompt).slice(0, 60));

const facets = readAllFacets();
console.log("\n[facets]");
line("count", facets.size);
const outcomes: Record<string, number> = {};
for (const f of facets.values()) if (f.outcome) outcomes[f.outcome] = (outcomes[f.outcome] || 0) + 1;
line("outcomes", JSON.stringify(outcomes));

const tasks = readTaskGroups();
console.log("\n[tasks]");
line("groups", tasks.length);
line("total tasks", tasks.reduce((s, g) => s + g.counts.total, 0));
if (tasks[0]) line("sample group", `${tasks[0].sessionId} (${tasks[0].counts.total} tasks, proj=${tasks[0].projectLabel})`);

console.log("\n[live sessions]");
line("count", readLiveSessions().length);

const hist = readHistory();
console.log("\n[history]");
line("entries", hist.length);
const cmdFreq: Record<string, number> = {};
for (const h of hist) {
  if (h.display.startsWith("/")) {
    const cmd = h.display.split(/\s+/)[0];
    cmdFreq[cmd] = (cmdFreq[cmd] || 0) + 1;
  }
}
const topCmds = Object.entries(cmdFreq).sort((a, b) => b[1] - a[1]).slice(0, 6);
line("top slash cmds", topCmds.map(([c, n]) => `${c}:${n}`).join("  "));

console.log("\n[plans]");
const plans = readPlans();
line("count", plans.length);
if (plans[0]) line("sample", plans[0].title.slice(0, 50));

console.log("\n[memory]");
const mem = readMemory();
line("count", mem.length);

console.log("\n[settings]");
line("loaded", !!readSettings());

console.log("\n[project dirs]");
const pdirs = listProjectDirs();
line("count", pdirs.length);
line("total transcripts", pdirs.reduce((s, p) => s + p.transcriptCount, 0));
line("total MB", (pdirs.reduce((s, p) => s + p.totalBytes, 0) / 1e6).toFixed(1));

console.log("\nOK ✓ readers executed without throwing.");
