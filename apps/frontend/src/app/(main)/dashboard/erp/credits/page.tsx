import { CreditsPanel } from "@/app/(main)/dashboard/erp/_components/credits-panel";
import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";

export default function ErpCreditsPage() {
  return (
    <ErpShell title="Crédits clients" description="Clients dont le crédit comptable est non nul.">
      <CreditsPanel />
    </ErpShell>
  );
}
