"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useSearchParams } from "next/navigation";

import { PrinterIcon } from "lucide-react";
import { toast } from "sonner";

import { ErpPrintIconButton } from "@/components/erp/erp-print-icon-button";
import { ErpSearchableSelect } from "@/components/erp/erp-searchable-select";
import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { ErpViewIconButton } from "@/components/erp/erp-view-icon-button";
import { ErpWhatsAppButton } from "@/components/erp/erp-whatsapp-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBootstrapMeta } from "@/hooks/use-bootstrap-meta";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { apiFetchJson } from "@/lib/api";
import { estimateLineGrandTotal } from "@/lib/erp/sale-totals";
import { documentStatusFr, paymentModeLabelFr, saleDocumentTypeFr } from "@/lib/erp/simple-labels";
import { useUiMessages } from "@/lib/i18n/use-ui-messages";
import { waMsgSaleDetail, whatsAppLink } from "@/lib/whatsapp";
import { useAuthStore } from "@/stores/auth-store";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { printPosTicket80mm, saleTicketPrintPayload, type SalePrintPayload } from "./erp-document-print";
import type { ErpProductHit } from "./erp-product-autocomplete";
import { ErpProductAutocomplete } from "./erp-product-autocomplete";

type ClientRow = { id: string; code: string; name: string };
type WarehouseRow = { id: string; code: string; name: string; isDefault?: boolean };

type SaleListRow = {
  id: string;
  status: string;
  documentType: string;
  documentNumber: string | null;
  issuedAt: string;
  grandTotal: { toString: () => string };
  client: { code: string; name: string; phone?: string | null } | null;
  warehouse: { code: string; name: string };
};

type SaleDetail = Omit<SalePrintPayload, "client" | "payments"> & {
  id: string;
  notes?: string | null;
  client:
    | (NonNullable<SalePrintPayload["client"]> & {
        phone?: string | null;
        email?: string | null;
        address?: string | null;
        ice?: string | null;
      })
    | null;
  payments?: Array<{
    id?: string;
    method: string;
    amount: SalePrintPayload["items"][number]["lineTotal"];
    reference?: string | null;
  }>;
};

export function SalesPosPanel({ showQuickSale = true }: { readonly showQuickSale?: boolean }) {
  const searchParams = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const { t } = useUiMessages();
  const { companyId, company, loading: bootLoading, error: bootErr } = useBootstrapMeta();
  const isMultiWarehouses = usePreferencesStore((s) => s.isMultiWarehouses === "1");

  const [clients, setClients] = useState<ClientRow[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [clientId, setClientId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [docType, setDocType] = useState("POS_TICKET");

  const [product, setProduct] = useState<ErpProductHit | null>(null);
  const [qty, setQty] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");

  const [sales, setSales] = useState<SaleListRow[]>([]);
  const [listSearch, setListSearch] = useState("");
  const [debouncedListSearch, setDebouncedListSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [lastDraftId, setLastDraftId] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<SaleDetail | null>(null);
  const [detailTab, setDetailTab] = useState("client");

  const grand = useMemo(() => {
    if (!product || !unitPrice) {
      return "0.00";
    }
    return estimateLineGrandTotal({
      quantity: qty,
      unitPrice,
      discount: "0",
      taxRatePercent: product.taxRate.toString(),
    });
  }, [product, qty, unitPrice]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedListSearch(listSearch.trim()), 320);
    return () => clearTimeout(t);
  }, [listSearch]);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q) {
      setListSearch(q);
    }
  }, [searchParams]);

  const loadRefs = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const [cl, wh] = await Promise.all([
        apiFetchJson<ClientRow[]>("/api/v1/clients", { accessToken: token }),
        apiFetchJson<WarehouseRow[]>("/api/v1/warehouses", { accessToken: token }),
      ]);
      setClients(cl);
      setWarehouses(wh);
      setClientId((prev) => {
        if (prev) {
          return prev;
        }
        const comptant = cl.find((c) => c.code === "COMPTANT");
        return (comptant ?? cl[0])?.id ?? "";
      });
      setWarehouseId((prev) => {
        if (prev) {
          return prev;
        }
        const def = wh.find((w) => w.code === "MAIN");
        return (def ?? wh[0])?.id ?? "";
      });
    } catch (e) {
      toast.error("Références vente", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token]);

  const loadSales = useCallback(async () => {
    if (!token || !companyId) {
      return;
    }
    try {
      const q = new URLSearchParams();
      q.set("companyId", companyId);
      if (debouncedListSearch) {
        q.set("search", debouncedListSearch);
      }
      if (filterStatus) {
        q.set("status", filterStatus);
      }
      const data = await apiFetchJson<SaleListRow[]>(`/api/v1/sales?${q.toString()}`, { accessToken: token });
      setSales(data);
    } catch (e) {
      toast.error("Ventes", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token, companyId, debouncedListSearch, filterStatus]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    if (isMultiWarehouses || !warehouses.length) {
      return;
    }
    const id = warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id;
    if (id) {
      setWarehouseId(id);
    }
  }, [isMultiWarehouses, warehouses]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  const clientOptions = clients.map((c) => ({
    value: c.id,
    label: `${c.code} — ${c.name}`,
    keywords: [c.code, c.name],
  }));
  const warehouseOptions = warehouses.map((w) => ({
    value: w.id,
    label: `${w.code} — ${w.name}`,
    keywords: [w.code, w.name],
  }));

  useEffect(() => {
    if (product) {
      setUnitPrice(product.defaultSalePrice.toString());
    }
  }, [product]);

  const openDetail = async (id: string) => {
    if (!token) {
      return;
    }
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const row = await apiFetchJson<SaleDetail>(`/api/v1/sales/${id}`, { accessToken: token });
      setDetail(row);
      setDetailTab("client");
    } catch (e) {
      toast.error("Détail vente", { description: e instanceof Error ? e.message : "Erreur" });
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const printFromDetail = (row: SaleDetail) => {
    printPosTicket80mm(saleTicketPrintPayload(row as SalePrintPayload, company));
  };

  const printRow = async (id: string) => {
    if (!token) {
      return;
    }
    try {
      const row = await apiFetchJson<SaleDetail>(`/api/v1/sales/${id}`, { accessToken: token });
      printPosTicket80mm(saleTicketPrintPayload(row as SalePrintPayload, company));
    } catch (e) {
      toast.error("Impression", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const getComparable = useCallback((s: SaleListRow, key: string) => {
    switch (key) {
      case "status":
        return s.status.toLowerCase();
      case "type":
        return s.documentType.toLowerCase();
      case "doc":
        return (s.documentNumber ?? "").toLowerCase();
      case "date":
        return new Date(s.issuedAt).getTime();
      case "client":
        return (s.client ? `${s.client.code} ${s.client.name}` : "").toLowerCase();
      case "warehouse":
        return s.warehouse.code.toLowerCase();
      case "total":
        return Number(s.grandTotal.toString());
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(sales, getComparable, "date");

  const saleDetailWaHref = useMemo(() => {
    if (!detail?.client?.phone) {
      return null;
    }
    return whatsAppLink(
      detail.client.phone,
      waMsgSaleDetail({
        clientName: detail.client.name,
        docTypeLabel: saleDocumentTypeFr(detail.documentType),
        docNumber: detail.documentNumber,
        dateStr: new Date(detail.issuedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
        totalTtc: `${detail.grandTotal.toString()} MAD`,
      }),
    );
  }, [detail]);

  const createDraft = async () => {
    if (!token || !companyId || !warehouseId || !product) {
      toast.error("Formulaire incomplet");
      return;
    }
    try {
      const body = {
        companyId,
        warehouseId,
        clientId: clientId || null,
        documentType: docType,
        items: [
          {
            productId: product.id,
            quantity: qty,
            unitPrice,
            discount: "0",
            taxRate: product.taxRate.toString(),
          },
        ],
        payments: [{ method: "CASH", amount: grand }],
      };
      const sale = await apiFetchJson<{ id: string }>("/api/v1/sales", {
        method: "POST",
        accessToken: token,
        body: JSON.stringify(body),
      });
      setLastDraftId(sale.id);
      toast.success("Brouillon créé", { description: sale.id });
      void loadSales();
    } catch (e) {
      toast.error("Création vente", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const validateDraft = async (id: string) => {
    if (!token || !companyId) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/sales/${id}/validate`, {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({ companyId }),
      });
      toast.success("Vente validée");
      setLastDraftId(null);
      void loadSales();
      if (detail?.id === id) {
        void openDetail(id);
      }
    } catch (e) {
      toast.error("Validation", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  if (bootErr) {
    return <p className="text-destructive text-sm">{bootErr}</p>;
  }
  if (bootLoading || !companyId) {
    return <p className="text-muted-foreground text-sm">Chargement société…</p>;
  }

  return (
    <div className="space-y-4">
      {showQuickSale ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Nouvelle vente (une ligne)</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <ErpSearchableSelect
                label="Client"
                options={clientOptions}
                value={clientId || null}
                onChange={(v) => setClientId(v ?? "")}
                placeholder="Choisir un client"
              />
              {isMultiWarehouses ? (
                <ErpSearchableSelect
                  label="Entrepôt"
                  options={warehouseOptions}
                  value={warehouseId || null}
                  onChange={(v) => setWarehouseId(v ?? "")}
                  placeholder="Choisir un entrepôt"
                />
              ) : null}
              <Label>Type de document</Label>
              <NativeSelect value={docType} onChange={(e) => setDocType(e.target.value)}>
                <option value="POS_TICKET">Ticket POS</option>
                <option value="INVOICE">Facture</option>
                <option value="CUSTOMER_ORDER">Bon de commande</option>
                <option value="DELIVERY_NOTE">Bon de livraison</option>
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <ErpProductAutocomplete value={product} onChange={setProduct} />
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1">
                  <Label>Quantité</Label>
                  <Input value={qty} onChange={(e) => setQty(e.target.value)} />
                </div>
                <div className="grid gap-1">
                  <Label>Prix unitaire HT</Label>
                  <Input value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
                </div>
              </div>
              <p className="text-muted-foreground text-sm">
                Total TTC estimé: <span className="text-foreground font-medium">{grand} MAD</span> (espèces)
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="button" onClick={() => void createDraft()}>
                  Créer brouillon
                </Button>
                {lastDraftId ? (
                  <Button type="button" variant="default" onClick={() => void validateDraft(lastDraftId)}>
                    Valider dernier brouillon
                  </Button>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <CardTitle className="text-base">Historique des ventes</CardTitle>
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1">
              <Label className="text-xs">Recherche</Label>
              <Input
                className="h-9 w-44"
                placeholder="N°, client…"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Statut</Label>
              <NativeSelect
                className="h-9 w-[130px]"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="">Tous</option>
                <option value="VALIDATED">Validé</option>
                <option value="DRAFT">Brouillon</option>
                <option value="CANCELLED">Annulé</option>
              </NativeSelect>
            </div>
            <Button type="button" variant="secondary" size="sm" className="h-9" onClick={() => void loadSales()}>
              Rafraîchir
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {list.showTop ? (
            <ErpTablePaginationBar
              page={list.page}
              totalPages={list.totalPages}
              total={list.total}
              pageSize={list.pageSize}
              onPageChange={list.setPage}
            />
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTh
                  label="Statut"
                  sortKey="status"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                />
                <SortableTh
                  label="Type"
                  sortKey="type"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                />
                <SortableTh
                  label="N°"
                  sortKey="doc"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                />
                <SortableTh
                  label="Date"
                  sortKey="date"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                />
                <SortableTh
                  label="Client"
                  sortKey="client"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                />
                {isMultiWarehouses ? (
                  <SortableTh
                    label="Dépôt"
                    sortKey="warehouse"
                    activeKey={list.sortKey}
                    dir={list.sortDir}
                    onSort={list.toggleSort}
                  />
                ) : null}
                <SortableTh
                  label="Total"
                  sortKey="total"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                  className="text-right"
                />
                <TableHead className="w-[140px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.pageSlice.map((s) => {
                const rowWaHref = s.client?.phone
                  ? whatsAppLink(
                      s.client.phone,
                      waMsgSaleDetail({
                        clientName: s.client.name,
                        docTypeLabel: saleDocumentTypeFr(s.documentType),
                        docNumber: s.documentNumber,
                        dateStr: new Date(s.issuedAt).toLocaleString("fr-FR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        }),
                        totalTtc: `${s.grandTotal.toString()} MAD`,
                      }),
                    )
                  : null;
                return (
                  <TableRow key={s.id}>
                    <TableCell>{documentStatusFr(s.status)}</TableCell>
                    <TableCell className="font-mono text-xs">{saleDocumentTypeFr(s.documentType)}</TableCell>
                    <TableCell>{s.documentNumber ?? "—"}</TableCell>
                    <TableCell className="text-xs">{new Date(s.issuedAt).toLocaleString()}</TableCell>
                    <TableCell>{s.client ? `${s.client.code}` : "—"}</TableCell>
                    {isMultiWarehouses ? <TableCell>{s.warehouse.code}</TableCell> : null}
                    <TableCell className="text-right">{s.grandTotal.toString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <ErpViewIconButton onClick={() => void openDetail(s.id)} />
                        <ErpPrintIconButton onClick={() => void printRow(s.id)} />
                        <ErpWhatsAppButton href={rowWaHref} iconOnly showWhenUnavailable />
                        {s.status === "DRAFT" ? (
                          <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => void validateDraft(s.id)}>
                            Valider
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!list.total ? (
                <TableRow>
                  <TableCell colSpan={isMultiWarehouses ? 8 : 7} className="text-muted-foreground text-center">
                    Aucune vente
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
          {list.showBottom ? (
            <ErpTablePaginationBar
              page={list.page}
              totalPages={list.totalPages}
              total={list.total}
              pageSize={list.pageSize}
              onPageChange={list.setPage}
            />
          ) : null}
        </CardContent>
      </Card>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="flex max-h-[92vh] w-[min(96vw,72rem)] max-w-[min(96vw,72rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,72rem)]">
          <DialogHeader className="border-b px-6 py-4 text-left">
            <DialogTitle className="text-lg">
              Vente {detail?.documentNumber ? `N° ${detail.documentNumber}` : ""}
            </DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="px-6 py-4">
              <p className="text-muted-foreground text-sm">Chargement…</p>
            </div>
          ) : !detail ? (
            <div className="px-6 py-4">
              <p className="text-muted-foreground text-sm">—</p>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-4">
              <p className="text-muted-foreground mb-3 text-sm">
                {documentStatusFr(detail.status)} · {saleDocumentTypeFr(detail.documentType)} ·{" "}
                {new Date(detail.issuedAt).toLocaleString("fr-FR")}
                {isMultiWarehouses ? ` · Dépôt ${detail.warehouse.code}` : null}
              </p>
              <Tabs value={detailTab} onValueChange={setDetailTab} className="flex min-h-0 flex-1 flex-col gap-3">
                <TabsList className="h-auto w-full shrink-0 flex-wrap justify-start gap-1">
                  <TabsTrigger value="client">Client</TabsTrigger>
                  <TabsTrigger value="produits">Produits</TabsTrigger>
                  <TabsTrigger value="paiements">Paiements</TabsTrigger>
                </TabsList>
                <TabsContent value="client" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detail.client ? (
                    <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                      <p className="font-medium">
                        {detail.client.code} — {detail.client.name}
                      </p>
                      {detail.client.phone ? <p className="mt-1">Tél. : {detail.client.phone}</p> : null}
                      {detail.client.email ? <p className="mt-1">E-mail : {detail.client.email}</p> : null}
                      {detail.client.ice ? <p className="mt-1">ICE : {detail.client.ice}</p> : null}
                      {detail.client.address ? (
                        <p className="text-muted-foreground mt-1">{detail.client.address}</p>
                      ) : null}
                      <p className="mt-3 tabular-nums">
                        <span className="text-muted-foreground">Total TTC</span> : {detail.grandTotal.toString()} MAD
                      </p>
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucun client (comptant / anonyme).</p>
                  )}
                </TabsContent>
                <TabsContent value="produits" className="mt-0 min-h-0 flex-1 overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>SKU</TableHead>
                        <TableHead>Article</TableHead>
                        <TableHead className="text-right">Qté</TableHead>
                        <TableHead className="text-right">PU HT</TableHead>
                        <TableHead className="text-right">Ligne TTC</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.items.map((it) => (
                        <TableRow key={(it as { id?: string }).id ?? `${it.product.sku}-${it.lineTotal.toString()}`}>
                          <TableCell className="font-mono text-xs">{it.product.sku}</TableCell>
                          <TableCell>{it.product.name}</TableCell>
                          <TableCell className="text-right tabular-nums">{it.quantity.toString()}</TableCell>
                          <TableCell className="text-right tabular-nums">{it.unitPrice.toString()}</TableCell>
                          <TableCell className="text-right tabular-nums">{it.lineTotal.toString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>
                <TabsContent value="paiements" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detail.payments?.length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Mode</TableHead>
                          <TableHead>Réf.</TableHead>
                          <TableHead className="text-right">Montant</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.payments.map((p, idx) => (
                          <TableRow key={p.id ?? `pay-${idx}`}>
                            <TableCell>{paymentModeLabelFr(p.method)}</TableCell>
                            <TableCell className="text-muted-foreground text-xs">{p.reference ?? "—"}</TableCell>
                            <TableCell className="text-right tabular-nums">{p.amount.toString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucun paiement enregistré sur ce document.</p>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          )}
          <DialogFooter className="border-t px-6 py-4 sm:justify-end">
            {detail ? (
              <>
                <Button type="button" variant="secondary" onClick={() => printFromDetail(detail)}>
                  <PrinterIcon className="size-4" />
                  Imprimer
                </Button>
                <ErpWhatsAppButton href={saleDetailWaHref} showWhenUnavailable />
              </>
            ) : null}
            <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
