import { Suspense } from "react";

import { ClientsPanel } from "@/app/(main)/dashboard/erp/_components/clients-panel";
import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";

export default function ErpClientsPage() {
  return (
    <ErpShell title="Clients" description="CRM — fiches clients et crédits (lecture API temps réel).">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Chargement…</p>}>
        <ClientsPanel />
      </Suspense>
    </ErpShell>
  );
}
