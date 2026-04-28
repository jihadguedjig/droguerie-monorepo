export const TABLE_PAGE_SIZE_VALUES = [10, 25, 50, 100] as const;
export type TableRowsPerPage = (typeof TABLE_PAGE_SIZE_VALUES)[number];

export const TABLE_PAGINATION_POSITION_VALUES = ["top", "bottom", "both"] as const;
export type TablePaginationPosition = (typeof TABLE_PAGINATION_POSITION_VALUES)[number];

export function parseTableRowsPerPage(raw: string | null | undefined): TableRowsPerPage {
  const n = Number(raw);
  return TABLE_PAGE_SIZE_VALUES.includes(n as TableRowsPerPage) ? (n as TableRowsPerPage) : 25;
}

export function parseTablePaginationPosition(raw: string | null | undefined): TablePaginationPosition {
  if (raw === "top" || raw === "bottom" || raw === "both") {
    return raw;
  }
  return "bottom";
}
