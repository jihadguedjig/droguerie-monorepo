"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Loader2, Save, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type BootstrapCompany, useBootstrapMeta } from "@/hooks/use-bootstrap-meta";
import { apiFetchJson, getApiUrl, resolveMediaUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

type CompanyApiRow = BootstrapCompany & { createdAt: string; updatedAt: string };

export function CompanyPanel() {
  const token = useAuthStore((s) => s.token);
  const { companyId, loading: bootLoading, error: bootErr, reload: reloadBootstrap } = useBootstrapMeta();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [rc, setRc] = useState("");
  const [fiscalIf, setFiscalIf] = useState("");
  const [patent, setPatent] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const logoFileRef = useRef<HTMLInputElement>(null);

  const hydrate = useCallback((c: BootstrapCompany) => {
    setName(c.name ?? "");
    setLegalName(c.legalName ?? "");
    setTaxId(c.taxId ?? "");
    setRc(c.rc ?? "");
    setFiscalIf(c.fiscalIf ?? "");
    setPatent(c.patent ?? "");
    setAddress(c.address ?? "");
    setPhone(c.phone ?? "");
    setWebsite(c.website ?? "");
    setLogoUrl(c.logoUrl ?? "");
  }, []);

  const load = useCallback(async () => {
    if (!token || !companyId) {
      return;
    }
    setLoading(true);
    try {
      const row = await apiFetchJson<CompanyApiRow>(`/api/v1/companies/${encodeURIComponent(companyId)}`, {
        accessToken: token,
      });
      hydrate(row);
    } catch (e) {
      toast.error("Société", { description: e instanceof Error ? e.message : "Erreur de chargement" });
    } finally {
      setLoading(false);
    }
  }, [token, companyId, hydrate]);

  useEffect(() => {
    void load();
  }, [load]);

  const uploadLogoFile = useCallback(
    async (file: File) => {
      if (!token) {
        toast.error("Session expirée");
        return;
      }
      if (!file.type.startsWith("image/")) {
        toast.error("Format non pris en charge", { description: "Utilisez une image (JPEG, PNG, WebP ou GIF)." });
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Fichier trop volumineux", { description: "Maximum 5 Mo." });
        return;
      }
      setLogoUploading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(getApiUrl("/api/v1/media/upload?scope=company"), {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
        const text = await res.text();
        let data: { imageUrl?: string; message?: string } = {};
        if (text) {
          try {
            data = JSON.parse(text) as { imageUrl?: string; message?: string };
          } catch {
            data = {};
          }
        }
        if (!res.ok) {
          throw new Error(data.message ?? `HTTP ${res.status}`);
        }
        if (!data.imageUrl) {
          throw new Error("Réponse serveur invalide");
        }
        setLogoUrl(data.imageUrl);
        toast.success("Logo importé");
      } catch (e) {
        toast.error("Envoi du logo", { description: e instanceof Error ? e.message : "Erreur réseau" });
      } finally {
        setLogoUploading(false);
      }
    },
    [token],
  );

  const submit = async () => {
    if (!token || !companyId) {
      toast.error("Session ou société manquante");
      return;
    }
    if (!name.trim()) {
      toast.error("Le nom commercial est obligatoire");
      return;
    }
    setSaving(true);
    try {
      await apiFetchJson<CompanyApiRow>(`/api/v1/companies/${encodeURIComponent(companyId)}`, {
        method: "PATCH",
        accessToken: token,
        body: JSON.stringify({
          name: name.trim(),
          legalName: legalName.trim() || null,
          taxId: taxId.trim() || null,
          rc: rc.trim() || null,
          fiscalIf: fiscalIf.trim() || null,
          patent: patent.trim() || null,
          address: address.trim() || null,
          phone: phone.trim() || null,
          website: website.trim() || null,
          logoUrl: logoUrl.trim() || null,
        }),
      });
      toast.success("Société enregistrée");
      void reloadBootstrap();
      void load();
    } catch (e) {
      toast.error("Enregistrement", { description: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setSaving(false);
    }
  };

  if (bootErr) {
    return <p className="text-destructive text-sm">{bootErr}</p>;
  }
  if (bootLoading || !companyId) {
    return (
      <p className="flex items-center gap-2 text-muted-foreground text-sm">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Chargement…
      </p>
    );
  }

  const logoPreview = logoUrl.trim() ? resolveMediaUrl(logoUrl.trim()) : "";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Identité & mentions légales</CardTitle>
        <CardDescription>
          Ces informations alimentent l’en-tête des factures officielles et le libellé du magasin (barre latérale). Logo
          : glisser-déposer ou parcourir ; vous pouvez aussi coller une URL manuellement.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? (
          <p className="flex items-center gap-2 text-muted-foreground text-sm">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Lecture des données…
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="co-name">Nom commercial</Label>
            <Input id="co-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="organization" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="co-legal">Raison sociale (libellé légal)</Label>
            <Input id="co-legal" value={legalName} onChange={(e) => setLegalName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="co-ice">ICE</Label>
            <Input id="co-ice" value={taxId} onChange={(e) => setTaxId(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="co-rc">RC</Label>
            <Input id="co-rc" value={rc} onChange={(e) => setRc(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="co-if">IF (identifiant fiscal)</Label>
            <Input id="co-if" value={fiscalIf} onChange={(e) => setFiscalIf(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="co-patent">Patente</Label>
            <Input id="co-patent" value={patent} onChange={(e) => setPatent(e.target.value)} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="co-addr">Adresse</Label>
            <Textarea id="co-addr" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="co-phone">Téléphone</Label>
            <Input id="co-phone" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="co-web">Site web</Label>
            <Input id="co-web" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://…" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Logo</Label>
            <input
              ref={logoFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) {
                  void uploadLogoFile(f);
                }
              }}
            />
            {/* biome-ignore lint/a11y/noStaticElementInteractions: zone dédiée glisser-déposer (fichier) */}
            <div
              className={cn(
                "rounded-lg border-2 border-dashed p-6 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                dragOver ? "border-primary bg-primary/5" : "border-muted-foreground/30 bg-muted/20",
                logoUploading && "pointer-events-none opacity-60",
              )}
              onDragEnter={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOver(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.currentTarget === e.target) {
                  setDragOver(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) {
                  void uploadLogoFile(f);
                }
              }}
            >
              {logoUploading ? (
                <Loader2 className="mx-auto size-8 animate-spin text-muted-foreground" aria-hidden />
              ) : (
                <Upload className="mx-auto mb-2 size-8 text-muted-foreground" aria-hidden />
              )}
              <p className="text-sm">
                Déposez une image ici ou{" "}
                <button
                  type="button"
                  className="font-medium text-primary underline underline-offset-2"
                  onClick={() => logoFileRef.current?.click()}
                >
                  parcourir
                </button>
              </p>
              <p className="mt-1 text-muted-foreground text-xs">JPEG, PNG, WebP, GIF — max 5 Mo</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-logo" className="font-normal text-muted-foreground text-xs">
                URL du logo (optionnel, si déjà hébergée ailleurs)
              </Label>
              <Input
                id="co-logo"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="/api/v1/media/company/… ou https://…"
              />
            </div>
            {logoPreview ? (
              <div className="flex items-center gap-3 rounded-md border border-border bg-muted/30 p-2">
                {/* biome-ignore lint/performance/noImgElement: prévisualisation URL dynamique */}
                <img src={logoPreview} alt="" className="size-14 rounded border object-contain" />
                <span className="text-muted-foreground text-xs">Aperçu</span>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" className="gap-2" onClick={() => void submit()} disabled={saving || loading}>
            {saving ? (
              <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
            ) : (
              <Save className="size-4 shrink-0" aria-hidden />
            )}
            Enregistrer
          </Button>
          <Button type="button" variant="outline" onClick={() => void load()} disabled={loading || saving}>
            Recharger
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
