"use client";

import { useCallback, useEffect, useState } from "react";

import { useSearchParams } from "next/navigation";

import { Pencil } from "lucide-react";
import { toast } from "sonner";

import { ErpSearchableSelect } from "@/components/erp/erp-searchable-select";
import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { ErpViewIconButton } from "@/components/erp/erp-view-icon-button";
import { ImageUploadDropzone } from "@/components/erp/image-upload-dropzone";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { apiFetchJson, resolveMediaUrl } from "@/lib/api";
import { documentStatusFr, saleDocumentTypeFr, stockMovementTypeFr, stockReferenceFr } from "@/lib/erp/simple-labels";
import { useAuthStore } from "@/stores/auth-store";

type CategoryOpt = { id: string; name: string };

type ProductRow = {
  id: string;
  sku: string;
  name: string;
  imageUrl?: string | null;
  categoryId?: string | null;
  defaultSalePrice: { toString: () => string };
  taxRate: { toString: () => string };
  isActive: boolean;
  category?: { name: string } | null;
};

type PurchaseHistRow = {
  id: string;
  orderedAt: string;
  documentNumber: string | null;
  status: string;
  grandTotal: { toString: () => string };
  supplier: { code: string; name: string };
};

type SaleHistRow = {
  id: string;
  issuedAt: string;
  documentNumber: string | null;
  status: string;
  grandTotal: { toString: () => string };
  documentType: string;
};

type StockMovRow = {
  id: string;
  type: string;
  quantity: { toString: () => string };
  referenceType: string;
  referenceId: string;
  occurredAt: string;
  note: string | null;
  warehouse: { code: string; name: string };
};

type ProductDetail = ProductRow & {
  stocks?: Array<{ quantity: { toString: () => string }; warehouse: { code: string; name: string } }>;
  historyPurchases?: PurchaseHistRow[];
  historySales?: SaleHistRow[];
  stockMovements?: StockMovRow[];
};

export function ProductsPanel() {
  const searchParams = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isActiveFilter, setIsActiveFilter] = useState("");
  const [categoryFilterId, setCategoryFilterId] = useState<string | null>(null);
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryOpt[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [price, setPrice] = useState("0");
  const [tax, setTax] = useState("20");
  const [editOpen, setEditOpen] = useState(false);
  const [editRow, setEditRow] = useState<ProductRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editTax, setEditTax] = useState("");

  const [detailProduct, setDetailProduct] = useState<ProductDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState("achats");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkDeactivateOpen, setBulkDeactivateOpen] = useState(false);

  const getComparable = useCallback((p: ProductRow, key: string) => {
    switch (key) {
      case "sku":
        return p.sku.toLowerCase();
      case "name":
        return p.name.toLowerCase();
      case "category":
        return (p.category?.name ?? "").toLowerCase();
      case "price":
        return Number(p.defaultSalePrice.toString());
      case "tax":
        return Number(p.taxRate.toString());
      case "active":
        return p.isActive ? 1 : 0;
      default:
        return "";
    }
  }, []);

  const list = useErpTableList(rows, getComparable, "sku");

  const categoryOptions = categories.map((c) => ({
    value: c.id,
    label: c.name,
    keywords: [c.name],
  }));

  const pageIds = list.pageSlice.map((p) => p.id);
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

  const bulkDeactivate = async () => {
    if (!token || selectedIds.size === 0) {
      return;
    }
    const ids = [...selectedIds];
    let ok = 0;
    for (const id of ids) {
      try {
        await apiFetchJson(`/api/v1/products/${id}`, {
          method: "PATCH",
          accessToken: token,
          body: JSON.stringify({ isActive: false }),
        });
        ok += 1;
      } catch {
        /* continue */
      }
    }
    if (ok === ids.length) {
      toast.success(`${ok} produit(s) désactivé(s)`);
    } else {
      toast.warning("Désactivation partielle", { description: `${ok} / ${ids.length} réussis.` });
    }
    setBulkDeactivateOpen(false);
    clearSelection();
    void loadProducts();
  };

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q) {
      setSearch(q);
    }
  }, [searchParams]);

  const loadCategories = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const data = await apiFetchJson<CategoryOpt[]>("/api/v1/categories", { accessToken: token });
      setCategories(data);
    } catch {
      /* ignore */
    }
  }, [token]);

  const loadProducts = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    try {
      const q = new URLSearchParams();
      q.set("take", "200");
      if (debouncedSearch) {
        q.set("search", debouncedSearch);
      }
      if (isActiveFilter) {
        q.set("isActive", isActiveFilter);
      }
      if (categoryFilterId) {
        q.set("categoryId", categoryFilterId);
      }
      const data = await apiFetchJson<ProductRow[]>(`/api/v1/products?${q.toString()}`, { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Produits", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setLoading(false);
    }
  }, [token, debouncedSearch, isActiveFilter, categoryFilterId]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const createProduct = async () => {
    if (!token || !sku.trim() || !name.trim()) {
      toast.error("SKU et nom obligatoires");
      return;
    }
    try {
      await apiFetchJson("/api/v1/products", {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          sku: sku.trim(),
          name: name.trim(),
          imageUrl: imageUrl?.trim() || null,
          categoryId: categoryId || null,
          defaultSalePrice: price,
          taxRate: tax,
        }),
      });
      toast.success("Produit créé");
      setOpen(false);
      setSku("");
      setName("");
      setCategoryId("");
      setImageUrl(null);
      setPrice("0");
      setTax("20");
      void loadProducts();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
  };

  const openProductDetail = async (id: string) => {
    if (!token) {
      return;
    }
    try {
      const d = await apiFetchJson<ProductDetail>(`/api/v1/products/${id}`, { accessToken: token });
      setDetailProduct(d);
      setDetailTab("achats");
      setDetailOpen(true);
    } catch (e) {
      toast.error("Fiche produit", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const openEdit = (p: ProductRow) => {
    setEditRow(p);
    setEditName(p.name);
    setEditCategoryId(p.categoryId ?? "");
    setEditImageUrl(p.imageUrl ?? null);
    setEditPrice(p.defaultSalePrice.toString());
    setEditTax(p.taxRate.toString());
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!token || !editRow) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/products/${editRow.id}`, {
        method: "PATCH",
        accessToken: token,
        body: JSON.stringify({
          name: editName.trim(),
          categoryId: editCategoryId || null,
          imageUrl: editImageUrl?.trim() || null,
          defaultSalePrice: editPrice,
          taxRate: editTax,
        }),
      });
      toast.success("Produit mis à jour");
      setEditOpen(false);
      void loadProducts();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Produits</CardTitle>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label className="text-xs">Recherche</Label>
            <Input
              className="h-9 w-[200px]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="SKU, nom…"
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Actif</Label>
            <NativeSelect
              className="h-9 w-[130px]"
              value={isActiveFilter}
              onChange={(e) => setIsActiveFilter(e.target.value)}
            >
              <option value="">Tous</option>
              <option value="true">Oui</option>
              <option value="false">Non</option>
            </NativeSelect>
          </div>
          <ErpSearchableSelect
            label="Catégorie"
            className="w-[200px]"
            options={categoryOptions}
            value={categoryFilterId}
            onChange={(v) => setCategoryFilterId(v)}
            placeholder="Toutes"
            allowClear
            clearLabel="Toutes les catégories"
            emptyText="Aucune catégorie."
          />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button type="button" size="sm">
                Nouveau produit
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Nouveau produit</DialogTitle>
              </DialogHeader>
              <div className="grid gap-3 py-1 sm:grid-cols-2">
                <div className="grid gap-1">
                  <Label htmlFor="np-sku">SKU</Label>
                  <Input id="np-sku" value={sku} onChange={(e) => setSku(e.target.value)} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="np-name">Nom</Label>
                  <Input id="np-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <ErpSearchableSelect
                    label="Catégorie"
                    options={categoryOptions}
                    value={categoryId || null}
                    onChange={(v) => setCategoryId(v ?? "")}
                    placeholder="(aucune)"
                    allowClear
                    clearLabel="(aucune)"
                  />
                </div>
                <div className="grid gap-1 sm:col-span-2">
                  <ImageUploadDropzone
                    label="Photo produit"
                    scope="products"
                    accessToken={token}
                    value={imageUrl}
                    onChange={setImageUrl}
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="np-price">Prix TTC de base (MAD)</Label>
                  <Input id="np-price" value={price} onChange={(e) => setPrice(e.target.value)} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="np-tax">TVA %</Label>
                  <Input id="np-tax" value={tax} onChange={(e) => setTax(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" onClick={() => void createProduct()}>
                  Enregistrer
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {selectedIds.size > 0 ? (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <span className="text-muted-foreground">{selectedIds.size} sélectionné(s)</span>
            <Button type="button" variant="outline" size="sm" className="h-8" onClick={clearSelection}>
              Effacer
            </Button>
            <Button type="button" variant="destructive" size="sm" className="h-8" onClick={() => setBulkDeactivateOpen(true)}>
              Désactiver la sélection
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
              <TableHead className="w-12">Img</TableHead>
              <SortableTh
                label="SKU"
                sortKey="sku"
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
                label="Catégorie"
                sortKey="category"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
              />
              <SortableTh
                label="Prix"
                sortKey="price"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
                className="text-right"
              />
              <SortableTh
                label="TVA %"
                sortKey="tax"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
                className="text-right"
              />
              <SortableTh
                label="Actif"
                sortKey="active"
                activeKey={list.sortKey}
                dir={list.sortDir}
                onSort={list.toggleSort}
              />
              <TableHead className="w-[100px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.pageSlice.map((p) => {
              const thumb = resolveMediaUrl(p.imageUrl);
              return (
                <TableRow key={p.id}>
                  <TableCell className="px-2">
                    <Checkbox
                      aria-label={`Sélectionner ${p.sku}`}
                      checked={selectedIds.has(p.id)}
                      onCheckedChange={(v) => toggleSelectId(p.id, v === true)}
                    />
                  </TableCell>
                  <TableCell>
                    {thumb ? (
                      <img src={thumb} alt="" className="size-9 rounded border object-cover" />
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                  <TableCell>{p.name}</TableCell>
                  <TableCell className="text-muted-foreground">{p.category?.name ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.defaultSalePrice.toString()}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.taxRate.toString()}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{p.isActive ? "Oui" : "Non"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <ErpViewIconButton onClick={() => void openProductDetail(p.id)} />
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="outline"
                        title="Modifier"
                        onClick={() => openEdit(p)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {!list.total && !loading ? (
              <TableRow>
                <TableCell colSpan={9} className="text-muted-foreground text-center">
                  Aucun produit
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

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b px-6 py-4 text-left">
            <DialogTitle className="text-lg">{detailProduct?.name ?? "Produit"}</DialogTitle>
            {detailProduct ? <DialogDescription>SKU {detailProduct.sku}</DialogDescription> : null}
          </DialogHeader>
          {detailProduct ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-4">
              <div className="mb-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="mb-2 font-medium">Infos produit</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Prix de base (MAD)</span>
                    <div className="tabular-nums font-medium">{detailProduct.defaultSalePrice.toString()}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">TVA %</span>
                    <div className="tabular-nums">{detailProduct.taxRate.toString()}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Catégorie</span>
                    <div>{detailProduct.category?.name ?? "—"}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Actif</span>
                    <div>{detailProduct.isActive ? "Oui" : "Non"}</div>
                  </div>
                  {detailProduct.stocks?.length ? (
                    <div className="sm:col-span-2">
                      <span className="text-muted-foreground">Stock par dépôt</span>
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {detailProduct.stocks.map((s) => (
                          <li key={s.warehouse.code} className="tabular-nums">
                            {s.warehouse.code} — {s.quantity.toString()}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </div>
              <Tabs value={detailTab} onValueChange={setDetailTab} className="flex min-h-0 flex-1 flex-col gap-3">
                <TabsList className="h-auto w-full shrink-0 flex-wrap justify-start gap-1 sm:w-auto">
                  <TabsTrigger value="achats">Achats</TabsTrigger>
                  <TabsTrigger value="ventes">Ventes</TabsTrigger>
                  <TabsTrigger value="transferts">Mouvements</TabsTrigger>
                  <TabsTrigger value="ajustements">Ajustements qté</TabsTrigger>
                </TabsList>
                <TabsContent value="achats" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detailProduct.historyPurchases?.length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Fournisseur</TableHead>
                          <TableHead>N°</TableHead>
                          <TableHead>État</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailProduct.historyPurchases.map((a) => (
                          <TableRow key={a.id}>
                            <TableCell className="whitespace-nowrap text-xs">
                              {new Date(a.orderedAt).toLocaleString("fr-FR", {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </TableCell>
                            <TableCell className="text-sm">
                              {a.supplier.code} — {a.supplier.name}
                            </TableCell>
                            <TableCell className="font-mono text-xs">{a.documentNumber ?? "—"}</TableCell>
                            <TableCell className="text-sm">{documentStatusFr(a.status)}</TableCell>
                            <TableCell className="text-right tabular-nums">{a.grandTotal.toString()} MAD</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucun achat avec ce produit.</p>
                  )}
                </TabsContent>
                <TabsContent value="ventes" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detailProduct.historySales?.length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>N°</TableHead>
                          <TableHead>État</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailProduct.historySales.map((s) => (
                          <TableRow key={s.id}>
                            <TableCell className="whitespace-nowrap text-xs">
                              {new Date(s.issuedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                            </TableCell>
                            <TableCell className="text-sm">{saleDocumentTypeFr(s.documentType)}</TableCell>
                            <TableCell className="font-mono text-xs">{s.documentNumber ?? "—"}</TableCell>
                            <TableCell className="text-sm">{documentStatusFr(s.status)}</TableCell>
                            <TableCell className="text-right tabular-nums">{s.grandTotal.toString()} MAD</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucune vente avec ce produit.</p>
                  )}
                </TabsContent>
                <TabsContent value="transferts" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detailProduct.stockMovements?.filter((m) => m.type !== "ADJUSTMENT").length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Dépôt</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Lien</TableHead>
                          <TableHead className="text-right">Qté</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailProduct.stockMovements
                          .filter((m) => m.type !== "ADJUSTMENT")
                          .map((m) => (
                            <TableRow key={m.id}>
                              <TableCell className="whitespace-nowrap text-xs">
                                {new Date(m.occurredAt).toLocaleString("fr-FR", {
                                  dateStyle: "short",
                                  timeStyle: "short",
                                })}
                              </TableCell>
                              <TableCell className="text-sm">{m.warehouse.code}</TableCell>
                              <TableCell className="text-sm">{stockMovementTypeFr(m.type)}</TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {stockReferenceFr(m.referenceType)} · {m.referenceId.slice(0, 8)}…
                              </TableCell>
                              <TableCell className="text-right tabular-nums font-medium">
                                {m.quantity.toString()}
                              </TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucun mouvement lié aux achats / ventes.</p>
                  )}
                </TabsContent>
                <TabsContent value="ajustements" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detailProduct.stockMovements?.filter((m) => m.type === "ADJUSTMENT").length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Dépôt</TableHead>
                          <TableHead className="text-right">Qté</TableHead>
                          <TableHead>Note</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailProduct.stockMovements
                          .filter((m) => m.type === "ADJUSTMENT")
                          .map((m) => (
                            <TableRow key={m.id}>
                              <TableCell className="whitespace-nowrap text-xs">
                                {new Date(m.occurredAt).toLocaleString("fr-FR", {
                                  dateStyle: "short",
                                  timeStyle: "short",
                                })}
                              </TableCell>
                              <TableCell className="text-sm">{m.warehouse.code}</TableCell>
                              <TableCell className="text-right tabular-nums font-medium">
                                {m.quantity.toString()}
                              </TableCell>
                              <TableCell className="text-muted-foreground text-xs">{m.note ?? "—"}</TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-sm">Aucun ajustement de quantité.</p>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          ) : null}
          <DialogFooter className="border-t px-6 py-3">
            <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier le produit</DialogTitle>
            <DialogDescription>{editRow ? `SKU ${editRow.sku}` : null}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="grid gap-1">
              <Label>Libellé</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <ErpSearchableSelect
                label="Catégorie"
                options={categoryOptions}
                value={editCategoryId || null}
                onChange={(v) => setEditCategoryId(v ?? "")}
                placeholder="(aucune)"
                allowClear
                clearLabel="(aucune)"
              />
            </div>
            <div className="grid gap-1">
              <ImageUploadDropzone
                label="Photo produit"
                scope="products"
                accessToken={token}
                value={editImageUrl}
                onChange={setEditImageUrl}
              />
            </div>
            <div className="grid gap-1">
              <Label>Prix TTC de base</Label>
              <Input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label>TVA %</Label>
              <Input value={editTax} onChange={(e) => setEditTax(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void saveEdit()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={bulkDeactivateOpen} onOpenChange={setBulkDeactivateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Désactiver {selectedIds.size} produit(s) ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les produits restent en base mais ne seront plus proposés comme actifs (catalogue, ventes).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void bulkDeactivate()}>Désactiver</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
