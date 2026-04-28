"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useSearchParams } from "next/navigation";

import { Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";

import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { ErpViewIconButton } from "@/components/erp/erp-view-icon-button";
import { ErpWhatsAppButton } from "@/components/erp/erp-whatsapp-button";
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
import { apiFetchJson } from "@/lib/api";
import { documentStatusFr, paymentModeLabelFr } from "@/lib/erp/simple-labels";
import { waMsgSupplierBalance, waMsgSupplierHello, whatsAppLink } from "@/lib/whatsapp";
import { useAuthStore } from "@/stores/auth-store";

type SupplierRow = {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  ice: string | null;
  balance: { toString: () => string };
  isActive: boolean;
};

type SupplierPurchaseRow = {
  id: string;
  orderedAt: string;
  documentNumber: string | null;
  status: string;
  grandTotal: { toString: () => string };
  warehouse: { code: string; name: string };
};

type SupplierDetail = SupplierRow & {
  purchases?: SupplierPurchaseRow[];
  payments?: Array<{ id: string; amount: { toString: () => string }; method: string; paidAt: string }>;
};

const PAYMENT_METHODS = ["CASH", "CARD", "TRANSFER", "CHEQUE"] as const;

export function SuppliersPanel() {
  const searchParams = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const [rows, setRows] = useState<SupplierRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [ice, setIce] = useState("");

  const [detail, setDetail] = useState<SupplierDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState("achats");

  const [payOpen, setPayOpen] = useState(false);
  const [paySupplierId, setPaySupplierId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<string>("CASH");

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
      if (activeFilter !== "all") {
        q.set("isActive", activeFilter);
      }
      const data = await apiFetchJson<SupplierRow[]>(`/api/v1/suppliers?${q.toString()}`, { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Fournisseurs", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setLoading(false);
    }
  }, [token, debouncedSearch, activeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setCode("");
    setName("");
    setPhone("");
    setEmail("");
    setAddress("");
    setIce("");
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (s: SupplierRow) => {
    setEditingId(s.id);
    setCode(s.code);
    setName(s.name);
    setPhone(s.phone ?? "");
    setEmail(s.email ?? "");
    setAddress(s.address ?? "");
    setIce(s.ice ?? "");
    setFormOpen(true);
  };

  const saveSupplier = async () => {
    if (!token) {
      return;
    }
    const body = {
      code: code.trim(),
      name: name.trim(),
      phone: phone.trim() || null,
      email: email.trim() || null,
      address: address.trim() || null,
      ice: ice.trim() || null,
    };
    try {
      if (editingId) {
        const { code: _c, ...patch } = body;
        await apiFetchJson(`/api/v1/suppliers/${editingId}`, {
          method: "PATCH",
          accessToken: token,
          body: JSON.stringify(patch),
        });
        toast.success("Fournisseur mis à jour");
      } else {
        await apiFetchJson("/api/v1/suppliers", {
          method: "POST",
          accessToken: token,
          body: JSON.stringify(body),
        });
        toast.success("Fournisseur créé");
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
      const d = await apiFetchJson<SupplierDetail>(`/api/v1/suppliers/${id}`, { accessToken: token });
      setDetail(d);
      setDetailTab("achats");
      setDetailOpen(true);
    } catch (e) {
      toast.error("Détail fournisseur", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const openPayment = (id: string) => {
    setPaySupplierId(id);
    setPayAmount("");
    setPayMethod("CASH");
    setPayOpen(true);
  };

  const submitPayment = async () => {
    if (!token || !paySupplierId) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/suppliers/${paySupplierId}/payments`, {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          amount: payAmount.trim(),
          method: payMethod,
        }),
      });
      toast.success("Paiement enregistré", { description: "La dette fournisseur a été diminuée." });
      setPayOpen(false);
      void load();
    } catch (e) {
      toast.error("Paiement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const confirmDelete = async () => {
    if (!token || !deleteId) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/suppliers/${deleteId}`, { method: "DELETE", accessToken: token });
      toast.success("Fournisseur désactivé");
      setDeleteId(null);
      void load();
    } catch (e) {
      toast.error("Suppression", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const getComparable = useCallback((s: SupplierRow, key: string) => {
    switch (key) {
      case "code":
        return s.code.toLowerCase();
      case "name":
        return s.name.toLowerCase();
      case "ice":
        return (s.ice ?? "").toLowerCase();
      case "phone":
        return (s.phone ?? "").toLowerCase();
      case "balance":
        return Number(s.balance.toString());
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(rows, getComparable, "code");

  const pageIds = list.pageSlice.map((s) => s.id);
  const selectedOnPage = pageIds.filter((id) => selectedIds.has(id)).length;
  const headerCheckboxState: boolean | "indeterminate" =
    pageIds.length === 0 ? false : selectedOnPage === pageIds.length ? true : selectedOnPage > 0 ? "indeterminate" : false;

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
        await apiFetchJson(`/api/v1/suppliers/${id}`, { method: "DELETE", accessToken: token });
        ok += 1;
      } catch {
        /* continue */
      }
    }
    if (ok === ids.length) {
      toast.success(`${ok} fournisseur(s) désactivé(s)`);
    } else {
      toast.warning("Suppression partielle", { description: `${ok} / ${ids.length} réussis.` });
    }
    setBulkDeleteOpen(false);
    clearSelection();
    void load();
  };

  const detailSupplierWaHref = useMemo(() => {
    if (!detail?.phone) {
      return null;
    }
    const hasBalance = Number(detail.balance.toString()) > 0;
    return whatsAppLink(
      detail.phone,
      hasBalance
        ? waMsgSupplierBalance(detail.name, `${detail.balance.toString()} MAD`)
        : waMsgSupplierHello(detail.name),
    );
  }, [detail]);

  const paySupplierWaHref = useMemo(() => {
    if (!payOpen || !paySupplierId) {
      return null;
    }
    const s = rows.find((r) => r.id === paySupplierId);
    if (!s?.phone) {
      return null;
    }
    const hasBalance = Number(s.balance.toString()) > 0;
    return whatsAppLink(
      s.phone,
      hasBalance ? waMsgSupplierBalance(s.name, `${s.balance.toString()} MAD`) : waMsgSupplierHello(s.name),
    );
  }, [payOpen, paySupplierId, rows]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <CardTitle className="text-base">Fournisseurs</CardTitle>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label className="text-xs">Recherche</Label>
            <Input
              className="h-9 w-[200px]"
              placeholder="Nom, code, ICE…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Statut</Label>
            <NativeSelect
              className="h-9 w-[140px]"
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value as typeof activeFilter)}
            >
              <option value="all">Tous</option>
              <option value="true">Actifs</option>
              <option value="false">Inactifs</option>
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
            Nouveau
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
            <Button type="button" variant="destructive" size="sm" className="h-8" onClick={() => setBulkDeleteOpen(true)}>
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
                label="Code"
                sortKey="code"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
              />
              <SortableTh
                label="Nom"
                sortKey="name"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
              />
              <SortableTh
                label="ICE"
                sortKey="ice"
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
                label="Crédit"
                sortKey="balance"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
                className="text-right tabular-nums"
              />
              <TableHead className="w-[200px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.pageSlice.map((s) => {
              const rowWa = whatsAppLink(
                s.phone,
                Number(s.balance.toString()) > 0
                  ? waMsgSupplierBalance(s.name, `${s.balance.toString()} MAD`)
                  : waMsgSupplierHello(s.name),
              );
              return (
                <TableRow key={s.id} className={!s.isActive ? "opacity-60" : undefined}>
                  <TableCell className="px-2">
                    <Checkbox
                      aria-label={`Sélectionner ${s.code}`}
                      checked={selectedIds.has(s.id)}
                      onCheckedChange={(v) => toggleSelectId(s.id, v === true)}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs">{s.code}</TableCell>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{s.ice ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{s.phone ?? "—"}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{s.balance.toString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap justify-end gap-1">
                      <ErpViewIconButton onClick={() => void openDetail(s.id)} />
                      <ErpWhatsAppButton href={rowWa} iconOnly showWhenUnavailable />
                      <Button type="button" size="icon-sm" variant="outline" title="Modifier" onClick={() => openEdit(s)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button type="button" size="icon-sm" variant="outline" title="Paiement" onClick={() => openPayment(s.id)}>
                        <Wallet className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="destructive"
                        title="Désactiver"
                        onClick={() => setDeleteId(s.id)}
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
                <TableCell colSpan={7} className="text-muted-foreground text-center">
                  Aucun fournisseur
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifier le fournisseur" : "Nouveau fournisseur"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2 sm:grid-cols-2">
            <div className="grid gap-1 sm:col-span-2">
              <Label htmlFor="su-code">Code *</Label>
              <Input id="su-code" value={code} onChange={(e) => setCode(e.target.value)} disabled={!!editingId} />
            </div>
            <div className="grid gap-1 sm:col-span-2">
              <Label htmlFor="su-name">Nom *</Label>
              <Input id="su-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-1 sm:col-span-2">
              <Label htmlFor="su-ice">ICE</Label>
              <Input id="su-ice" value={ice} onChange={(e) => setIce(e.target.value)} />
            </div>
            <div className="grid gap-1 sm:col-span-2">
              <Label htmlFor="su-addr">Adresse</Label>
              <Input id="su-addr" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="su-phone">Téléphone</Label>
              <Input id="su-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="su-email">E-mail</Label>
              <Input id="su-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void saveSupplier()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b px-6 py-4 text-left">
            <DialogTitle className="text-lg">{detail?.name ?? "Fournisseur"}</DialogTitle>
          </DialogHeader>
          {detail ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-4">
              <div className="mb-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="mb-2 font-medium">Infos fournisseur</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Code</span>
                    <div className="font-mono text-xs">{detail.code}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Téléphone</span>
                    <div>{detail.phone ?? "—"}</div>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground">Adresse</span>
                    <div>{detail.address ?? "—"}</div>
                  </div>
                  <div className="tabular-nums sm:col-span-2">
                    <span className="text-muted-foreground">Reste dû au fournisseur</span>
                    <div className="font-medium">{detail.balance.toString()} MAD</div>
                  </div>
                </div>
              </div>
              <Tabs value={detailTab} onValueChange={setDetailTab} className="flex min-h-0 flex-1 flex-col gap-3">
                <TabsList className="w-full shrink-0 justify-start sm:w-auto">
                  <TabsTrigger value="achats">Achats</TabsTrigger>
                  <TabsTrigger value="paiements">Paiements</TabsTrigger>
                </TabsList>
                <TabsContent value="achats" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detail.purchases?.length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>N°</TableHead>
                          <TableHead>État</TableHead>
                          <TableHead>Dépôt</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.purchases.map((a) => (
                          <TableRow key={a.id}>
                            <TableCell className="whitespace-nowrap text-xs">
                              {new Date(a.orderedAt).toLocaleString("fr-FR", {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </TableCell>
                            <TableCell className="font-mono text-xs">{a.documentNumber ?? "—"}</TableCell>
                            <TableCell className="text-sm">{documentStatusFr(a.status)}</TableCell>
                            <TableCell className="text-sm">{a.warehouse.code}</TableCell>
                            <TableCell className="text-right tabular-nums">{a.grandTotal.toString()} MAD</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucun achat listé.</p>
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
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.payments.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell className="whitespace-nowrap text-xs">
                              {new Date(p.paidAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              {p.amount.toString()} MAD
                            </TableCell>
                            <TableCell className="text-sm">{paymentModeLabelFr(p.method)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucun paiement enregistré.</p>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          ) : null}
          <DialogFooter className="flex flex-wrap gap-2 border-t px-6 py-3 sm:justify-end">
            <ErpWhatsAppButton href={detailSupplierWaHref} showWhenUnavailable />
            <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Paiement fournisseur</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1">
              <Label>Montant (MAD)</Label>
              <Input
                className="tabular-nums"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="grid gap-1">
              <Label>Mode</Label>
              <NativeSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {paymentModeLabelFr(m)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter className="flex flex-wrap gap-2 sm:justify-end">
            <ErpWhatsAppButton href={paySupplierWaHref} showWhenUnavailable />
            <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void submitPayment()}>
              Enregistrer le paiement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Désactiver {selectedIds.size} fournisseur(s) ?</AlertDialogTitle>
            <AlertDialogDescription>Comme pour la suppression unitaire, les fiches passent inactives.</AlertDialogDescription>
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
            <AlertDialogTitle>Désactiver ce fournisseur ?</AlertDialogTitle>
            <AlertDialogDescription>Il ne sera plus proposé dans les listes.</AlertDialogDescription>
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
