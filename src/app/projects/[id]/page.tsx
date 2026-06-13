"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Layers, DollarSign, Cpu, GitCommit, Wrench, Download } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import { fmtUSD, fmtCompact, fmtInt, fmtDuration, fmtDate, outcomeMeta } from "@/lib/format";
import { toCSV, downloadFile, stamp } from "@/lib/export";
import { PageHeader, Kpi, Panel, OutcomeChip, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { AreaTrend, HBars } from "@/components/charts";
import { DataTable, type Column } from "@/components/DataTable";

interface SRow {
  sessionId: string; projectLabel: string; startTime: string; durationMinutes: number;
  userMessages: number; assistantMessages: number; toolCalls: number; tokens: number; estCostUSD: number;
  toolErrors: number; firstPrompt: string; outcome?: string;
}

interface ProjectDetail {
  project: string; label: string; partial: boolean;
  kpis: { sessions: number; messages: number; tokens: number; estCostUSD: number; durationMinutes: number; toolCalls: number; toolErrors: number; gitCommits: number; linesAdded: number; linesRemoved: number; filesModified: number; lastSeen: string };
  sessions: SRow[];
  topTools: { tool: string; count: number }[];
  outcomes: Record<string, number>;
  daily: { date: string; tokens: number; cost: number; sessions: number }[];
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const t = useT();
  const { data, error, isLoading, mutate } = useApi<ProjectDetail>(`/api/projects/${id}`);

  function exportCsv() {
    if (!data) return;
    const csv = toCSV(data.sessions, [
      { header: "sessionId", value: (r) => r.sessionId },
      { header: "start", value: (r) => r.startTime },
      { header: "durationMin", value: (r) => r.durationMinutes },
      { header: "userMsgs", value: (r) => r.userMessages },
      { header: "assistantMsgs", value: (r) => r.assistantMessages },
      { header: "toolCalls", value: (r) => r.toolCalls },
      { header: "toolErrors", value: (r) => r.toolErrors },
      { header: "tokens", value: (r) => r.tokens },
      { header: "estCostUSD", value: (r) => r.estCostUSD },
      { header: "outcome", value: (r) => r.outcome || "" },
      { header: "firstPrompt", value: (r) => r.firstPrompt },
    ]);
    downloadFile(`project-${data.label}-${stamp()}.csv`, csv, "text/csv");
  }

  const columns: Column<SRow>[] = [
    {
      key: "start", header: t("pd.colSession"), sortValue: (r) => new Date(r.startTime).getTime(),
      render: (r) => (
        <div className="min-w-0">
          <div className="tnum text-fg-muted">{fmtDate(r.startTime)}</div>
          <div className="truncate text-[11px] text-fg-dim">{r.firstPrompt || "-"}</div>
        </div>
      ),
    },
    { key: "duration", header: t("common.duration"), align: "right", sortValue: (r) => r.durationMinutes, render: (r) => <span className="tnum text-fg-muted">{fmtDuration(r.durationMinutes)}</span> },
    { key: "msgs", header: t("se.colMsgs"), align: "right", sortValue: (r) => r.userMessages + r.assistantMessages, render: (r) => <span className="tnum">{fmtInt(r.userMessages + r.assistantMessages)}</span> },
    { key: "tools", header: t("se.colTools"), align: "right", sortValue: (r) => r.toolCalls, render: (r) => <span className="tnum">{fmtInt(r.toolCalls)}</span> },
    { key: "tokens", header: t("common.tokens"), align: "right", sortValue: (r) => r.tokens, render: (r) => <span className="tnum text-fg-muted">{fmtCompact(r.tokens)}</span> },
    { key: "cost", header: "$", align: "right", sortValue: (r) => r.estCostUSD, render: (r) => <span className="tnum text-accent">{fmtUSD(r.estCostUSD)}</span> },
    { key: "outcome", header: t("common.outcome"), sortValue: (r) => r.outcome || "", render: (r) => <OutcomeChip outcome={r.outcome} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={data?.label || t("common.project")}
        description={data?.project}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/projects" className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-fg-muted transition-colors hover:text-fg">
              <ArrowLeft size={14} /> {t("pd.back")}
            </Link>
            {data && (
              <button onClick={exportCsv} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-fg-muted transition-colors hover:text-accent">
                <Download size={14} /> {t("common.csv")}
              </button>
            )}
          </div>
        }
      />

      {isLoading && <Skeleton className="h-[480px] w-full" />}
      {error && <Panel><ErrorState error={error} onRetry={mutate} /></Panel>}

      {data && (
        <>
          {data.partial && (
            <div className="rounded-lg border border-warn/25 bg-warn/5 px-4 py-3 text-[12.5px] text-fg-muted">
              {t("pd.partialNotice", { n: data.kpis.sessions })}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Kpi label={t("common.sessions")} value={fmtInt(data.kpis.sessions)} tone="muted" icon={<Layers size={15} />} />
            <Kpi label={t("pr.kpiSpend")} value={fmtUSD(data.kpis.estCostUSD)} tone="accent" estimated icon={<DollarSign size={15} />} />
            <Kpi label={t("common.tokens")} value={fmtCompact(data.kpis.tokens)} tone="info" icon={<Cpu size={15} />} />
            <Kpi label={t("common.messages")} value={fmtInt(data.kpis.messages)} tone="muted" icon={<Wrench size={15} />} />
            <Kpi label={t("common.commits")} value={fmtInt(data.kpis.gitCommits)} tone="muted" icon={<GitCommit size={15} />} />
            <Kpi label={t("pd.kpiWorktime")} value={fmtDuration(data.kpis.durationMinutes)} tone="muted" />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title={t("pd.dailyTrend")} subtitle={t("pd.dailyTrendSub")} className="lg:col-span-2">
              {data.daily.length === 0 ? <EmptyState title={t("pd.noDaily")} /> : (
                <AreaTrend data={data.daily} xKey="date" series={[{ key: "cost", color: "#2dd4bf", label: t("ov.costLabel") }]} height={210} fmt={fmtUSD} yFmt={(v) => "$" + fmtCompact(v)} />
              )}
            </Panel>
            <Panel title={t("pd.outcomes")} subtitle={t("pd.outcomesSub")}>
              {Object.keys(data.outcomes).length === 0 ? <EmptyState title={t("pd.noScores")} /> : (
                <div className="space-y-2">
                  {Object.entries(data.outcomes).sort((a, b) => b[1] - a[1]).map(([o, c]) => {
                    const m = outcomeMeta(o);
                    return (
                      <div key={o} className="flex items-center justify-between gap-2">
                        <OutcomeChip outcome={o} />
                        <span className="tnum text-[12px] font-medium" style={{ color: m.color }}>{fmtInt(c)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>

          <Panel title={t("pd.toolUsage")} subtitle={t("pd.toolUsageSub")}>
            {data.topTools.length === 0 ? <EmptyState title={t("pd.noToolCalls")} /> : (
              <HBars data={data.topTools.slice(0, 12).map((tool) => ({ label: tool.tool, value: tool.count }))} fmt={fmtInt} />
            )}
          </Panel>

          <Panel title={t("pd.projectSessions")} subtitle={t("pd.sessionsCount", { n: data.sessions.length })} bodyClassName="p-0">
            <DataTable<SRow>
              columns={columns}
              rows={data.sessions}
              initialSort="start"
              initialDir="desc"
              rowHref={(r) => `/sessions/${r.sessionId}`}
              empty={<EmptyState title={t("pd.noSessions")} />}
            />
          </Panel>
        </>
      )}
    </div>
  );
}
