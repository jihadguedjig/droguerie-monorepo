"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { apiFetchJson } from "@/lib/api";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { useAuthStore } from "@/stores/auth-store";

type ChequeRow = {
  id: string;
  direction: string;
  status: string;
  number: string;
  amount: { toString: () => string };
  bankName: string | null;
  memo: string | null;
  issueDate: string;
  dueDate: string | null;
};

const STATUSES = ["PENDING", "DEPOSITED", "CLEARED", "BOUNCED"] as const;
const DIRECTIONS = ["RECEIVED", "ISSUED"] as const;

function toLocalInputValue(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ChequesPanel() {
  const searchParams = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const [rows, setRows] = useState<ChequeRow[]>([]);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDirection, setFilterDirection] = useState("");
  const [filterSearch, setFilterSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ChequeRow | null>(null);
  const [detail, setDetail] = useState<ChequeRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [direction, setDirection] = useState<string>("RECEIVED");
  const [number, setNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [bankName, setBankName] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [memo, setMemo] = useState("");
  const [status, setStatus] = useState<string>("PENDING");

  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filterSearch.trim()), 300);
    return () => clearTimeout(t);
  }, [filterSearch]);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q) {
      setFilterSearch(q);
    }
  }, [searchParams]);

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const q = new URLSearchParams();
      if (debouncedSearch) {
        q.set("search", debouncedSearch);
      }
      if (filterStatus) {
        q.set("status", filterStatus);
      }
      if (filterDirection) {
        q.set("direction", filterDirection);
      }
      const qs = q.toString();
      const data = await apiFetchJson<ChequeRow[]>(`/api/v1/cheques${qs ? `?${qs}` : ""}`, { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Chèques", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token, debouncedSearch, filterStatus, filterDirection]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setDirection("RECEIVED");
    setNumber("");
    setAmount("");
    setBankName("");
    setIssueDate(toLocalInputValue(new Date().toISOString()));
    setDueDate("");
    setMemo("");
    setStatus("PENDING");
    setFormOpen(true);
  };

  const openEdit = (c: ChequeRow) => {
    setEditing(c);
    setDirection(c.direction);
    setNumber(c.number);
    setAmount(c.amount.toString());
    setBankName(c.bankName ?? "");
    setIssueDate(toLocalInputValue(c.issueDate));
    setDueDate(c.dueDate ? toLocalInputValue(c.dueDate) : "");
    setMemo(c.memo ?? "");
    setStatus(c.status);
    setFormOpen(true);
  };

  const openDetailRow = (c: ChequeRow) => {
    setDetail(c);
    setDetailOpen(true);
  };

  const submitForm = async () => {
    if (!token) {
      return;
    }
    const body = {
      direction,
      number: number.trim(),
      amount: amount.trim(),
      bankName: bankName.trim() || null,
      issueDate: issueDate ? new Date(issueDate).toISOString() : null,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      memo: memo.trim() || null,
      status,
    };
    try {
      if (editing) {
        await apiFetchJson(`/api/v1/cheques/${editing.id}`, {
          method: "PATCH",
          accessToken: token,
          body: JSON.stringify(body),
        });
        toast.success("Chèque mis à jour");
      } else {
        await apiFetchJson("/api/v1/cheques", {
          method: "POST",
          accessToken: token,
          body: JSON.stringify(body),
        });
        toast.success("Chèque créé");
      }
      setFormOpen(false);
      void load();
    } catch (e) {
      toast.error("Enregistrement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const patchStatus = async (id: string, next: (typeof STATUSES)[number]) => {
    if (!token) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/cheques/${id}/status`, {
        method: "PATCH",
        accessToken: token,
        body: JSON.stringify({ status: next }),
      });
      toast.success("Statut mis à jour");
      void load();
    } catch (e) {
      toast.error("Statut", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const confirmDelete = async () => {
    if (!token || !deleteId) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/cheques/${deleteId}`, { method: "DELETE", accessToken: token });
      toast.success("Chèque supprimé");
      setDeleteId(null);
      void load();
    } catch (e) {
      toast.error("Suppression", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const getComparable = useCallback((c: ChequeRow, key: string) => {
    switch (key) {
      case "direction":
        return c.direction.toLowerCase();
      case "number":
        return c.number.toLowerCase();
      case "bank":
        return (c.bankName ?? "").toLowerCase();
      case "issue":
        return new Date(c.issueDate).getTime();
      case "due":
        return c.dueDate ? new Date(c.dueDate).getTime() : 0;
      case "memo":
        return (c.memo ?? "").toLowerCase();
      case "amount":
        return Number(c.amount.toString());
      case "status":
        return c.status.toLowerCase();
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(rows, getComparable, "issue");

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <CardTitle className="text-base">Chèques</CardTitle>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label className="text-xs">Recherche</Label>
            <Input className="h-9 w-40" value={filterSearch} onChange={(e) => setFilterSearch(e.target.value)} placeholder="N°, banque…" />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Sens</Label>
            <NativeSelect className="h-9 w-[130px]" value={filterDirection} onChange={(e) => setFilterDirection(e.target.value)}>
              <option value="">Tous</option>
              <option value="RECEIVED">Reçu</option>
              <option value="ISSUED">Émis</option>
            </NativeSelect>
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Statut</Label>
            <NativeSelect className="h-9 w-[130px]" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="">Tous</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button type="button" variant="secondary" size="sm" className="h-9" onClick={() => void load()}>
            Actualiser
          </Button>
          <Button type="button" size="sm" className="h-9 gap-1" onClick={openCreate}>
            <Plus className="size-4" />
            Nouveau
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
              <SortableTh label="Sens" sortKey="direction" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <SortableTh label="N°" sortKey="number" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <SortableTh label="Banque" sortKey="bank" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <SortableTh label="Émission" sortKey="issue" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <SortableTh label="Échéance" sortKey="due" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <SortableTh label="Mémo" sortKey="memo" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <SortableTh
                label="Montant"
                sortKey="amount"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
                className="text-right"
              />
              <SortableTh label="Statut" sortKey="status" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <TableHead className="text-right w-[200px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.pageSlice.map((c) => (
              <TableRow key={c.id}>
                <TableCell>{c.direction}</TableCell>
                <TableCell className="font-mono text-xs">{c.number}</TableCell>
                <TableCell>{c.bankName ?? "—"}</TableCell>
                <TableCell className="text-xs">{new Date(c.issueDate).toLocaleDateString()}</TableCell>
                <TableCell className="text-xs">{c.dueDate ? new Date(c.dueDate).toLocaleDateString() : "—"}</TableCell>
                <TableCell className="max-w-[120px] truncate text-muted-foreground text-xs">{c.memo ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{c.amount.toString()}</TableCell>
                <TableCell>
                  <NativeSelect
                    key={`${c.id}-${c.status}`}
                    className="h-8 min-w-[120px]"
                    defaultValue={c.status}
                    onChange={(e) => void patchStatus(c.id, e.target.value as (typeof STATUSES)[number])}
                    aria-label="Statut"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </NativeSelect>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex flex-wrap justify-end gap-1">
                    <Button type="button" size="icon" variant="ghost" className="size-8" title="Détail" onClick={() => openDetailRow(c)}>
                      <Eye className="size-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="size-8" title="Modifier" onClick={() => openEdit(c)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="size-8 text-destructive" title="Supprimer" onClick={() => setDeleteId(c.id)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!list.total ? (
              <TableRow>
                <TableCell colSpan={9} className="text-muted-foreground text-center">
                  Aucun chèque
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Modifier le chèque" : "Nouveau chèque"}</DialogTitle>
            <DialogDescription>Saisissez les informations du chèque puis enregistrez.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="grid gap-1">
              <Label>Sens</Label>
              <NativeSelect value={direction} onChange={(e) => setDirection(e.target.value)}>
                <option value="RECEIVED">Reçu (encaissement client)</option>
                <option value="ISSUED">Émis (paiement fournisseur)</option>
              </NativeSelect>
            </div>
            <div className="grid gap-1">
              <Label>N° chèque</Label>
              <Input value={number} onChange={(e) => setNumber(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label>Montant (MAD)</Label>
              <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
            </div>
            <div className="grid gap-1">
              <Label>Banque</Label>
              <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1">
                <Label>Date d’émission</Label>
                <Input type="datetime-local" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
              </div>
              <div className="grid gap-1">
                <Label>Échéance</Label>
                <Input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-1">
              <Label>Statut</Label>
              <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1">
              <Label>Mémo</Label>
              <Input value={memo} onChange={(e) => setMemo(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void submitForm()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Détail chèque</DialogTitle>
            <DialogDescription>Informations complètes.</DialogDescription>
          </DialogHeader>
          {detail ? (
            <div className="grid gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Sens : </span>
                {detail.direction}
              </div>
              <div>
                <span className="text-muted-foreground">N° : </span>
                <span className="font-mono">{detail.number}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Montant : </span>
                {detail.amount.toString()} MAD
              </div>
              <div>
                <span className="text-muted-foreground">Banque : </span>
                {detail.bankName ?? "—"}
              </div>
              <div>
                <span className="text-muted-foreground">Statut : </span>
                {detail.status}
              </div>
              <div>
                <span className="text-muted-foreground">Mémo : </span>
                {detail.memo ?? "—"}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce chèque ?</AlertDialogTitle>
            <AlertDialogDescription>Cette action est définitive.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
