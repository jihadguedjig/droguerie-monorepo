"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { Spinner } from "@/components/ui/spinner";
import { canAccessDashboardPath, isCashierRole } from "@/lib/access/roles";
import { useAuthStore } from "@/stores/auth-store";

import { TrackDashboardHistory } from "./track-dashboard-history";

export function DashboardAuthGate({ children }: { readonly children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const finish = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
    if (useAuthStore.persist.hasHydrated()) {
      setHydrated(true);
    }
    return finish;
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    if (!token) {
      const next = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/auth/v1/login${next}`);
      return;
    }
    if (pathname?.startsWith("/dashboard") && isCashierRole(user?.role)) {
      router.replace("/pos");
      return;
    }
    if (pathname && !canAccessDashboardPath(user?.role, pathname)) {
      router.replace("/dashboard/erp");
    }
  }, [hydrated, token, user?.role, router, pathname]);

  if (!hydrated || !token) {
    return (
      <div className="flex h-[50vh] items-center justify-center gap-2 text-muted-foreground text-sm">
        <Spinner className="size-5" />
        Chargement…
      </div>
    );
  }

  if (pathname?.startsWith("/dashboard") && isCashierRole(user?.role)) {
    return (
      <div className="flex h-[50vh] items-center justify-center gap-2 text-muted-foreground text-sm">
        <Spinner className="size-5" />
        Redirection caisse…
      </div>
    );
  }

  if (pathname && !canAccessDashboardPath(user?.role, pathname)) {
    return (
      <div className="flex h-[50vh] items-center justify-center gap-2 text-muted-foreground text-sm">
        <Spinner className="size-5" />
        Retour au magasin…
      </div>
    );
  }

  return (
    <>
      <TrackDashboardHistory />
      {children}
    </>
  );
}
