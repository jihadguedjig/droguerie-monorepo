"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { apiFetchJson } from "@/lib/api";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { useAuthStore } from "@/stores/auth-store";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

type StockRow = {
  id: string;
  quantity: { toString: () => string };
  product: { id: string; sku: string; name: string };
  warehouse: { id: string; code: string; name: string };
};

type WarehouseRow = { id: string; code: string; name: string; isDefault?: boolean };

export function StockPanel() {
  const token = useAuthStore((s) => s.token);
  const isMultiWarehouses = usePreferencesStore((s) => s.isMultiWarehouses === "1");
  const [rows, setRows] = useState<StockRow[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [whFilter, setWhFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjProductId, setAdjProductId] = useState("");
  const [adjWarehouseId, setAdjWarehouseId] = useState("");
  const [adjQty, setAdjQty] = useState("1");
  const [adjNote, setAdjNote] = useState("");

  const loadWarehouses = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const data = await apiFetchJson<WarehouseRow[]>("/api/v1/warehouses", { accessToken: token });
      setWarehouses(data);
      setAdjWarehouseId((prev) => prev || data[0]?.id || "");
    } catch {
      /* ignore */
    }
  }, [token]);

  const loadStock = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    try {
      const q = whFilter ? `?warehouseId=${encodeURIComponent(whFilter)}` : "";
      const data = await apiFetchJson<StockRow[]>(`/api/v1/stock/levels${q}`, { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Stock", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setLoading(false);
    }
  }, [token, whFilter]);

  useEffect(() => {
    void loadWarehouses();
  }, [loadWarehouses]);

  useEffect(() => {
    if (isMultiWarehouses || !warehouses.length) {
      return;
    }
    const defId = warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id;
    if (defId && whFilter !== defId) {
      setWhFilter(defId);
    }
    setAdjWarehouseId((prev) => prev || defId || "");
  }, [isMultiWarehouses, warehouses, whFilter]);

  useEffect(() => {
    void loadStock();
  }, [loadStock]);

  const filteredRows = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) {
      return rows;
    }
    return rows.filter(
      (r) =>
        r.product.sku.toLowerCase().includes(q) ||
        r.product.name.toLowerCase().includes(q) ||
        r.warehouse.code.toLowerCase().includes(q),
    );
  }, [rows, productSearch]);

  const getComparable = useCallback((r: StockRow, key: string) => {
    switch (key) {
      case "sku":
        return r.product.sku.toLowerCase();
      case "name":
        return r.product.name.toLowerCase();
      case "wh":
        return r.warehouse.code.toLowerCase();
      case "qty":
        return Number(r.quantity.toString());
      default:
        return "";
    }
  }, []);

  const stk = useErpTableList(filteredRows, getComparable, "sku");

  const applyAdjust = async () => {
    if (!token) {
      return;
    }
    try {
      await apiFetchJson("/api/v1/stock/adjust", {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          productId: adjProductId.trim(),
          warehouseId: adjWarehouseId,
          signedQty: adjQty.trim(),
          note: adjNote.trim() || undefined,
        }),
      });
      toast.success("Mouvement enregistré");
      setAdjOpen(false);
      void loadStock();
    } catch (e) {
      toast.error("Ajustement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Niveaux de stock</CardTitle>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label className="text-xs">Produit / SKU</Label>
            <Input
              className="h-9 w-44"
              placeholder="Filtrer…"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
          </div>
          {isMultiWarehouses ? (
            <div className="grid gap-1">
              <Label className="text-xs">Entrepôt</Label>
              <NativeSelect className="h-9 w-44" value={whFilter} onChange={(e) => setWhFilter(e.target.value)} aria-label="Entrepôt">
                <option value="">Tous entrepôts</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadStock()} disabled={loading}>
            Actualiser
          </Button>
          <Dialog open={adjOpen} onOpenChange={setAdjOpen}>
            <DialogTrigger asChild>
              <Button type="button" size="sm">
                Ajustement manuel
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Ajustement (mouvement ADJUSTMENT)</DialogTitle>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                {isMultiWarehouses ? (
                  <div className="grid gap-1">
                    <Label>Entrepôt</Label>
                    <NativeSelect value={adjWarehouseId} onChange={(e) => setAdjWarehouseId(e.target.value)}>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.code}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                ) : null}
                <div className="grid gap-1">
                  <Label htmlFor="st-pid">ID produit</Label>
                  <Input id="st-pid" value={adjProductId} onChange={(e) => setAdjProductId(e.target.value)} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="st-qty">Quantité signée (+ entrée / − sortie)</Label>
                  <Input id="st-qty" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="st-note">Note</Label>
                  <Input id="st-note" value={adjNote} onChange={(e) => setAdjNote(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" onClick={() => void applyAdjust()}>
                  Valider
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {stk.showTop ? (
          <ErpTablePaginationBar
            page={stk.page}
            totalPages={stk.totalPages}
            total={stk.total}
            pageSize={stk.pageSize}
            onPageChange={stk.setPage}
          />
        ) : null}
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTh label="SKU" sortKey="sku" activeKey={stk.sortKey} dir={stk.sortDir} onSort={stk.toggleSort} />
              <SortableTh label="Produit" sortKey="name" activeKey={stk.sortKey} dir={stk.sortDir} onSort={stk.toggleSort} />
              {isMultiWarehouses ? (
                <SortableTh label="Entrepôt" sortKey="wh" activeKey={stk.sortKey} dir={stk.sortDir} onSort={stk.toggleSort} />
              ) : null}
              <SortableTh
                label="Qté"
                sortKey="qty"
                activeKey={stk.sortKey}
                dir={stk.sortDir}
                onSort={stk.toggleSort}
                className="text-right"
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {stk.pageSlice.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-xs">{r.product.sku}</TableCell>
                <TableCell>{r.product.name}</TableCell>
                {isMultiWarehouses ? <TableCell>{r.warehouse.code}</TableCell> : null}
                <TableCell className="text-right">{r.quantity.toString()}</TableCell>
              </TableRow>
            ))}
            {!stk.total && !loading ? (
              <TableRow>
                <TableCell colSpan={isMultiWarehouses ? 4 : 3} className="text-muted-foreground text-center">
                  Aucune ligne
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        {stk.showBottom ? (
          <ErpTablePaginationBar
            page={stk.page}
            totalPages={stk.totalPages}
            total={stk.total}
            pageSize={stk.pageSize}
            onPageChange={stk.setPage}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
