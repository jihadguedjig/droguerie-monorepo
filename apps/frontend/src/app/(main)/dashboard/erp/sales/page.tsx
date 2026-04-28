import Link from "next/link";
import { Suspense } from "react";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { SalesPosPanel } from "@/app/(main)/dashboard/erp/_components/sales-pos-panel";
import { Button } from "@/components/ui/button";

export default function ErpSalesPosPage() {
  return (
    <ErpShell
      title="Historique des ventes"
      description="Tickets et factures déjà enregistrés. Pour une nouvelle vente au comptoir, utilisez la caisse."
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Button asChild size="lg" className="touch-manipulation">
          <Link prefetch={false} href="/pos">
            Aller à la caisse
          </Link>
        </Button>
      </div>
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <SalesPosPanel showQuickSale={false} />
      </Suspense>
    </ErpShell>
  );
}
