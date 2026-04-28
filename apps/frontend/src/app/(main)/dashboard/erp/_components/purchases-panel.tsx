"use client";

import { useCallback, useEffect, useState } from "react";

import { useSearchParams } from "next/navigation";

import { Plus, PrinterIcon } from "lucide-react";
import { toast } from "sonner";

import { ErpPdfDownloadButton } from "@/components/erp/erp-pdf-download-button";
import { ErpPrintIconButton } from "@/components/erp/erp-print-icon-button";
import { ErpSearchableSelect } from "@/components/erp/erp-searchable-select";
import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { ErpViewIconButton } from "@/components/erp/erp-view-icon-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBootstrapCompanyId } from "@/hooks/use-bootstrap-company";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { apiFetchJson } from "@/lib/api";
import { documentStatusFr, supplierLedgerTypeFr } from "@/lib/erp/simple-labels";
import { useUiMessages } from "@/lib/i18n/use-ui-messages";
import { useAuthStore } from "@/stores/auth-store";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { downloadPurchaseDocumentPdf, type PurchasePrintPayload, printPurchaseDocument } from "./erp-document-print";
import type { ErpProductHit } from "./erp-product-autocomplete";
import { ErpProductAutocomplete } from "./erp-product-autocomplete";

type SupplierRow = { id: string; code: string; name: string };
type WarehouseRow = { id: string; code: string; name: string; isDefault?: boolean };

type PurchaseRow = {
  id: string;
  status: string;
  documentNumber: string | null;
  orderedAt: string;
  grandTotal: { toString: () => string };
  supplier: { code: string; name: string };
  warehouse: { code: string; name: string };
};

type SupplierMovementRow = {
  id: string;
  type: string;
  amount: { toString: () => string };
  occurredAt: string;
  memo: string | null;
};

type PurchaseDetail = PurchasePrintPayload & {
  id: string;
  notes?: string | null;
  amountPaid: { toString: () => string };
  supplier?: { code: string; name: string; phone?: string | null; address?: string | null };
  supplierMovements?: SupplierMovementRow[];
};

export function PurchasesPanel() {
  const searchParams = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const { t } = useUiMessages();
  const { companyId, loading: bootLoading, error: bootErr } = useBootstrapCompanyId();
  const isMultiWarehouses = usePreferencesStore((s) => s.isMultiWarehouses === "1");

  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");

  const [product, setProduct] = useState<ErpProductHit | null>(null);
  const [qty, setQty] = useState("10");
  const [unitCost, setUnitCost] = useState("8");
  const [tax, setTax] = useState("20");
  const [amountPaid, setAmountPaid] = useState("0");

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [rows, setRows] = useState<PurchaseRow[]>([]);
  const [listSearch, setListSearch] = useState("");
  const [debouncedListSearch, setDebouncedListSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterSupplierId, setFilterSupplierId] = useState("");

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<PurchaseDetail | null>(null);
  const [detailTab, setDetailTab] = useState("fournisseur");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedListSearch(listSearch.trim()), 350);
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
      const [su, wh] = await Promise.all([
        apiFetchJson<SupplierRow[]>("/api/v1/suppliers?isActive=true", { accessToken: token }),
        apiFetchJson<WarehouseRow[]>("/api/v1/warehouses", { accessToken: token }),
      ]);
      setSuppliers(su);
      setWarehouses(wh);
      setSupplierId((p) => p || su.find((s) => s.code === "SUP-01")?.id || su[0]?.id || "");
      setWarehouseId((p) => p || wh.find((w) => w.code === "MAIN")?.id || wh[0]?.id || "");
    } catch (e) {
      toast.error("Achats — références", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token]);

  const loadPurchases = useCallback(async () => {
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
      if (filterSupplierId) {
        q.set("supplierId", filterSupplierId);
      }
      const data = await apiFetchJson<PurchaseRow[]>(`/api/v1/purchases?${q.toString()}`, { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Achats", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token, companyId, debouncedListSearch, filterStatus, filterSupplierId]);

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
    void loadPurchases();
  }, [loadPurchases]);

  const supplierOptions = suppliers.map((s) => ({
    value: s.id,
    label: `${s.code} — ${s.name}`,
    keywords: [s.code, s.name],
  }));
  const warehouseOptions = warehouses.map((w) => ({
    value: w.id,
    label: `${w.code} — ${w.name}`,
    keywords: [w.code, w.name],
  }));

  const getComparable = useCallback((r: PurchaseRow, key: string) => {
    switch (key) {
      case "status":
        return r.status.toLowerCase();
      case "doc":
        return (r.documentNumber ?? "").toLowerCase();
      case "date":
        return new Date(r.orderedAt).getTime();
      case "supplier":
        return `${r.supplier.code} ${r.supplier.name}`.toLowerCase();
      case "warehouse":
        return r.warehouse.code.toLowerCase();
      case "total":
        return Number(r.grandTotal.toString());
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(rows, getComparable, "date");

  const openForm = () => {
    setProduct(null);
    setQty("10");
    setUnitCost("8");
    setTax("20");
    setAmountPaid("0");
    setFormOpen(true);
  };

  const submitPurchase = async () => {
    if (!token || !companyId || !supplierId || !warehouseId || !product) {
      toast.error("Formulaire incomplet");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetchJson("/api/v1/purchases", {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          validateNow: true,
          companyId,
          supplierId,
          warehouseId,
          amountPaid,
          items: [{ productId: product.id, quantity: qty, unitCost, taxRate: tax }],
        }),
      });
      toast.success("Achat enregistré", { description: "Stock mis à jour et dette fournisseur ajustée." });
      setFormOpen(false);
      void loadPurchases();
    } catch (e) {
      toast.error("Enregistrement achat", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = async (id: string) => {
    if (!token) {
      return;
    }
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const row = await apiFetchJson<PurchaseDetail>(`/api/v1/purchases/${id}`, { accessToken: token });
      setDetail(row);
      setDetailTab("fournisseur");
    } catch (e) {
      toast.error("Détail achat", { description: e instanceof Error ? e.message : "Erreur" });
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const printFromDetail = (row: PurchaseDetail) => {
    printPurchaseDocument(row as PurchasePrintPayload);
  };

  const printRow = async (id: string) => {
    if (!token) {
      return;
    }
    try {
      const row = await apiFetchJson<PurchaseDetail>(`/api/v1/purchases/${id}`, { accessToken: token });
      printPurchaseDocument(row as PurchasePrintPayload);
    } catch (e) {
      toast.error("Impression", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const pdfRow = async (id: string) => {
    if (!token) {
      return;
    }
    try {
      const row = await apiFetchJson<PurchaseDetail>(`/api/v1/purchases/${id}`, { accessToken: token });
      await downloadPurchaseDocumentPdf(row as PurchasePrintPayload, id);
    } catch (e) {
      toast.error(t("pdfErrorTitle"), { description: e instanceof Error ? e.message : t("errorGeneric") });
    }
  };

  if (bootErr) {
    return <p className="text-destructive text-sm">{bootErr}</p>;
  }
  if (bootLoading) {
    return <p className="text-muted-foreground text-sm">Chargement société…</p>;
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">Achats</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => void loadPurchases()}>
              Actualiser
            </Button>
            <Button type="button" size="sm" className="gap-1" onClick={openForm}>
              <Plus className="size-4" />
              Nouvel achat
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <div className="grid gap-1">
            <Label className="text-xs">Recherche</Label>
            <Input
              className="h-9 w-[200px]"
              placeholder="N°, fournisseur…"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Statut</Label>
            <NativeSelect
              className="h-9 w-[150px]"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">Tous</option>
              <option value="VALIDATED">Validé</option>
              <option value="DRAFT">Brouillon</option>
            </NativeSelect>
          </div>
          <ErpSearchableSelect
            label="Fournisseur"
            className="min-w-[200px]"
            options={supplierOptions}
            value={filterSupplierId || null}
            onChange={(v) => setFilterSupplierId(v ?? "")}
            placeholder="Tous"
            allowClear
            clearLabel="Tous les fournisseurs"
          />
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[92vh] w-[min(96vw,72rem)] max-w-[min(96vw,72rem)] overflow-y-auto sm:max-w-[min(96vw,72rem)]">
          <DialogHeader>
            <DialogTitle>Nouvel achat</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            L’achat est enregistré et validé tout de suite (pas de brouillon).
          </p>
          <div className="grid gap-3 py-2 md:grid-cols-2">
            <div className="grid gap-2">
              <ErpSearchableSelect
                label="Fournisseur"
                options={supplierOptions}
                value={supplierId || null}
                onChange={(v) => setSupplierId(v ?? "")}
                placeholder="Choisir un fournisseur"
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
              <Label>Montant payé (acompte)</Label>
              <Input value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <ErpProductAutocomplete value={product} onChange={setProduct} />
              <div className="grid grid-cols-3 gap-2">
                <div className="grid gap-1">
                  <Label>Qté</Label>
                  <Input value={qty} onChange={(e) => setQty(e.target.value)} />
                </div>
                <div className="grid gap-1">
                  <Label>Coût unit.</Label>
                  <Input value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
                </div>
                <div className="grid gap-1">
                  <Label>TVA %</Label>
                  <Input value={tax} onChange={(e) => setTax(e.target.value)} />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Annuler
            </Button>
            <Button type="button" disabled={submitting} onClick={() => void submitPurchase()}>
              {submitting ? "Enregistrement…" : "Enregistrer l’achat"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Liste des achats</CardTitle>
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
                  label="N° document"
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
                  label="Fournisseur"
                  sortKey="supplier"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                />
                <SortableTh
                  label="Dépôt"
                  sortKey="warehouse"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                />
                <SortableTh
                  label="Total"
                  sortKey="total"
                  activeKey={list.sortKey}
                  dir={list.sortDir}
                  onSort={list.toggleSort}
                  className="text-right"
                />
                <TableHead className="w-[160px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.pageSlice.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.status}</TableCell>
                  <TableCell>{r.documentNumber ?? "—"}</TableCell>
                  <TableCell className="text-xs">{new Date(r.orderedAt).toLocaleString()}</TableCell>
                  <TableCell>
                    {r.supplier.code} — {r.supplier.name}
                  </TableCell>
                  {isMultiWarehouses ? <TableCell>{r.warehouse.code}</TableCell> : null}
                  <TableCell className="text-right tabular-nums">{r.grandTotal.toString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <ErpViewIconButton onClick={() => void openDetail(r.id)} />
                      <ErpPrintIconButton onClick={() => void printRow(r.id)} />
                      <ErpPdfDownloadButton onClick={() => void pdfRow(r.id)} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!list.total ? (
                <TableRow>
                  <TableCell colSpan={isMultiWarehouses ? 7 : 6} className="text-muted-foreground text-center">
                    Aucun achat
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
            <DialogTitle className="text-lg">Achat {detail?.documentNumber ?? ""}</DialogTitle>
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
                {documentStatusFr(detail.status)} · {new Date(detail.orderedAt).toLocaleString("fr-FR")}
                {isMultiWarehouses ? ` · Dépôt ${detail.warehouse.code}` : null}
              </p>
              <Tabs value={detailTab} onValueChange={setDetailTab} className="flex min-h-0 flex-1 flex-col gap-3">
                <TabsList className="h-auto w-full shrink-0 flex-wrap justify-start gap-1">
                  <TabsTrigger value="fournisseur">Fournisseur</TabsTrigger>
                  <TabsTrigger value="produits">Produits</TabsTrigger>
                  <TabsTrigger value="paiements">Paiements</TabsTrigger>
                </TabsList>
                <TabsContent value="fournisseur" className="mt-0 min-h-0 flex-1 overflow-auto">
                  <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                    <p className="font-medium">
                      {detail.supplier?.code} — {detail.supplier?.name}
                    </p>
                    {detail.supplier?.phone ? <p className="mt-1">Tél. : {detail.supplier.phone}</p> : null}
                    {detail.supplier?.address ? (
                      <p className="text-muted-foreground mt-1">{detail.supplier.address}</p>
                    ) : null}
                    <p className="mt-3 tabular-nums">
                      <span className="text-muted-foreground">Total document</span> : {detail.grandTotal.toString()} MAD
                    </p>
                    <p className="tabular-nums">
                      <span className="text-muted-foreground">Payé sur ce bon</span> :{" "}
                      {detail.amountPaid?.toString?.() ?? "0"} MAD
                    </p>
                  </div>
                </TabsContent>
                <TabsContent value="produits" className="mt-0 min-h-0 flex-1 overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>SKU</TableHead>
                        <TableHead>Article</TableHead>
                        <TableHead className="text-right">Qté</TableHead>
                        <TableHead className="text-right">Ligne</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.items.map((it) => (
                        <TableRow key={(it as { id?: string }).id ?? it.product.sku}>
                          <TableCell className="font-mono text-xs">{it.product.sku}</TableCell>
                          <TableCell className="text-sm">{it.product.name}</TableCell>
                          <TableCell className="text-right tabular-nums">{it.quantity.toString()}</TableCell>
                          <TableCell className="text-right tabular-nums">{it.lineTotal.toString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <p className="mt-2 text-right text-sm font-medium tabular-nums">
                    Total TTC : {detail.grandTotal.toString()} MAD
                  </p>
                </TabsContent>
                <TabsContent value="paiements" className="mt-0 min-h-0 flex-1 overflow-auto">
                  <p className="text-muted-foreground mb-2 text-sm">
                    Acompte enregistré sur ce bon :{" "}
                    <span className="text-foreground font-medium tabular-nums">
                      {detail.amountPaid?.toString?.() ?? "0"} MAD
                    </span>
                  </p>
                  {detail.supplierMovements?.filter((m) => m.type === "PAYMENT").length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead className="text-right">Montant</TableHead>
                          <TableHead>Note</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.supplierMovements
                          .filter((m) => m.type === "PAYMENT")
                          .map((m) => (
                            <TableRow key={m.id}>
                              <TableCell className="whitespace-nowrap text-xs">
                                {new Date(m.occurredAt).toLocaleString("fr-FR", {
                                  dateStyle: "short",
                                  timeStyle: "short",
                                })}
                              </TableCell>
                              <TableCell className="text-sm">{supplierLedgerTypeFr(m.type)}</TableCell>
                              <TableCell className="text-right tabular-nums font-medium">
                                {m.amount.toString()} MAD
                              </TableCell>
                              <TableCell className="text-muted-foreground text-xs">{m.memo ?? "—"}</TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Pas d’autre ligne de paiement sur ce bon.</p>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          )}
          {!detailLoading && detail ? (
            <DialogFooter className="border-t px-6 py-3 gap-2 sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>
                Fermer
              </Button>
              <Button type="button" variant="secondary" onClick={() => printFromDetail(detail)}>
                <PrinterIcon className="size-4" />
                Imprimer
              </Button>
              <ErpPdfDownloadButton
                onClick={() =>
                  void downloadPurchaseDocumentPdf(detail as PurchasePrintPayload, detail.id).catch((e) =>
                    toast.error(t("pdfErrorTitle"), {
                      description: e instanceof Error ? e.message : t("errorGeneric"),
                    }),
                  )
                }
              />
            </DialogFooter>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
