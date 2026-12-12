"use client";
import { PAGE_SIZE } from "@/lib/list-page";
import { useCallback, useEffect, useState } from "react";

export function useAdminList<T>(path: string, filters: Record<string, string>) {
  const query = new URLSearchParams(filters).toString();
  const [state, setState] = useState({ query, page: 1 });
  const page = state.query === query ? state.page : 1;
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<(T & { total: number }) | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`${path}?${query}&page=${page}&refresh=${revision}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load entries.");
        if (controller.signal.aborted) return;
        if (!result.total && page > 1) {
          setState({ query, page: 1 });
          return;
        }
        setData(result);
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Could not load entries.");
          setData(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, query, page, revision]);
  const total = data?.total ?? 0;
  const pager = (
    <nav
      aria-label="Result pages"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        paddingBlock: 8,
        flexWrap: "wrap",
      }}
    >
      <button
        type="button"
        disabled={loading || page === 1}
        onClick={() => setState({ query, page: page - 1 })}
      >
        Previous
      </button>
      <span>
        {total} results · {page} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}
      </span>
      <button
        type="button"
        disabled={loading || page * PAGE_SIZE >= total}
        onClick={() => setState({ query, page: page + 1 })}
      >
        Next
      </button>
    </nav>
  );
  return { loading, error, data, refresh, pager, total };
}
export function useProtectDraft(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const prevent = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty]);
}
