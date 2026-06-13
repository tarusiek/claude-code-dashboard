import type { TranscriptUsage, TokenTotals } from "./types";

/** USD per 1M tokens. cacheWrite ≈ input×1.25 (5-min TTL), cacheRead ≈ input×0.1. */
export interface ModelPrice {
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
}

function derive(input: number, output: number): ModelPrice {
  return { input, output, cacheWrite: +(input * 1.25).toFixed(4), cacheRead: +(input * 0.1).toFixed(4) };
}

// Authoritative per-MTok rates for this environment's models (claude-api skill).
export const DEFAULT_PRICING: Record<string, ModelPrice> = {
  "claude-fable-5": derive(10, 50),
  "claude-mythos-5": derive(10, 50),
  "claude-opus-4-8": derive(5, 25),
  "claude-opus-4-7": derive(5, 25),
  "claude-opus-4-6": derive(5, 25),
  "claude-opus-4-5": derive(5, 25),
  "claude-sonnet-4-6": derive(3, 15),
  "claude-sonnet-4-5": derive(3, 15),
  "claude-haiku-4-5": derive(1, 5),
};

const UNKNOWN_PRICE: ModelPrice = derive(5, 25); // conservative Opus-tier default

/** Match a (possibly date-suffixed) model id to a pricing entry. */
export function priceFor(model: string, pricing: Record<string, ModelPrice> = DEFAULT_PRICING): ModelPrice {
  if (pricing[model]) return pricing[model];
  // strip date suffix: claude-haiku-4-5-20251001 -> claude-haiku-4-5
  const stripped = model.replace(/-\d{8}$/, "");
  if (pricing[stripped]) return pricing[stripped];
  // family prefix fallback
  const key = Object.keys(pricing).find((k) => model.startsWith(k) || stripped.startsWith(k));
  return key ? pricing[key] : UNKNOWN_PRICE;
}

/** Cost (USD) for a usage breakdown under a model. */
export function costForUsage(
  u: { input: number; output: number; cacheRead: number; cacheCreation: number },
  model: string,
  pricing?: Record<string, ModelPrice>,
): number {
  const p = priceFor(model, pricing);
  return (
    (u.input * p.input +
      u.output * p.output +
      u.cacheRead * p.cacheRead +
      u.cacheCreation * p.cacheWrite) /
    1_000_000
  );
}

/** Blended USD per single token for a model, derived from its lifetime usage mix. */
export function blendedRatePerToken(
  usage: { inputTokens: number; outputTokens: number; cacheReadInputTokens: number; cacheCreationInputTokens: number },
  model: string,
  pricing?: Record<string, ModelPrice>,
): number {
  const total =
    usage.inputTokens + usage.outputTokens + usage.cacheReadInputTokens + usage.cacheCreationInputTokens;
  if (total <= 0) return 0;
  const cost = costForUsage(
    {
      input: usage.inputTokens,
      output: usage.outputTokens,
      cacheRead: usage.cacheReadInputTokens,
      cacheCreation: usage.cacheCreationInputTokens,
    },
    model,
    pricing,
  );
  return cost / total;
}

/** Convert a raw transcript usage block into normalized token totals (+cost). */
export function totalsFromTranscriptUsage(
  u: TranscriptUsage,
  model: string,
  pricing?: Record<string, ModelPrice>,
): TokenTotals {
  const input = u.input_tokens || 0;
  const output = u.output_tokens || 0;
  const cacheRead = u.cache_read_input_tokens || 0;
  const cacheCreation = u.cache_creation_input_tokens || 0;
  return {
    input,
    output,
    cacheRead,
    cacheCreation,
    total: input + output + cacheRead + cacheCreation,
    costUSD: costForUsage({ input, output, cacheRead, cacheCreation }, model, pricing),
  };
}
