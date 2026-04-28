"use client";

import { useCallback, useEffect, useState } from "react";

import { getApiUrl } from "@/lib/api";

export type BootstrapCompany = {
  id: string;
  name: string;
  legalName?: string | null;
  taxId?: string | null;
  rc?: string | null;
  fiscalIf?: string | null;
  patent?: string | null;
  address?: string | null;
  phone?: string | null;
  website?: string | null;
  logoUrl?: string | null;
};

export function useBootstrapMeta() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [company, setCompany] = useState<BootstrapCompany | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const base = process.env.NEXT_PUBLIC_API_URL?.trim();
    if (!base) {
      setError("NEXT_PUBLIC_API_URL manquant (.env.local)");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl("/api/v1/meta/bootstrap"), { cache: "no-store" });
      const body = (await res.json()) as {
        defaultCompanyId?: string;
        company?: BootstrapCompany | null;
      };
      if (!res.ok) {
        throw new Error(`Bootstrap ${res.status}`);
      }
      const id = body.defaultCompanyId ?? null;
      setCompanyId(id);
      setCompany(body.company ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur bootstrap");
      setCompanyId(null);
      setCompany(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { companyId, company, loading, error, reload };
}
