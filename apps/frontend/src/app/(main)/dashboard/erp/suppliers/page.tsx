import { Suspense } from "react";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { SuppliersPanel } from "@/app/(main)/dashboard/erp/_components/suppliers-panel";

export default function ErpSuppliersPage() {
  return (
    <ErpShell title="Fournisseurs" description="Fiches fournisseurs et crédit comptable.">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <SuppliersPanel />
      </Suspense>
    </ErpShell>
  );
}
