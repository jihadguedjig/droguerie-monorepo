"use client";

import { useCallback, useEffect, useState } from "react";

import { Plus } from "lucide-react";
import { toast } from "sonner";

import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { apiFetchJson } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

type WarehouseRow = {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
  isActive: boolean;
};

export function WarehousesPanel() {
  const token = useAuthStore((s) => s.token);
  const isMultiWarehouses = usePreferencesStore((s) => s.isMultiWarehouses === "1");
  const [rows, setRows] = useState<WarehouseRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetchJson<WarehouseRow[]>("/api/v1/warehouses", { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Entrepôts", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const getComparable = useCallback((w: WarehouseRow, key: string) => {
    switch (key) {
      case "code":
        return w.code.toLowerCase();
      case "name":
        return w.name.toLowerCase();
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(rows, getComparable, "code");

  const submit = async () => {
    if (!token || !code.trim() || !name.trim()) {
      toast.error("Code et nom obligatoires");
      return;
    }
    try {
      await apiFetchJson("/api/v1/warehouses", {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({ code: code.trim(), name: name.trim() }),
      });
      toast.success("Entrepôt créé");
      setOpen(false);
      setCode("");
      setName("");
      void load();
    } catch (e) {
      toast.error("Création", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  if (!isMultiWarehouses) {
    return (
      <p className="text-muted-foreground text-sm">
        Le mode plusieurs entrepôts est désactivé. Activez-le dans les paramètres d’affichage (icône engrenage).
      </p>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Liste des entrepôts</CardTitle>
        <Button type="button" size="sm" className="gap-1" onClick={() => setOpen(true)}>
          <Plus className="size-4" />
          Nouvel entrepôt
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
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
              <TableHead>Défaut</TableHead>
              <TableHead>Actif</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.pageSlice.map((w) => (
              <TableRow key={w.id}>
                <TableCell className="font-mono text-xs">{w.code}</TableCell>
                <TableCell>{w.name}</TableCell>
                <TableCell>{w.isDefault ? "Oui" : "—"}</TableCell>
                <TableCell>{w.isActive ? "Oui" : "Non"}</TableCell>
              </TableRow>
            ))}
            {!list.total && !loading ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  Aucun entrepôt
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nouvel entrepôt</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1">
              <Label htmlFor="wh-code">Code *</Label>
              <Input id="wh-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex. SUD" />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wh-name">Nom *</Label>
              <Input id="wh-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Libellé" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void submit()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
