import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { DocumentSalesPanel } from "@/app/(main)/dashboard/erp/_components/document-sales-panel";

export default function ErpBonsLivraisonPage() {
  return (
    <ErpShell title="Bons de livraison" description="Livraisons clients.">
      <DocumentSalesPanel documentType="DELIVERY_NOTE" />
    </ErpShell>
  );
}
