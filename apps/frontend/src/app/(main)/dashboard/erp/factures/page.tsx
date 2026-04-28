import { Suspense } from "react";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { FacturesPanel } from "@/app/(main)/dashboard/erp/_components/factures-panel";

export default function ErpFormalFacturesPage() {
  return (
    <ErpShell
      title="Factures (HT / TVA)"
      description="Constituer une facture depuis une ou plusieurs ventes validées, choisir le client facturé et la date, puis imprimer au format A4 ou A5."
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <FacturesPanel />
      </Suspense>
    </ErpShell>
  );
}
