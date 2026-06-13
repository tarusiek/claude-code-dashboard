"use client";
import { useMemo } from "react";
import { Radio, Activity, Terminal } from "lucide-react";
import { useLiveApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import { fmtInt, fmtDuration } from "@/lib/format";
import { PageHeader, Panel, Kpi, Chip, SkeletonPanel, EmptyState, ErrorState } from "@/components/ui";

interface LiveRow {
  pid: number | string;
  sessionId: string;
  cwd: string;
  project: string;
  status: "busy" | "idle" | string;
  version: string;
  kind: string;
  startedAt: number;
  updatedAt: number;
  ageMinutes: number;
  idleMinutes: number;
}

function SessionCard({ row, busy }: { row: LiveRow; busy: boolean }) {
  const t = useT();
  return (
    <div className="rounded-md border border-line bg-surface-3 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={busy ? "pulse h-2 w-2 shrink-0 rounded-full bg-accent" : "h-2 w-2 shrink-0 rounded-full bg-fg-dim"} />
            <span className="truncate text-[13px] font-medium text-fg">{row.project}</span>
          </div>
          <div className="mt-1 truncate text-[11px] text-fg-dim tnum">{row.cwd}</div>
        </div>
        <Chip tone={busy ? "accent" : "muted"}>{row.version}</Chip>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
        <div>
          <div className="text-fg-dim">PID</div>
          <div className="tnum text-fg-muted">{row.pid}</div>
        </div>
        <div>
          <div className="text-fg-dim">{t("live.age")}</div>
          <div className="tnum text-fg-muted">{fmtDuration(row.ageMinutes)}</div>
        </div>
        <div>
          <div className="text-fg-dim">{t("live.idleTime")}</div>
          <div className="tnum text-fg-muted">{fmtDuration(row.idleMinutes)}</div>
        </div>
      </div>
    </div>
  );
}

export default function LivePage() {
  const t = useT();
  const { data, error, isLoading, mutate } = useLiveApi<LiveRow[]>("/api/live", 3000);

  const { busy, idle } = useMemo(() => {
    const rows = data || [];
    return {
      busy: rows.filter((r) => r.status === "busy"),
      idle: rows.filter((r) => r.status !== "busy"),
    };
  }, [data]);

  const refreshIndicator = (
    <span className="flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1 text-[11px] text-fg-muted">
      <span className="pulse h-1.5 w-1.5 rounded-full bg-accent" />
      {t("live.refresh")}
    </span>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("live.title")}
        description={t("live.desc")}
        actions={refreshIndicator}
      />

      {error ? (
        <Panel>
          <ErrorState error={error} onRetry={mutate} />
        </Panel>
      ) : isLoading && !data ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <SkeletonPanel height={88} />
            <SkeletonPanel height={88} />
            <SkeletonPanel height={88} />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SkeletonPanel height={260} />
            <SkeletonPanel height={260} />
          </div>
        </>
      ) : (data || []).length === 0 ? (
        <Panel>
          <EmptyState
            title={t("live.empty")}
            hint={t("live.emptyHint")}
            icon={<Radio size={18} />}
          />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Kpi label={t("live.kpiTotal")} value={fmtInt((data || []).length)} tone="accent" icon={<Radio size={15} />} />
            <Kpi label={t("live.busy")} value={fmtInt(busy.length)} tone="ok" icon={<Activity size={15} />} />
            <Kpi label={t("live.idle")} value={fmtInt(idle.length)} tone="muted" icon={<Terminal size={15} />} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Panel
              title={t("live.busy")}
              subtitle={t("live.busySub")}
              right={<Chip tone="ok">{fmtInt(busy.length)}</Chip>}
              bodyClassName="space-y-2.5"
            >
              {busy.length === 0 ? (
                <EmptyState title={t("live.noBusy")} hint={t("live.noBusyHint")} icon={<Activity size={18} />} />
              ) : (
                busy.map((r) => <SessionCard key={r.sessionId} row={r} busy />)
              )}
            </Panel>

            <Panel
              title={t("live.idle")}
              subtitle={t("live.idleSub")}
              right={<Chip tone="muted">{fmtInt(idle.length)}</Chip>}
              bodyClassName="space-y-2.5"
            >
              {idle.length === 0 ? (
                <EmptyState title={t("live.noIdle")} hint={t("live.noIdleHint")} icon={<Terminal size={18} />} />
              ) : (
                idle.map((r) => <SessionCard key={r.sessionId} row={r} busy={false} />)
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
