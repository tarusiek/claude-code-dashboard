"use client";
import { useState } from "react";
import Link from "next/link";
import { Lightbulb, Plus, Trash2, ChevronLeft, ChevronRight, Sparkles, Link2, Loader2 } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import { fmtAgo } from "@/lib/format";
import { PageHeader, Panel, Chip, EmptyState, ErrorState, Skeleton, SectionLabel } from "@/components/ui";

type IdeaSource = "facet" | "plan" | "history" | "manual";
type IdeaStatus = "inbox" | "exploring" | "building" | "shipped" | "archived";

interface Idea {
  id: string;
  title: string;
  detail?: string;
  source: IdeaSource;
  status: IdeaStatus;
  projectPath?: string;
  sessionId?: string;
  createdAt: number;
  updatedAt: number;
  tags?: string[];
}

interface IdeasResponse {
  auto: Idea[];
  manual: Idea[];
}

const BOARD: { key: IdeaStatus; label: string; color: string }[] = [
  { key: "inbox", label: "ideas.inbox", color: "#9ba8b7" },
  { key: "exploring", label: "ideas.exploring", color: "#2dd4bf" },
  { key: "building", label: "ideas.building", color: "#fbbf24" },
  { key: "shipped", label: "ideas.shipped", color: "#34d399" },
];
const FLOW: IdeaStatus[] = ["inbox", "exploring", "building", "shipped"];

const SOURCE_META: Record<IdeaSource, { label: string; tone: "accent" | "info" | "muted" }> = {
  facet: { label: "ideas.srcFacet", tone: "accent" },
  plan: { label: "ideas.srcPlan", tone: "info" },
  history: { label: "ideas.srcHistory", tone: "muted" },
  manual: { label: "ideas.srcManual", tone: "muted" },
};

async function postIdea(body: Partial<Idea>) {
  await fetch("/api/ideas", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
async function deleteIdea(id: string) {
  await fetch(`/api/ideas?id=${encodeURIComponent(id)}`, { method: "DELETE" });
}

function SourceChip({ source }: { source: IdeaSource }) {
  const t = useT();
  const m = SOURCE_META[source];
  return <Chip tone={m.tone}>{t(m.label)}</Chip>;
}

function Tags({ tags }: { tags?: string[] }) {
  if (!tags || tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <span key={t} className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-fg-dim ring-1 ring-inset ring-line">
          {t}
        </span>
      ))}
    </div>
  );
}

export default function IdeasPage() {
  const t = useT();
  const { data, error, isLoading, mutate } = useApi<IdeasResponse>("/api/ideas");

  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [status, setStatus] = useState<IdeaStatus>("inbox");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await postIdea({ title: title.trim(), detail: detail.trim() || undefined, status });
      setTitle("");
      setDetail("");
      setStatus("inbox");
      mutate();
    } finally {
      setSubmitting(false);
    }
  }

  async function moveIdea(idea: Idea, dir: -1 | 1) {
    const idx = FLOW.indexOf(idea.status);
    const next = FLOW[idx + dir];
    if (!next) return;
    setBusyId(idea.id);
    try {
      await postIdea({ ...idea, status: next });
      mutate();
    } finally {
      setBusyId(null);
    }
  }

  async function removeIdea(id: string) {
    setBusyId(id);
    try {
      await deleteIdea(id);
      mutate();
    } finally {
      setBusyId(null);
    }
  }

  async function promote(idea: Idea) {
    setBusyId(idea.id);
    try {
      await postIdea({
        title: idea.title,
        detail: idea.detail,
        sessionId: idea.sessionId,
        projectPath: idea.projectPath,
        tags: idea.tags,
        status: "inbox",
      });
      mutate();
    } finally {
      setBusyId(null);
    }
  }

  const manual = data?.manual ?? [];
  const auto = data?.auto ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={t("ideas.title")} description={t("ideas.desc")} />

      {/* New idea form */}
      <Panel title={t("ideas.new")} right={<Lightbulb size={15} className="text-accent" />}>
        <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-[1fr_auto]">
          <div className="grid gap-2.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("ideas.titlePh")}
              className="w-full rounded-md border border-line bg-surface-2 px-3 py-2 text-[13px] text-fg placeholder:text-fg-dim focus:border-accent/40 focus:outline-none"
            />
            <textarea
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder={t("ideas.detailPh")}
              rows={2}
              className="w-full resize-none rounded-md border border-line bg-surface-2 px-3 py-2 text-[12px] text-fg placeholder:text-fg-dim focus:border-accent/40 focus:outline-none"
            />
          </div>
          <div className="flex items-end gap-2 md:flex-col md:items-stretch md:justify-between">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as IdeaStatus)}
              className="rounded-md border border-line bg-surface-2 px-2.5 py-2 text-[12px] text-fg focus:border-accent/40 focus:outline-none"
            >
              {BOARD.map((c) => (
                <option key={c.key} value={c.key} className="bg-surface text-fg">
                  {t(c.label)}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!title.trim() || submitting}
              className="flex items-center justify-center gap-1.5 rounded-md bg-accent/15 px-3.5 py-2 text-[12px] font-medium text-accent ring-1 ring-inset ring-accent/30 transition-colors hover:bg-accent/20 disabled:opacity-40"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} {t("ideas.add")}
            </button>
          </div>
        </form>
      </Panel>

      {isLoading && <Skeleton className="h-[360px] w-full" />}
      {error && (
        <Panel>
          <ErrorState error={error} onRetry={mutate} />
        </Panel>
      )}

      {data && (
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          {/* Manual kanban board */}
          <div>
            <SectionLabel>{t("ideas.board")}</SectionLabel>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {BOARD.map((col) => {
                const items = manual.filter((i) => i.status === col.key);
                return (
                  <div key={col.key} className="rounded-lg border border-line bg-surface">
                    <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col.color }} />
                        <span className="text-[12px] font-semibold text-fg">{t(col.label)}</span>
                      </div>
                      <span className="tnum rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-fg-dim ring-1 ring-inset ring-line">
                        {items.length}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 p-2.5">
                      {items.length === 0 && (
                        <p className="px-1 py-4 text-center text-[11px] text-fg-dim">{t("ideas.noIdeas")}</p>
                      )}
                      {items.map((idea) => {
                        const idx = FLOW.indexOf(idea.status);
                        const busy = busyId === idea.id;
                        return (
                          <div
                            key={idea.id}
                            className="group rounded-md border border-line bg-surface-2 p-2.5 transition-colors hover:border-line-strong"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[12px] font-medium leading-snug text-fg">{idea.title}</p>
                              <button
                                onClick={() => removeIdea(idea.id)}
                                disabled={busy}
                                title={t("ideas.delete")}
                                className="shrink-0 text-fg-dim opacity-0 transition-colors hover:text-bad group-hover:opacity-100 disabled:opacity-40"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                            {idea.detail && (
                              <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-fg-muted">{idea.detail}</p>
                            )}
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              <SourceChip source={idea.source} />
                              <Tags tags={idea.tags} />
                            </div>
                            <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2">
                              <span className="tnum text-[10px] text-fg-dim">{fmtAgo(idea.updatedAt)}</span>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => moveIdea(idea, -1)}
                                  disabled={busy || idx === 0}
                                  title={t("ideas.moveBack")}
                                  className="rounded border border-line bg-surface px-1 py-0.5 text-fg-muted transition-colors hover:text-fg disabled:opacity-30"
                                >
                                  <ChevronLeft size={13} />
                                </button>
                                <button
                                  onClick={() => moveIdea(idea, 1)}
                                  disabled={busy || idx === FLOW.length - 1}
                                  title={t("ideas.moveForward")}
                                  className="rounded border border-line bg-surface px-1 py-0.5 text-fg-muted transition-colors hover:text-fg disabled:opacity-30"
                                >
                                  <ChevronRight size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            {manual.length === 0 && (
              <Panel className="mt-3">
                <EmptyState
                  title={t("ideas.noManual")}
                  hint={t("ideas.noManualHint")}
                  icon={<Lightbulb size={20} />}
                />
              </Panel>
            )}
          </div>

          {/* Auto-detected feed */}
          <div>
            <SectionLabel>{t("ideas.autoFeed")}</SectionLabel>
            <Panel bodyClassName="p-2.5">
              {auto.length === 0 ? (
                <EmptyState
                  title={t("ideas.noAuto")}
                  hint={t("ideas.noAutoHint")}
                  icon={<Sparkles size={20} />}
                />
              ) : (
                <div className="flex flex-col gap-2.5">
                  {auto.map((idea) => {
                    const busy = busyId === idea.id;
                    return (
                      <div key={idea.id} className="rounded-md border border-line bg-surface-2 p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[12px] font-medium leading-snug text-fg">{idea.title}</p>
                          <button
                            onClick={() => promote(idea)}
                            disabled={busy}
                            title={t("ideas.promote")}
                            className="flex shrink-0 items-center gap-1 rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-40"
                          >
                            {busy ? <Loader2 size={11} className="animate-spin" /> : <Plus size={11} />} {t("ideas.promoteShort")}
                          </button>
                        </div>
                        {idea.detail && (
                          <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-fg-muted">{idea.detail}</p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <SourceChip source={idea.source} />
                          <Tags tags={idea.tags} />
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="tnum text-[10px] text-fg-dim">{fmtAgo(idea.createdAt)}</span>
                          {idea.sessionId && (
                            <Link
                              href={`/sessions/${idea.sessionId}`}
                              className="flex items-center gap-1 text-[10px] text-info transition-colors hover:text-fg"
                            >
                              <Link2 size={11} /> {t("ideas.session")}
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
