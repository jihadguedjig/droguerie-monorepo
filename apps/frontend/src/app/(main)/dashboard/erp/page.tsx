import Link from "next/link";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { ErpOverview } from "@/app/(main)/dashboard/erp/_components/erp-overview";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const modules = [
  { title: "Caisse (vente)", href: "/pos", hint: "Encaissement au quotidien" },
  { title: "Produits", href: "/dashboard/erp/products", hint: "Prix, codes-barres, fiches articles" },
  { title: "Stock", href: "/dashboard/erp/stock", hint: "Quantités par dépôt" },
  { title: "Clients", href: "/dashboard/erp/clients", hint: "Fiches clients" },
  { title: "Crédit clients", href: "/dashboard/erp/credits", hint: "Encours et règlements" },
  { title: "Fournisseurs", href: "/dashboard/erp/suppliers", hint: "Coordonnées et dettes" },
  { title: "Crédit fournisseurs", href: "/dashboard/erp/supplier-credits", hint: "Dettes / crédits à payer" },
  { title: "Achats", href: "/dashboard/erp/purchases", hint: "Réceptions marchandises" },
  { title: "Ventes (historique)", href: "/dashboard/erp/sales", hint: "Tickets et factures passés" },
  {
    title: "Factures (HT / TVA)",
    href: "/dashboard/erp/factures",
    hint: "Factures légales depuis une ou plusieurs ventes validées, impression A4 / A5",
  },
  { title: "Chèques", href: "/dashboard/erp/cheques", hint: "Chèques reçus et suivis" },
  { title: "Journée & totaux", href: "/dashboard/erp/reports", hint: "Synthèse de l’activité" },
] as const;

export default function ErpOverviewPage() {
  return (
    <ErpShell
      title="Magasin"
      description="Accès rapide aux fonctions de gestion : produits, stock, clients, achats et ventes."
    >
      <div className="space-y-6">
        <ErpOverview />
        <div className="grid gap-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-3">
          {modules.map((m) => (
            <Card key={m.href}>
              <CardHeader>
                <CardTitle className="text-base">{m.title}</CardTitle>
                <CardDescription>{m.hint}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild variant="secondary" size="sm">
                  <Link prefetch={false} href={m.href}>
                    Ouvrir
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </ErpShell>
  );
}
