/**
 * Pages gestion autorisées pour le rôle MANAGER (hors caisse `/pos`).
 * Tout autre chemin sous `/dashboard` renvoie vers l’accueil magasin.
 */
const MANAGER_EXACT = new Set<string>(["/dashboard/erp"]);

const MANAGER_PREFIXES = [
  "/dashboard/account",
  "/dashboard/erp/sales",
  "/dashboard/erp/clients",
  "/dashboard/erp/credits",
  "/dashboard/erp/products",
  "/dashboard/erp/stock",
  "/dashboard/erp/purchases",
  "/dashboard/erp/suppliers",
  "/dashboard/erp/reports",
  "/dashboard/erp/documents",
  "/dashboard/erp/factures",
] as const;

export function isManagerDashboardPathAllowed(pathname: string): boolean {
  const path = pathname.split("?")[0] ?? pathname;
  if (MANAGER_EXACT.has(path)) {
    return true;
  }
  return MANAGER_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
