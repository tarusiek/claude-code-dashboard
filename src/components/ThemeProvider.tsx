"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export interface Accent { id: string; label: string; accent: string; accent2: string }

export const ACCENTS: Accent[] = [
  { id: "teal", label: "Teal", accent: "#2dd4bf", accent2: "#38bdf8" },
  { id: "cyan", label: "Cyan", accent: "#22d3ee", accent2: "#38bdf8" },
  { id: "violet", label: "Fiolet", accent: "#a78bfa", accent2: "#818cf8" },
  { id: "emerald", label: "Emerald", accent: "#34d399", accent2: "#22d3ee" },
  { id: "amber", label: "Amber", accent: "#fbbf24", accent2: "#fb923c" },
  { id: "rose", label: "Rose", accent: "#fb7185", accent2: "#f472b6" },
];

type Density = "comfortable" | "compact";

interface ThemeCtx {
  accentId: string;
  density: Density;
  setAccentId: (id: string) => void;
  setDensity: (d: Density) => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

const ACCENT_KEY = "ud-accent";
const DENSITY_KEY = "ud-density";

function applyAccent(id: string) {
  const a = ACCENTS.find((x) => x.id === id) || ACCENTS[0];
  const root = document.documentElement;
  root.style.setProperty("--color-accent", a.accent);
  root.style.setProperty("--color-accent-2", a.accent2);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [accentId, setAccentIdState] = useState("teal");
  const [density, setDensityState] = useState<Density>("comfortable");

  // hydrate from localStorage once
  useEffect(() => {
    const a = localStorage.getItem(ACCENT_KEY);
    const d = localStorage.getItem(DENSITY_KEY) as Density | null;
    if (a) setAccentIdState(a);
    if (d === "compact" || d === "comfortable") setDensityState(d);
  }, []);

  // apply + persist
  useEffect(() => {
    applyAccent(accentId);
    localStorage.setItem(ACCENT_KEY, accentId);
  }, [accentId]);

  useEffect(() => {
    document.documentElement.dataset.density = density;
    localStorage.setItem(DENSITY_KEY, density);
  }, [density]);

  return <Ctx.Provider value={{ accentId, density, setAccentId: setAccentIdState, setDensity: setDensityState }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTheme must be used within ThemeProvider");
  return c;
}
