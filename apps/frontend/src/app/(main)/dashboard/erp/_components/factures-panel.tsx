"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useSearchParams } from "next/navigation";

import { ChevronDown, EyeIcon, Plus, PrinterIcon } from "lucide-react";
import { toast } from "sonner";

import { ErpPdfDownloadButton } from "@/components/erp/erp-pdf-download-button";
import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { ErpWhatsAppButton } from "@/components/erp/erp-whatsapp-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBootstrapCompanyId } from "@/hooks/use-bootstrap-company";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { apiFetchJson } from "@/lib/api";
import { useUiMessages } from "@/lib/i18n/use-ui-messages";
import { waMsgFormalInvoice, whatsAppLink } from "@/lib/whatsapp";
import { useAuthStore } from "@/stores/auth-store";

import {
  downloadFormalInvoicePdf,
  type FormalInvoicePrintPageSize,
  type FormalInvoicePrintPayload,
  fmtMoney,
  printFormalInvoice,
} from "./erp-document-print";

type ClientRow = { id: string; code: string; name: string };

type SaleItemRow = {
  id: string;
  quantity: unknown;
  unitPrice: unknown;
  discount: unknown;
  taxRate: unknown;
  product: { sku: string; name: string };
};

type AvailableSale = {
  id: string;
  documentNumber: string | null;
  documentType?: string;
  issuedAt: string;
  client: { id: string; code: string; name: string };
  items: SaleItemRow[];
};

type FormalListRow = {
  id: string;
  documentNumber: string | null;
  issuedAt: string;
  status: string;
  subtotalHt: unknown;
  taxTotal: unknown;
  grandTotalTtc: unknown;
  client: { code: string; name: string };
};

type FormalDetail = {
  id: string;
  status: string;
  documentNumber: string | null;
  issuedAt: string;
  notes?: string | null;
  company: FormalInvoicePrintPayload["company"];
  client: FormalInvoicePrintPayload["client"] & { phone?: string | null };
  subtotalHt: unknown;
  taxTotal: unknown;
  grandTotalTtc: unknown;
  lines: Array<{
    id: string;
    sku: string;
    label: string;
    quantity: unknown;
    unitPriceHt: unknown;
    discount: unknown;
    taxRate: unknown;
    lineHt: unknown;
    lineTax: unknown;
    lineTtc: unknown;
  }>;
  sourceSales?: Array<{ sale: { documentNumber: string | null; documentType: string } }>;
};

function localDateTimeInputValue(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function lineParts(it: SaleItemRow) {
  const qty = Number(it.quantity);
  const unit = Number(it.unitPrice);
  const disc = Number(it.discount ?? 0);
  const tr = Number(it.taxRate ?? 0) / 100;
  const lineHt = qty * unit - disc;
  const lineTax = lineHt * tr;
  const lineTtc = lineHt + lineTax;
  return { lineHt, lineTax, lineTtc };
}

export function FacturesPanel() {
  const searchParams = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const { t } = useUiMessages();
  const { companyId, loading: bootLoading, error: bootErr } = useBootstrapCompanyId();

  const [clients, setClients] = useState<ClientRow[]>([]);
  const [clientId, setClientId] = useState("");
  const [issuedAt, setIssuedAt] = useState(() => localDateTimeInputValue());
  const [notes, setNotes] = useState("");

  const [availableSales, setAvailableSales] = useState<AvailableSale[]>([]);
  const [availLoading, setAvailLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [rows, setRows] = useState<FormalListRow[]>([]);
  const [listSearch, setListSearch] = useState("");
  const [debouncedListSearch, setDebouncedListSearch] = useState("");
  const [listClientId, setListClientId] = useState("");

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<FormalDetail | null>(null);
  const [printSize, setPrintSize] = useState<FormalInvoicePrintPageSize>("A4");
  const [pdfBusy, setPdfBusy] = useState(false);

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

  const loadClients = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const data = await apiFetchJson<ClientRow[]>("/api/v1/clients?isActive=true", { accessToken: token });
      setClients(data);
      setClientId((p) => p || data[0]?.id || "");
    } catch (e) {
      toast.error("Clients", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token]);

  const loadAvailable = useCallback(async () => {
    if (!token || !companyId) {
      return;
    }
    setAvailLoading(true);
    try {
      const data = await apiFetchJson<AvailableSale[]>(
        `/api/v1/factures/available-sales?companyId=${encodeURIComponent(companyId)}&take=100`,
        { accessToken: token },
      );
      setAvailableSales(data);
    } catch (e) {
      toast.error("Ventes disponibles", { description: e instanceof Error ? e.message : "Erreur" });
      setAvailableSales([]);
    } finally {
      setAvailLoading(false);
    }
  }, [token, companyId]);

  const loadList = useCallback(async () => {
    if (!token || !companyId) {
      return;
    }
    try {
      const q = new URLSearchParams();
      q.set("companyId", companyId);
      if (debouncedListSearch) {
        q.set("search", debouncedListSearch);
      }
      if (listClientId) {
        q.set("clientId", listClientId);
      }
      const data = await apiFetchJson<FormalListRow[]>(`/api/v1/factures?${q.toString()}`, { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Factures", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token, companyId, debouncedListSearch, listClientId]);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const getInvoiceComparable = useCallback((r: FormalListRow, key: string) => {
    switch (key) {
      case "doc":
        return (r.documentNumber ?? "").toLowerCase();
      case "date":
        return new Date(r.issuedAt).getTime();
      case "client":
        return `${r.client.code} ${r.client.name}`.toLowerCase();
      case "ht":
        return Number(fmtMoney(r.subtotalHt));
      case "tva":
        return Number(fmtMoney(r.taxTotal));
      case "ttc":
        return Number(fmtMoney(r.grandTotalTtc));
      default:
        return "";
    }
  }, []);

  const invList = useErpTableList(rows, getInvoiceComparable, "date");

  const itemLookup = useMemo(() => {
    const m = new Map<string, { saleId: string; saleClientId: string; item: SaleItemRow }>();
    for (const s of availableSales) {
      for (const it of s.items) {
        m.set(it.id, { saleId: s.id, saleClientId: s.client.id, item: it });
      }
    }
    return m;
  }, [availableSales]);

  const preview = useMemo(() => {
    let sub = 0;
    let tax = 0;
    for (const id of selectedIds) {
      const row = itemLookup.get(id);
      if (!row) {
        continue;
      }
      const { lineHt, lineTax } = lineParts(row.item);
      sub += lineHt;
      tax += lineTax;
    }
    return { subtotalHt: sub, taxTotal: tax, grandTtc: sub + tax };
  }, [selectedIds, itemLookup]);

  const openForm = () => {
    setIssuedAt(localDateTimeInputValue());
    setNotes("");
    setSelectedIds(new Set());
    setClientId(clients[0]?.id ?? "");
    setFormOpen(true);
    void loadAvailable();
  };

  const setLineSelected = (saleItemId: string, saleClientId: string, on: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (on) {
        next.add(saleItemId);
        setClientId((c) => c || saleClientId);
      } else {
        next.delete(saleItemId);
      }
      return next;
    });
  };

  const submitFormal = async () => {
    if (!token || !companyId || !clientId) {
      toast.error("Client et société requis");
      return;
    }
    if (selectedIds.size === 0) {
      toast.error("Sélectionnez au moins une ligne de vente");
      return;
    }
    const lines = [...selectedIds].map((saleItemId) => {
      const r = itemLookup.get(saleItemId);
      if (!r) {
        throw new Error("Ligne invalide");
      }
      return { saleId: r.saleId, saleItemId };
    });
    setSubmitting(true);
    try {
      let issuedIso: string | undefined;
      if (issuedAt) {
        const d = new Date(issuedAt);
        if (!Number.isNaN(d.getTime())) {
          issuedIso = d.toISOString();
        }
      }
      await apiFetchJson("/api/v1/factures", {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          companyId,
          clientId,
          issuedAt: issuedIso,
          notes: notes.trim() || null,
          lines,
        }),
      });
      toast.success("Facture enregistrée");
      setFormOpen(false);
      void loadList();
      void loadAvailable();
    } catch (e) {
      toast.error("Création facture", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setSubmitting(false);
    }
  };

  const toPrintPayload = (row: FormalDetail): FormalInvoicePrintPayload =>
    ({
      documentNumber: row.documentNumber,
      issuedAt: row.issuedAt,
      company: row.company,
      client: row.client,
      lines: row.lines.map((ln) => ({
        sku: ln.sku,
        label: ln.label,
        quantity: ln.quantity,
        unitPriceHt: ln.unitPriceHt,
        discount: ln.discount,
        taxRate: ln.taxRate,
        lineHt: ln.lineHt,
        lineTax: ln.lineTax,
        lineTtc: ln.lineTtc,
      })),
      subtotalHt: row.subtotalHt,
      taxTotal: row.taxTotal,
      grandTotalTtc: row.grandTotalTtc,
      notes: row.notes,
      sourceSales: row.sourceSales,
    }) as FormalInvoicePrintPayload;

  const openDetail = async (id: string) => {
    if (!token) {
      return;
    }
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const row = await apiFetchJson<FormalDetail>(`/api/v1/factures/${id}`, { accessToken: token });
      setDetail(row);
    } catch (e) {
      toast.error("Détail facture", { description: e instanceof Error ? e.message : "Erreur" });
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const printDetail = () => {
    if (!detail) {
      return;
    }
    printFormalInvoice(toPrintPayload(detail), { pageSize: printSize });
  };

  const detailInvoiceWaHref = useMemo(() => {
    if (!detail?.client?.phone) {
      return null;
    }
    const dateStr = new Date(detail.issuedAt).toLocaleDateString("fr-FR");
    return whatsAppLink(
      detail.client.phone,
      waMsgFormalInvoice({
        clientName: detail.client.name,
        invoiceNumber: detail.documentNumber,
        dateStr,
        totalTtc: `${fmtMoney(detail.grandTotalTtc)} MAD`,
      }),
    );
  }, [detail]);

  const pdfDetail = async () => {
    if (!detail) {
      return;
    }
    setPdfBusy(true);
    try {
      await downloadFormalInvoicePdf(toPrintPayload(detail), { pageSize: printSize });
    } catch (e) {
      toast.error(t("pdfErrorTitle"), { description: e instanceof Error ? e.message : t("errorGeneric") });
    } finally {
      setPdfBusy(false);
    }
  };

  if (bootErr) {
    return <p className="text-destructive text-sm">{bootErr}</p>;
  }
  if (bootLoading) {
    return <p className="text-muted-foreground text-sm">Chargement société…</p>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">Liste des factures</CardTitle>
          <Button type="button" size="sm" onClick={openForm}>
            <Plus className="size-4" />
            Nouvelle facture
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="min-w-[200px] flex-1 space-y-1">
              <Label htmlFor="fi-search">Recherche</Label>
              <Input
                id="fi-search"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="N° facture, client…"
              />
            </div>
            <div className="w-full min-w-[180px] max-w-xs space-y-1">
              <Label htmlFor="fi-filter-client">Client</Label>
              <NativeSelect
                id="fi-filter-client"
                value={listClientId}
                onChange={(e) => setListClientId(e.target.value)}
              >
                <option value="">Tous</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div className="overflow-x-auto rounded-md border">
            {invList.showTop ? (
              <ErpTablePaginationBar
                page={invList.page}
                totalPages={invList.totalPages}
                total={invList.total}
                pageSize={invList.pageSize}
                onPageChange={invList.setPage}
              />
            ) : null}
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableTh
                    label="N°"
                    sortKey="doc"
                    activeKey={invList.sortKey}
                    dir={invList.sortDir}
                    onSort={invList.toggleSort}
                  />
                  <SortableTh
                    label="Date"
                    sortKey="date"
                    activeKey={invList.sortKey}
                    dir={invList.sortDir}
                    onSort={invList.toggleSort}
                  />
                  <SortableTh
                    label="Client"
                    sortKey="client"
                    activeKey={invList.sortKey}
                    dir={invList.sortDir}
                    onSort={invList.toggleSort}
                  />
                  <SortableTh
                    label="HT"
                    sortKey="ht"
                    activeKey={invList.sortKey}
                    dir={invList.sortDir}
                    onSort={invList.toggleSort}
                    className="text-right"
                  />
                  <SortableTh
                    label="TVA"
                    sortKey="tva"
                    activeKey={invList.sortKey}
                    dir={invList.sortDir}
                    onSort={invList.toggleSort}
                    className="text-right"
                  />
                  <SortableTh
                    label="TTC"
                    sortKey="ttc"
                    activeKey={invList.sortKey}
                    dir={invList.sortDir}
                    onSort={invList.toggleSort}
                    className="text-right"
                  />
                  <TableHead className="w-[100px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {!invList.total ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-muted-foreground text-center text-sm">
                      Aucune facture
                    </TableCell>
                  </TableRow>
                ) : (
                  invList.pageSlice.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.documentNumber ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {new Date(r.issuedAt).toLocaleString("fr-FR")}
                      </TableCell>
                      <TableCell>
                        {r.client.code} — {r.client.name}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{fmtMoney(r.subtotalHt)}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmtMoney(r.taxTotal)}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">{fmtMoney(r.grandTotalTtc)}</TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => void openDetail(r.id)}
                          title="Détail"
                        >
                          <EyeIcon className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            {invList.showBottom ? (
              <ErpTablePaginationBar
                page={invList.page}
                totalPages={invList.totalPages}
                total={invList.total}
                pageSize={invList.pageSize}
                onPageChange={invList.setPage}
              />
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[min(90vh,920px)] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Nouvelle facture</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="fi-client">Client facturé</Label>
              <NativeSelect id="fi-client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </NativeSelect>
              <p className="text-muted-foreground text-xs">
                Vous pouvez choisir un client différent de celui des tickets sources.
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="fi-issued">Date de facturation</Label>
              <Input
                id="fi-issued"
                type="datetime-local"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="fi-notes">Notes (optionnel)</Label>
              <Input
                id="fi-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mention libre…"
              />
            </div>
          </div>
          <div className="rounded-md border bg-muted/30 p-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <span>
                Lignes sélectionnées : <strong>{selectedIds.size}</strong>
              </span>
              <span className="tabular-nums">
                HT {preview.subtotalHt.toFixed(2)} · TVA {preview.taxTotal.toFixed(2)} · TTC{" "}
                <strong>{preview.grandTtc.toFixed(2)}</strong>
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Ventes validées — lignes disponibles</Label>
            {availLoading ? (
              <p className="text-muted-foreground text-sm">Chargement…</p>
            ) : availableSales.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Aucune ligne restante à facturer (ou aucune vente validée).
              </p>
            ) : (
              <div className="space-y-2">
                {availableSales.map((sale) => (
                  <Collapsible key={sale.id} defaultOpen>
                    <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 text-left text-sm font-medium hover:bg-muted/60">
                      <span>
                        {sale.documentNumber ?? sale.id.slice(0, 8)} · {new Date(sale.issuedAt).toLocaleString("fr-FR")}{" "}
                        · {sale.client.code}
                      </span>
                      <ChevronDown className="size-4 shrink-0 opacity-60" />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pt-2">
                      <div className="overflow-x-auto rounded-md border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-10" />
                              <TableHead>Article</TableHead>
                              <TableHead className="text-right">Qté</TableHead>
                              <TableHead className="text-right">HT</TableHead>
                              <TableHead className="text-right">TVA</TableHead>
                              <TableHead className="text-right">TTC</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {sale.items.map((it) => {
                              const { lineHt, lineTax, lineTtc } = lineParts(it);
                              const checked = selectedIds.has(it.id);
                              return (
                                <TableRow key={it.id}>
                                  <TableCell>
                                    <Checkbox
                                      checked={checked}
                                      onCheckedChange={(v) => setLineSelected(it.id, sale.client.id, v === true)}
                                      aria-label={`Sélection ${it.product.name}`}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <div className="font-medium">{it.product.name}</div>
                                    <div className="text-muted-foreground text-xs">{it.product.sku}</div>
                                  </TableCell>
                                  <TableCell className="text-right tabular-nums">{fmtMoney(it.quantity)}</TableCell>
                                  <TableCell className="text-right tabular-nums">{lineHt.toFixed(2)}</TableCell>
                                  <TableCell className="text-right tabular-nums">{lineTax.toFixed(2)}</TableCell>
                                  <TableCell className="text-right tabular-nums">{lineTtc.toFixed(2)}</TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void submitFormal()} disabled={submitting}>
              {submitting ? "Enregistrement…" : "Enregistrer la facture"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[min(90vh,880px)] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.documentNumber ? `Facture ${detail.documentNumber}` : "Détail facture"}</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <p className="text-muted-foreground text-sm">Chargement…</p>
          ) : !detail ? (
            <p className="text-muted-foreground text-sm">—</p>
          ) : (
            <div className="space-y-4 text-sm">
              <p className="text-muted-foreground">
                {new Date(detail.issuedAt).toLocaleString("fr-FR")} · {detail.client.code} — {detail.client.name}
              </p>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Article</TableHead>
                      <TableHead className="text-right">HT</TableHead>
                      <TableHead className="text-right">TVA</TableHead>
                      <TableHead className="text-right">TTC</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.lines.map((ln) => (
                      <TableRow key={ln.id}>
                        <TableCell>
                          <div>{ln.label}</div>
                          <div className="text-muted-foreground text-xs">{ln.sku}</div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{fmtMoney(ln.lineHt)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtMoney(ln.lineTax)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtMoney(ln.lineTtc)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-1">
                  <Label htmlFor="fi-print-size">Format d&apos;impression</Label>
                  <NativeSelect
                    id="fi-print-size"
                    value={printSize}
                    onChange={(e) => setPrintSize(e.target.value as FormalInvoicePrintPageSize)}
                  >
                    <option value="A4">A4</option>
                    <option value="A5">A5</option>
                  </NativeSelect>
                </div>
                <div className="text-right tabular-nums">
                  <div>Total HT {fmtMoney(detail.subtotalHt)}</div>
                  <div>Total TVA {fmtMoney(detail.taxTotal)}</div>
                  <div className="text-base font-semibold">Total TTC {fmtMoney(detail.grandTotalTtc)}</div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setDetailOpen(false)}>
              Fermer
            </Button>
            <Button type="button" variant="secondary" onClick={printDetail} disabled={!detail}>
              <PrinterIcon className="size-4" />
              Imprimer
            </Button>
            <ErpPdfDownloadButton disabled={!detail || pdfBusy} onClick={() => void pdfDetail()} />
            <ErpWhatsAppButton href={detailInvoiceWaHref} showWhenUnavailable />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
