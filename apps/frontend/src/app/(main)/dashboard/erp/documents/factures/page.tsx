import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { DocumentSalesPanel } from "@/app/(main)/dashboard/erp/_components/document-sales-panel";

export default function ErpFacturesPage() {
  return (
    <ErpShell title="Factures" description="Ventes documentées en facture.">
      <DocumentSalesPanel documentType="INVOICE" />
    </ErpShell>
  );
}
