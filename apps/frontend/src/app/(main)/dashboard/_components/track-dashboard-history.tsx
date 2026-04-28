"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const STORAGE_KEY = "dreg_nav_history";

export type NavHistoryEntry = { at: string; path: string };

export function TrackDashboardHistory() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname?.startsWith("/dashboard")) {
      return;
    }
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const prev = (raw ? (JSON.parse(raw) as NavHistoryEntry[]) : []) as NavHistoryEntry[];
      const entry: NavHistoryEntry = { at: new Date().toISOString(), path: pathname };
      const deduped = prev.filter((e) => e.path !== pathname);
      const next = [entry, ...deduped].slice(0, 50);
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, [pathname]);

  return null;
}

export function readNavHistory(): NavHistoryEntry[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as NavHistoryEntry[]) : [];
  } catch {
    return [];
  }
}
