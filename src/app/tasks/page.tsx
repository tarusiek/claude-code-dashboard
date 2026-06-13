"use client";
import { useMemo } from "react";
import Link from "next/link";
import { ListChecks, CheckCircle2, Loader2, Circle, ArrowUpRight, AlertTriangle } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import { fmtInt, fmtAgo, STATUS_COLOR } from "@/lib/format";
import { PageHeader, Kpi, Panel, Chip, EmptyState, ErrorState, Skeleton, ProgressBar, SectionLabel } from "@/components/ui";

interface Task {
  id: string;
  subject: string;
  description?: string;
  activeForm?: string;
  status: string;
  blocks?: string[];
  blockedBy?: string[];
}
interface Counts { total: number; completed: number; in_progress: number; pending: number }
interface Group {
  groupId: string;
  sessionId: string;
  projectPath?: string;
  projectLabel?: string;
  tasks: Task[];
  updatedAt: number;
  counts: Counts;
}
interface TasksResponse { groups: Group[]; totals: Counts }

const COLUMNS: { status: string; label: string }[] = [
  { status: "completed", label: "tasks.completed" },
  { status: "in_progress", label: "tasks.inProgress" },
  { status: "pending", label: "tasks.pending" },
];

function TaskCard({ task }: { task: Task }) {
  const t = useT();
  const border = STATUS_COLOR[task.status] || STATUS_COLOR.pending;
  return (
    <div
      className="rounded bg-surface-3 p-2.5"
      style={{ borderLeft: `2px solid ${border}` }}
    >
      <div className="text-[12px] font-medium leading-snug text-fg">{task.subject}</div>
      {task.description && (
        <div className="mt-1 line-clamp-2 text-[11px] leading-snug text-fg-dim">{task.description}</div>
      )}
      {task.blockedBy && task.blockedBy.length > 0 && (
        <div className="mt-1.5">
          <Chip tone="warn">
            <AlertTriangle size={11} /> {t("tasks.blockedBy", { n: task.blockedBy.length })}
          </Chip>
        </div>
      )}
    </div>
  );
}

function GroupPanel({ group }: { group: Group }) {
  const t = useT();
  const { counts } = group;
  const cols = COLUMNS.map((c) => ({
    ...c,
    tasks: group.tasks.filter((x) => x.status === c.status),
  }));
  const subtitle = t("tasks.groupSub", {
    ago: fmtAgo(group.updatedAt),
    done: fmtInt(counts.completed),
    total: fmtInt(counts.total),
    prog: fmtInt(counts.in_progress),
    pending: fmtInt(counts.pending),
  });

  return (
    <Panel
      title={group.projectLabel || group.sessionId}
      subtitle={subtitle}
      right={
        <Link
          href={`/sessions/${group.sessionId}`}
          className="flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[11px] text-fg-muted transition-colors hover:text-fg"
        >
          {t("tasks.session")} <ArrowUpRight size={12} />
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cols.map((col) => (
          <div key={col.status}>
            <SectionLabel>
              {t(col.label)} <span className="tnum text-fg-dim">({col.tasks.length})</span>
            </SectionLabel>
            <div className="space-y-2">
              {col.tasks.length === 0 ? (
                <div className="rounded border border-dashed border-line px-2.5 py-3 text-[11px] text-fg-dim">
                  {t("tasks.none")}
                </div>
              ) : (
                col.tasks.map((task) => <TaskCard key={task.id} task={task} />)
              )}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export default function TasksPage() {
  const t = useT();
  const { data, error, isLoading, mutate } = useApi<TasksResponse>("/api/tasks");

  const groups = useMemo(
    () => [...(data?.groups || [])].sort((a, b) => b.updatedAt - a.updatedAt),
    [data],
  );
  const totals = data?.totals;

  return (
    <div className="space-y-6">
      <PageHeader title={t("tasks.title")} description={t("tasks.desc")} />

      {isLoading && <Skeleton className="h-[420px] w-full" />}
      {error && <Panel><ErrorState error={error} onRetry={mutate} /></Panel>}

      {data && totals && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi label={t("tasks.kpiTotal")} value={fmtInt(totals.total)} tone="muted" icon={<ListChecks size={15} />} />
            <Kpi label={t("tasks.completed")} value={fmtInt(totals.completed)} tone="ok" icon={<CheckCircle2 size={15} />} />
            <Kpi label={t("tasks.inProgress")} value={fmtInt(totals.in_progress)} tone="accent" icon={<Loader2 size={15} />} />
            <Kpi label={t("tasks.pending")} value={fmtInt(totals.pending)} tone="muted" icon={<Circle size={15} />} />
          </div>

          <Panel title={t("tasks.progress")} subtitle={t("tasks.progressSub", { done: fmtInt(totals.completed), total: fmtInt(totals.total) })}>
            <ProgressBar value={totals.completed} max={totals.total || 1} color={STATUS_COLOR.completed} />
          </Panel>

          {groups.length === 0 ? (
            <Panel>
              <EmptyState
                title={t("tasks.empty")}
                hint={t("tasks.emptyHint")}
                icon={<ListChecks size={20} />}
              />
            </Panel>
          ) : (
            <div className="space-y-4">
              {groups.map((g) => (
                <GroupPanel key={g.groupId} group={g} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
