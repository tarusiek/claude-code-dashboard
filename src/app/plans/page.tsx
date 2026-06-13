"use client";
import { useState, useEffect } from "react";
import { FileText, Search, ScrollText } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import { fmtAgo, fmtCompact, cn } from "@/lib/format";
import { PageHeader, Panel, Chip, EmptyState, ErrorState, Skeleton, SkeletonPanel } from "@/components/ui";

interface PlanMeta {
  slug: string;
  title: string;
  bytes: number;
  updatedAt: number;
  preview: string;
}
interface PlanDoc {
  slug: string;
  title: string;
  content: string;
}

export default function PlansPage() {
  const t = useT();
  const { data, error, isLoading, mutate } = useApi<PlanMeta[]>("/api/plans");
  const [slug, setSlug] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const plans = (data || []).filter((p) => {
    if (!q.trim()) return true;
    const needle = q.toLowerCase();
    return p.title.toLowerCase().includes(needle) || (p.preview || "").toLowerCase().includes(needle);
  });

  // Auto-select the first plan once loaded (or when filter removes the current one).
  useEffect(() => {
    if (!data) return;
    if (slug && data.some((p) => p.slug === slug)) return;
    setSlug(plans[0]?.slug ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const doc = useApi<PlanDoc>(slug ? `/api/plans/${slug}` : null);

  return (
    <div className="space-y-6">
      <PageHeader title={t("plans.title")} description={t("plans.desc")} />

      {isLoading && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
          <Skeleton className="h-[480px] w-full" />
          <SkeletonPanel height={480} />
        </div>
      )}

      {error && (
        <Panel>
          <ErrorState error={error} onRetry={mutate} />
        </Panel>
      )}

      {data && data.length === 0 && (
        <Panel>
          <EmptyState
            title={t("plans.empty")}
            hint={t("plans.emptyHint")}
            icon={<ScrollText size={20} />}
          />
        </Panel>
      )}

      {data && data.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
          {/* Left: list of plans */}
          <Panel
            title={t("plans.list")}
            subtitle={t("plans.savedCount", { n: data.length })}
            right={
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-dim" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t("plans.filter")}
                  className="w-32 rounded-md border border-line bg-surface-2 py-1.5 pl-8 pr-2.5 text-[12px] text-fg placeholder:text-fg-dim focus:border-accent/40 focus:outline-none"
                />
              </div>
            }
            bodyClassName="p-2"
          >
            {plans.length === 0 ? (
              <EmptyState title={t("plans.noMatch")} hint={t("plans.noMatchHint")} />
            ) : (
              <div className="space-y-1.5">
                {plans.map((p) => {
                  const active = p.slug === slug;
                  return (
                    <button
                      key={p.slug}
                      onClick={() => setSlug(p.slug)}
                      className={cn(
                        "block w-full rounded-md border px-3 py-2.5 text-left transition-colors",
                        active
                          ? "border-accent/40 bg-accent/10"
                          : "border-line bg-surface-2 hover:border-line-strong hover:bg-surface-3"
                      )}
                    >
                      <div className="flex items-start gap-2">
                        <FileText size={14} className={cn("mt-0.5 shrink-0", active ? "text-accent" : "text-fg-dim")} />
                        <div className="min-w-0 flex-1">
                          <div className={cn("truncate text-[13px] font-medium", active ? "text-fg" : "text-fg")}>
                            {p.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-fg-dim">
                            <span className="tnum">{fmtAgo(p.updatedAt)}</span>
                            <span className="text-line-strong">/</span>
                            <span className="tnum">{fmtCompact(p.bytes)}B</span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-fg-dim">{p.preview}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Panel>

          {/* Right: reader pane */}
          <Panel
            title={doc.data?.title || t("plans.fallback")}
            right={slug ? <Chip tone="muted">{slug}</Chip> : undefined}
            bodyClassName="p-0"
          >
            {!slug && <EmptyState title={t("plans.pick")} hint={t("plans.pickHint")} icon={<FileText size={20} />} />}
            {slug && doc.isLoading && (
              <div className="p-4">
                <SkeletonPanel height={420} />
              </div>
            )}
            {slug && doc.error && (
              <div className="p-4">
                <ErrorState error={doc.error} onRetry={doc.mutate} />
              </div>
            )}
            {slug && doc.data && (
              <pre className="whitespace-pre-wrap break-words p-4 font-mono text-[12.5px] leading-relaxed text-fg-muted">
                {doc.data.content}
              </pre>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
