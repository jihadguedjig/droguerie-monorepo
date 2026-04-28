"use client";

import { ArrowDownAZ, ArrowUpAZ } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";

import type { ErpSortDir } from "@/hooks/use-erp-table-list";

export function SortableTh({
  label,
  sortKey,
  activeKey,
  dir,
  onSort,
  className,
}: {
  readonly label: string;
  readonly sortKey: string;
  readonly activeKey: string;
  readonly dir: ErpSortDir;
  readonly onSort: (key: string) => void;
  readonly className?: string;
}) {
  const active = activeKey === sortKey;
  return (
    <TableHead className={className}>
      <button
        type="button"
        className={cn(
          "inline-flex items-center gap-1 font-medium hover:text-foreground",
          active ? "text-foreground" : "text-muted-foreground",
        )}
        onClick={() => onSort(sortKey)}
      >
        {label}
        {active ? (
          dir === "asc" ? (
            <ArrowUpAZ className="size-3.5 shrink-0 opacity-80" aria-hidden />
          ) : (
            <ArrowDownAZ className="size-3.5 shrink-0 opacity-80" aria-hidden />
          )
        ) : (
          <span className="text-[10px] opacity-50" aria-hidden>
            ↕
          </span>
        )}
      </button>
    </TableHead>
  );
}

export function ErpTablePaginationBar({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
}: {
  readonly page: number;
  readonly totalPages: number;
  readonly total: number;
  readonly pageSize: number;
  readonly onPageChange: (p: number) => void;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-y py-2 text-muted-foreground text-sm">
      <span className="tabular-nums">
        {total === 0 ? "Aucun enregistrement" : `${from}–${to} sur ${total}`}
      </span>
      <div className="flex items-center gap-2">
        <span className="text-xs">
          Page {page} / {totalPages}
        </span>
        <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Précédent
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Suivant
        </Button>
      </div>
    </div>
  );
}
