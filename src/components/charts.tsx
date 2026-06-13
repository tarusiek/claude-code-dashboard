"use client";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/format";
import { useLang, useT } from "@/components/LangProvider";

const AXIS = { fill: "#6d7886", fontSize: 10, fontFamily: "var(--font-mono)" };
const GRID = "#222c3a";

interface TipProps {
  active?: boolean;
  label?: string | number;
  payload?: Array<{ name?: string; value?: number; color?: string; stroke?: string }>;
  fmt?: (v: number) => string;
}

function TooltipBox({ active, payload, label, fmt }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line-strong bg-surface-2 px-2.5 py-2 text-[11px] shadow-xl">
      {label != null && <div className="mb-1 font-medium text-fg-muted">{label}</div>}
      <div className="space-y-0.5">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-fg-muted">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: p.color || p.stroke }} />
              {p.name}
            </span>
            <span className="tnum font-medium text-fg">{fmt ? fmt(p.value as number) : (p.value as number)?.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface Series {
  key: string;
  color: string;
  label?: string;
}

export function AreaTrend({
  data,
  xKey,
  series,
  height = 240,
  fmt,
  yFmt,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  series: Series[];
  height?: number;
  fmt?: (v: number) => string;
  yFmt?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey={xKey} tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={24} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={48} tickFormatter={yFmt} />
        <Tooltip content={<TooltipBox fmt={fmt} />} cursor={{ stroke: "#2a3340" }} />
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label || s.key}
            stroke={s.color}
            strokeWidth={1.8}
            fill={`url(#grad-${s.key})`}
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0 }}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function StackedBars({
  data,
  xKey,
  series,
  height = 240,
  percent = false,
  fmt,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  series: Series[];
  height?: number;
  percent?: boolean;
  fmt?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }} stackOffset={percent ? "expand" : "none"}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey={xKey} tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={20} />
        <YAxis
          tick={AXIS}
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={percent ? (v) => `${Math.round(v * 100)}%` : undefined}
        />
        <Tooltip content={<TooltipBox fmt={fmt} />} cursor={{ fill: "#ffffff08" }} />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.label || s.key} stackId="a" fill={s.color} radius={[0, 0, 0, 0]} maxBarSize={36} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({
  data,
  height = 200,
  fmt,
  centerLabel,
  centerValue,
}: {
  data: { name: string; value: number; color: string }[];
  height?: number;
  fmt?: (v: number) => string;
  centerLabel?: string;
  centerValue?: string;
}) {
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} strokeWidth={0}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
          <Tooltip content={<TooltipBox fmt={fmt} />} />
        </PieChart>
      </ResponsiveContainer>
      {(centerLabel || centerValue) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {centerValue && <span className="tnum text-lg font-semibold text-fg">{centerValue}</span>}
          {centerLabel && <span className="text-[10px] uppercase tracking-wider text-fg-dim">{centerLabel}</span>}
        </div>
      )}
    </div>
  );
}

export function HBars({
  data,
  max,
  fmt,
  accent = "#2dd4bf",
}: {
  data: { label: string; value: number; color?: string; sub?: string }[];
  max?: number;
  fmt?: (v: number) => string;
  accent?: string;
}) {
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-2">
      {data.map((d) => (
        <div key={d.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="truncate text-[12px] text-fg-muted">{d.label}</span>
              <span className="tnum text-[12px] font-medium text-fg">{fmt ? fmt(d.value) : d.value.toLocaleString()}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
              <div className="h-full rounded-full" style={{ width: `${(d.value / m) * 100}%`, backgroundColor: d.color || accent }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Semicircle SVG gauge for a 0..1 ratio. */
export function Gauge({ value, label, color = "#2dd4bf", size = 160 }: { value: number; label?: string; color?: string; size?: number }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const r = size / 2 - 12;
  const cy = size / 2;
  const circ = Math.PI * r; // semicircle length
  const offset = circ * (1 - v);
  return (
    <div className="flex flex-col items-center" style={{ width: size }}>
      <svg width={size} height={size / 2 + 8} viewBox={`0 0 ${size} ${size / 2 + 8}`}>
        <path d={`M 12 ${cy} A ${r} ${r} 0 0 1 ${size - 12} ${cy}`} fill="none" stroke="#1e2530" strokeWidth={10} strokeLinecap="round" />
        <path
          d={`M 12 ${cy} A ${r} ${r} 0 0 1 ${size - 12} ${cy}`}
          fill="none"
          stroke={color}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="-mt-5 text-center">
        <div className="tnum text-xl font-semibold text-fg">{(v * 100).toFixed(1)}%</div>
        {label && <div className="text-[10px] uppercase tracking-wider text-fg-dim">{label}</div>}
      </div>
    </div>
  );
}

/** Hour-of-day intensity strip (0..23). */
export function HourHeatmap({ counts }: { counts: Record<string, number> }) {
  const t = useT();
  const hours = Array.from({ length: 24 }, (_, h) => counts[String(h)] || 0);
  const max = Math.max(1, ...hours);
  return (
    <div>
      <div className="grid grid-cols-12 gap-1 sm:grid-cols-24">
        {hours.map((c, h) => {
          const intensity = c / max;
          return (
            <div key={h} className="group relative">
              <div
                className="aspect-square rounded-sm ring-1 ring-inset ring-line"
                style={{ backgroundColor: c === 0 ? "#12171f" : `rgba(45,212,191,${0.12 + intensity * 0.78})` }}
                title={`${String(h).padStart(2, "0")}:00 · ${c} ${t("chart.sessions")}`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[9px] tnum text-fg-dim">
        <span>00h</span>
        <span>06h</span>
        <span>12h</span>
        <span>18h</span>
        <span>23h</span>
      </div>
    </div>
  );
}

/** Weekday (Mon-first rows) × hour (cols) intensity grid — "coding rhythm". */
export function Punchcard({ data }: { data: number[][] }) {
  const { lang } = useLang();
  const t = useT();
  const dayFmt = new Intl.DateTimeFormat(lang, { weekday: "short" });
  // 2021-03-01 is a Monday → label rows Mon..Sun
  const days = Array.from({ length: 7 }, (_, i) => dayFmt.format(new Date(2021, 2, 1 + i)));
  const max = Math.max(1, ...data.flat());
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[460px]">
        <div className="flex flex-col gap-[3px]">
          {data.map((row, d) => (
            <div key={d} className="flex items-center gap-2">
              <span className="w-8 shrink-0 text-right text-[9px] uppercase tracking-wide text-fg-dim">{days[d]}</span>
              <div className="grid flex-1 grid-cols-24 gap-[3px]">
                {row.map((c, h) => (
                  <div
                    key={h}
                    className="aspect-square rounded-[2px] ring-1 ring-inset ring-line/40"
                    style={c > 0 ? { backgroundColor: "var(--color-accent)", opacity: 0.15 + 0.85 * (c / max) } : { backgroundColor: "#12171f" }}
                    title={`${days[d]} ${String(h).padStart(2, "0")}:00 · ${c} ${t("chart.sessions")}`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex justify-between pl-10 text-[9px] tnum text-fg-dim">
          <span>00h</span><span>06h</span><span>12h</span><span>18h</span><span>23h</span>
        </div>
      </div>
    </div>
  );
}

/** Minimal inline trend line, no axes. */
export function Sparkline({ data, color = "#2dd4bf", height = 34 }: { data: number[]; color?: string; height?: number }) {
  if (data.length < 2) return <div style={{ height }} />;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const w = 100;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - ((v - min) / range) * height}`);
  return (
    <svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="block">
      <polyline points={`0,${height} ${pts.join(" ")} ${w},${height}`} fill={color} fillOpacity={0.08} stroke="none" />
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** GitHub-style yearly activity calendar (last ~53 weeks). */
export function CalendarHeatmap({ data, color = "#2dd4bf", fmt }: { data: { date: string; value: number }[]; color?: string; fmt?: (v: number) => string }) {
  const { lang } = useLang();
  const t = useT();
  const map = new Map(data.map((d) => [d.date.slice(0, 10), d.value]));
  const max = Math.max(1, ...data.map((d) => d.value));
  const toKey = (dt: Date) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;

  const end = new Date();
  end.setHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setDate(start.getDate() - 364);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // align to Monday

  const weeks: { key: string; value: number; future: boolean; month: number }[][] = [];
  const cur = new Date(start);
  while (cur <= end) {
    const col: { key: string; value: number; future: boolean; month: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const key = toKey(cur);
      col.push({ key, value: map.get(key) || 0, future: cur > end, month: cur.getMonth() });
      cur.setDate(cur.getDate() + 1);
    }
    weeks.push(col);
  }

  const monthFmt = new Intl.DateTimeFormat(lang, { month: "short" });
  const MONTHS = Array.from({ length: 12 }, (_, m) => monthFmt.format(new Date(2021, m, 1)));

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-[3px] text-[9px] text-fg-dim">
        {weeks.map((col, ci) => {
          const prev = ci > 0 ? weeks[ci - 1][0].month : -1;
          const label = col[0].month !== prev ? MONTHS[col[0].month] : "";
          return <div key={ci} className="w-[11px] shrink-0 text-left">{ci % 1 === 0 ? label : ""}</div>;
        })}
      </div>
      <div className="mt-1 flex gap-[3px]">
        {weeks.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-[3px]">
            {col.map((cell) =>
              cell.future ? (
                <div key={cell.key} className="h-[11px] w-[11px]" />
              ) : (
                <div
                  key={cell.key}
                  title={`${cell.key}: ${fmt ? fmt(cell.value) : cell.value}`}
                  className="h-[11px] w-[11px] rounded-[2px] ring-1 ring-inset ring-line/50"
                  style={cell.value > 0 ? { backgroundColor: color, opacity: 0.18 + 0.82 * (cell.value / max) } : { backgroundColor: "#12171f" }}
                />
              ),
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[9px] text-fg-dim">
        <span>{t("chart.less")}</span>
        {[0.12, 0.35, 0.6, 1].map((o) => (
          <span key={o} className="h-[10px] w-[10px] rounded-[2px]" style={{ backgroundColor: color, opacity: o }} />
        ))}
        <span>{t("chart.more")}</span>
      </div>
    </div>
  );
}

export function ChartLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {items.map((it) => (
        <span key={it.label} className={cn("flex items-center gap-1.5 text-[11px] text-fg-muted")}>
          <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}
