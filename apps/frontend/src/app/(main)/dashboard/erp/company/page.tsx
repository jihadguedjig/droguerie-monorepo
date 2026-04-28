import { Suspense } from "react";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { CompanyPanel } from "@/app/(main)/dashboard/erp/_components/company-panel";

export default function ErpCompanyPage() {
  return (
    <ErpShell
      title="Société"
      description="Nom, ICE, RC, IF, patente, coordonnées et logo — utilisés pour la facturation et l’affichage du magasin."
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <CompanyPanel />
      </Suspense>
    </ErpShell>
  );
}
