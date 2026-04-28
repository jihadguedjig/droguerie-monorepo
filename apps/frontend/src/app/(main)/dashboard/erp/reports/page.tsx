import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { ErpOverview } from "@/app/(main)/dashboard/erp/_components/erp-overview";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ErpReportsPage() {
  return (
    <ErpShell title="Rapports" description="Indicateurs simples issus des listes API (base pour des rapports SQL avancés).">
      <div className="space-y-4">
        <ErpOverview />
        <Card>
          <CardHeader>
            <CardTitle className="text-base">À étendre</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm">
            Marges, CA par période, rotation de stock : à brancher sur des agrégations ou vues SQL dédiées côté backend.
          </CardContent>
        </Card>
      </div>
    </ErpShell>
  );
}
