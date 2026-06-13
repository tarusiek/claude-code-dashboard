"use client";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export type RangeKey = "7d" | "30d" | "90d" | "all";

interface FiltersState {
  range: RangeKey;
  project: string | null;
  model: string | null;
  setRange: (r: RangeKey) => void;
  setProject: (p: string | null) => void;
  setModel: (m: string | null) => void;
  /** True if an ISO/date string falls within the active range. */
  inRange: (dateStr?: string | number) => boolean;
  rangeDays: number | null;
}

const Ctx = createContext<FiltersState | null>(null);

const RANGE_DAYS: Record<RangeKey, number | null> = { "7d": 7, "30d": 30, "90d": 90, all: null };

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [range, setRange] = useState<RangeKey>("30d");
  const [project, setProject] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);

  const value = useMemo<FiltersState>(() => {
    const days = RANGE_DAYS[range];
    const cutoff = days != null ? Date.now() - days * 86_400_000 : null;
    return {
      range,
      project,
      model,
      setRange,
      setProject,
      setModel,
      rangeDays: days,
      inRange: (dateStr) => {
        if (cutoff == null || dateStr == null) return true;
        const t = typeof dateStr === "number" ? dateStr : new Date(dateStr).getTime();
        return isNaN(t) ? true : t >= cutoff;
      },
    };
  }, [range, project, model]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFilters(): FiltersState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useFilters must be used within FiltersProvider");
  return ctx;
}
