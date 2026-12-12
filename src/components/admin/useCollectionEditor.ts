"use client";
import { useToast } from "@once-ui-system/core";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useProtectDraft } from "./ListPager";

export function useCollectionEditor<T extends { id: string }, D extends object>(
  endpoint: string,
  list: string,
  item: string,
  empty: D,
  toDraft: (item: T) => D,
  onDirtyChange?: (dirty: boolean) => void,
  onReplace?: (draft: D) => void,
) {
  const [items, setItems] = useState<T[]>([]);
  const [selected, setSelected] = useState<T | null>(null);
  const [draft, setDraft] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<"save" | "delete" | null>(null);
  const revision = useRef<string | null>(null);
  const { addToast } = useToast();
  const toast = useRef(addToast);
  toast.current = addToast;
  const replace = useRef(onReplace);
  replace.current = onReplace;
  const dirty = JSON.stringify(draft) !== JSON.stringify(selected ? toDraft(selected) : empty);
  useProtectDraft(dirty);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  const replaceDraft = useCallback(
    (row: T | null) => {
      const next = row ? toDraft(row) : empty;
      setDraft(next);
      setSelected(row);
      replace.current?.(next);
    },
    [empty, toDraft],
  );
  const request = useCallback(
    async (method: string, signal?: AbortSignal, body?: unknown, id?: string) => {
      const headers = new Headers({ "Content-Type": "application/json" });
      if (method !== "GET" && revision.current) headers.set("If-Match", `"${revision.current}"`);
      const response = await fetch(endpoint + (id ? `?id=${encodeURIComponent(id)}` : ""), {
        cache: "no-store",
        method,
        signal,
        headers,
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update section.");
      if (!signal?.aborted) revision.current = response.headers.get("X-Revision");
      return data;
    },
    [endpoint],
  );
  const report = useCallback(
    (reason: unknown) =>
      toast.current({
        variant: "danger",
        message: reason instanceof Error ? reason.message : "Could not access this section.",
      }),
    [],
  );
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    request("GET", signal)
      .then((data) => {
        if (signal.aborted) return;
        setItems(data[list]);
        replaceDraft(data[list][0] ?? null);
      })
      .catch((error) => {
        if (!signal.aborted) report(error);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [request, replaceDraft, report, list]);
  const select = (row: T | null) => {
    if (!loading && !busyAction && (!dirty || window.confirm("Discard your unsaved changes?")))
      replaceDraft(row);
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || busyAction || !dirty) return;
    setBusyAction("save");
    try {
      const data = await request(selected ? "PATCH" : "POST", undefined, {
        ...draft,
        id: selected?.id,
      });
      const saved = data[item] as T;
      setItems((current) =>
        selected
          ? current.map((entry) => (entry.id === saved.id ? saved : entry))
          : [...current, saved],
      );
      replaceDraft(saved);
      toast.current({ variant: "success", message: selected ? "Entry saved." : "Entry added." });
    } catch (error) {
      report(error);
    } finally {
      setBusyAction(null);
    }
  };
  const remove = async () => {
    if (
      !selected ||
      loading ||
      busyAction ||
      !window.confirm("Permanently delete the selected entry?")
    )
      return;
    setBusyAction("delete");
    try {
      await request("DELETE", undefined, undefined, selected.id);
      const index = items.findIndex((row) => row.id === selected.id);
      const remaining = items.filter((row) => row.id !== selected.id);
      setItems(remaining);
      replaceDraft(remaining[Math.min(index, remaining.length - 1)] ?? null);
      toast.current({ variant: "success", message: "Entry deleted." });
    } catch (error) {
      report(error);
    } finally {
      setBusyAction(null);
    }
  };
  return {
    items,
    selected,
    selectedId: selected?.id ?? null,
    creating: !selected,
    draft,
    setDraft,
    dirty,
    loading,
    busyAction,
    replaceDraft,
    select,
    startNew: () => select(null),
    save,
    remove,
  };
}
