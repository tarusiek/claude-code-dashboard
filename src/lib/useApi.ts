"use client";
import useSWR, { type SWRConfiguration } from "swr";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
};

/** Generic typed SWR hook for the dashboard JSON API. */
export function useApi<T>(url: string | null, opts?: SWRConfiguration) {
  const { data, error, isLoading, mutate } = useSWR<T>(url, fetcher, {
    revalidateOnFocus: false,
    ...opts,
  });
  return { data, error: error as Error | undefined, isLoading, mutate };
}

/** Live-polling variant (default 3s). */
export function useLiveApi<T>(url: string | null, intervalMs = 3000) {
  return useApi<T>(url, { refreshInterval: intervalMs, revalidateOnFocus: true });
}
