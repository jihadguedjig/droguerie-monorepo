import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { DocumentSalesPanel } from "@/app/(main)/dashboard/erp/_components/document-sales-panel";

export default function ErpBonsCommandePage() {
  return (
    <ErpShell title="Bons de commande" description="Commandes clients.">
      <DocumentSalesPanel documentType="CUSTOMER_ORDER" />
    </ErpShell>
  );
}
