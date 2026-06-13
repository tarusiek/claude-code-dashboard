import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Isomorphic base64url (works in browser + Node) for opaque URL ids like project paths.
export function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = typeof btoa !== "undefined" ? btoa(bin) : Buffer.from(bin, "binary").toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64urlDecode(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = typeof atob !== "undefined" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export const fmtInt = (n: number) => (n ?? 0).toLocaleString("en-US");

export function fmtCompact(n: number): string {
  const v = n ?? 0;
  if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(2).replace(/\.00$/, "") + "B";
  if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(2).replace(/\.00$/, "") + "M";
  if (Math.abs(v) >= 1e3) return (v / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
  return String(v);
}

export function fmtUSD(n: number): string {
  const v = n ?? 0;
  if (v !== 0 && Math.abs(v) < 0.01) return "$" + v.toFixed(4);
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const fmtPct = (frac: number, digits = 1) => ((frac ?? 0) * 100).toFixed(digits) + "%";

export function fmtDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes ?? 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h < 24) return rem ? `${h}h ${rem}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

export function fmtDate(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function fmtDateTime(value?: string | number): string {
  if (!value) return "-";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fmtAgo(ms?: number): string {
  if (!ms) return "-";
  const diff = Date.now() - ms;
  const min = Math.round(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/** Display name: claude-opus-4-8 -> opus-4-8 */
export function shortModel(model: string): string {
  return (model || "unknown").replace(/^claude-/, "").replace(/-\d{8}$/, "");
}

// Categorical data colors for models (accessible on dark; not decorative gradients).
const MODEL_COLOR_TABLE: Record<string, string> = {
  "claude-opus-4-8": "#22d3ee",
  "claude-opus-4-7": "#38bdf8",
  "claude-opus-4-6": "#818cf8",
  "claude-opus-4-5": "#a78bfa",
  "claude-sonnet-4-6": "#34d399",
  "claude-sonnet-4-5": "#4ade80",
  "claude-haiku-4-5": "#fbbf24",
  "claude-haiku-4-5-20251001": "#fbbf24",
  "claude-fable-5": "#f472b6",
  "claude-mythos-5": "#c084fc",
};
const FALLBACK_COLORS = ["#22d3ee", "#34d399", "#fbbf24", "#f472b6", "#a78bfa", "#60a5fa", "#fb923c", "#94a3b8"];

export function modelColor(model: string, index = 0): string {
  if (MODEL_COLOR_TABLE[model]) return MODEL_COLOR_TABLE[model];
  const stripped = model.replace(/-\d{8}$/, "");
  if (MODEL_COLOR_TABLE[stripped]) return MODEL_COLOR_TABLE[stripped];
  return FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

// Outcome semantics (facets)
export const OUTCOME_META: Record<string, { label: string; color: string; tone: "ok" | "warn" | "bad" | "muted" }> = {
  fully_achieved: { label: "Fully achieved", color: "#34d399", tone: "ok" },
  mostly_achieved: { label: "Mostly achieved", color: "#4ade80", tone: "ok" },
  partially_achieved: { label: "Partial", color: "#f59e0b", tone: "warn" },
  not_achieved: { label: "Not achieved", color: "#f87171", tone: "bad" },
  unclear_from_transcript: { label: "Unclear", color: "#9ba8b7", tone: "muted" },
};

export function outcomeMeta(outcome?: string) {
  return (outcome && OUTCOME_META[outcome]) || { label: outcome || "-", color: "#9ba8b7", tone: "muted" as const };
}

// Task / live status colors
export const STATUS_COLOR: Record<string, string> = {
  completed: "#34d399",
  in_progress: "#22d3ee",
  pending: "#9ba8b7",
  busy: "#22d3ee",
  idle: "#9ba8b7",
};
