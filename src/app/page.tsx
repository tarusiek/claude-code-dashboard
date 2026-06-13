"use client";
import { DollarSign, Cpu, MessageSquare, Layers, Zap, Activity, TrendingUp, AlertTriangle, Database, ArrowUp, ArrowDown, CalendarDays, FileDown, Flame, Trophy, Calendar } from "lucide-react";
import { useMemo } from "react";
import { useApi } from "@/lib/useApi";
import { useFilters } from "@/components/FiltersProvider";
import { useT } from "@/components/LangProvider";
import { fmtUSD, fmtCompact, fmtInt, fmtPct, fmtDate, shortModel, modelColor, cn } from "@/lib/format";
import { downloadFile, stamp } from "@/lib/export";
import { PageHeader, Panel, Kpi, Chip, EmptyState, ErrorState, SkeletonPanel, Skeleton, SectionLabel } from "@/components/ui";
import { AreaTrend, StackedBars, Donut, HBars, Gauge, HourHeatmap, Punchcard, ChartLegend, Sparkline, CalendarHeatmap, type Series } from "@/components/charts";

interface Overview {
  available: boolean;
  kpis: {
    totalCostUSD: number; totalTokens: number; totalSessions: number; totalMessages: number;
    cacheSavingsUSD: number; cacheHitRatio: number; liveSessions: number; firstSessionDate?: string; lastComputedDate?: string;
  };
  daily: { date: string; messages: number; sessions: number; toolCalls: number; cost: number; tokens: number }[];
  modelMix: { model: string; cost: number; tokens: number; costShare: number }[];
  modelDates: Record<string, number | string>[];
  cache: { cacheReadTokens: number; cacheCreationTokens: number; cacheHitRatio: number; savingsUSD: number; perModel: { model: string; cacheRead: number; cacheCreation: number }[] };
  hourCounts: Record<string, number>;
  punch: number[][];
  punchTotal: number;
  efficiency: { costPerCommit: number; costPerSession: number; tokensPerMessage: number; linesPerSession: number; minutesPerSession: number; totalCommits: number; totalLinesAdded: number; totalLinesRemoved: number; totalFilesModified: number };
  anomalies: { date: string; tokens: number; cost: number; reason: string }[];
  burnRate: { avgActiveDayCostUSD: number; projectedMonthlyUSD: number };
  activity: { currentStreak: number; longestStreak: number; activeDays: number; busiestDay: { date: string; tokens: number; cost: number } | null };
  badges: { id: string; label: string; value: string }[];
}

type T = (k: string, vars?: Record<string, string | number>) => string;

function buildReport(d: Overview, t: T): string {
  const k = d.kpis;
  const lines = [
    `# Claude Code — ${t("ov.title")}`,
    ``,
    k.firstSessionDate ? `${fmtDate(k.firstSessionDate)} – ${fmtDate(k.lastComputedDate)}` : ``,
    ``,
    `## ${t("ov.title")}`,
    `- ${t("ov.kpiSpend")}: **${fmtUSD(k.totalCostUSD)}**`,
    `- ${t("common.tokens")}: ${fmtInt(k.totalTokens)}`,
    `- ${t("common.sessions")}: ${fmtInt(k.totalSessions)}`,
    `- ${t("common.messages")}: ${fmtInt(k.totalMessages)}`,
    `- ${t("ov.kpiCacheSavings")}: ${fmtUSD(k.cacheSavingsUSD)}`,
    `- ${t("ov.kpiCacheHits")}: ${fmtPct(k.cacheHitRatio)}`,
    ``,
    `## ${t("ov.spendByModel")}`,
    ``,
    `| Model | ${t("common.cost")} | ${t("common.share")} |`,
    `| --- | ---: | ---: |`,
    ...d.modelMix.map((m) => `| ${shortModel(m.model)} | ${fmtUSD(m.cost)} | ${fmtPct(m.costShare)} |`),
    ``,
    `## ${t("ov.burnTitle")}`,
    `- ${t("ov.avgPerActive")}: ${fmtUSD(d.burnRate.avgActiveDayCostUSD)}`,
    `- ${t("ov.projected30")}: ${fmtUSD(d.burnRate.projectedMonthlyUSD)}`,
    ``,
    `> ${t("ov.burnNote")}`,
  ];
  return lines.join("\n");
}

export default function OverviewPage() {
  const { data, error, isLoading, mutate } = useApi<Overview>("/api/overview");
  const { inRange } = useFilters();
  const t = useT();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ov.title")}
        description={t("ov.desc")}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {data?.badges?.map((b) => (
              <Chip key={b.id} tone="muted"><span className="tnum text-fg">{b.value}</span> {b.label}</Chip>
            ))}
            {data?.available && (
              <button
                onClick={() => downloadFile(`claude-report-${stamp()}.md`, buildReport(data, t), "text/markdown")}
                title={t("common.reportMd")}
                className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-fg-muted transition-colors hover:text-accent"
              >
                <FileDown size={14} /> {t("common.reportMd")}
              </button>
            )}
          </div>
        }
      />

      {isLoading && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[88px]" />)}</div>
          <SkeletonPanel height={240} />
          <div className="grid gap-4 lg:grid-cols-2"><SkeletonPanel /><SkeletonPanel /></div>
        </div>
      )}
      {error && <Panel><ErrorState error={error} onRetry={mutate} /></Panel>}
      {data && !data.available && (
        <Panel><EmptyState icon={<Database size={20} />} title={t("ov.noDataTitle")} hint={t("ov.noDataHint")} /></Panel>
      )}

      {data?.available && <OverviewBody data={data} inRange={inRange} />}
    </div>
  );
}

type DailyKey = "cost" | "tokens" | "messages" | "sessions";

function OverviewBody({ data, inRange }: { data: Overview; inRange: (d?: string | number) => boolean }) {
  const { rangeDays } = useFilters();
  const t = useT();
  const k = data.kpis;
  const daily = data.daily.filter((d) => inRange(d.date));
  const modelDates = data.modelDates.filter((d) => inRange(d.date as string));

  const trend = useMemo(() => {
    const dayMs = 86_400_000;
    const now = Date.now();
    const N = rangeDays ?? Math.max(1, daily.length);
    const sumWin = (from: number, to: number, key: DailyKey) =>
      data.daily.filter((d) => {
        const tt = new Date(d.date).getTime();
        return tt >= from && tt < to;
      }).reduce((s, d) => s + (d[key] || 0), 0);
    const curFrom = now - N * dayMs;
    const prevFrom = now - 2 * N * dayMs;
    const mk = (key: DailyKey) => {
      const cur = sumWin(curFrom, now, key);
      const prev = rangeDays ? sumWin(prevFrom, curFrom, key) : 0;
      const delta = rangeDays && prev > 0 ? (cur - prev) / prev : null;
      return { cur, delta };
    };
    return { cost: mk("cost"), tokens: mk("tokens"), messages: mk("messages"), sessions: mk("sessions") };
  }, [data.daily, rangeDays, daily.length]);

  const spark = (key: DailyKey) => daily.map((d) => d[key] || 0);
  const series: Series[] = data.modelMix.map((m, i) => ({ key: m.model, color: modelColor(m.model, i), label: shortModel(m.model) }));
  const donut = data.modelMix.map((m, i) => ({ name: shortModel(m.model), value: +m.cost.toFixed(2), color: modelColor(m.model, i) }));
  const totalCost = data.modelMix.reduce((s, m) => s + m.cost, 0);
  const act = data.activity;
  const eff = data.efficiency;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label={t("ov.kpiSpend")} value={fmtUSD(k.totalCostUSD)} tone="accent" estimated icon={<DollarSign size={15} />} />
        <Kpi label={t("ov.kpiTokens")} value={fmtCompact(k.totalTokens)} tone="info" icon={<Cpu size={15} />} />
        <Kpi label={t("ov.kpiSessions")} value={fmtInt(k.totalSessions)} tone="muted" icon={<Layers size={15} />} />
        <Kpi label={t("ov.kpiMessages")} value={fmtInt(k.totalMessages)} tone="muted" icon={<MessageSquare size={15} />} />
        <Kpi label={t("ov.kpiCacheSavings")} value={fmtUSD(k.cacheSavingsUSD)} tone="ok" estimated icon={<Zap size={15} />} />
        <Kpi label={t("ov.kpiCacheHits")} value={fmtPct(k.cacheHitRatio)} tone="ok" icon={<Database size={15} />} />
      </div>

      {act && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StreakCard icon={<Flame size={16} />} tone="bad" label={t("ov.streakCurrent")} value={`${act.currentStreak}`} unit={t("ov.days")} />
          <StreakCard icon={<Trophy size={16} />} tone="warn" label={t("ov.streakLongest")} value={`${act.longestStreak}`} unit={t("ov.days")} />
          <StreakCard icon={<Calendar size={16} />} tone="info" label={t("ov.activeDays")} value={`${act.activeDays}`} unit={t("ov.days")} />
          <StreakCard icon={<Zap size={16} />} tone="accent" label={t("ov.busiestDay")} value={act.busiestDay ? fmtDate(act.busiestDay.date) : "-"} unit={act.busiestDay ? fmtCompact(act.busiestDay.tokens) : ""} />
        </div>
      )}

      {eff && (eff.totalCommits > 0 || eff.tokensPerMessage > 0) && (
        <Panel title={t("ov.effTitle")} subtitle={t("ov.effSub")}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <EffTile label={t("ov.effCostCommit")} value={fmtUSD(eff.costPerCommit)} accent />
            <EffTile label={t("ov.effCostSession")} value={fmtUSD(eff.costPerSession)} accent />
            <EffTile label={t("ov.effTokensMsg")} value={fmtCompact(eff.tokensPerMessage)} />
            <EffTile label={t("ov.effLinesSession")} value={fmtInt(eff.linesPerSession)} />
            <EffTile label={t("ov.effMinSession")} value={fmtInt(eff.minutesPerSession)} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Chip tone="muted"><span className="tnum text-fg">{fmtInt(eff.totalCommits)}</span> {t("ov.effCommits")}</Chip>
            <Chip tone="ok" className="tnum">+{fmtInt(eff.totalLinesAdded)}</Chip>
            <Chip tone="bad" className="tnum">−{fmtInt(eff.totalLinesRemoved)}</Chip>
            <span className="text-[11px] text-fg-dim">{t("ov.effLines")}</span>
          </div>
        </Panel>
      )}

      <Panel title={t("ov.trendTitle")} subtitle={rangeDays ? t("ov.trendSubCur") : t("ov.trendSubAll")}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <TrendCard label={t("ov.kpiSpend")} value={fmtUSD(trend.cost.cur)} delta={trend.cost.delta} series={spark("cost")} />
          <TrendCard label={t("common.tokens")} value={fmtCompact(trend.tokens.cur)} delta={trend.tokens.delta} series={spark("tokens")} />
          <TrendCard label={t("common.messages")} value={fmtInt(trend.messages.cur)} delta={trend.messages.delta} series={spark("messages")} />
          <TrendCard label={t("common.sessions")} value={fmtInt(trend.sessions.cur)} delta={trend.sessions.delta} series={spark("sessions")} />
        </div>
      </Panel>

      <Panel title={t("ov.areaTitle")} subtitle={t("ov.areaSub")} right={<span className="text-[11px] text-fg-dim">{t("ov.areaRight")}</span>}>
        {daily.length === 0 ? <EmptyState title={t("ov.noActivity")} /> : (
          <div className="space-y-4">
            <div>
              <SectionLabel>{t("ov.secCost")}</SectionLabel>
              <AreaTrend data={daily} xKey="date" series={[{ key: "cost", color: "#2dd4bf", label: t("ov.costLabel") }]} height={170} fmt={fmtUSD} yFmt={(v) => "$" + fmtCompact(v)} />
            </div>
            <div>
              <SectionLabel>{t("ov.secVolume")}</SectionLabel>
              <AreaTrend data={daily} xKey="date" series={[{ key: "messages", color: "#34d399", label: t("ov.msgsLabel") }, { key: "toolCalls", color: "#fbbf24", label: t("ov.toolCallsLabel") }]} height={150} fmt={fmtInt} yFmt={fmtCompact} />
            </div>
          </div>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={t("ov.modelMixTitle")} subtitle={t("ov.modelMixSub")} className="lg:col-span-2">
          {modelDates.length === 0 ? <EmptyState title={t("ov.noRangeData")} /> : (
            <>
              <StackedBars data={modelDates} xKey="date" series={series} height={230} percent fmt={fmtCompact} />
              <div className="mt-3"><ChartLegend items={series.map((s) => ({ label: s.label || s.key, color: s.color }))} /></div>
            </>
          )}
        </Panel>
        <Panel title={t("ov.spendByModel")} subtitle={t("ov.spendByModelSub")}>
          <Donut data={donut} height={200} fmt={fmtUSD} centerValue={fmtUSD(totalCost)} centerLabel={t("ov.spendCenter")} />
          <div className="mt-2 space-y-1">
            {data.modelMix.slice(0, 6).map((m, i) => (
              <div key={m.model} className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 text-fg-muted"><span className="h-2 w-2 rounded-sm" style={{ backgroundColor: modelColor(m.model, i) }} />{shortModel(m.model)}</span>
                <span className="tnum text-fg">{fmtUSD(m.cost)} <span className="text-fg-dim">{fmtPct(m.costShare)}</span></span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={t("ov.cachePerf")}>
          <div className="flex flex-col items-center gap-3">
            <Gauge value={data.cache.cacheHitRatio} label={t("ov.cacheHits")} color="#34d399" />
            <div className="grid w-full grid-cols-3 gap-2 text-center">
              <div><div className="tnum text-sm font-semibold text-fg">{fmtCompact(data.cache.cacheReadTokens)}</div><div className="text-[10px] uppercase tracking-wide text-fg-dim">{t("ov.cacheReads")}</div></div>
              <div><div className="tnum text-sm font-semibold text-fg">{fmtCompact(data.cache.cacheCreationTokens)}</div><div className="text-[10px] uppercase tracking-wide text-fg-dim">{t("ov.cacheCreations")}</div></div>
              <div><div className="tnum text-sm font-semibold text-ok">{fmtUSD(data.cache.savingsUSD)}</div><div className="text-[10px] uppercase tracking-wide text-fg-dim">{t("ov.cacheSavings")}</div></div>
            </div>
          </div>
        </Panel>
        <Panel title={t("ov.cacheByModel")} subtitle={t("ov.cacheByModelSub")}>
          {data.cache.perModel.length === 0 ? <EmptyState title={t("ov.noCache")} /> : (
            <HBars data={data.cache.perModel.filter((m) => m.cacheRead > 0).sort((a, b) => b.cacheRead - a.cacheRead).map((m, i) => ({ label: shortModel(m.model), value: m.cacheRead, color: modelColor(m.model, i) }))} fmt={fmtCompact} />
          )}
        </Panel>
        <Panel title={t("ov.burnTitle")} subtitle={t("ov.burnSub")}>
          <div className="space-y-3">
            <div className="rounded-md border border-line bg-surface-2 p-3">
              <div className="text-[11px] uppercase tracking-wide text-fg-dim">{t("ov.avgPerActive")}</div>
              <div className="tnum mt-1 text-xl font-semibold text-fg">{fmtUSD(data.burnRate.avgActiveDayCostUSD)}</div>
            </div>
            <div className="rounded-md border border-line bg-surface-2 p-3">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-fg-dim"><TrendingUp size={12} /> {t("ov.projected30")}</div>
              <div className="tnum mt-1 text-xl font-semibold text-accent">{fmtUSD(data.burnRate.projectedMonthlyUSD)}</div>
            </div>
            <p className="text-[10px] leading-relaxed text-fg-dim">{t("ov.burnNote")}</p>
          </div>
        </Panel>
      </div>

      <Panel title={t("ov.calTitle")} subtitle={t("ov.calSub")} right={<CalendarDays size={13} className="text-fg-dim" />}>
        <CalendarHeatmap data={data.daily.map((d) => ({ date: d.date, value: d.cost }))} color="var(--color-accent)" fmt={fmtUSD} />
      </Panel>

      <Panel title={t("ov.punchTitle")} subtitle={t("ov.punchSub")} right={<CalendarDays size={13} className="text-fg-dim" />}>
        {data.punchTotal > 0 ? <Punchcard data={data.punch} /> : <EmptyState title={t("ov.punchEmpty")} />}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={t("ov.hourTitle")} subtitle={t("ov.hourSub")} className="lg:col-span-2">
          <HourHeatmap counts={data.hourCounts} />
        </Panel>
        <Panel title={t("ov.anomTitle")} subtitle={t("ov.anomSub")} right={<Activity size={13} className="text-fg-dim" />}>
          {data.anomalies.length === 0 ? <EmptyState title={t("ov.anomEmpty")} hint={t("ov.anomEmptyHint")} /> : (
            <div className="space-y-2">
              {data.anomalies.map((a) => (
                <div key={a.date} className="flex items-start gap-2 rounded-md border border-warn/20 bg-warn/5 p-2.5">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />
                  <div>
                    <div className="tnum text-[12px] font-medium text-fg">{fmtDate(a.date)}</div>
                    <div className="text-[11px] text-fg-muted">{a.reason}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

const STREAK_TONE: Record<string, string> = {
  bad: "bg-bad/10 text-bad",
  warn: "bg-warn/10 text-warn",
  info: "bg-info/10 text-info",
  accent: "bg-accent/10 text-accent",
};

function StreakCard({ icon, tone, label, value, unit }: { icon: React.ReactNode; tone: string; label: string; value: string; unit?: string }) {
  return (
    <div className="card-soft flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", STREAK_TONE[tone])}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wide text-fg-dim">{label}</div>
        <div className="flex items-baseline gap-1.5">
          <span className="tnum text-xl font-semibold text-fg">{value}</span>
          {unit && <span className="truncate text-[11px] text-fg-muted">{unit}</span>}
        </div>
      </div>
    </div>
  );
}

function EffTile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-3.5">
      <div className="text-[10.5px] font-medium uppercase tracking-wide text-fg-dim">{label}</div>
      <div className={cn("tnum mt-1.5 text-lg font-semibold", accent ? "text-accent" : "text-fg")}>{value}</div>
    </div>
  );
}

function TrendCard({ label, value, delta, series }: { label: string; value: string; delta: number | null; series: number[] }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium uppercase tracking-wide text-fg-dim">{label}</span>
        {delta != null && (
          <span className={cn("flex items-center gap-0.5 text-[11px] font-medium tnum", delta > 0 ? "text-info" : "text-fg-dim")}>
            {delta > 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
            {fmtPct(Math.abs(delta))}
          </span>
        )}
      </div>
      <div className="tnum mt-1.5 text-xl font-semibold text-fg">{value}</div>
      <div className="mt-2"><Sparkline data={series} color="var(--color-accent)" /></div>
    </div>
  );
}
