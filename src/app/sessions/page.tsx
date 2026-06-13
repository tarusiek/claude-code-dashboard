"use client";
import { useState, useMemo, useCallback } from "react";
import { Search, Layers, DollarSign, Cpu, Wrench, EyeOff, Eye, RotateCcw, Trash2, Sparkles, Download, Star } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useFilters } from "@/components/FiltersProvider";
import { useT } from "@/components/LangProvider";
import { fmtUSD, fmtCompact, fmtInt, fmtDuration, fmtDate, cn } from "@/lib/format";
import { toCSV, downloadFile, stamp } from "@/lib/export";
import { PageHeader, Kpi, Panel, OutcomeChip, Chip, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { DataTable, type Column } from "@/components/DataTable";

interface SessionRow {
  sessionId: string; project: string; projectLabel: string; startTime: string; durationMinutes: number;
  userMessages: number; assistantMessages: number; toolCalls: number; tokens: number; estCostUSD: number;
  toolErrors: number; interruptions: number; gitCommits: number; linesAdded: number; linesRemoved: number;
  filesModified: number; firstPrompt: string; outcome?: string; summary?: string;
  usesTaskAgent: boolean; usesMcp: boolean; usesWebSearch: boolean;
}

// Throwaway session: nothing happened (no work, no result, almost no chat).
function isJunk(r: SessionRow): boolean {
  return (
    r.toolCalls === 0 &&
    r.filesModified === 0 &&
    r.gitCommits === 0 &&
    r.linesAdded === 0 &&
    r.userMessages <= 1 &&
    !r.outcome &&
    r.durationMinutes < 3
  );
}

async function postHidden(ids: string[], hidden: boolean) {
  await fetch("/api/sessions/hidden", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, hidden }),
  });
}

export default function SessionsPage() {
  const { data, error, isLoading, mutate } = useApi<SessionRow[]>("/api/sessions");
  const { data: hiddenList, mutate: mutateHidden } = useApi<string[]>("/api/sessions/hidden");
  const { data: pinnedList, mutate: mutatePinned } = useApi<string[]>("/api/sessions/pinned");
  const { inRange } = useFilters();
  const t = useT();
  const [q, setQ] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const hiddenSet = useMemo(() => new Set(hiddenList || []), [hiddenList]);
  const pinnedSet = useMemo(() => new Set(pinnedList || []), [pinnedList]);

  // In-range + search, before visibility split.
  const matched = useMemo(() => {
    const all = (data || []).filter((r) => inRange(r.startTime));
    if (!q.trim()) return all;
    const needle = q.toLowerCase();
    return all.filter((r) => r.projectLabel.toLowerCase().includes(needle) || (r.firstPrompt || "").toLowerCase().includes(needle));
  }, [data, q, inRange]);

  const rows = useMemo(() => {
    const r = showHidden ? matched : matched.filter((x) => !hiddenSet.has(x.sessionId));
    return pinnedOnly ? r.filter((x) => pinnedSet.has(x.sessionId)) : r;
  }, [matched, showHidden, hiddenSet, pinnedOnly, pinnedSet]);

  const hiddenInView = useMemo(() => matched.filter((r) => hiddenSet.has(r.sessionId)).length, [matched, hiddenSet]);
  const junkIds = useMemo(
    () => matched.filter((r) => !hiddenSet.has(r.sessionId) && isJunk(r)).map((r) => r.sessionId),
    [matched, hiddenSet],
  );

  const totals = useMemo(() => ({
    count: rows.length,
    cost: rows.reduce((s, r) => s + r.estCostUSD, 0),
    tokens: rows.reduce((s, r) => s + r.tokens, 0),
    tools: rows.reduce((s, r) => s + r.toolCalls, 0),
  }), [rows]);

  const applyHidden = useCallback(
    async (ids: string[], hidden: boolean) => {
      if (ids.length === 0) return;
      // optimistic update
      const next = new Set(hiddenSet);
      if (hidden) ids.forEach((id) => next.add(id));
      else ids.forEach((id) => next.delete(id));
      mutateHidden([...next], { revalidate: false });
      setSelected(new Set());
      await postHidden(ids, hidden);
      mutateHidden();
    },
    [hiddenSet, mutateHidden],
  );

  const applyPinned = useCallback(
    async (ids: string[], pinned: boolean) => {
      if (ids.length === 0) return;
      const next = new Set(pinnedSet);
      if (pinned) ids.forEach((id) => next.add(id));
      else ids.forEach((id) => next.delete(id));
      mutatePinned([...next], { revalidate: false });
      await fetch("/api/sessions/pinned", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, pinned }),
      });
      mutatePinned();
    },
    [pinnedSet, mutatePinned],
  );

  const toggleSel = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  function exportCsv() {
    const csv = toCSV(rows, [
      { header: "sessionId", value: (r) => r.sessionId },
      { header: "project", value: (r) => r.projectLabel },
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
    downloadFile(`sessions-${stamp()}.csv`, csv, "text/csv");
  }

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.sessionId));
  const toggleSelAll = useCallback(() => {
    setSelected((prev) => {
      if (rows.every((r) => prev.has(r.sessionId))) return new Set();
      return new Set(rows.map((r) => r.sessionId));
    });
  }, [rows]);

  const columns: Column<SessionRow>[] = [
    {
      key: "sel",
      width: "34px",
      header: (
        <input
          type="checkbox"
          checked={allSelected}
          onChange={toggleSelAll}
          onClick={(e) => e.stopPropagation()}
          aria-label="select all"
          className="h-3.5 w-3.5 cursor-pointer accent-accent"
        />
      ),
      render: (r) => (
        <input
          type="checkbox"
          checked={selected.has(r.sessionId)}
          onChange={() => toggleSel(r.sessionId)}
          onClick={(e) => e.stopPropagation()}
          aria-label="select session"
          className="h-3.5 w-3.5 cursor-pointer accent-accent"
        />
      ),
    },
    {
      key: "project", header: t("se.colProject"), sortValue: (r) => r.projectLabel,
      render: (r) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {pinnedSet.has(r.sessionId) && <Star size={12} className="shrink-0 fill-warn text-warn" />}
            <span className="truncate font-medium text-fg">{r.projectLabel}</span>
            {isJunk(r) && <Chip tone="muted">{t("se.junkTag")}</Chip>}
            {hiddenSet.has(r.sessionId) && <Chip tone="muted">{t("se.hiddenTag")}</Chip>}
          </div>
          <div className="truncate text-[11px] text-fg-dim">{r.firstPrompt || "-"}</div>
        </div>
      ),
    },
    { key: "start", header: t("common.start"), sortValue: (r) => new Date(r.startTime).getTime(), render: (r) => <span className="tnum text-fg-muted">{fmtDate(r.startTime)}</span> },
    { key: "duration", header: t("common.duration"), align: "right", sortValue: (r) => r.durationMinutes, render: (r) => <span className="tnum text-fg-muted">{fmtDuration(r.durationMinutes)}</span> },
    { key: "msgs", header: t("se.colMsgs"), align: "right", sortValue: (r) => r.userMessages + r.assistantMessages, render: (r) => <span className="tnum">{fmtInt(r.userMessages + r.assistantMessages)}</span> },
    { key: "tools", header: t("se.colTools"), align: "right", sortValue: (r) => r.toolCalls, render: (r) => <span className="tnum">{fmtInt(r.toolCalls)}</span> },
    { key: "tokens", header: t("common.tokens"), align: "right", sortValue: (r) => r.tokens, render: (r) => <span className="tnum text-fg-muted">{fmtCompact(r.tokens)}</span> },
    { key: "cost", header: "$", align: "right", sortValue: (r) => r.estCostUSD, render: (r) => <span className="tnum text-accent">{fmtUSD(r.estCostUSD)}</span> },
    { key: "outcome", header: t("se.colOutcome"), sortValue: (r) => r.outcome || "", render: (r) => <OutcomeChip outcome={r.outcome} /> },
    {
      key: "actions", header: "", width: "76px", align: "center",
      render: (r) => {
        const pinned = pinnedSet.has(r.sessionId);
        return (
          <div className="flex items-center justify-center gap-0.5">
            <button
              onClick={(e) => { e.stopPropagation(); applyPinned([r.sessionId], !pinned); }}
              title={pinned ? t("se.unpin") : t("se.pin")}
              className={cn("rounded-md p-1.5 transition-colors hover:bg-surface-3", pinned ? "text-warn" : "text-fg-dim hover:text-warn")}
            >
              <Star size={14} className={pinned ? "fill-warn" : ""} />
            </button>
            {hiddenSet.has(r.sessionId) ? (
              <button
                onClick={(e) => { e.stopPropagation(); applyHidden([r.sessionId], false); }}
                title={t("se.restore")}
                className="rounded-md p-1.5 text-fg-dim transition-colors hover:bg-surface-3 hover:text-ok"
              >
                <RotateCcw size={14} />
              </button>
            ) : (
              <button
                onClick={(e) => { e.stopPropagation(); applyHidden([r.sessionId], true); }}
                title={t("se.hide")}
                className="rounded-md p-1.5 text-fg-dim transition-colors hover:bg-surface-3 hover:text-bad"
              >
                <EyeOff size={14} />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t("se.title")} description={t("se.desc")} />

      {isLoading && <Skeleton className="h-[420px] w-full" />}
      {error && <Panel><ErrorState error={error} onRetry={mutate} /></Panel>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi label={t("se.kpiSessions")} value={fmtInt(totals.count)} tone="muted" icon={<Layers size={15} />} />
            <Kpi label={t("se.kpiSpend")} value={fmtUSD(totals.cost)} tone="accent" estimated icon={<DollarSign size={15} />} />
            <Kpi label={t("se.kpiTokens")} value={fmtCompact(totals.tokens)} tone="info" icon={<Cpu size={15} />} />
            <Kpi label={t("se.kpiToolCalls")} value={fmtInt(totals.tools)} tone="muted" icon={<Wrench size={15} />} />
          </div>

          <Panel
            title={t("se.allSessions")}
            subtitle={hiddenInView > 0 ? t("se.hiddenInRange", { n: hiddenInView }) : undefined}
            right={
              <div className="flex items-center gap-2">
                <button
                  onClick={exportCsv}
                  title={t("common.exportCsv")}
                  className="flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-[12px] text-fg-muted transition-colors hover:text-accent"
                >
                  <Download size={13} /> {t("common.csv")}
                </button>
                {junkIds.length > 0 && (
                  <button
                    onClick={() => applyHidden(junkIds, true)}
                    title={t("se.hideJunk", { n: junkIds.length })}
                    className="flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-[12px] text-fg-muted transition-colors hover:border-bad/40 hover:text-bad"
                  >
                    <Sparkles size={13} /> {t("se.hideJunk", { n: junkIds.length })}
                  </button>
                )}
                <button
                  onClick={() => setPinnedOnly((v) => !v)}
                  title={t("se.pinned")}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12px] transition-colors",
                    pinnedOnly ? "border-warn/40 bg-warn/10 text-warn" : "border-line bg-surface-2 text-fg-muted hover:text-fg",
                  )}
                >
                  <Star size={13} className={pinnedOnly ? "fill-warn" : ""} /> {t("se.pinned")}
                </button>
                <button
                  onClick={() => setShowHidden((v) => !v)}
                  title={t("se.hidden")}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12px] transition-colors",
                    showHidden ? "border-accent/40 bg-accent/10 text-accent" : "border-line bg-surface-2 text-fg-muted hover:text-fg",
                  )}
                >
                  {showHidden ? <Eye size={13} /> : <EyeOff size={13} />} {t("se.hidden")}
                </button>
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-dim" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={t("se.filter")}
                    className="w-52 rounded-md border border-line bg-surface-2 py-1.5 pl-8 pr-2.5 text-[12px] text-fg placeholder:text-fg-dim focus:border-accent/40 focus:outline-none"
                  />
                </div>
              </div>
            }
            bodyClassName="p-0"
          >
            {selected.size > 0 && (
              <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-2/60 px-4 py-2.5">
                <span className="text-[12px] text-fg-muted">{t("se.selectedN")} <span className="tnum font-medium text-fg">{selected.size}</span></span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => applyHidden([...selected], true)}
                    className="flex items-center gap-1.5 rounded-md border border-line bg-surface-3 px-2.5 py-1.5 text-[12px] text-fg-muted transition-colors hover:border-bad/40 hover:text-bad"
                  >
                    <Trash2 size={13} /> {t("se.hideSelected")}
                  </button>
                  {showHidden && (
                    <button
                      onClick={() => applyHidden([...selected], false)}
                      className="flex items-center gap-1.5 rounded-md border border-line bg-surface-3 px-2.5 py-1.5 text-[12px] text-fg-muted transition-colors hover:border-ok/40 hover:text-ok"
                    >
                      <RotateCcw size={13} /> {t("se.restoreSelected")}
                    </button>
                  )}
                  <button onClick={() => setSelected(new Set())} className="text-[12px] text-fg-dim transition-colors hover:text-fg">
                    {t("se.clear")}
                  </button>
                </div>
              </div>
            )}
            <DataTable<SessionRow>
              columns={columns}
              rows={rows}
              initialSort="start"
              initialDir="desc"
              rowHref={(r) => `/sessions/${r.sessionId}`}
              rowClassName={(r) => (hiddenSet.has(r.sessionId) ? "opacity-45" : "")}
              empty={<EmptyState title={t("se.emptyTitle")} hint={t("se.emptyHint")} />}
            />
          </Panel>
        </>
      )}
    </div>
  );
}
