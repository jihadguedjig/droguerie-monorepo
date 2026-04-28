import { Suspense } from "react";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { PurchasesPanel } from "@/app/(main)/dashboard/erp/_components/purchases-panel";

export default function ErpPurchasesPage() {
  return (
    <ErpShell
      title="Achats"
      description="Création, liste, détail, impression. Confirmation : entrée stock et mise à jour fournisseur."
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <PurchasesPanel />
      </Suspense>
    </ErpShell>
  );
}
