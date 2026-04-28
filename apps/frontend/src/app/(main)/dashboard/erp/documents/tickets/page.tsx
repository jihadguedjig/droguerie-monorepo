import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { DocumentSalesPanel } from "@/app/(main)/dashboard/erp/_components/document-sales-panel";

export default function ErpTicketsPage() {
  return (
    <ErpShell title="Tickets" description="Ventes type ticket POS.">
      <DocumentSalesPanel documentType="POS_TICKET" />
    </ErpShell>
  );
}
