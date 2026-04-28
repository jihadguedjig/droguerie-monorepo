import Link from "next/link";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { DocumentSalesPanel } from "@/app/(main)/dashboard/erp/_components/document-sales-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const links = [
  { title: "Tickets", href: "/dashboard/erp/documents/tickets" },
  { title: "Factures", href: "/dashboard/erp/documents/factures" },
  { title: "Bons de commande", href: "/dashboard/erp/documents/bons-commande" },
  { title: "Bons de livraison", href: "/dashboard/erp/documents/bons-livraison" },
] as const;

export default function ErpDocumentsHubPage() {
  return (
    <ErpShell title="Documents commerciaux" description="Pièces de vente stockées côté serveur après validation.">
      <div className="space-y-6">
        <div className="grid gap-4 @xl/main:grid-cols-2">
          {links.map((l) => (
            <Card key={l.href}>
              <CardHeader>
                <CardTitle className="text-base">{l.title}</CardTitle>
                <CardDescription>Liste filtrée par type de document.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild variant="secondary" size="sm">
                  <Link prefetch={false} href={l.href}>
                    Ouvrir
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
        <DocumentSalesPanel />
      </div>
    </ErpShell>
  );
}
