"use client";

import { useCallback, useEffect, useState } from "react";

import { Wallet } from "lucide-react";
import { toast } from "sonner";

import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { ImageUploadDropzone } from "@/components/erp/image-upload-dropzone";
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
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { apiFetchJson } from "@/lib/api";
import {
  CLIENT_PAYMENT_MODE_LABEL_FR,
  CLIENT_RECORD_PAYMENT_METHODS,
  clientPaymentMethodNeedsAttachment,
  clientPaymentProofHintFr,
} from "@/lib/erp/client-payments";
import { useAuthStore } from "@/stores/auth-store";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

type ClientRow = {
  id: string;
  code: string;
  name: string;
  balance: { toString: () => string };
  creditLimit: { toString: () => string };
};

export function CreditsPanel() {
  const token = useAuthStore((s) => s.token);
  const requirePaymentProof = usePreferencesStore((s) => s.requireClientPaymentProof === "1");
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [payClient, setPayClient] = useState<ClientRow | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<string>("CASH");
  const [payProofUrl, setPayProofUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const data = await apiFetchJson<ClientRow[]>("/api/v1/clients", { accessToken: token });
      setRows(data.filter((c) => Number(c.balance.toString()) !== 0));
    } catch (e) {
      toast.error("Encours", { description: e instanceof Error ? e.message : "Erreur" });
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const openPay = (c: ClientRow) => {
    setPayClient(c);
    setPayAmount("");
    setPayMethod("CASH");
    setPayProofUrl(null);
    setPayOpen(true);
  };

  const submitPayment = async () => {
    if (!token || !payClient) {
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
      await apiFetchJson(`/api/v1/clients/${payClient.id}/payments`, {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          amount: payAmount.trim(),
          method: payMethod,
          ...(needsAttachment && payProofUrl ? { proofImageUrl: payProofUrl } : {}),
        }),
      });
      toast.success("Paiement enregistré", { description: "Le crédit client a été mis à jour." });
      setPayOpen(false);
      setPayClient(null);
      setPayProofUrl(null);
      void load();
    } catch (e) {
      toast.error("Paiement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const getComparable = useCallback((c: ClientRow, key: string) => {
    switch (key) {
      case "code":
        return c.code.toLowerCase();
      case "name":
        return c.name.toLowerCase();
      case "balance":
        return Number(c.balance.toString());
      case "limit":
        return Number(c.creditLimit.toString());
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(rows, getComparable, "code");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Clients avec crédit / encours non nul</CardTitle>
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
                label="Crédit"
                sortKey="balance"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
                className="text-right"
              />
              <SortableTh
                label="Plafond"
                sortKey="limit"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
                className="text-right"
              />
              <TableHead className="w-[100px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.pageSlice.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-mono text-xs">{c.code}</TableCell>
                <TableCell>{c.name}</TableCell>
                <TableCell className="text-right tabular-nums">{c.balance.toString()}</TableCell>
                <TableCell className="text-right tabular-nums">{c.creditLimit.toString()}</TableCell>
                <TableCell className="text-right">
                  <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => openPay(c)}>
                    <Wallet className="size-4" />
                    Paiement
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!list.total ? (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground text-center">
                  Aucun encours affiché (crédit à zéro)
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
            <DialogTitle>Paiement client</DialogTitle>
            <DialogDescription>
              {payClient ? (
                <>
                  {payClient.code} — {payClient.name} · encours actuel {payClient.balance.toString()} MAD
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="grid gap-1">
              <Label>Montant (MAD)</Label>
              <Input
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                inputMode="decimal"
                placeholder="Ex. 500"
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
