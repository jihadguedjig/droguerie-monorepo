"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { ErpSearchableSelect } from "@/components/erp/erp-searchable-select";
import { ErpTablePaginationBar, SortableTh } from "@/components/erp/erp-table-controls";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ImageUploadDropzone } from "@/components/erp/image-upload-dropzone";
import { apiFetchJson, resolveMediaUrl } from "@/lib/api";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { useAuthStore } from "@/stores/auth-store";

type CategoryRow = {
  id: string;
  name: string;
  imageUrl: string | null;
  parentId: string | null;
};

export function CategoriesPanel() {
  const token = useAuthStore((s) => s.token);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [parentId, setParentId] = useState("");

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (debounced) {
        q.set("search", debounced);
      }
      const qs = q.toString();
      const data = await apiFetchJson<CategoryRow[]>(`/api/v1/categories${qs ? `?${qs}` : ""}`, {
        accessToken: token,
      });
      setRows(data);
    } catch (e) {
      toast.error("Catégories", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setLoading(false);
    }
  }, [token, debounced]);

  useEffect(() => {
    void load();
  }, [load]);

  const parentNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rows) {
      m.set(r.id, r.name);
    }
    return m;
  }, [rows]);

  const getComparable = useCallback(
    (c: CategoryRow, key: string) => {
      switch (key) {
        case "name":
          return c.name.toLowerCase();
        case "parent":
          return c.parentId ? (parentNameById.get(c.parentId) ?? c.parentId).toLowerCase() : "";
        default:
          return "";
      }
    },
    [parentNameById],
  );

  const catList = useErpTableList(rows, getComparable, "name");
  const parentOptions = rows.filter((r) => r.id !== editingId);

  const parentOptionsForSelect = parentOptions.map((p) => ({
    value: p.id,
    label: p.name,
    keywords: [p.name],
  }));

  const pageIds = catList.pageSlice.map((c) => c.id);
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
        await apiFetchJson(`/api/v1/categories/${id}`, { method: "DELETE", accessToken: token });
        ok += 1;
      } catch {
        /* continue */
      }
    }
    if (ok === ids.length) {
      toast.success(`${ok} catégorie(s) supprimée(s)`);
    } else {
      toast.warning("Suppression partielle", { description: `${ok} / ${ids.length} réussies.` });
    }
    setBulkDeleteOpen(false);
    clearSelection();
    void load();
  };

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setImageUrl(null);
    setParentId("");
    setFormOpen(true);
  };

  const openEdit = (c: CategoryRow) => {
    setEditingId(c.id);
    setName(c.name);
    setImageUrl(c.imageUrl ?? null);
    setParentId(c.parentId ?? "");
    setFormOpen(true);
  };

  const submitForm = async () => {
    if (!token || !name.trim()) {
      toast.error("Le nom est requis");
      return;
    }
    try {
      const body = {
        name: name.trim(),
        imageUrl: imageUrl?.trim() || null,
        parentId: parentId || null,
      };
      if (editingId) {
        await apiFetchJson(`/api/v1/categories/${editingId}`, {
          method: "PATCH",
          accessToken: token,
          body: JSON.stringify(body),
        });
        toast.success("Catégorie mise à jour");
      } else {
        await apiFetchJson("/api/v1/categories", {
          method: "POST",
          accessToken: token,
          body: JSON.stringify(body),
        });
        toast.success("Catégorie créée");
      }
      setFormOpen(false);
      void load();
    } catch (e) {
      toast.error("Enregistrement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const confirmDelete = async () => {
    if (!token || !deleteId) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/categories/${deleteId}`, { method: "DELETE", accessToken: token });
      toast.success("Catégorie supprimée");
      setDeleteId(null);
      void load();
    } catch (e) {
      toast.error("Suppression", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Catégories</CardTitle>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label className="text-xs">Recherche</Label>
            <Input
              className="h-9 w-56"
              placeholder="Nom de catégorie…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button type="button" variant="secondary" size="sm" className="h-9" onClick={() => void load()} disabled={loading}>
            Actualiser
          </Button>
          <Button type="button" size="sm" className="h-9 gap-1" onClick={openCreate}>
            <Plus className="size-4" />
            Nouvelle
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
        {catList.showTop ? (
          <ErpTablePaginationBar
            page={catList.page}
            totalPages={catList.totalPages}
            total={catList.total}
            pageSize={catList.pageSize}
            onPageChange={catList.setPage}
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
              <TableHead className="w-14">Image</TableHead>
              <SortableTh label="Nom" sortKey="name" activeKey={catList.sortKey} dir={catList.sortDir} onSort={catList.toggleSort} />
              <SortableTh label="Parent" sortKey="parent" activeKey={catList.sortKey} dir={catList.sortDir} onSort={catList.toggleSort} />
              <TableHead className="w-[120px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {catList.pageSlice.map((c) => {
              const thumb = resolveMediaUrl(c.imageUrl);
              return (
                <TableRow key={c.id}>
                  <TableCell className="px-2">
                    <Checkbox
                      aria-label={`Sélectionner ${c.name}`}
                      checked={selectedIds.has(c.id)}
                      onCheckedChange={(v) => toggleSelectId(c.id, v === true)}
                    />
                  </TableCell>
                  <TableCell>
                    {thumb ? (
                      <img src={thumb} alt={c.name} className="size-10 rounded border object-cover" />
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {c.parentId ? (parentNameById.get(c.parentId) ?? c.parentId) : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button type="button" size="icon-sm" variant="outline" title="Modifier" onClick={() => openEdit(c)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="destructive"
                        title="Supprimer"
                        onClick={() => setDeleteId(c.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {!catList.total && !loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground text-center">
                  Aucune catégorie
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        {catList.showBottom ? (
          <ErpTablePaginationBar
            page={catList.page}
            totalPages={catList.totalPages}
            total={catList.total}
            pageSize={catList.pageSize}
            onPageChange={catList.setPage}
          />
        ) : null}
      </CardContent>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifier la catégorie" : "Nouvelle catégorie"}</DialogTitle>
            <DialogDescription>Nom obligatoire. Image : glisser-déposer ou fichier (JPEG, PNG, WebP, GIF).</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="grid gap-1">
              <Label>Nom</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <ImageUploadDropzone
                label="Image catégorie"
                scope="categories"
                accessToken={token}
                value={imageUrl}
                onChange={setImageUrl}
              />
            </div>
            <div>
              <ErpSearchableSelect
                label="Catégorie parente"
                options={parentOptionsForSelect}
                value={parentId || null}
                onChange={(v) => setParentId(v ?? "")}
                placeholder="(aucune)"
                allowClear
                clearLabel="(aucune)"
                emptyText="Aucun parent disponible."
              />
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

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette catégorie ?</AlertDialogTitle>
            <AlertDialogDescription>Les produits liés perdront cette catégorie (champ vidé).</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer {selectedIds.size} catégorie(s) ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les produits liés perdront ces catégories (champ vidé). Opération irréversible si la suppression réussit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void bulkDeleteSelected()}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
