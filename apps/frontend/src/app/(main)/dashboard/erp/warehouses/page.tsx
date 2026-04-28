import { Suspense } from "react";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { WarehousesPanel } from "@/app/(main)/dashboard/erp/_components/warehouses-panel";

export default function ErpWarehousesPage() {
  return (
    <ErpShell title="Entrepôts" description="Lieux de stockage (codes, libellés, défaut).">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <WarehousesPanel />
      </Suspense>
    </ErpShell>
  );
}
