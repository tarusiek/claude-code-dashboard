"use client";
import { useMemo } from "react";
import Link from "next/link";
import {
  PieChart,
  Smile,
  AlertTriangle,
  Wrench,
  Bug,
  Sparkles,
  Terminal,
  MessageSquare,
  Clock,
  Hand,
} from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import { fmtInt, fmtPct, outcomeMeta } from "@/lib/format";
import {
  PageHeader,
  Panel,
  Kpi,
  Chip,
  SkeletonPanel,
  EmptyState,
  ErrorState,
  ProgressBar,
  SectionLabel,
} from "@/components/ui";
import { Donut, HBars, ChartLegend } from "@/components/charts";
import { ModelLeaderboard } from "@/components/ModelLeaderboard";

interface Insights {
  outcomes: Record<string, number>;
  satisfaction: Record<string, number>;
  helpfulness: Record<string, number>;
  sessionTypes: Record<string, number>;
  friction: Record<string, number>;
  frictionDetails: { sessionId: string; detail: string }[];
  tools: { tool: string; count: number }[];
  errorCategories: Record<string, number>;
  totalErrors: number;
  capability: { taskAgent: number; mcp: number; webSearch: number; webFetch: number };
  interruptions: number;
  avgResponseTimeSec: number;
  slashCommands: { cmd: string; count: number }[];
  promptCount: number;
}

const DIST_COLORS = ["#34d399", "#4ade80", "#2dd4bf", "#60a5fa", "#f59e0b", "#f87171", "#9ba8b7"];

function distBars(rec: Record<string, number> | undefined) {
  return Object.entries(rec || {})
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], i) => ({ label, value, color: DIST_COLORS[i % DIST_COLORS.length] }));
}

export default function InsightsPage() {
  const { data, error, isLoading, mutate } = useApi<Insights>("/api/insights");
  const t = useT();

  const outcomeSlices = useMemo(() => {
    const entries = Object.entries(data?.outcomes || {});
    const total = entries.reduce((s, [, v]) => s + v, 0);
    const slices = entries
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name: outcomeMeta(name).label, value, color: outcomeMeta(name).color }));
    return { slices, total };
  }, [data]);

  const satisfaction = useMemo(() => distBars(data?.satisfaction), [data]);
  const helpfulness = useMemo(() => distBars(data?.helpfulness), [data]);
  const friction = useMemo(
    () =>
      Object.entries(data?.friction || {})
        .sort((a, b) => b[1] - a[1])
        .map(([label, value]) => ({ label, value, color: "#f59e0b" })),
    [data],
  );
  const tools = useMemo(
    () =>
      (data?.tools || [])
        .slice()
        .sort((a, b) => b.count - a.count)
        .slice(0, 12)
        .map((t) => ({ label: t.tool, value: t.count })),
    [data],
  );
  const errors = useMemo(
    () =>
      Object.entries(data?.errorCategories || {})
        .sort((a, b) => b[1] - a[1])
        .map(([label, value]) => ({ label, value, color: "#f87171" })),
    [data],
  );
  const slash = useMemo(
    () =>
      (data?.slashCommands || [])
        .slice()
        .sort((a, b) => b.count - a.count)
        .slice(0, 12)
        .map((s) => ({ label: s.cmd, value: s.count })),
    [data],
  );
  const sessionTypes = useMemo(
    () =>
      Object.entries(data?.sessionTypes || {})
        .sort((a, b) => b[1] - a[1])
        .map(([label, value], i) => ({
          label: label.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          value,
          color: DIST_COLORS[i % DIST_COLORS.length],
        })),
    [data],
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("in.title")} description={t("in.desc")} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <SkeletonPanel height={220} />
          <SkeletonPanel height={220} />
          <SkeletonPanel height={220} />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SkeletonPanel height={260} />
          <SkeletonPanel height={260} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("in.title")} description={t("in.desc")} />
        <Panel>
          <ErrorState error={error} onRetry={mutate} />
        </Panel>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("in.title")} description={t("in.desc")} />
        <Panel>
          <EmptyState title={t("in.empty")} hint={t("in.emptyHint")} icon={<Sparkles size={20} />} />
        </Panel>
      </div>
    );
  }

  const cap = data.capability || { taskAgent: 0, mcp: 0, webSearch: 0, webFetch: 0 };
  const capRows: { label: string; value: number; color: string }[] = [
    { label: t("in.subagents"), value: cap.taskAgent, color: "#2dd4bf" },
    { label: t("in.mcp"), value: cap.mcp, color: "#34d399" },
    { label: t("in.webSearch"), value: cap.webSearch, color: "#60a5fa" },
    { label: t("in.webFetch"), value: cap.webFetch, color: "#a78bfa" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t("in.title")} description={t("in.desc")} />

      <ModelLeaderboard />

      {/* Row 1: Outcomes / Satisfaction+Helpfulness / Capability */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title={t("in.outcomes")} subtitle={t("in.outcomesSub")} right={<PieChart size={14} className="text-fg-dim" />}>
          {outcomeSlices.slices.length === 0 ? (
            <EmptyState title={t("in.noOutcomes")} hint={t("in.noOutcomesHint")} />
          ) : (
            <>
              <Donut
                data={outcomeSlices.slices}
                height={200}
                fmt={(v) => fmtInt(v)}
                centerLabel={t("chart.sessions")}
                centerValue={fmtInt(outcomeSlices.total)}
              />
              <div className="mt-3">
                <ChartLegend items={outcomeSlices.slices.map((s) => ({ label: s.name, color: s.color }))} />
              </div>
            </>
          )}
        </Panel>

        <Panel title={t("in.satHelp")} subtitle={t("in.satHelpSub")} right={<Smile size={14} className="text-fg-dim" />}>
          {satisfaction.length === 0 && helpfulness.length === 0 ? (
            <EmptyState title={t("in.noQuality")} hint={t("in.noQualityHint")} />
          ) : (
            <div className="space-y-4">
              <div>
                <SectionLabel>{t("in.satisfaction")}</SectionLabel>
                {satisfaction.length ? (
                  <HBars data={satisfaction} fmt={(v) => fmtInt(v)} />
                ) : (
                  <p className="text-[12px] text-fg-dim">{t("in.noDataShort")}</p>
                )}
              </div>
              <div>
                <SectionLabel>{t("in.helpfulness")}</SectionLabel>
                {helpfulness.length ? (
                  <HBars data={helpfulness} fmt={(v) => fmtInt(v)} />
                ) : (
                  <p className="text-[12px] text-fg-dim">{t("in.noDataShort")}</p>
                )}
              </div>
            </div>
          )}
        </Panel>

        <Panel title={t("in.capability")} subtitle={t("in.capabilitySub")} right={<Sparkles size={14} className="text-fg-dim" />}>
          <div className="space-y-4">
            {capRows.map((c) => (
              <div key={c.label}>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[12px] text-fg-muted">{c.label}</span>
                  <span className="tnum text-[12px] font-medium text-fg">{fmtPct(c.value)}</span>
                </div>
                <ProgressBar value={c.value} color={c.color} />
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Session types */}
      <Panel title={t("in.sessionTypes")} subtitle={t("in.sessionTypesSub")} right={<MessageSquare size={14} className="text-fg-dim" />}>
        {sessionTypes.length === 0 ? (
          <EmptyState title={t("in.noSessionTypes")} />
        ) : (
          <HBars data={sessionTypes} fmt={(v) => fmtInt(v)} />
        )}
      </Panel>

      {/* Row 2: Top friction (wide) / Errors */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title={t("in.friction")} subtitle={t("in.frictionSub")} right={<AlertTriangle size={14} className="text-warn" />}>
          {friction.length === 0 ? (
            <EmptyState title={t("in.noFriction")} hint={t("in.noFrictionHint")} />
          ) : (
            <div className="space-y-4">
              <HBars data={friction} fmt={(v) => fmtInt(v)} accent="#f59e0b" />
              {data.frictionDetails?.length > 0 && (
                <div>
                  <SectionLabel>{t("in.recentExamples")}</SectionLabel>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {data.frictionDetails.slice(0, 6).map((f, i) => (
                      <Link
                        key={`${f.sessionId}-${i}`}
                        href={`/sessions/${f.sessionId}`}
                        className="group rounded-lg border border-warn/20 bg-warn/5 p-3 transition-colors hover:border-warn/40"
                      >
                        <p className="text-[12px] leading-relaxed text-fg-muted line-clamp-3">{f.detail}</p>
                        <span className="mt-1.5 inline-block tnum text-[10px] text-warn/80 group-hover:text-warn">
                          {f.sessionId}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel
          title={t("in.errors")}
          subtitle={t("in.errorsSub")}
          right={<Chip tone="bad"><Bug size={11} /> {fmtInt(data.totalErrors)}</Chip>}
        >
          {errors.length === 0 ? (
            <EmptyState title={t("in.noErrors")} hint={t("in.noErrorsHint")} />
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-bad/20 bg-bad/5 px-3 py-2.5">
                <span className="tnum text-2xl font-semibold leading-none text-bad">{fmtInt(data.totalErrors)}</span>
                <span className="ml-2 text-[11px] uppercase tracking-wider text-fg-dim">{t("in.totalErrors")}</span>
              </div>
              <HBars data={errors} fmt={(v) => fmtInt(v)} accent="#f87171" />
            </div>
          )}
        </Panel>
      </div>

      {/* Row 3: Tools / Slash commands */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={t("in.toolUsage")} subtitle={t("in.toolUsageSub")} right={<Wrench size={14} className="text-fg-dim" />}>
          {tools.length === 0 ? (
            <EmptyState title={t("in.noToolUse")} hint={t("in.noToolUseHint")} />
          ) : (
            <HBars data={tools} fmt={(v) => fmtInt(v)} />
          )}
        </Panel>

        <Panel title={t("in.slash")} subtitle={t("in.slashSub")} right={<Terminal size={14} className="text-fg-dim" />}>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Kpi label={t("in.prompts")} value={fmtInt(data.promptCount)} tone="info" icon={<MessageSquare size={14} />} />
              <Kpi label={t("in.avgResponse")} value={data.avgResponseTimeSec.toFixed(1)} unit="s" tone="muted" icon={<Clock size={14} />} />
              <Kpi label={t("in.interruptions")} value={fmtInt(data.interruptions)} tone="warn" icon={<Hand size={14} />} />
            </div>
            {slash.length === 0 ? (
              <EmptyState title={t("in.noSlash")} hint={t("in.noSlashHint")} />
            ) : (
              <HBars data={slash} fmt={(v) => fmtInt(v)} accent="#a78bfa" />
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
