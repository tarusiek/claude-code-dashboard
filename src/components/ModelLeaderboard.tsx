"use client";
import { Trophy } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { fmtUSD, fmtCompact, fmtPct, modelColor } from "@/lib/format";
import { useT } from "@/components/LangProvider";
import { Panel, EmptyState, SkeletonPanel, ProgressBar } from "@/components/ui";

interface ModelRank {
  model: string; label: string; cost: number; tokens: number;
  inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheCreationTokens: number;
  cacheHitRatio: number; outputShare: number; costShare: number; blendedPerMTok: number;
}
interface Leaderboard { available: boolean; totalCost: number; models: ModelRank[] }

const RANK_TONE = ["text-warn", "text-fg-muted", "text-[#cd7f32]"]; // gold / silver / bronze-ish

export function ModelLeaderboard() {
  const t = useT();
  const { data, isLoading } = useApi<Leaderboard>("/api/leaderboard");

  if (isLoading) return <SkeletonPanel height={260} />;
  if (!data?.available || data.models.length === 0) {
    return (
      <Panel title={t("lb.title")} subtitle={t("lb.sub")}>
        <EmptyState title={t("lb.noData")} hint={t("lb.noDataHint")} />
      </Panel>
    );
  }

  const maxCost = Math.max(1, ...data.models.map((m) => m.cost));
  const cheapest = Math.min(...data.models.filter((m) => m.blendedPerMTok > 0).map((m) => m.blendedPerMTok));

  return (
    <Panel
      title={t("lb.title")}
      subtitle={t("lb.sub")}
      right={<Trophy size={14} className="text-warn" />}
      bodyClassName="p-0"
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="border-b border-line text-fg-dim">
              <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider">#</th>
              <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider">Model</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider">{t("lb.colCost")}</th>
              <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider">{t("common.share")}</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider">{t("common.tokens")}</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider">{t("lb.colOutput")}</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider">{t("lb.colCache")}</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider">{t("lb.colPerM")}</th>
            </tr>
          </thead>
          <tbody>
            {data.models.map((m, i) => {
              const color = modelColor(m.model, i);
              const isCheapest = m.blendedPerMTok > 0 && m.blendedPerMTok === cheapest;
              return (
                <tr key={m.model} className="border-b border-line/60 transition-colors hover:bg-surface-3/30">
                  <td className={`px-3 py-2.5 text-left font-semibold tnum ${RANK_TONE[i] || "text-fg-dim"}`}>{i + 1}</td>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
                      <span className="font-medium text-fg">{m.label}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right tnum text-accent">{fmtUSD(m.cost)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <ProgressBar value={m.cost} max={maxCost} color={color} className="w-24" />
                      <span className="tnum w-10 text-right text-[11px] text-fg-dim">{fmtPct(m.costShare, 0)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right tnum text-fg-muted">{fmtCompact(m.tokens)}</td>
                  <td className="px-3 py-2.5 text-right tnum text-fg-muted">{fmtPct(m.outputShare, 0)}</td>
                  <td className="px-3 py-2.5 text-right tnum text-fg-muted">{fmtPct(m.cacheHitRatio, 0)}</td>
                  <td className="px-3 py-2.5 text-right">
                    <span className={`tnum ${isCheapest ? "font-semibold text-ok" : "text-fg-muted"}`} title="efektywny koszt za 1M tokenów (z cache)">
                      ${m.blendedPerMTok.toFixed(2)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
