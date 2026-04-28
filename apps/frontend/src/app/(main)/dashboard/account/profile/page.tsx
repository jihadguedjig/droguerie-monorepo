"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetchJson } from "@/lib/api";
import { roleLabelFr } from "@/lib/access/roles";
import { useAuthStore } from "@/stores/auth-store";
import { toast } from "sonner";

export default function AccountProfilePage() {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const patchUser = useAuthStore((s) => s.patchUser);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName?.trim() || "");
  }, [user?.displayName]);

  const save = async () => {
    if (!token) {
      return;
    }
    const name = displayName.trim();
    if (!name) {
      toast.error("Nom affiché requis");
      return;
    }
    setSaving(true);
    try {
      const u = await apiFetchJson<{
        id: string;
        email: string;
        displayName: string | null;
        role: string;
        permissions?: string[];
      }>("/api/v1/auth/me", {
        method: "PATCH",
        accessToken: token,
        body: JSON.stringify({ displayName: name }),
      });
      patchUser({ displayName: u.displayName });
      toast.success("Profil mis à jour");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ErpShell
      title="Mon profil"
      description="Nom affiché utilisé dans l’application. L’e-mail ne peut pas être modifié ici."
    >
      <div className="max-w-lg space-y-4">
        <div className="flex gap-2 text-sm">
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/account/password">Mot de passe</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/account/activity">Historique</Link>
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Informations</CardTitle>
            <CardDescription>
              {user?.email} · {roleLabelFr(user?.role)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="disp">Nom affiché</Label>
              <Input id="disp" value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" />
            </div>
            <Button type="button" onClick={() => void save()} disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </ErpShell>
  );
}
