"use client";

import { useCallback, useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { toast } from "sonner";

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

type SupplierRow = {
  id: string;
  code: string;
  name: string;
  balance: { toString: () => string };
};

const PAYMENT_METHODS = ["CASH", "CARD", "TRANSFER", "CHEQUE"] as const;

export function SupplierCreditsPanel() {
  const token = useAuthStore((s) => s.token);
  const [rows, setRows] = useState<SupplierRow[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [paySupplier, setPaySupplier] = useState<SupplierRow | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<string>("CASH");

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const data = await apiFetchJson<SupplierRow[]>("/api/v1/suppliers", { accessToken: token });
      setRows(data.filter((s) => Number(s.balance.toString()) !== 0));
    } catch (e) {
      toast.error("Crédits fournisseurs", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const openPay = (s: SupplierRow) => {
    setPaySupplier(s);
    setPayAmount("");
    setPayMethod("CASH");
    setPayOpen(true);
  };

  const submitPayment = async () => {
    if (!token || !paySupplier) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/suppliers/${paySupplier.id}/payments`, {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          amount: payAmount.trim(),
          method: payMethod,
        }),
      });
      toast.success("Paiement enregistré", { description: "La dette fournisseur a été mise à jour." });
      setPayOpen(false);
      setPaySupplier(null);
      void load();
    } catch (e) {
      toast.error("Paiement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const getComparable = useCallback((s: SupplierRow, key: string) => {
    switch (key) {
      case "code":
        return s.code.toLowerCase();
      case "name":
        return s.name.toLowerCase();
      case "balance":
        return Number(s.balance.toString());
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(rows, getComparable, "code");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Fournisseurs avec crédit (dettes / avoirs)</CardTitle>
        <Button type="button" variant="secondary" size="sm" onClick={() => void load()}>
          Actualiser
        </Button>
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
              <SortableTh label="Code" sortKey="code" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <SortableTh label="Nom" sortKey="name" activeKey={list.sortKey} dir={list.sortDir} onSort={list.toggleSort} />
              <SortableTh
                label="Crédit"
                sortKey="balance"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
                className="text-right"
              />
              <TableHead className="w-[100px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.pageSlice.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-xs">{s.code}</TableCell>
                <TableCell>{s.name}</TableCell>
                <TableCell className="text-right tabular-nums">{s.balance.toString()}</TableCell>
                <TableCell className="text-right">
                  <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => openPay(s)}>
                    <Wallet className="size-4" />
                    Paiement
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!list.total ? (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground text-center">
                  Aucun crédit non nul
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

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Paiement fournisseur</DialogTitle>
            <DialogDescription>
              {paySupplier ? (
                <>
                  {paySupplier.code} — {paySupplier.name} · crédit {paySupplier.balance.toString()} MAD
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="grid gap-1">
              <Label>Montant (MAD)</Label>
              <Input value={payAmount} onChange={(e) => setPayAmount(e.target.value)} inputMode="decimal" placeholder="Ex. 500" />
            </div>
            <div className="grid gap-1">
              <Label>Mode</Label>
              <NativeSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void submitPayment()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
