"use client";

import { useState } from "react";
import Link from "next/link";

import { ErpShell } from "@/app/(main)/dashboard/erp/_components/erp-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetchJson } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { toast } from "sonner";

export default function AccountPasswordPage() {
  const token = useAuthStore((s) => s.token);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!token) {
      return;
    }
    if (next.length < 6) {
      toast.error("Le nouveau mot de passe doit contenir au moins 6 caractères");
      return;
    }
    if (next !== confirm) {
      toast.error("La confirmation ne correspond pas");
      return;
    }
    setSaving(true);
    try {
      await apiFetchJson("/api/v1/auth/me/password", {
        method: "PATCH",
        accessToken: token,
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      toast.success("Mot de passe modifié");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ErpShell title="Mot de passe" description="Changez votre mot de passe de connexion.">
      <div className="max-w-lg space-y-4">
        <Button variant="outline" size="sm" asChild>
          <Link href="/dashboard/account/profile">← Profil</Link>
        </Button>
        <Card>
          <CardHeader>
            <CardTitle>Nouveau mot de passe</CardTitle>
            <CardDescription>Saisissez votre mot de passe actuel pour confirmer.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cur">Mot de passe actuel</Label>
              <Input
                id="cur"
                type="password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nw">Nouveau mot de passe</Label>
              <Input
                id="nw"
                type="password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cf">Confirmer</Label>
              <Input
                id="cf"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <Button type="button" onClick={() => void save()} disabled={saving}>
              {saving ? "Mise à jour…" : "Mettre à jour"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </ErpShell>
  );
}
