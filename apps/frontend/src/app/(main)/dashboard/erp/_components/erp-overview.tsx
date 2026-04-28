"use client";

import { useCallback, useEffect, useState } from "react";

import { toast } from "sonner";

import { ErpPdfDownloadButton } from "@/components/erp/erp-pdf-download-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBootstrapCompanyId } from "@/hooks/use-bootstrap-company";
import { apiFetchJson } from "@/lib/api";
import { useUiMessages } from "@/lib/i18n/use-ui-messages";
import { useAuthStore } from "@/stores/auth-store";

import { downloadErpOverviewReportPdf } from "./erp-document-print";

export function ErpOverview() {
  const token = useAuthStore((s) => s.token);
  const { t } = useUiMessages();
  const { companyId, error: bootErr } = useBootstrapCompanyId();
  const [counts, setCounts] = useState({ products: 0, clients: 0, sales: 0, purchases: 0 });
  const [pdfBusy, setPdfBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token || !companyId) {
      return;
    }
    try {
      const [products, clients, sales, purchases] = await Promise.all([
        apiFetchJson<unknown[]>("/api/v1/products?take=200", { accessToken: token }),
        apiFetchJson<unknown[]>("/api/v1/clients", { accessToken: token }),
        apiFetchJson<unknown[]>(`/api/v1/sales?companyId=${encodeURIComponent(companyId)}`, { accessToken: token }),
        apiFetchJson<unknown[]>(`/api/v1/purchases?companyId=${encodeURIComponent(companyId)}`, {
          accessToken: token,
        }),
      ]);
      setCounts({
        products: products.length,
        clients: clients.length,
        sales: sales.length,
        purchases: purchases.length,
      });
    } catch {
      setCounts({ products: 0, clients: 0, sales: 0, purchases: 0 });
    }
  }, [token, companyId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (bootErr) {
    return <p className="text-destructive text-sm">{bootErr}</p>;
  }

  const tiles = [
    { label: "Produits (liste)", value: counts.products },
    { label: "Clients", value: counts.clients },
    { label: "Ventes (100 dernières)", value: counts.sales },
    { label: "Achats (100 derniers)", value: counts.purchases },
  ];

  const overviewPdfRows = [
    { label: "Produits (liste)", value: String(counts.products) },
    { label: "Clients", value: String(counts.clients) },
    { label: "Ventes (100 dernières)", value: String(counts.sales) },
    { label: "Achats (100 derniers)", value: String(counts.purchases) },
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ErpPdfDownloadButton
          disabled={pdfBusy}
          onClick={() => {
            setPdfBusy(true);
            void downloadErpOverviewReportPdf(overviewPdfRows)
              .catch((e) =>
                toast.error(t("pdfErrorTitle"), { description: e instanceof Error ? e.message : t("errorGeneric") }),
              )
              .finally(() => setPdfBusy(false));
          }}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-medium">{t.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold tabular-nums">{t.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
