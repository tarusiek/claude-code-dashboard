"use client";
import { useMemo } from "react";
import { Brain, FileText, ChevronRight } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import { fmtInt, fmtAgo, fmtCompact } from "@/lib/format";
import { PageHeader, Panel, Chip, EmptyState, ErrorState, SkeletonPanel } from "@/components/ui";

interface MemoryEntry {
  slug: string;
  title: string;
  description?: string;
  type?: string;
  bytes: number;
  updatedAt: number;
  body: string;
}
interface MemoryResponse {
  entries: MemoryEntry[];
  index: string;
}

type Tone = "ok" | "warn" | "bad" | "muted" | "accent" | "info";

function typeTone(type?: string): Tone {
  switch ((type || "").toLowerCase()) {
    case "user":
      return "accent";
    case "feedback":
      return "warn";
    case "project":
      return "ok";
    case "reference":
      return "info";
    default:
      return "muted";
  }
}

export default function MemoryPage() {
  const t = useT();
  const { data, error, isLoading, mutate } = useApi<MemoryResponse>("/api/memory");

  const entries = useMemo(() => data?.entries ?? [], [data]);
  const index = data?.index?.trim() ?? "";

  return (
    <div className="space-y-6">
      <PageHeader title={t("memory.title")} description={t("memory.desc")} />

      {isLoading && (
        <>
          <SkeletonPanel height={160} />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <SkeletonPanel height={120} />
            <SkeletonPanel height={120} />
            <SkeletonPanel height={120} />
          </div>
        </>
      )}

      {error && (
        <Panel>
          <ErrorState error={error} onRetry={mutate} />
        </Panel>
      )}

      {data && (
        <>
          {index && (
            <Panel title={t("memory.index")} subtitle={t("memory.entriesCount", { n: fmtInt(entries.length) })}>
              <pre className="whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-fg-muted">{index}</pre>
            </Panel>
          )}

          {entries.length === 0 ? (
            <Panel>
              <EmptyState
                title={t("memory.empty")}
                hint={t("memory.emptyHint")}
                icon={<Brain size={20} />}
              />
            </Panel>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {entries.map((e) => (
                <Panel key={e.slug} bodyClassName="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 truncate text-sm font-semibold text-fg">{e.title}</h3>
                    <Chip tone={typeTone(e.type)}>{e.type || t("memory.note")}</Chip>
                  </div>

                  {e.description && (
                    <p className="text-[12.5px] leading-relaxed text-fg-muted">{e.description}</p>
                  )}

                  <div className="flex items-center gap-2 text-[11px] text-fg-dim">
                    <span className="tnum">{fmtAgo(e.updatedAt)}</span>
                    <span className="text-line-strong">/</span>
                    <span className="tnum inline-flex items-center gap-1">
                      <FileText size={12} />
                      {fmtCompact(e.bytes)} B
                    </span>
                  </div>

                  {e.body && (
                    <details className="group rounded-md border border-line bg-surface-2">
                      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-[11px] font-medium text-fg-muted transition-colors hover:text-fg">
                        <ChevronRight
                          size={13}
                          className="transition-transform group-open:rotate-90"
                        />
                        {t("memory.show")}
                      </summary>
                      <pre className="max-h-80 overflow-auto whitespace-pre-wrap border-t border-line px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-fg-muted">
                        {e.body}
                      </pre>
                    </details>
                  )}
                </Panel>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
