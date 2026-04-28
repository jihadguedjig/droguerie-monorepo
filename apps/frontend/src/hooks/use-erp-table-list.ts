"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

export type ErpSortDir = "asc" | "desc";

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  const sa = String(a ?? "").toLowerCase();
  const sb = String(b ?? "").toLowerCase();
  if (sa < sb) {
    return -1;
  }
  if (sa > sb) {
    return 1;
  }
  return 0;
}

/**
 * Tri + pagination client pour les listes ERP (préférences globales : lignes / page, barre haut ou bas).
 */
export function useErpTableList<T>(
  items: readonly T[],
  getComparable: (row: T, sortKey: string) => unknown,
  defaultSortKey: string,
) {
  const pageSize = usePreferencesStore((s) => s.tableRowsPerPage);
  const paginationPosition = usePreferencesStore((s) => s.tablePaginationPosition);
  const [sortKey, setSortKey] = useState(defaultSortKey);
  const [sortDir, setSortDir] = useState<ErpSortDir>("asc");
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    const arr = [...items];
    arr.sort((a, b) => {
      const cmp = compareValues(getComparable(a, sortKey), getComparable(b, sortKey));
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [items, sortKey, sortDir, getComparable]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));

  useEffect(() => {
    setPage((p) => Math.min(Math.max(1, p), totalPages));
  }, [totalPages, sorted.length]);

  const pageSlice = useMemo(() => {
    const p = Math.min(Math.max(1, page), totalPages);
    const start = (p - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, page, pageSize, totalPages]);

  const toggleSort = useCallback((key: string) => {
    setSortKey((prevKey) => {
      if (prevKey === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        return prevKey;
      }
      setSortDir("asc");
      return key;
    });
    setPage(1);
  }, []);

  const showTop = paginationPosition === "top" || paginationPosition === "both";
  const showBottom = paginationPosition === "bottom" || paginationPosition === "both";

  return {
    pageSlice,
    toggleSort,
    sortKey,
    sortDir,
    page: Math.min(Math.max(1, page), totalPages),
    setPage,
    totalPages,
    total: sorted.length,
    pageSize,
    showTop,
    showBottom,
  };
}
