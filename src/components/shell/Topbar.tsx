"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Search, Palette } from "lucide-react";
import { useFilters, type RangeKey } from "@/components/FiltersProvider";
import { useTheme, ACCENTS } from "@/components/ThemeProvider";
import { useT, useLang } from "@/components/LangProvider";
import { LANGS } from "@/lib/i18n/dictionaries";
import { useApi, useLiveApi } from "@/lib/useApi";
import { cn, fmtDate } from "@/lib/format";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "7d", label: "topbar.r7d" },
  { key: "30d", label: "topbar.r30d" },
  { key: "90d", label: "topbar.r90d" },
  { key: "all", label: "topbar.rall" },
];

const TITLE_KEYS: Record<string, string> = {
  "/": "nav.overview",
  "/sessions": "nav.sessions",
  "/projects": "nav.projects",
  "/insights": "nav.insights",
  "/live": "nav.live",
  "/tasks": "nav.tasks",
  "/ideas": "nav.ideas",
  "/plans": "nav.plans",
  "/memory": "nav.memory",
  "/settings": "nav.settings",
};

interface OverviewKpis {
  kpis?: { lastComputedDate?: string };
}

export function Topbar() {
  const pathname = usePathname();
  const t = useT();
  const { lang, setLang } = useLang();
  const { range, setRange } = useFilters();
  const { accentId, density, setAccentId, setDensity } = useTheme();
  const [appear, setAppear] = useState(false);
  const { data: overview } = useApi<OverviewKpis>("/api/overview");
  const { data: live } = useLiveApi<unknown[]>("/api/live", 5000);
  const liveCount = Array.isArray(live) ? live.length : 0;
  const freshness = overview?.kpis?.lastComputedDate;

  const sectionKey = pathname.startsWith("/sessions/") ? "/sessions" : pathname.startsWith("/projects/") ? "/projects" : pathname;
  const title = t(TITLE_KEYS[sectionKey] || "topbar.root");

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface-2/70 px-5 backdrop-blur lg:px-7">
      <div className="flex items-center gap-2.5">
        <span className="text-[12px] text-fg-dim">{t("topbar.root")}</span>
        <span className="text-fg-dim">/</span>
        <span className="text-[14px] font-medium text-fg">{title}</span>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => window.dispatchEvent(new Event("cmdk:open"))}
          title={`${t("common.search")} (Ctrl/⌘ K)`}
          className="hidden items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] text-fg-dim transition-colors hover:text-fg sm:flex"
        >
          <Search size={13} /> {t("common.search")}
          <kbd className="rounded border border-line bg-surface-2 px-1 py-0.5 text-[10px]">⌘K</kbd>
        </button>

        <div className="relative">
          <button
            onClick={() => setAppear((v) => !v)}
            title={t("topbar.appearance")}
            className={cn(
              "flex items-center rounded-lg border px-2.5 py-1.5 transition-colors",
              appear ? "border-accent/40 bg-accent/10 text-accent" : "border-line bg-surface text-fg-muted hover:text-fg",
            )}
          >
            <Palette size={15} />
          </button>
          {appear && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setAppear(false)} />
              <div className="card-soft absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-line-strong bg-surface p-3">
                <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-fg-dim">{t("topbar.accent")}</div>
                <div className="flex flex-wrap gap-2">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => setAccentId(a.id)}
                      title={a.label}
                      className={cn(
                        "h-6 w-6 rounded-full ring-2 ring-offset-2 ring-offset-surface transition",
                        accentId === a.id ? "ring-fg" : "ring-transparent hover:ring-line-strong",
                      )}
                      style={{ backgroundColor: a.accent }}
                    />
                  ))}
                </div>
                <div className="mb-2 mt-3.5 text-[10.5px] font-semibold uppercase tracking-wider text-fg-dim">{t("topbar.density")}</div>
                <div className="flex rounded-lg border border-line bg-surface-2 p-0.5">
                  {(["comfortable", "compact"] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDensity(d)}
                      className={cn(
                        "flex-1 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors",
                        density === d ? "bg-accent/15 text-accent" : "text-fg-muted hover:text-fg",
                      )}
                    >
                      {d === "comfortable" ? t("topbar.comfortable") : t("topbar.compact")}
                    </button>
                  ))}
                </div>
                <div className="mb-2 mt-3.5 text-[10.5px] font-semibold uppercase tracking-wider text-fg-dim">{t("topbar.language")}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {LANGS.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => setLang(l.code)}
                      className={cn(
                        "flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[12px] transition-colors",
                        lang === l.code ? "border-accent/40 bg-accent/10 text-accent" : "border-line bg-surface-2 text-fg-muted hover:text-fg",
                      )}
                    >
                      <span className="text-[14px] leading-none">{l.flag}</span>
                      {l.native}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <span
          className={cn(
            "hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-medium sm:flex",
            liveCount > 0 ? "border-accent/30 bg-accent/5 text-accent" : "border-line text-fg-dim",
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", liveCount > 0 ? "bg-accent pulse" : "bg-fg-dim")} />
          {liveCount > 0 ? t("topbar.liveN", { n: liveCount }) : t("topbar.noSessions")}
        </span>
        {freshness && (
          <span className="hidden text-[11.5px] text-fg-dim md:inline">
            {t("topbar.dataFrom")} <span className="tnum text-fg-muted">{fmtDate(freshness)}</span>
          </span>
        )}
        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] uppercase tracking-wider text-fg-dim sm:inline">{t("topbar.range")}</span>
          <div className="flex rounded-lg border border-line bg-surface p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.key}
                onClick={() => setRange(r.key)}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors",
                  range === r.key ? "bg-accent/15 text-accent" : "text-fg-muted hover:text-fg",
                )}
              >
                {t(r.label)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
