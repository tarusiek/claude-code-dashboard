"use client";
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { DICT, LANGS, type Lang } from "@/lib/i18n/dictionaries";

type Vars = Record<string, string | number>;
interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Vars) => string;
  ready: boolean;
}

const C = createContext<Ctx | null>(null);
const KEY = "ud-lang";

function detect(): Lang {
  try {
    const n = (navigator.language || "en").slice(0, 2).toLowerCase();
    return (["en", "pl", "de", "es"] as const).includes(n as Lang) ? (n as Lang) : "en";
  } catch {
    return "en";
  }
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [chosen, setChosen] = useState(true); // assume chosen until mount tells us otherwise (avoids picker flash on SSR)
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(KEY) as Lang | null;
    if (stored && DICT[stored]) {
      setLangState(stored);
      document.documentElement.lang = stored;
    } else {
      setLangState(detect());
      setChosen(false);
    }
    setReady(true);
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem(KEY, l);
    document.documentElement.lang = l;
    setChosen(true);
  }, []);

  const t = useCallback(
    (key: string, vars?: Vars) => {
      let s = DICT[lang][key] ?? DICT.en[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );

  return (
    <C.Provider value={{ lang, setLang, t, ready }}>
      {children}
      {ready && !chosen && <LanguagePicker t={t} onPick={setLang} />}
    </C.Provider>
  );
}

export function useT() {
  const c = useContext(C);
  if (!c) throw new Error("useT must be used within LangProvider");
  return c.t;
}

export function useLang() {
  const c = useContext(C);
  if (!c) throw new Error("useLang must be used within LangProvider");
  return c;
}

function LanguagePicker({ t, onPick }: { t: (k: string) => string; onPick: (l: Lang) => void }) {
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center px-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-base/85 backdrop-blur-md" />
      <div className="card-soft fade-up relative w-full max-w-md rounded-2xl border border-line-strong bg-surface p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent ring-1 ring-accent/25">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-fg">{t("lang.title")}</h2>
        <p className="mt-1.5 text-[13px] text-fg-muted">{t("lang.subtitle")}</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => onPick(l.code)}
              className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3.5 text-left transition-colors hover:border-accent/40 hover:bg-accent/5"
            >
              <span className="text-2xl leading-none">{l.flag}</span>
              <span className="min-w-0">
                <span className="block text-[14px] font-medium text-fg">{l.native}</span>
                <span className="block text-[11px] text-fg-dim">{l.english}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
