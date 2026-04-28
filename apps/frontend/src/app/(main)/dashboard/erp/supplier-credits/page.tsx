import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { SupplierCreditsPanel } from "@/app/(main)/dashboard/erp/_components/supplier-credits-panel";

export default function ErpSupplierCreditsPage() {
  return (
    <ErpShell
      title="Crédits fournisseurs"
      description="Crédits fournisseurs non nuls (dettes / avoirs), issus du même modèle comptable que les achats."
    >
      <SupplierCreditsPanel />
    </ErpShell>
  );
}
