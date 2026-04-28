"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { toast } from "sonner";

import { ErpPdfDownloadButton } from "@/components/erp/erp-pdf-download-button";
import { ErpPrintIconButton } from "@/components/erp/erp-print-icon-button";
import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { ErpWhatsAppButton } from "@/components/erp/erp-whatsapp-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBootstrapMeta } from "@/hooks/use-bootstrap-meta";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { apiFetchJson } from "@/lib/api";
import { saleDocumentTypeFr } from "@/lib/erp/simple-labels";
import { useUiMessages } from "@/lib/i18n/use-ui-messages";
import { waMsgSaleDetail, whatsAppLink } from "@/lib/whatsapp";
import { useAuthStore } from "@/stores/auth-store";

import { downloadSaleDocumentPdf, printPosTicket80mm, saleTicketPrintPayload, type SalePrintPayload } from "./erp-document-print";

type SaleListRow = {
  id: string;
  status: string;
  documentType: string;
  documentNumber: string | null;
  issuedAt: string;
  grandTotal: { toString: () => string };
  client: { code: string; name: string; phone?: string | null } | null;
};

type SaleDetail = SalePrintPayload & { id: string };

export function DocumentSalesPanel({ documentType }: { readonly documentType?: string }) {
  const token = useAuthStore((s) => s.token);
  const { t } = useUiMessages();
  const { companyId, company, loading: bootLoading, error: bootErr } = useBootstrapMeta();
  const [rows, setRows] = useState<SaleListRow[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDocType, setFilterDocType] = useState(documentType ?? "");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setFilterDocType(documentType ?? "");
  }, [documentType]);

  const title = useMemo(() => {
    switch (documentType) {
      case "POS_TICKET":
        return "Tickets";
      case "INVOICE":
        return "Factures";
      case "CUSTOMER_ORDER":
        return "Bons de commande";
      case "DELIVERY_NOTE":
        return "Bons de livraison";
      default:
        return "Toutes ventes";
    }
  }, [documentType]);

  const load = useCallback(async () => {
    if (!token || !companyId) {
      return;
    }
    try {
      const q = new URLSearchParams();
      q.set("companyId", companyId);
      if (debouncedSearch) {
        q.set("search", debouncedSearch);
      }
      if (filterStatus) {
        q.set("status", filterStatus);
      }
      const doc = filterDocType.trim();
      if (doc) {
        q.set("documentType", doc);
      }
      const data = await apiFetchJson<SaleListRow[]>(`/api/v1/sales?${q.toString()}`, { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Documents", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token, companyId, debouncedSearch, filterStatus, filterDocType]);

  useEffect(() => {
    void load();
  }, [load]);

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
      case "total":
        return Number(s.grandTotal.toString());
      default:
        return "";
    }
  }, []);

  const docList = useErpTableList(rows, getComparable, "date");

  const printRow = async (id: string) => {
    if (!token) {
      return;
    }
    try {
      const row = await apiFetchJson<SaleDetail>(`/api/v1/sales/${id}`, { accessToken: token });
      printPosTicket80mm(saleTicketPrintPayload(row, company));
    } catch (e) {
      toast.error("Impression", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const pdfRow = async (id: string) => {
    if (!token) {
      return;
    }
    try {
      const row = await apiFetchJson<SaleDetail>(`/api/v1/sales/${id}`, { accessToken: token });
      await downloadSaleDocumentPdf(row, id);
    } catch (e) {
      toast.error(t("pdfErrorTitle"), { description: e instanceof Error ? e.message : t("errorGeneric") });
    }
  };

  if (bootErr) {
    return <p className="text-destructive text-sm">{bootErr}</p>;
  }
  if (bootLoading || !companyId) {
    return <p className="text-muted-foreground text-sm">Chargement…</p>;
  }

  const showDocTypeFilter = !documentType;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <CardTitle className="text-base">{title}</CardTitle>
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1">
            <Label className="text-xs">Recherche</Label>
            <Input
              className="h-9 w-48"
              placeholder="N°, client…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Statut</Label>
            <NativeSelect
              className="h-9 w-[140px]"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">Tous</option>
              <option value="VALIDATED">Validé</option>
              <option value="DRAFT">Brouillon</option>
              <option value="CANCELLED">Annulé</option>
            </NativeSelect>
          </div>
          {showDocTypeFilter ? (
            <div className="grid gap-1">
              <Label className="text-xs">Type</Label>
              <NativeSelect
                className="h-9 min-w-[160px]"
                value={filterDocType}
                onChange={(e) => setFilterDocType(e.target.value)}
              >
                <option value="">Tous types</option>
                <option value="POS_TICKET">Ticket</option>
                <option value="INVOICE">Facture</option>
                <option value="CUSTOMER_ORDER">Bon de commande</option>
                <option value="DELIVERY_NOTE">Bon de livraison</option>
              </NativeSelect>
            </div>
          ) : null}
          <Button type="button" variant="secondary" size="sm" className="h-9" onClick={() => void load()}>
            Actualiser
          </Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {docList.showTop ? (
          <ErpTablePaginationBar
            page={docList.page}
            totalPages={docList.totalPages}
            total={docList.total}
            pageSize={docList.pageSize}
            onPageChange={docList.setPage}
          />
        ) : null}
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTh
                label="Statut"
                sortKey="status"
                activeKey={docList.sortKey}
                dir={docList.sortDir}
                onSort={docList.toggleSort}
              />
              <SortableTh
                label="Type"
                sortKey="type"
                activeKey={docList.sortKey}
                dir={docList.sortDir}
                onSort={docList.toggleSort}
              />
              <SortableTh
                label="N°"
                sortKey="doc"
                activeKey={docList.sortKey}
                dir={docList.sortDir}
                onSort={docList.toggleSort}
              />
              <SortableTh
                label="Date"
                sortKey="date"
                activeKey={docList.sortKey}
                dir={docList.sortDir}
                onSort={docList.toggleSort}
              />
              <SortableTh
                label="Client"
                sortKey="client"
                activeKey={docList.sortKey}
                dir={docList.sortDir}
                onSort={docList.toggleSort}
              />
              <SortableTh
                label="Total"
                sortKey="total"
                activeKey={docList.sortKey}
                dir={docList.sortDir}
                onSort={docList.toggleSort}
                className="text-right"
              />
              <TableHead className="w-[140px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docList.pageSlice.map((s) => {
              const rowWaHref = s.client?.phone
                ? whatsAppLink(
                    s.client.phone,
                    waMsgSaleDetail({
                      clientName: s.client.name,
                      docTypeLabel: saleDocumentTypeFr(s.documentType),
                      docNumber: s.documentNumber,
                      dateStr: new Date(s.issuedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
                      totalTtc: `${s.grandTotal.toString()} MAD`,
                    }),
                  )
                : null;
              return (
                <TableRow key={s.id}>
                  <TableCell>{s.status}</TableCell>
                  <TableCell className="font-mono text-xs">{s.documentType}</TableCell>
                  <TableCell>{s.documentNumber ?? "—"}</TableCell>
                  <TableCell className="text-xs">{new Date(s.issuedAt).toLocaleString()}</TableCell>
                  <TableCell>{s.client ? `${s.client.code} — ${s.client.name}` : "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.grandTotal.toString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <ErpPrintIconButton onClick={() => void printRow(s.id)} />
                      <ErpPdfDownloadButton onClick={() => void pdfRow(s.id)} />
                      <ErpWhatsAppButton href={rowWaHref} iconOnly showWhenUnavailable />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {!docList.total ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  Aucun document
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        {docList.showBottom ? (
          <ErpTablePaginationBar
            page={docList.page}
            totalPages={docList.totalPages}
            total={docList.total}
            pageSize={docList.pageSize}
            onPageChange={docList.setPage}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
