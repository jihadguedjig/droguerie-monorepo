"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { apiFetchJson } from "@/lib/api";
import { roleLabelFr } from "@/lib/access/roles";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

type PermRow = { id: string; key: string; label: string; groupKey: string; sortOrder: number };

export function AdminRolesPanel() {
  const token = useAuthStore((s) => s.token);
  const [permissions, setPermissions] = useState<PermRow[]>([]);
  const [granted, setGranted] = useState<Record<string, string[]>>({});
  const [editableRoles, setEditableRoles] = useState<string[]>(["MANAGER", "CASHIER"]);
  const [selectedRole, setSelectedRole] = useState<string>("MANAGER");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetchJson<{
        permissions: PermRow[];
        granted: Record<string, string[]>;
        editableRoles: string[];
      }>("/api/v1/admin/roles/matrix", { accessToken: token });
      setPermissions(data.permissions);
      setGranted(data.granted);
      setEditableRoles(data.editableRoles?.length ? data.editableRoles : ["MANAGER", "CASHIER"]);
    } catch (e) {
      toast.error("Matrice des droits", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const keys = granted[selectedRole] ?? [];
    setSelectedKeys(new Set(keys));
  }, [granted, selectedRole]);

  const byGroup = useMemo(() => {
    const m = new Map<string, PermRow[]>();
    for (const p of permissions) {
      const g = p.groupKey || "general";
      const arr = m.get(g) ?? [];
      arr.push(p);
      m.set(g, arr);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  const toggle = (key: string) => {
    setSelectedKeys((prev) => {
      const n = new Set(prev);
      if (n.has(key)) {
        n.delete(key);
      } else {
        n.add(key);
      }
      return n;
    });
  };

  const save = async () => {
    if (!token) {
      return;
    }
    try {
      await apiFetchJson(`/api/v1/admin/roles/${selectedRole}`, {
        method: "PUT",
        accessToken: token,
        body: JSON.stringify({ permissionKeys: [...selectedKeys] }),
      });
      toast.success("Droits enregistrés", { description: roleLabelFr(selectedRole) });
      void load();
    } catch (e) {
      toast.error("Enregistrement", { description: e instanceof Error ? e.message : "Erreur" });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <CardTitle className="text-base">Rôles & permissions</CardTitle>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label className="text-xs">Rôle à configurer</Label>
            <NativeSelect className="h-9 w-[200px]" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
              {editableRoles.map((r) => (
                <option key={r} value={r}>
                  {roleLabelFr(r)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button type="button" variant="secondary" size="sm" className="h-9" onClick={() => void load()} disabled={loading}>
            Actualiser
          </Button>
          <Button type="button" size="sm" className="h-9" onClick={() => void save()}>
            Enregistrer
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="text-muted-foreground text-sm">
          Le rôle <strong>Administrateur</strong> dispose de tous les droits (non listé ici). Cochez les permissions pour le
          rôle sélectionné.
        </p>
        {byGroup.map(([group, items]) => (
          <div key={group}>
            <h3 className="mb-2 font-medium text-sm capitalize">{group}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {items.map((p) => {
                const on = selectedKeys.has(p.key);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => toggle(p.key)}
                      className={cn(
                        "flex w-full items-start gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors",
                        on ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
                      )}
                    >
                      <span className="mt-0.5 font-mono text-xs text-muted-foreground">{on ? "✓" : "○"}</span>
                      <span>
                        <span className="font-medium">{p.label}</span>
                        <span className="block font-mono text-[10px] text-muted-foreground">{p.key}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
