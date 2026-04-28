"use client";

import { useCallback, useEffect, useState } from "react";

import { KeyRound, Pencil, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { ErpTablePaginationBar } from "@/components/erp/erp-table-controls";
import { ErpViewIconButton } from "@/components/erp/erp-view-icon-button";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useErpTableList } from "@/hooks/use-erp-table-list";
import { roleLabelFr } from "@/lib/access/roles";
import { apiFetchJson } from "@/lib/api";
import { documentStatusFr, saleDocumentTypeFr } from "@/lib/erp/simple-labels";
import { useAuthStore } from "@/stores/auth-store";

type UserRow = {
  id: string;
  email: string;
  displayName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
};

type UserSaleMini = {
  id: string;
  issuedAt: string;
  documentNumber: string | null;
  status: string;
  grandTotal: { toString: () => string };
  documentType: string;
};

type UserDetail = UserRow & { sales: UserSaleMini[] };

const ROLES = ["ADMIN", "MANAGER", "CASHIER"] as const;

export function AdminUsersPanel() {
  const token = useAuthStore((s) => s.token);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<string>("MANAGER");

  const [editRow, setEditRow] = useState<UserRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editActive, setEditActive] = useState(true);

  const [pwdRow, setPwdRow] = useState<UserRow | null>(null);
  const [pwdNew, setPwdNew] = useState("");

  const [detailUser, setDetailUser] = useState<UserDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetchJson<UserRow[]>("/api/v1/admin/users", { accessToken: token });
      setRows(data);
    } catch (e) {
      toast.error("Utilisateurs", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitCreate = async () => {
    if (!token) {
      return;
    }
    try {
      await apiFetchJson("/api/v1/admin/users", {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({
          email: newEmail.trim(),
          password: newPassword,
          displayName: newName.trim(),
          role: newRole,
        }),
      });
      toast.success("Utilisateur créé");
      setCreateOpen(false);
      setNewEmail("");
      setNewPassword("");
      setNewName("");
      void load();
    } catch (e) {
      toast.error("Création", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const openEdit = (u: UserRow) => {
    setEditRow(u);
    setEditName(u.displayName);
    setEditRole(u.role);
    setEditActive(u.isActive);
  };

  const saveEdit = async () => {
    if (!token || !editRow) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/admin/users/${editRow.id}`, {
        method: "PATCH",
        accessToken: token,
        body: JSON.stringify({
          displayName: editName.trim(),
          role: editRole,
          isActive: editActive,
        }),
      });
      toast.success("Utilisateur mis à jour");
      setEditRow(null);
      void load();
    } catch (e) {
      toast.error("Mise à jour", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const openUserDetail = async (id: string) => {
    if (!token) {
      return;
    }
    try {
      const d = await apiFetchJson<UserDetail>(`/api/v1/admin/users/${id}`, { accessToken: token });
      setDetailUser(d);
      setDetailOpen(true);
    } catch (e) {
      toast.error("Fiche utilisateur", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const savePassword = async () => {
    if (!token || !pwdRow) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/admin/users/${pwdRow.id}/password`, {
        method: "PATCH",
        accessToken: token,
        body: JSON.stringify({ password: pwdNew }),
      });
      toast.success("Mot de passe mis à jour");
      setPwdRow(null);
      setPwdNew("");
    } catch (e) {
      toast.error("Mot de passe", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const getComparable = useCallback((u: UserRow, key: string) => {
    switch (key) {
      case "email":
        return u.email.toLowerCase();
      case "displayName":
        return (u.displayName ?? "").toLowerCase();
      case "role":
        return u.role.toLowerCase();
      case "active":
        return u.isActive ? 1 : 0;
      default:
        return "";
    }
  }, []);

  const usrList = useErpTableList(rows, getComparable, "email");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Utilisateurs</CardTitle>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
            Actualiser
          </Button>
          <Button type="button" size="sm" className="gap-1" onClick={() => setCreateOpen(true)}>
            <UserPlus className="size-4" />
            Nouvel utilisateur
          </Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {usrList.showTop ? (
          <ErpTablePaginationBar
            page={usrList.page}
            totalPages={usrList.totalPages}
            total={usrList.total}
            pageSize={usrList.pageSize}
            onPageChange={usrList.setPage}
          />
        ) : null}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>E-mail</TableHead>
              <TableHead>Nom affiché</TableHead>
              <TableHead>Rôle</TableHead>
              <TableHead>Actif</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usrList.pageSlice.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-mono text-xs">{u.email}</TableCell>
                <TableCell>{u.displayName}</TableCell>
                <TableCell>{roleLabelFr(u.role)}</TableCell>
                <TableCell>{u.isActive ? "Oui" : "Non"}</TableCell>
                <TableCell className="text-right">
                  <div className="flex flex-wrap justify-end gap-1">
                    <ErpViewIconButton onClick={() => void openUserDetail(u.id)} />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      title="Modifier"
                      onClick={() => openEdit(u)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      title="Mot de passe"
                      onClick={() => setPwdRow(u)}
                    >
                      <KeyRound className="size-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!usrList.total && !loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground text-center">
                  Aucun utilisateur
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        {usrList.showBottom ? (
          <ErpTablePaginationBar
            page={usrList.page}
            totalPages={usrList.totalPages}
            total={usrList.total}
            pageSize={usrList.pageSize}
            onPageChange={usrList.setPage}
          />
        ) : null}
      </CardContent>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b px-6 py-4 text-left">
            <DialogTitle className="text-lg">{detailUser?.displayName ?? "Utilisateur"}</DialogTitle>
          </DialogHeader>
          {detailUser ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-4">
              <div className="mb-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="mb-2 font-medium">Infos utilisateur</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">E-mail</span>
                    <div className="font-mono text-xs">{detailUser.email}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Rôle</span>
                    <div>{roleLabelFr(detailUser.role)}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Actif</span>
                    <div>{detailUser.isActive ? "Oui" : "Non"}</div>
                  </div>
                </div>
              </div>
              <Tabs defaultValue="ventes" className="flex min-h-0 flex-1 flex-col gap-3">
                <TabsList className="w-full shrink-0 justify-start sm:w-auto">
                  <TabsTrigger value="ventes">Ventes</TabsTrigger>
                </TabsList>
                <TabsContent value="ventes" className="mt-0 min-h-0 flex-1 overflow-auto">
                  {detailUser.sales?.length ? (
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
                        {detailUser.sales.map((s) => (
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
                    <p className="text-muted-foreground text-sm">
                      Aucune vente liée à ce compte pour l’instant. Les prochaines ventes passées avec cet utilisateur
                      connecté apparaîtront ici.
                    </p>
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouvel utilisateur</DialogTitle>
            <DialogDescription>Création avec mot de passe initial (min. 6 caractères).</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="grid gap-1">
              <Label>E-mail</Label>
              <Input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} type="email" />
            </div>
            <div className="grid gap-1">
              <Label>Nom affiché</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label>Mot de passe</Label>
              <Input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" />
            </div>
            <div className="grid gap-1">
              <Label>Rôle</Label>
              <NativeSelect value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabelFr(r)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void submitCreate()}>
              <Plus className="size-4" />
              Créer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editRow} onOpenChange={(o) => !o && setEditRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier l’utilisateur</DialogTitle>
            <DialogDescription>{editRow?.email}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="grid gap-1">
              <Label>Nom affiché</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label>Rôle</Label>
              <NativeSelect value={editRole} onChange={(e) => setEditRole(e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabelFr(r)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="u-active"
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
              />
              <Label htmlFor="u-active">Compte actif</Label>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditRow(null)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void saveEdit()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pwdRow} onOpenChange={(o) => !o && setPwdRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouveau mot de passe</DialogTitle>
            <DialogDescription>{pwdRow?.email}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1 py-1">
            <Label>Mot de passe</Label>
            <Input value={pwdNew} onChange={(e) => setPwdNew(e.target.value)} type="password" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPwdRow(null)}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void savePassword()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
