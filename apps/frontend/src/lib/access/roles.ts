/** Align with Prisma `SystemRole` (uppercase strings from API). */

import { isManagerDashboardPathAllowed } from "@/lib/access/manager-routes";

export function normalizeRole(role: string | undefined | null): string {
  return (role ?? "").trim().toUpperCase();
}

export function isCashierRole(role: string | undefined | null): boolean {
  return normalizeRole(role) === "CASHIER";
}

export function isManagerRole(role: string | undefined | null): boolean {
  return normalizeRole(role) === "MANAGER";
}

export function isAdminRole(role: string | undefined | null): boolean {
  return normalizeRole(role) === "ADMIN";
}

export function canUseAdminDashboard(role: string | undefined | null): boolean {
  return !isCashierRole(role);
}

/** Accès à une URL sous `/dashboard` (ERP + autres zones dashboard). */
export function canAccessDashboardPath(role: string | undefined | null, pathname: string): boolean {
  if (!pathname.startsWith("/dashboard")) {
    return true;
  }
  if (isCashierRole(role)) {
    return false;
  }
  const path = pathname.split("?")[0] ?? pathname;
  if (path.startsWith("/dashboard/admin")) {
    return isAdminRole(role);
  }
  if (isAdminRole(role)) {
    return true;
  }
  if (isManagerRole(role)) {
    return isManagerDashboardPathAllowed(pathname);
  }
  return isManagerDashboardPathAllowed(pathname);
}

export function roleLabelFr(role: string | undefined | null): string {
  switch (normalizeRole(role)) {
    case "CASHIER":
      return "Caissier";
    case "MANAGER":
      return "Gérant";
    case "ADMIN":
      return "Administrateur";
    default:
      return "Utilisateur";
  }
}

export function canOpenPos(_role: string | undefined | null): boolean {
  return true;
}
