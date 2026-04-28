import { Suspense } from "react";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { ChequesPanel } from "@/app/(main)/dashboard/erp/_components/cheques-panel";

export default function ErpChequesPage() {
  return (
    <ErpShell title="Chèques" description="Suivi des chèques reçus / émis (statuts).">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <ChequesPanel />
      </Suspense>
    </ErpShell>
  );
}
