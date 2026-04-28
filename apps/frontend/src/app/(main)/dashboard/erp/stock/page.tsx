import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { StockPanel } from "@/app/(main)/dashboard/erp/_components/stock-panel";

export default function ErpStockPage() {
  return (
    <ErpShell title="Stock" description="Niveaux par entrepôt et ajustements manuels (mouvements tracés côté serveur).">
      <StockPanel />
    </ErpShell>
  );
}
