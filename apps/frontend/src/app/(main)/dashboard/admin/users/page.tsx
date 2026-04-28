import { Suspense } from "react";

import { AdminUsersPanel } from "@/app/(main)/dashboard/admin/_components/admin-users-panel";
import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";

export default function AdminUsersPage() {
  return (
    <ErpShell title="Utilisateurs" description="Création, rôles et activation des comptes (administrateur uniquement).">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <AdminUsersPanel />
      </Suspense>
    </ErpShell>
  );
}
