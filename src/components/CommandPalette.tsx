"use client";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, ListTree, FolderGit2, Radio, Activity, ListChecks, Lightbulb,
  FileText, BrainCircuit, Settings, Search, MessageSquare, CornerDownLeft,
} from "lucide-react";
import { cn } from "@/lib/format";
import { useT } from "@/components/LangProvider";

interface Hit { type: "session" | "project" | "plan"; title: string; sub?: string; href: string }
interface Item { label: string; sub?: string; href: string; icon: ComponentType<{ size?: number; className?: string }>; group: string }

const PAGES: Item[] = [
  { label: "nav.overview", href: "/", icon: LayoutDashboard, group: "cmd.pages" },
  { label: "nav.sessions", href: "/sessions", icon: ListTree, group: "cmd.pages" },
  { label: "nav.projects", href: "/projects", icon: FolderGit2, group: "cmd.pages" },
  { label: "nav.insights", href: "/insights", icon: Activity, group: "cmd.pages" },
  { label: "nav.live", href: "/live", icon: Radio, group: "cmd.pages" },
  { label: "nav.tasks", href: "/tasks", icon: ListChecks, group: "cmd.pages" },
  { label: "nav.ideas", href: "/ideas", icon: Lightbulb, group: "cmd.pages" },
  { label: "nav.plans", href: "/plans", icon: FileText, group: "cmd.pages" },
  { label: "nav.memory", href: "/memory", icon: BrainCircuit, group: "cmd.pages" },
  { label: "nav.settings", href: "/settings", icon: Settings, group: "cmd.pages" },
];

const HIT_ICON = { session: MessageSquare, project: FolderGit2, plan: FileText } as const;
const HIT_GROUP = { session: "cmd.sessions", project: "cmd.projects", plan: "cmd.plans" } as const;

export function CommandPalette() {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // global open/close shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("cmdk:open", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("cmdk:open", onOpen);
    };
  }, []);

  // reset on open
  useEffect(() => {
    if (open) {
      setQ("");
      setHits([]);
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  // debounced remote search
  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (!term) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`)
        .then((r) => r.json())
        .then((d: Hit[]) => setHits(Array.isArray(d) ? d : []))
        .catch(() => setHits([]));
    }, 160);
    return () => clearTimeout(t);
  }, [q, open]);

  const pages = useMemo(() => {
    const term = q.trim().toLowerCase();
    return term ? PAGES.filter((p) => t(p.label).toLowerCase().includes(term)) : PAGES;
  }, [q, t]);

  const items: Item[] = useMemo(
    () => [
      ...pages.map((p) => ({ ...p, label: t(p.label) })),
      ...hits.map((h) => ({ label: h.title, sub: h.sub, href: h.href, icon: HIT_ICON[h.type], group: HIT_GROUP[h.type] })),
    ],
    [pages, hits, t],
  );

  useEffect(() => setActive(0), [items.length]);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  function onInputKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const it = items[active];
      if (it) go(it.href);
    }
  }

  if (!open) return null;

  let lastGroup = "";
  let flatIndex = -1;

  return (
    <div className="fixed inset-0 z-[1000] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="card-soft fade-up relative w-full max-w-xl overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={16} className="text-fg-dim" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onInputKey}
            placeholder={t("cmd.placeholder")}
            className="w-full bg-transparent py-3.5 text-[14px] text-fg placeholder:text-fg-dim focus:outline-none"
          />
          <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-dim">ESC</kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto py-2">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-fg-dim">{t("cmd.noResults", { q })}</div>
          ) : (
            items.map((it) => {
              flatIndex++;
              const idx = flatIndex;
              const showGroup = it.group !== lastGroup;
              lastGroup = it.group;
              const Icon = it.icon;
              const isActive = idx === active;
              return (
                <div key={`${it.href}-${idx}`}>
                  {showGroup && <div className="px-4 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-fg-dim">{t(it.group)}</div>}
                  <button
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => go(it.href)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
                      isActive ? "bg-accent/10" : "hover:bg-surface-3/50",
                    )}
                  >
                    <Icon size={16} className={isActive ? "text-accent" : "text-fg-dim"} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] text-fg">{it.label}</div>
                      {it.sub && <div className="truncate text-[11px] text-fg-dim">{it.sub}</div>}
                    </div>
                    {isActive && <CornerDownLeft size={13} className="shrink-0 text-fg-dim" />}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-line px-4 py-2 text-[10.5px] text-fg-dim">
          <span className="flex items-center gap-1"><kbd className="rounded border border-line bg-surface-2 px-1 py-0.5">↑↓</kbd> {t("cmd.navHint")}</span>
          <span className="flex items-center gap-1"><kbd className="rounded border border-line bg-surface-2 px-1 py-0.5">↵</kbd> {t("cmd.openHint")}</span>
          <span className="ml-auto flex items-center gap-1"><kbd className="rounded border border-line bg-surface-2 px-1 py-0.5">⌘/Ctrl K</kbd> {t("cmd.toggleHint")}</span>
        </div>
      </div>
    </div>
  );
}
