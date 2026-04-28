import { Suspense } from "react";

import { AdminRolesPanel } from "@/app/(main)/dashboard/admin/_components/admin-roles-panel";
import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";

export default function AdminRolesPage() {
  return (
    <ErpShell
      title="Rôles & permissions"
      description="Droits par rôle (gérant, caissier). L’administrateur a accès à tout."
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <AdminRolesPanel />
      </Suspense>
    </ErpShell>
  );
}
