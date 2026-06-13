"use client";
import { useMemo } from "react";
import Link from "next/link";
import { FolderGit2, DollarSign, Cpu, GitCommit, Wrench, Download } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useFilters } from "@/components/FiltersProvider";
import { useT } from "@/components/LangProvider";
import { fmtInt, fmtCompact, fmtUSD, fmtDuration, fmtDate, b64urlEncode } from "@/lib/format";
import { toCSV, downloadFile, stamp } from "@/lib/export";
import { PageHeader, Kpi, Panel, Chip, EmptyState, ErrorState, Skeleton, SectionLabel } from "@/components/ui";
import { HBars } from "@/components/charts";
import { DataTable, type Column } from "@/components/DataTable";

interface ProjectRow {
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
  partial: boolean;
}

export default function ProjectsPage() {
  const { data, error, isLoading, mutate } = useApi<ProjectRow[]>("/api/projects");
  const { inRange } = useFilters();
  const t = useT();

  const rows = useMemo(
    () => (data || []).filter((r) => inRange(r.lastSeen)),
    [data, inRange]
  );

  const totals = useMemo(
    () => ({
      count: rows.length,
      cost: rows.reduce((s, r) => s + r.estCostUSD, 0),
      tokens: rows.reduce((s, r) => s + r.tokens, 0),
      commits: rows.reduce((s, r) => s + r.gitCommits, 0),
    }),
    [rows]
  );

  const spendBars = useMemo(
    () =>
      [...rows]
        .sort((a, b) => b.estCostUSD - a.estCostUSD)
        .slice(0, 12)
        .map((r) => ({ label: r.label, value: r.estCostUSD, sub: `${fmtCompact(r.tokens)} tok` })),
    [rows]
  );

  const topCards = useMemo(
    () => [...rows].sort((a, b) => b.estCostUSD - a.estCostUSD).slice(0, 6),
    [rows]
  );

  function exportCsv() {
    const csv = toCSV(rows, [
      { header: "project", value: (r) => r.project },
      { header: "label", value: (r) => r.label },
      { header: "sessions", value: (r) => r.sessions },
      { header: "messages", value: (r) => r.messages },
      { header: "durationMin", value: (r) => r.durationMinutes },
      { header: "tokens", value: (r) => r.tokens },
      { header: "estCostUSD", value: (r) => r.estCostUSD },
      { header: "gitCommits", value: (r) => r.gitCommits },
      { header: "linesAdded", value: (r) => r.linesAdded },
      { header: "linesRemoved", value: (r) => r.linesRemoved },
      { header: "lastSeen", value: (r) => r.lastSeen },
    ]);
    downloadFile(`projects-${stamp()}.csv`, csv, "text/csv");
  }

  const columns: Column<ProjectRow>[] = [
    {
      key: "project",
      header: t("common.project"),
      sortValue: (r) => r.label,
      render: (r) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-medium text-fg">{r.label}</span>
            {r.partial && <Chip tone="warn">{t("pr.partialTag")}</Chip>}
          </div>
          <div className="truncate text-[11px] text-fg-dim">{r.project}</div>
        </div>
      ),
    },
    { key: "sessions", header: t("pr.colSessions"), align: "right", sortValue: (r) => r.sessions, render: (r) => <span className="tnum">{fmtInt(r.sessions)}</span> },
    { key: "messages", header: t("pr.colMsgs"), align: "right", sortValue: (r) => r.messages, render: (r) => (r.partial ? <span className="text-fg-dim">-</span> : <span className="tnum">{fmtInt(r.messages)}</span>) },
    { key: "duration", header: t("common.duration"), align: "right", sortValue: (r) => r.durationMinutes, render: (r) => (r.partial ? <span className="text-fg-dim">-</span> : <span className="tnum text-fg-muted">{fmtDuration(r.durationMinutes)}</span>) },
    { key: "tokens", header: t("common.tokens"), align: "right", sortValue: (r) => r.tokens, render: (r) => (r.partial ? <span className="text-fg-dim">-</span> : <span className="tnum text-fg-muted">{fmtCompact(r.tokens)}</span>) },
    {
      key: "cost",
      header: t("pr.colCost"),
      align: "right",
      sortValue: (r) => r.estCostUSD,
      render: (r) =>
        r.partial ? (
          <span className="text-fg-dim">-</span>
        ) : (
          <span className="tnum text-accent">
            {fmtUSD(r.estCostUSD)}
            <span className="ml-1 text-[10px] text-fg-dim">{t("common.est")}</span>
          </span>
        ),
    },
    { key: "commits", header: t("common.commits"), align: "right", sortValue: (r) => r.gitCommits, render: (r) => <span className="tnum text-fg-muted">{fmtInt(r.gitCommits)}</span> },
    {
      key: "lines",
      header: t("pr.colLines"),
      align: "right",
      sortValue: (r) => r.linesAdded - r.linesRemoved,
      render: (r) => (
        <span className="tnum">
          <span className="text-ok">+{fmtCompact(r.linesAdded)}</span>
          <span className="mx-1 text-fg-dim">/</span>
          <span className="text-bad">-{fmtCompact(r.linesRemoved)}</span>
        </span>
      ),
    },
    { key: "lastSeen", header: t("common.lastSeen"), align: "right", sortValue: (r) => new Date(r.lastSeen).getTime(), render: (r) => <span className="tnum text-fg-muted">{fmtDate(r.lastSeen)}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("pr.title")}
        description={t("pr.desc")}
        actions={
          data && rows.length > 0 ? (
            <button onClick={exportCsv} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-fg-muted transition-colors hover:text-accent">
              <Download size={14} /> {t("common.exportCsv")}
            </button>
          ) : null
        }
      />

      {isLoading && <Skeleton className="h-[480px] w-full" />}
      {error && (
        <Panel>
          <ErrorState error={error} onRetry={mutate} />
        </Panel>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi label={t("pr.kpiProjects")} value={fmtInt(totals.count)} tone="muted" icon={<FolderGit2 size={15} />} />
            <Kpi label={t("pr.kpiSpend")} value={fmtUSD(totals.cost)} tone="accent" estimated icon={<DollarSign size={15} />} />
            <Kpi label={t("common.tokens")} value={fmtCompact(totals.tokens)} tone="info" icon={<Cpu size={15} />} />
            <Kpi label={t("pr.kpiCommits")} value={fmtInt(totals.commits)} tone="muted" icon={<GitCommit size={15} />} />
          </div>

          {rows.length === 0 ? (
            <Panel>
              <EmptyState
                title={t("pr.emptyTitle")}
                hint={t("pr.emptyHint")}
                icon={<FolderGit2 size={20} />}
              />
            </Panel>
          ) : (
            <>
              <Panel title={t("pr.spendByProject")} subtitle={t("pr.spendByProjectSub")}>
                <HBars data={spendBars} fmt={fmtUSD} />
              </Panel>

              <Panel title={t("pr.allProjects")} bodyClassName="p-0">
                <DataTable<ProjectRow>
                  columns={columns}
                  rows={rows}
                  initialSort="cost"
                  initialDir="desc"
                  rowHref={(r) => `/projects/${b64urlEncode(r.project)}`}
                  empty={<EmptyState title={t("pr.emptyTitle")} hint={t("pr.emptyHint")} />}
                />
              </Panel>

              <div>
                <SectionLabel>{t("pr.topTools")}</SectionLabel>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {topCards.map((r) => (
                    <Link key={r.project} href={`/projects/${b64urlEncode(r.project)}`} className="block transition-transform hover:-translate-y-0.5">
                    <Panel title={r.label} right={<span className="tnum text-[12px] text-accent">{fmtUSD(r.estCostUSD)}</span>}>
                      <div className="mb-3 grid grid-cols-3 gap-2">
                        <div>
                          <div className="text-[10px] uppercase tracking-wide text-fg-dim">{t("pr.colSessions")}</div>
                          <div className="tnum text-[13px] text-fg">{fmtInt(r.sessions)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wide text-fg-dim">{t("common.commits")}</div>
                          <div className="tnum text-[13px] text-fg">{fmtInt(r.gitCommits)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wide text-fg-dim">{t("common.tokens")}</div>
                          <div className="tnum text-[13px] text-fg">{fmtCompact(r.tokens)}</div>
                        </div>
                      </div>
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] text-fg-dim">
                        <Wrench size={12} /> {t("pr.frequentTools")}
                      </div>
                      {r.topTools.length === 0 ? (
                        <div className="text-[11px] text-fg-dim">{t("pr.noTools")}</div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {r.topTools.map((t) => (
                            <Chip key={t.tool}>
                              {t.tool}
                              <span className="ml-1 tnum text-fg-dim">{fmtInt(t.count)}</span>
                            </Chip>
                          ))}
                        </div>
                      )}
                    </Panel>
                    </Link>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
