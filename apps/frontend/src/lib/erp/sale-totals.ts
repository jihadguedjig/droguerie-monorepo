/** Aligns with Nest `SalesService.recomputeTotals` for simple lines (no rounding drift beyond 2 decimals). */
export function estimateLineGrandTotal(input: {
  quantity: string;
  unitPrice: string;
  discount?: string;
  taxRatePercent: string;
}): string {
  const qty = Number(input.quantity);
  const unit = Number(input.unitPrice);
  const disc = Number(input.discount ?? "0");
  const tr = Number(input.taxRatePercent) / 100;
  if ([qty, unit, disc, tr].some((n) => Number.isNaN(n))) {
    return "0.00";
  }
  const lineSub = qty * unit - disc;
  const lineTax = lineSub * tr;
  const lineTot = lineSub + lineTax;
  return lineTot.toFixed(2);
}
