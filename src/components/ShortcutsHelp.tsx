"use client";
import { useEffect, useState } from "react";
import { Keyboard } from "lucide-react";
import { useT } from "@/components/LangProvider";

export function ShortcutsHelp() {
  const t = useT();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      if (e.key === "?" && !typing) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) return null;

  const rows: { keys: string[]; label: string }[] = [
    { keys: ["⌘/Ctrl", "K"], label: t("shortcuts.palette") },
    { keys: ["?"], label: t("shortcuts.shortcuts") },
    { keys: ["↑", "↓"], label: t("shortcuts.navigate") },
    { keys: ["Esc"], label: t("shortcuts.close") },
  ];

  return (
    <div className="fixed inset-0 z-[1500] flex items-center justify-center px-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="card-soft fade-up relative w-full max-w-sm rounded-2xl border border-line-strong bg-surface p-5 shadow-2xl">
        <div className="mb-4 flex items-center gap-2 text-fg">
          <Keyboard size={16} className="text-accent" />
          <h2 className="text-[15px] font-semibold">{t("shortcuts.title")}</h2>
        </div>
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-fg-muted">{r.label}</span>
              <span className="flex items-center gap-1">
                {r.keys.map((k) => (
                  <kbd key={k} className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10.5px] text-fg-dim">{k}</kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
