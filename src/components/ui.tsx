"use client";
import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import { cn, outcomeMeta } from "@/lib/format";
import { useT } from "@/components/LangProvider";

type Tone = "ok" | "warn" | "bad" | "muted" | "accent" | "info";

const TONE_CHIP: Record<Tone, string> = {
  ok: "bg-ok/10 text-ok ring-ok/20",
  warn: "bg-warn/10 text-warn ring-warn/20",
  bad: "bg-bad/10 text-bad ring-bad/20",
  muted: "bg-surface-3 text-fg-muted ring-line",
  accent: "bg-accent/10 text-accent ring-accent/25",
  info: "bg-info/10 text-info ring-info/25",
};
const TONE_ICON_BG: Record<Tone, string> = {
  ok: "bg-ok/10 text-ok",
  warn: "bg-warn/10 text-warn",
  bad: "bg-bad/10 text-bad",
  muted: "bg-surface-3 text-fg-muted",
  accent: "bg-accent/10 text-accent",
  info: "bg-info/10 text-info",
};

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  children,
  title,
  subtitle,
  right,
  className,
  bodyClassName,
}: {
  children: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("card-soft rounded-xl border border-line bg-surface", className)}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-3.5">
          <div className="min-w-0">
            {title && <h2 className="truncate text-[14px] font-semibold text-fg">{title}</h2>}
            {subtitle && <p className="truncate text-[11.5px] text-fg-dim">{subtitle}</p>}
          </div>
          {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
        </div>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Kpi({
  label,
  value,
  unit,
  sub,
  tone = "accent",
  icon,
  estimated,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  tone?: Tone;
  icon?: ReactNode;
  estimated?: boolean;
}) {
  const t = useT();
  return (
    <div className="card-soft rounded-xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium uppercase tracking-wide text-fg-dim">{label}</span>
        {icon && <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", TONE_ICON_BG[tone])}>{icon}</span>}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="tnum text-[28px] font-semibold leading-none text-fg">{value}</span>
        {unit && <span className="text-[13px] text-fg-muted">{unit}</span>}
        {estimated && (
          <span className="ml-1 rounded bg-surface-3 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-fg-dim ring-1 ring-line">
            {t("common.est")}
          </span>
        )}
      </div>
      {sub && <div className="mt-2 text-[12px] text-fg-muted">{sub}</div>}
    </div>
  );
}

export function Chip({ children, tone = "muted", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset",
        TONE_CHIP[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function OutcomeChip({ outcome }: { outcome?: string }) {
  const m = outcomeMeta(outcome);
  if (!outcome) return <span className="text-[11.5px] text-fg-dim">-</span>;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset"
      style={{ color: m.color, backgroundColor: m.color + "1a", boxShadow: `inset 0 0 0 1px ${m.color}33` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: m.color }} />
      {m.label}
    </span>
  );
}

export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={cn("skeleton rounded-lg", className)} style={style} />;
}

export function SkeletonPanel({ height = 220 }: { height?: number }) {
  return (
    <div className="card-soft rounded-xl border border-line bg-surface p-5">
      <Skeleton className="mb-4 h-4 w-36" />
      <Skeleton style={{ height }} className="w-full" />
    </div>
  );
}

export function EmptyState({ title, hint, icon, action }: { title: string; hint?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3.5 px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-3 text-fg-dim ring-1 ring-line">
        {icon || <Inbox size={22} />}
      </span>
      <div>
        <p className="text-[14px] font-medium text-fg">{title}</p>
        {hint && <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-fg-muted">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error?: Error | string; onRetry?: () => void }) {
  const t = useT();
  const msg = typeof error === "string" ? error : error?.message || t("common.loadFailedMsg");
  return (
    <div className="flex flex-col items-center justify-center gap-3.5 px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-bad/10 text-bad ring-1 ring-bad/20">
        <AlertTriangle size={22} />
      </span>
      <div>
        <p className="text-[14px] font-medium text-fg">{t("common.loadFailed")}</p>
        <p className="mt-1.5 max-w-sm text-[12.5px] text-fg-muted tnum">{msg}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-3 px-3.5 py-2 text-[12.5px] text-fg-muted transition-colors hover:text-fg"
        >
          <RefreshCw size={13} /> {t("common.retry")}
        </button>
      )}
    </div>
  );
}

export function ProgressBar({ value, max = 1, color = "#2dd4bf", className }: { value: number; max?: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-3", className)}>
      <div className="h-full rounded-full transition-[width]" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="mb-3 text-[11.5px] font-semibold uppercase tracking-wide text-fg-dim">{children}</div>;
}
