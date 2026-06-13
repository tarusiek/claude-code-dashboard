"use client";
import { useState } from "react";
import { Save, Check, DollarSign, FileJson, AlertTriangle, ChevronRight } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { useT } from "@/components/LangProvider";
import { shortModel, modelColor } from "@/lib/format";
import { PageHeader, Panel, EmptyState, ErrorState, SkeletonPanel, Chip } from "@/components/ui";

interface ModelPrice {
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
}
type Pricing = Record<string, ModelPrice>;

const FIELDS: { key: keyof ModelPrice; label: string }[] = [
  { key: "input", label: "settings.fInput" },
  { key: "output", label: "settings.fOutput" },
  { key: "cacheWrite", label: "settings.fCacheWrite" },
  { key: "cacheRead", label: "settings.fCacheRead" },
];

export default function SettingsPage() {
  const t = useT();
  return (
    <div className="space-y-6">
      <PageHeader title={t("settings.title")} description={t("settings.desc")} />
      <PricingPanel />
      <ConfigPanel />
    </div>
  );
}

function PricingPanel() {
  const t = useT();
  const { data, error, isLoading, mutate } = useApi<Pricing>("/api/pricing");

  return (
    <Panel
      title={t("settings.pricing")}
      subtitle={t("settings.pricingSub")}
      right={<Chip tone="muted">{t("common.est")}</Chip>}
      bodyClassName="p-0"
    >
      {isLoading ? (
        <div className="p-4">
          <SkeletonPanel height={200} />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={mutate} />
      ) : !data || Object.keys(data).length === 0 ? (
        <EmptyState icon={<DollarSign size={20} />} title={t("settings.noPricing")} hint={t("settings.noPricingHint")} />
      ) : (
        <PricingEditor pricing={data} mutate={mutate} />
      )}
    </Panel>
  );
}

function PricingEditor({ pricing, mutate }: { pricing: Pricing; mutate: () => void }) {
  const t = useT();
  const [draft, setDraft] = useState<Pricing>(() => structuredClone(pricing));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const models = Object.keys(draft).sort();
  const dirty = JSON.stringify(draft) !== JSON.stringify(pricing);

  function setCell(model: string, field: keyof ModelPrice, raw: string) {
    const n = raw === "" ? 0 : Number(raw);
    if (Number.isNaN(n)) return;
    setSaved(false);
    setDraft((prev) => ({ ...prev, [model]: { ...prev[model], [field]: n } }));
  }

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      mutate();
      setSaved(true);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : t("settings.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-fg-dim">Model</th>
              {FIELDS.map((f) => (
                <th key={f.key} className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-fg-dim">
                  {t(f.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {models.map((model) => (
              <tr key={model} className="border-b border-line/60 last:border-0 hover:bg-surface-2/40">
                <td className="px-4 py-2 whitespace-nowrap">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: modelColor(model) }} />
                    <span className="font-medium text-fg">{shortModel(model)}</span>
                  </span>
                </td>
                {FIELDS.map((f) => (
                  <td key={f.key} className="px-4 py-2 text-right">
                    <div className="inline-flex items-center gap-1">
                      <span className="text-fg-dim">$</span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        inputMode="decimal"
                        value={draft[model][f.key]}
                        onChange={(e) => setCell(model, f.key, e.target.value)}
                        className="tnum w-20 rounded border border-line bg-surface-2 px-2 py-1 text-right text-[12px] text-fg outline-none transition-colors focus:border-line-strong focus:ring-1 focus:ring-accent/30"
                      />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <button
          onClick={save}
          disabled={saving || !dirty}
          className="inline-flex items-center gap-1.5 rounded-md bg-accent/15 px-3 py-1.5 text-[12px] font-medium text-accent ring-1 ring-inset ring-accent/30 transition-colors hover:bg-accent/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Save size={14} /> {saving ? t("settings.saving") : t("settings.save")}
        </button>
        {saved && !dirty && (
          <span className="inline-flex items-center gap-1.5 text-[12px] text-ok">
            <Check size={14} /> {t("settings.saved")}
          </span>
        )}
        {dirty && !saving && <span className="text-[11px] text-fg-dim">{t("settings.unsaved")}</span>}
        {saveError && (
          <span className="inline-flex items-center gap-1.5 text-[12px] text-bad">
            <AlertTriangle size={14} /> <span className="tnum">{saveError}</span>
          </span>
        )}
      </div>
    </div>
  );
}

function ConfigPanel() {
  const t = useT();
  const { data, error, isLoading, mutate } = useApi<{ settings: object | null }>("/api/settings");
  const [open, setOpen] = useState(true);

  return (
    <Panel
      title={t("settings.config")}
      subtitle={t("settings.configSub")}
      right={
        data?.settings ? (
          <button
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-1 text-[11px] text-fg-muted transition-colors hover:text-fg"
          >
            <ChevronRight size={12} className={open ? "rotate-90 transition-transform" : "transition-transform"} />
            {open ? t("settings.collapse") : t("settings.expand")}
          </button>
        ) : null
      }
    >
      {isLoading ? (
        <SkeletonPanel height={200} />
      ) : error ? (
        <ErrorState error={error} onRetry={mutate} />
      ) : !data?.settings ? (
        <EmptyState
          icon={<FileJson size={20} />}
          title={t("settings.noConfig")}
          hint={t("settings.noConfigHint")}
        />
      ) : open ? (
        <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap rounded-md border border-line bg-surface-2 p-3 font-mono text-[12px] leading-relaxed text-fg-muted">
          {JSON.stringify(data.settings, null, 2)}
        </pre>
      ) : (
        <p className="text-[12px] text-fg-dim">{t("settings.configHidden")}</p>
      )}
    </Panel>
  );
}
