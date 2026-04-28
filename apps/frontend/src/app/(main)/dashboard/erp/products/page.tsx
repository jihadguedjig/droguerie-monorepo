import { Suspense } from "react";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { ProductsPanel } from "@/app/(main)/dashboard/erp/_components/products-panel";

export default function ErpProductsPage() {
  return (
    <ErpShell
      title="Produits"
      description="Catalogue connecté à l’API Nest (liste authentifiée, création rapide)."
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <ProductsPanel />
      </Suspense>
    </ErpShell>
  );
}
