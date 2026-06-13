"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  MessagesSquare,
  Wrench,
  Cpu,
  GitCommit,
  Hand,
  AlertTriangle,
  Brain,
  Play,
  Save,
  Check,
  FilePlus2,
  FileMinus2,
  FileEdit,
  GitPullRequestArrow,
  ScrollText,
} from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import {
  fmtInt,
  fmtCompact,
  fmtUSD,
  fmtDuration,
  fmtDateTime,
  shortModel,
  modelColor,
} from "@/lib/format";
import {
  PageHeader,
  Panel,
  Kpi,
  Chip,
  OutcomeChip,
  Skeleton,
  SkeletonPanel,
  EmptyState,
  ErrorState,
  SectionLabel,
} from "@/components/ui";
import { HBars } from "@/components/charts";

interface SessionMeta {
  session_id: string;
  project_path: string;
  start_time: string;
  duration_minutes: number;
  user_message_count: number;
  assistant_message_count: number;
  tool_counts: Record<string, number>;
  git_commits: number;
  git_pushes: number;
  input_tokens: number;
  output_tokens: number;
  first_prompt: string;
  user_interruptions: number;
  user_response_times: number[];
  tool_errors: number;
  tool_error_categories: Record<string, number>;
  uses_task_agent: boolean;
  uses_mcp: boolean;
  uses_web_search: boolean;
  uses_web_fetch: boolean;
  lines_added: number;
  lines_removed: number;
  files_modified: number;
  message_hours: number[];
}

interface SessionFacets {
  underlying_goal?: string;
  outcome?: string;
  user_satisfaction_counts?: Record<string, number>;
  claude_helpfulness?: string;
  session_type?: string;
  friction_counts?: Record<string, number>;
  friction_detail?: string;
  brief_summary?: string;
  primary_success?: string;
}

interface SessionDetail {
  meta: SessionMeta | null;
  facet: SessionFacets | null;
  note: string;
}

interface ReplayEntry {
  seq: number;
  type: string;
  role?: string;
  model?: string;
  timestamp?: string;
  tokens: { input: number; output: number; cacheRead: number; cacheCreation: number; total: number; costUSD: number };
  cumulativeCostUSD: number;
  textPreview: string;
  tools: string[];
  title?: string;
}

interface Transcript {
  found: boolean;
  entries: ReplayEntry[];
  truncated: boolean;
  totalLines: number;
}

function labelFromPath(p?: string): string {
  if (!p) return "";
  const parts = p.replace(/\\/g, "/").replace(/\/+$/, "").split("/").filter(Boolean);
  return parts[parts.length - 1] || p;
}

function StatTile({ label, value, tone = "fg" }: { label: string; value: string; tone?: "fg" | "ok" | "bad" | "muted" }) {
  const cls = tone === "ok" ? "text-ok" : tone === "bad" ? "text-bad" : tone === "muted" ? "text-fg-muted" : "text-fg";
  return (
    <div className="rounded-lg border border-line bg-surface-2 px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wider text-fg-dim">{label}</div>
      <div className={`tnum mt-1 text-lg font-semibold ${cls}`}>{value}</div>
    </div>
  );
}

function entryMeta(e: ReplayEntry): { label: string; tone: "info" | "accent" | "muted" } {
  if (e.type === "ai-title") return { label: "sd.entTitle", tone: "muted" };
  if (e.role === "user" || e.type === "user") return { label: "sd.entUser", tone: "info" };
  return { label: "sd.entAssistant", tone: "accent" };
}

function SessionReplay({ id }: { id: string }) {
  const t = useT();
  const [load, setLoad] = useState(false);
  const { data, error, isLoading, mutate } = useApi<Transcript>(load ? `/api/sessions/${id}/transcript` : null);

  return (
    <Panel
      title={t("sd.replay")}
      subtitle={t("sd.replaySub")}
      right={
        !load ? (
          <button
            onClick={() => setLoad(true)}
            className="flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-[12px] text-fg-muted transition-colors hover:border-accent/40 hover:text-fg"
          >
            <Play size={13} /> {t("sd.loadTranscript")}
          </button>
        ) : undefined
      }
    >
      {!load && (
        <EmptyState
          title={t("sd.notLoaded")}
          hint={t("sd.notLoadedHint")}
          icon={<ScrollText size={20} />}
        />
      )}
      {load && isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      )}
      {load && error && <ErrorState error={error} onRetry={mutate} />}
      {load && data && (!data.found || data.entries.length === 0) && (
        <EmptyState title={t("sd.noTranscript")} hint={t("sd.noTranscriptHint")} icon={<ScrollText size={20} />} />
      )}
      {load && data && data.found && data.entries.length > 0 && (
        <div>
          <ol className="relative space-y-2 border-l border-line pl-4">
            {data.entries.map((e) => {
              const m = entryMeta(e);
              const c = e.model ? modelColor(e.model) : undefined;
              return (
                <li key={e.seq} className="relative">
                  <span
                    className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ring-2 ring-base"
                    style={{ backgroundColor: c || "#5c6b7a" }}
                  />
                  <div className="rounded-lg border border-line bg-surface-2 px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tnum text-[11px] text-fg-dim">#{e.seq}</span>
                      <Chip tone={m.tone}>{t(m.label)}</Chip>
                      {e.model && (
                        <span className="tnum text-[11px] font-medium" style={{ color: c }}>
                          {shortModel(e.model)}
                        </span>
                      )}
                      {e.timestamp && <span className="tnum text-[11px] text-fg-dim">{fmtDateTime(e.timestamp)}</span>}
                      <span className="ml-auto flex items-center gap-2.5">
                        <span className="tnum text-[11px] text-fg-muted">{fmtCompact(e.tokens.total)} tok</span>
                        <span className="tnum text-[11px] text-accent">{fmtUSD(e.tokens.costUSD)}</span>
                        <span className="tnum text-[11px] text-fg-dim" title="Szacowany koszt skumulowany">
                          Σ {fmtUSD(e.cumulativeCostUSD)}
                        </span>
                      </span>
                    </div>
                    {(e.title || e.textPreview) && (
                      <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-fg-muted">
                        {e.title || e.textPreview}
                      </p>
                    )}
                    {e.tools.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {e.tools.map((t, i) => (
                          <Chip key={`${t}-${i}`} tone="muted">
                            {t}
                          </Chip>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          {data.truncated && (
            <p className="tnum mt-3 text-[11px] text-warn">
              {t("sd.truncated", { shown: fmtInt(data.entries.length), total: fmtInt(data.totalLines) })}
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

function NotesPanel({ id, initial, onSaved }: { id: string; initial: string; onSaved: () => void }) {
  const t = useT();
  const [note, setNote] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setErr(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/sessions/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      setSaved(true);
      onSaved();
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("settings.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title={t("sd.notes")} subtitle={t("sd.notesSub")}>
      <textarea
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          setSaved(false);
        }}
        placeholder={t("sd.notePh")}
        rows={4}
        className="w-full resize-y rounded-md border border-line bg-surface-2 px-3 py-2 text-[12px] leading-relaxed text-fg placeholder:text-fg-dim focus:border-accent/40 focus:outline-none"
      />
      <div className="mt-2.5 flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-3 py-1.5 text-[12px] text-fg-muted transition-colors hover:border-accent/40 hover:text-fg disabled:opacity-50"
        >
          <Save size={13} /> {saving ? t("settings.saving") : t("sd.saveNote")}
        </button>
        {saved && (
          <span className="flex items-center gap-1 text-[11px] text-ok">
            <Check size={13} /> {t("settings.saved")}
          </span>
        )}
        {err && <span className="tnum text-[11px] text-bad">{err}</span>}
      </div>
    </Panel>
  );
}

export default function SessionDetailPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { data, error, isLoading, mutate } = useApi<SessionDetail>(id ? `/api/sessions/${id}` : null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-64" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-[88px] w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SkeletonPanel height={200} />
          <SkeletonPanel height={200} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Link href="/sessions" className="inline-flex items-center gap-1.5 text-[12px] text-fg-muted transition-colors hover:text-fg">
          <ArrowLeft size={14} /> {t("sd.back")}
        </Link>
        <Panel>
          <ErrorState error={error} onRetry={mutate} />
        </Panel>
      </div>
    );
  }

  const meta = data?.meta || null;
  const facet = data?.facet || null;

  if (!meta && !facet) {
    return (
      <div className="space-y-6">
        <Link href="/sessions" className="inline-flex items-center gap-1.5 text-[12px] text-fg-muted transition-colors hover:text-fg">
          <ArrowLeft size={14} /> {t("sd.back")}
        </Link>
        <Panel>
          <EmptyState title={t("sd.notFound")} hint={t("sd.notFoundHint")} />
        </Panel>
      </div>
    );
  }

  const toolEntries = Object.entries(meta?.tool_counts || {}).sort((a, b) => b[1] - a[1]);
  const toolCalls = toolEntries.reduce((s, [, c]) => s + c, 0);
  const errorCats = Object.entries(meta?.tool_error_categories || {}).sort((a, b) => b[1] - a[1]);
  const tokens = (meta?.input_tokens || 0) + (meta?.output_tokens || 0);

  return (
    <div className="space-y-6">
      <Link href="/sessions" className="inline-flex items-center gap-1.5 text-[12px] text-fg-muted transition-colors hover:text-fg">
        <ArrowLeft size={14} /> Powrót do sesji
      </Link>

      <PageHeader
        title={meta?.project_path ? labelFromPath(meta.project_path) : t("common.project")}
        description={meta?.first_prompt || facet?.brief_summary || undefined}
      />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <Kpi label={t("sd.kpiTime")} value={fmtDuration(meta?.duration_minutes || 0)} tone="muted" icon={<Clock size={15} />} />
        <Kpi
          label={t("sd.kpiMessages")}
          value={fmtInt((meta?.user_message_count || 0) + (meta?.assistant_message_count || 0))}
          sub={t("sd.userAi", { u: fmtInt(meta?.user_message_count || 0), a: fmtInt(meta?.assistant_message_count || 0) })}
          tone="info"
          icon={<MessagesSquare size={15} />}
        />
        <Kpi label={t("sd.kpiTools")} value={fmtInt(toolCalls)} tone="muted" icon={<Wrench size={15} />} />
        <Kpi label={t("sd.kpiTokens")} value={fmtCompact(tokens)} tone="accent" icon={<Cpu size={15} />} />
        <Kpi label={t("sd.kpiCommits")} value={fmtInt(meta?.git_commits || 0)} sub={t("sd.pushSub", { n: fmtInt(meta?.git_pushes || 0) })} tone="ok" icon={<GitCommit size={15} />} />
        <Kpi label={t("sd.kpiInterruptions")} value={fmtInt(meta?.user_interruptions || 0)} tone="warn" icon={<Hand size={15} />} />
        <Kpi
          label={t("sd.kpiToolErrors")}
          value={fmtInt(meta?.tool_errors || 0)}
          tone={(meta?.tool_errors || 0) > 0 ? "bad" : "muted"}
          icon={<AlertTriangle size={15} />}
        />
      </div>

      {/* AI analysis + tool usage */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={t("sd.aiAnalysis")} subtitle={t("sd.aiAnalysisSub")}>
          {!facet ? (
            <EmptyState title={t("sd.noAnalysis")} hint={t("sd.noAnalysisHint")} icon={<Brain size={20} />} />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <OutcomeChip outcome={facet.outcome} />
                {facet.session_type && <Chip tone="info">{facet.session_type}</Chip>}
                {facet.claude_helpfulness && <Chip tone="muted">{t("sd.helpfulnessLabel")}: {facet.claude_helpfulness}</Chip>}
              </div>

              {facet.brief_summary && (
                <div>
                  <SectionLabel>{t("sd.summary")}</SectionLabel>
                  <p className="text-[12px] leading-relaxed text-fg-muted">{facet.brief_summary}</p>
                </div>
              )}

              {facet.underlying_goal && (
                <div>
                  <SectionLabel>{t("sd.goal")}</SectionLabel>
                  <p className="text-[12px] leading-relaxed text-fg-muted">{facet.underlying_goal}</p>
                </div>
              )}

              {facet.primary_success && (
                <div>
                  <SectionLabel>{t("sd.success")}</SectionLabel>
                  <p className="text-[12px] leading-relaxed text-fg-muted">{facet.primary_success}</p>
                </div>
              )}

              {facet.friction_detail && (
                <div className="rounded-lg border border-warn/20 bg-warn/10 px-3 py-2.5">
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-warn">
                    <AlertTriangle size={13} /> {t("sd.friction")}
                  </div>
                  <p className="text-[12px] leading-relaxed text-fg-muted">{facet.friction_detail}</p>
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel title={t("sd.toolUsage")} subtitle={t("sd.toolUsageSub")}>
          {toolEntries.length === 0 ? (
            <EmptyState title={t("sd.noTools")} hint={t("sd.noToolsHint")} icon={<Wrench size={20} />} />
          ) : (
            <div className="space-y-4">
              <HBars data={toolEntries.map(([label, value]) => ({ label, value }))} accent="#2dd4bf" />
              {errorCats.length > 0 && (
                <div>
                  <SectionLabel>{t("sd.errorCats")}</SectionLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {errorCats.map(([cat, count]) => (
                      <Chip key={cat} tone="bad">
                        {cat} <span className="tnum">{count}</span>
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>

      {/* Code output */}
      <Panel title={t("sd.codeOutput")} subtitle={t("sd.codeOutputSub")}>
        {!meta ? (
          <EmptyState title={t("sd.noCodeMetrics")} hint={t("sd.noCodeMetricsHint")} icon={<FileEdit size={20} />} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-lg border border-line bg-surface-2 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-fg-dim">
                <FilePlus2 size={12} /> {t("sd.linesAdded")}
              </div>
              <div className="tnum mt-1 text-lg font-semibold text-ok">+{fmtInt(meta.lines_added)}</div>
            </div>
            <div className="rounded-lg border border-line bg-surface-2 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-fg-dim">
                <FileMinus2 size={12} /> {t("sd.linesRemoved")}
              </div>
              <div className="tnum mt-1 text-lg font-semibold text-bad">-{fmtInt(meta.lines_removed)}</div>
            </div>
            <StatTile label={t("sd.filesModified")} value={fmtInt(meta.files_modified)} />
            <div className="rounded-lg border border-line bg-surface-2 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-fg-dim">
                <GitCommit size={12} /> {t("sd.commits")}
              </div>
              <div className="tnum mt-1 text-lg font-semibold text-fg">{fmtInt(meta.git_commits)}</div>
            </div>
            <div className="rounded-lg border border-line bg-surface-2 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-fg-dim">
                <GitPullRequestArrow size={12} /> {t("sd.push")}
              </div>
              <div className="tnum mt-1 text-lg font-semibold text-fg">{fmtInt(meta.git_pushes)}</div>
            </div>
          </div>
        )}
      </Panel>

      {/* Notes */}
      <NotesPanel id={id} initial={data?.note || ""} onSaved={mutate} />

      {/* Replay */}
      <SessionReplay id={id} />
    </div>
  );
}
