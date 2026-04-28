"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useSearchParams } from "next/navigation";

import { Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";

import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { ErpViewIconButton } from "@/components/erp/erp-view-icon-button";
import { ErpWhatsAppButton } from "@/components/erp/erp-whatsapp-button";
import { ImageUploadDropzone } from "@/components/erp/image-upload-dropzone";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { apiFetchJson, resolveMediaUrl } from "@/lib/api";
import {
  CLIENT_PAYMENT_MODE_LABEL_FR,
  CLIENT_RECORD_PAYMENT_METHODS,
  clientPaymentMethodNeedsAttachment,
  clientPaymentProofHintFr,
} from "@/lib/erp/client-payments";
import { waMsgClientAccountSummary, waMsgClientHello, waMsgClientPaymentReminder, whatsAppLink } from "@/lib/whatsapp";
import { useAuthStore } from "@/stores/auth-store";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

const CLIENT_TYPES = [
  { value: "COMPTOIR", label: "Comptoir" },
  { value: "REGULIER", label: "Régulier" },
  { value: "CREDIT", label: "Crédit" },
  { value: "SOCIETE", label: "Société / Professionnel" },
] as const;

const TYPE_LABELS: Record<string, string> = {
  COMPTOIR: "Comptoir",
  REGULIER: "Régulier",
  CREDIT: "Crédit",
  SOCIETE: "Société / Professionnel",
  PARTICULIER: "Régulier",
  PROFESSIONNEL: "Société / Professionnel",
  AUTRE: "Autre",
};

type ClientRow = {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  clientType: string | null;
  ice: string | null;
  balance: { toString: () => string };
  creditLimit: { toString: () => string };
  isActive: boolean;
};

type SaleMini = {
  id: string;
  issuedAt: string;
  grandTotal: { toString: () => string };
  status: string;
  documentNumber: string | null;
  documentType: string;
};

type ClientDetail = ClientRow & {
  payments?: Array<{
    id: string;
    amount: { toString: () => string };
    method: string;
    paidAt: string;
    proofImageUrl?: string | null;
  }>;
  sales?: SaleMini[];
};

function typeLabel(raw: string | null | undefined): string {
  if (!raw) {
    return "—";
  }
  return TYPE_LABELS[raw] ?? raw;
}

function saleStatusFr(s: string): string {
  if (s === "VALIDATED") {
    return "Validée";
  }
  if (s === "DRAFT") {
    return "Brouillon";
  }
  if (s === "CANCELLED") {
    return "Annulée";
  }
  return s;
}

function saleDocFr(t: string): string {
  if (t === "POS_TICKET") {
    return "Ticket";
  }
  if (t === "INVOICE") {
    return "Facture";
  }
  if (t === "CUSTOMER_ORDER") {
    return "Commande";
  }
  if (t === "DELIVERY_NOTE") {
    return "Bon de livraison";
  }
  return t;
}

export function ClientsPanel() {
  const searchParams = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [clientType, setClientType] = useState("");
  const [creditLimit, setCreditLimit] = useState("0");

  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState("ventes");

  const [payOpen, setPayOpen] = useState(false);
  const [payClientId, setPayClientId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<string>("CASH");
  const [payProofUrl, setPayProofUrl] = useState<string | null>(null);
  const requirePaymentProof = usePreferencesStore((s) => s.requireClientPaymentProof === "1");

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 320);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q) {
      setSearch(q);
    }
  }, [searchParams]);

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (debouncedSearch) {
        q.set("search", debouncedSearch);
      }
      if (typeFilter) {
        q.set("clientType", typeFilter);
      }
      q.set("isActive", "true");
      const data = await apiFetchJson<ClientRow[]>(`/api/v1/clients?${q.toString()}`, { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Clients", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setLoading(false);
    }
  }, [token, debouncedSearch, typeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setCode("");
    setName("");
    setPhone("");
    setAddress("");
    setClientType("");
    setCreditLimit("0");
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (c: ClientRow) => {
    setEditingId(c.id);
    setCode(c.code);
    setName(c.name);
    setPhone(c.phone ?? "");
    setAddress(c.address ?? "");
    setClientType(c.clientType ?? "");
    setCreditLimit(c.creditLimit.toString());
    setFormOpen(true);
  };

  const saveClient = async () => {
    if (!token) {
      return;
    }
    const limitForType = clientType === "CREDIT" || clientType === "SOCIETE";
    try {
      if (editingId) {
        const patch: Record<string, unknown> = {
          name: name.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
          clientType: clientType.trim() || null,
        };
        if (limitForType) {
          patch.creditLimit = creditLimit.trim() || "0";
        }
        await apiFetchJson(`/api/v1/clients/${editingId}`, {
          method: "PATCH",
          accessToken: token,
          body: JSON.stringify(patch),
        });
        toast.success("Client enregistré");
      } else {
        await apiFetchJson("/api/v1/clients", {
          method: "POST",
          accessToken: token,
          body: JSON.stringify({
            code: code.trim(),
            name: name.trim(),
            phone: phone.trim() || null,
            address: address.trim() || null,
            clientType: clientType.trim() || null,
            creditLimit: limitForType ? creditLimit.trim() || "0" : "0",
          }),
        });
        toast.success("Client ajouté");
      }
      setFormOpen(false);
      resetForm();
      void load();
    } catch (e) {
      toast.error("Enregistrement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const openDetail = async (id: string) => {
    if (!token) {
      return;
    }
    try {
      const d = await apiFetchJson<ClientDetail>(`/api/v1/clients/${id}`, { accessToken: token });
      setDetail(d);
      setDetailTab("ventes");
      setDetailOpen(true);
    } catch (e) {
      toast.error("Fiche client", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const openPayment = (id: string) => {
    setPayClientId(id);
    setPayAmount("");
    setPayMethod("CASH");
    setPayProofUrl(null);
    setPayOpen(true);
  };

  const submitPayment = async () => {
    if (!token || !payClientId) {
      return;
    }
    const needsAttachment = clientPaymentMethodNeedsAttachment(payMethod);
    if (needsAttachment && requirePaymentProof && !payProofUrl) {
      toast.error("Pièce jointe requise", {
        description:
          "Ajoutez une photo du justificatif, ou désactivez l’exigence dans les paramètres (icône engrenage).",
      });
      return;
    }
    try {
      await apiFetchJson(`/api/v1/clients/${payClientId}/payments`, {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          amount: payAmount.trim(),
          method: payMethod,
          ...(needsAttachment && payProofUrl ? { proofImageUrl: payProofUrl } : {}),
        }),
      });
      toast.success("Paiement enregistré");
      setPayOpen(false);
      setPayProofUrl(null);
      void load();
      if (detail?.id === payClientId) {
        void openDetail(payClientId);
      }
    } catch (e) {
      toast.error("Paiement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const confirmDelete = async () => {
    if (!token || !deleteId) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/clients/${deleteId}`, { method: "DELETE", accessToken: token });
      toast.success("Client retiré de la liste");
      setDeleteId(null);
      void load();
    } catch (e) {
      toast.error("Suppression", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const getComparable = useCallback((c: ClientRow, key: string) => {
    switch (key) {
      case "name":
        return c.name.toLowerCase();
      case "phone":
        return (c.phone ?? "").toLowerCase();
      case "type":
        return typeLabel(c.clientType).toLowerCase();
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(rows, getComparable, "name");

  const pageIds = list.pageSlice.map((c) => c.id);
  const selectedOnPage = pageIds.filter((id) => selectedIds.has(id)).length;
  const headerCheckboxState: boolean | "indeterminate" =
    pageIds.length === 0
      ? false
      : selectedOnPage === pageIds.length
        ? true
        : selectedOnPage > 0
          ? "indeterminate"
          : false;

  const toggleSelectId = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const toggleSelectPage = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        for (const id of pageIds) {
          next.add(id);
        }
      } else {
        for (const id of pageIds) {
          next.delete(id);
        }
      }
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const bulkDeleteSelected = async () => {
    if (!token || selectedIds.size === 0) {
      return;
    }
    const ids = [...selectedIds];
    let ok = 0;
    for (const id of ids) {
      try {
        await apiFetchJson(`/api/v1/clients/${id}`, { method: "DELETE", accessToken: token });
        ok += 1;
      } catch {
        /* continue */
      }
    }
    if (ok === ids.length) {
      toast.success(`${ok} client(s) retiré(s)`);
    } else {
      toast.warning("Suppression partielle", { description: `${ok} / ${ids.length} réussis.` });
    }
    setBulkDeleteOpen(false);
    clearSelection();
    void load();
  };

  const detailWaHref = useMemo(() => {
    if (!detail?.phone) {
      return null;
    }
    return whatsAppLink(
      detail.phone,
      waMsgClientAccountSummary(detail.name, detail.code, `${detail.balance.toString()} MAD`),
    );
  }, [detail]);

  const payClientWaHref = useMemo(() => {
    if (!payOpen || !payClientId) {
      return null;
    }
    const c = rows.find((r) => r.id === payClientId);
    if (!c?.phone) {
      return null;
    }
    const owes = Number(c.balance.toString()) > 0;
    return whatsAppLink(
      c.phone,
      owes ? waMsgClientPaymentReminder(c.name, `${c.balance.toString()} MAD`) : waMsgClientHello(c.name),
    );
  }, [payOpen, payClientId, rows]);

  const showCreditLimit = clientType === "CREDIT" || clientType === "SOCIETE";

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <CardTitle className="text-base">Clients</CardTitle>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label className="text-xs">Nom ou téléphone</Label>
            <Input
              className="h-9 w-[220px]"
              placeholder="Rechercher…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Type</Label>
            <NativeSelect className="h-9 w-[200px]" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">Tous</option>
              {CLIENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-9"
            onClick={() => void load()}
            disabled={loading}
          >
            Actualiser
          </Button>
          <Button type="button" size="sm" className="h-9 gap-1" onClick={openCreate}>
            <Plus className="size-4" />
            Nouveau client
          </Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {selectedIds.size > 0 ? (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <span className="text-muted-foreground">{selectedIds.size} sélectionné(s)</span>
            <Button type="button" variant="outline" size="sm" className="h-8" onClick={clearSelection}>
              Effacer
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="h-8"
              onClick={() => setBulkDeleteOpen(true)}
            >
              Supprimer la sélection
            </Button>
          </div>
        ) : null}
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
              <TableHead className="w-10 px-2">
                <Checkbox
                  aria-label="Sélectionner la page"
                  checked={headerCheckboxState}
                  onCheckedChange={(v) => toggleSelectPage(v === true)}
                />
              </TableHead>
              <SortableTh
                label="Nom"
                sortKey="name"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
              />
              <SortableTh
                label="Téléphone"
                sortKey="phone"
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
              <TableHead className="w-[280px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.pageSlice.map((c) => {
              const owes = Number(c.balance.toString()) > 0;
              const waHref = whatsAppLink(
                c.phone,
                owes ? waMsgClientPaymentReminder(c.name, `${c.balance.toString()} MAD`) : waMsgClientHello(c.name),
              );
              return (
                <TableRow key={c.id}>
                  <TableCell className="px-2">
                    <Checkbox
                      aria-label={`Sélectionner ${c.code}`}
                      checked={selectedIds.has(c.id)}
                      onCheckedChange={(v) => toggleSelectId(c.id, v === true)}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-muted-foreground font-mono text-xs">{c.code}</div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{c.phone ?? "—"}</TableCell>
                  <TableCell className="text-sm">{typeLabel(c.clientType)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap justify-end gap-1">
                      <ErpViewIconButton onClick={() => void openDetail(c.id)} />
                      <ErpWhatsAppButton href={waHref} iconOnly showWhenUnavailable />
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="outline"
                        title="Modifier"
                        onClick={() => openEdit(c)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="outline"
                        title="Paiement"
                        onClick={() => openPayment(c.id)}
                      >
                        <Wallet className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="destructive"
                        title="Retirer de la liste"
                        onClick={() => setDeleteId(c.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {!list.total && !loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  Aucun client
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

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifier le client" : "Nouveau client"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1">
              <Label htmlFor="cl-code">Code *</Label>
              <Input
                id="cl-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={!!editingId}
                placeholder="Ex. CLI-001"
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="cl-name">Nom *</Label>
              <Input id="cl-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom affiché" />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="cl-phone">Téléphone</Label>
              <Input
                id="cl-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Pour appel ou WhatsApp"
              />
            </div>
            <div className="grid gap-1">
              <Label>Type</Label>
              <NativeSelect value={clientType} onChange={(e) => setClientType(e.target.value)}>
                <option value="">—</option>
                {CLIENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {showCreditLimit ? (
              <div className="grid gap-1">
                <Label htmlFor="cl-limit">Plafond (MAD)</Label>
                <Input
                  id="cl-limit"
                  className="tabular-nums"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  placeholder="0"
                />
              </div>
            ) : null}
            <div className="grid gap-1">
              <Label htmlFor="cl-addr">Adresse</Label>
              <Input
                id="cl-addr"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Facultatif"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void saveClient()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b px-6 py-4 text-left">
            <DialogTitle className="text-lg">{detail?.name ?? "Client"}</DialogTitle>
          </DialogHeader>
          {detail ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-4">
              <div className="mb-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="mb-2 font-medium">Infos client</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Code</span>
                    <div className="font-mono text-xs">{detail.code}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Téléphone</span>
                    <div>{detail.phone ?? "—"}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Type</span>
                    <div>{typeLabel(detail.clientType)}</div>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground">Adresse</span>
                    <div>{detail.address ?? "—"}</div>
                  </div>
                </div>
              </div>

              <Tabs value={detailTab} onValueChange={setDetailTab} className="flex min-h-0 flex-1 flex-col gap-3">
                <TabsList className="w-full shrink-0 justify-start sm:w-auto">
                  <TabsTrigger value="ventes">Ventes</TabsTrigger>
                  <TabsTrigger value="paiements">Paiements</TabsTrigger>
                  <TabsTrigger value="solde">Crédit</TabsTrigger>
                </TabsList>
                <TabsContent value="ventes" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detail.sales?.length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Document</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead>État</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.sales.map((s) => (
                          <TableRow key={s.id}>
                            <TableCell className="whitespace-nowrap text-muted-foreground text-xs">
                              {new Date(s.issuedAt).toLocaleString("fr-FR", {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </TableCell>
                            <TableCell className="text-sm">
                              <div>{saleDocFr(s.documentType)}</div>
                              <div className="text-muted-foreground text-xs">{s.documentNumber ?? "—"}</div>
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              {s.grandTotal.toString()} MAD
                            </TableCell>
                            <TableCell className="text-sm">{saleStatusFr(s.status)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucune vente enregistrée pour ce client.</p>
                  )}
                </TabsContent>
                <TabsContent value="paiements" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detail.payments?.length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Montant</TableHead>
                          <TableHead>Mode</TableHead>
                          <TableHead className="w-16">Photo</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.payments.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell className="whitespace-nowrap text-muted-foreground text-xs">
                              {new Date(p.paidAt).toLocaleString("fr-FR", {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              {p.amount.toString()} MAD
                            </TableCell>
                            <TableCell className="text-sm">
                              {CLIENT_PAYMENT_MODE_LABEL_FR[p.method] ?? p.method}
                            </TableCell>
                            <TableCell>
                              {p.proofImageUrl ? (
                                <a
                                  href={resolveMediaUrl(p.proofImageUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex"
                                  title="Ouvrir le justificatif"
                                >
                                  <img
                                    src={resolveMediaUrl(p.proofImageUrl)}
                                    alt=""
                                    className="h-9 w-9 rounded border object-cover"
                                  />
                                </a>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucun paiement enregistré.</p>
                  )}
                </TabsContent>
                <TabsContent value="solde" className="mt-0">
                  <div className="space-y-3 rounded-lg border p-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Crédit restant sur le compte</p>
                      <p className="text-2xl font-semibold tabular-nums">{detail.balance.toString()} MAD</p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        Un chiffre positif = le client doit encore ce montant.
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Maximum autorisé à crédit</p>
                      <p className="text-lg tabular-nums">{detail.creditLimit.toString()} MAD</p>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          ) : null}
          <DialogFooter className="flex flex-wrap gap-2 border-t px-6 py-3 sm:justify-end">
            <ErpWhatsAppButton href={detailWaHref} showWhenUnavailable />
            <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={payOpen}
        onOpenChange={(o) => {
          setPayOpen(o);
          if (!o) {
            setPayProofUrl(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recevoir un paiement</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1">
              <Label>Montant (MAD)</Label>
              <Input
                className="tabular-nums"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="grid gap-1">
              <Label>Mode</Label>
              <NativeSelect
                value={payMethod}
                onChange={(e) => {
                  const v = e.target.value;
                  setPayMethod(v);
                  if (v === "CASH") {
                    setPayProofUrl(null);
                  }
                }}
              >
                {CLIENT_RECORD_PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {CLIENT_PAYMENT_MODE_LABEL_FR[m] ?? m}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {clientPaymentMethodNeedsAttachment(payMethod) ? (
              <div className="grid gap-1">
                <Label>
                  Pièce jointe (justificatif)
                  {requirePaymentProof ? (
                    <span className="text-destructive ml-0.5" aria-hidden>
                      *
                    </span>
                  ) : null}
                </Label>
                <p className="text-muted-foreground text-xs leading-snug">
                  {clientPaymentProofHintFr(payMethod)}
                  {" · "}
                  {requirePaymentProof ? "Obligatoire (réglage en-tête)." : "Facultatif."}
                </p>
                <ImageUploadDropzone
                  label=""
                  scope="payment-proofs"
                  value={payProofUrl}
                  onChange={setPayProofUrl}
                  accessToken={token}
                />
              </div>
            ) : null}
          </div>
          <DialogFooter className="flex flex-wrap gap-2 sm:justify-end">
            <ErpWhatsAppButton href={payClientWaHref} showWhenUnavailable />
            <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void submitPayment()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer {selectedIds.size} client(s) ?</AlertDialogTitle>
            <AlertDialogDescription>Ces fiches seront supprimées de la liste active.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void bulkDeleteSelected()}>Confirmer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer ce client ?</AlertDialogTitle>
            <AlertDialogDescription>
              Il ne sera plus visible dans la liste. Vous pourrez le réactiver plus tard si besoin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Confirmer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
