"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { canUseAdminDashboard, roleLabelFr } from "@/lib/access/roles";
import { getInitials } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { PosAuthGate } from "./pos-auth-gate";

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <time className="text-muted-foreground tabular-nums text-sm sm:text-base" dateTime={now.toISOString()}>
      {now.toLocaleString("fr-FR", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })}
    </time>
  );
}

export function PosShell({ children }: { readonly children: ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);
  const showAdmin = canUseAdminDashboard(user?.role);
  const label = user?.displayName || user?.email || "—";
  const posAutoFullscreen = usePreferencesStore((s) => s.posAutoFullscreen === "1");

  useEffect(() => {
    return () => {
      if (document.fullscreenElement === document.documentElement) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (!posAutoFullscreen || !token) {
      return;
    }

    const requestFs = async () => {
      if (document.fullscreenElement != null) {
        return;
      }
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        /* navigateur : souvent réservé à une action utilisateur */
      }
    };

    void requestFs();

    const ac = new AbortController();
    const onGesture = () => {
      void requestFs();
    };
    document.addEventListener("pointerdown", onGesture, { capture: true, signal: ac.signal, once: true });
    document.addEventListener("keydown", onGesture, { capture: true, signal: ac.signal, once: true });

    return () => {
      ac.abort();
    };
  }, [posAutoFullscreen, token]);

  return (
    <PosAuthGate>
      <div className="flex h-dvh max-h-dvh min-h-0 flex-col overflow-hidden bg-background">
        <header className="shrink-0 border-b bg-card px-3 py-2 shadow-sm sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
              <div className="min-w-0">
                <div className="font-semibold text-lg tracking-tight">Caisse</div>
                <div className="hidden text-muted-foreground text-xs sm:block">Vente · encaissement</div>
              </div>
              <Clock />
            </div>
            <div className="flex items-center gap-2">
              {showAdmin ? (
                <Button asChild variant="outline" size="lg" className="touch-manipulation">
                  <Link prefetch={false} href="/dashboard/erp">
                    Retour magasin
                  </Link>
                </Button>
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    className="max-w-[200px] touch-manipulation truncate font-medium"
                  >
                    {getInitials(label)}
                    <span className="ml-2 hidden max-w-[140px] truncate sm:inline">{label}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  <div className="px-2 py-1.5 text-muted-foreground text-xs">{user?.email}</div>
                  <div className="px-2 pb-1.5 text-muted-foreground text-xs">{roleLabelFr(user?.role)}</div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      logout();
                      router.replace("/auth/v1/login");
                    }}
                  >
                    <LogOut className="size-4" />
                    Déconnexion
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </PosAuthGate>
  );
}
