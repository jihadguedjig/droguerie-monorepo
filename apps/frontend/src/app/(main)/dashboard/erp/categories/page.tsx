import { Suspense } from "react";

import { CategoriesPanel } from "@/app/(main)/dashboard/erp/_components/categories-panel";
import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";

export default function ErpCategoriesPage() {
  return (
    <ErpShell title="Catégories" description="Arborescence des rayons / familles de produits.">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <CategoriesPanel />
      </Suspense>
    </ErpShell>
  );
}
