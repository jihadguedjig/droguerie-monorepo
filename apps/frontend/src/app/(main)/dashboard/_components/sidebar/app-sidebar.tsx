"use client";

import Link from "next/link";
import { useMemo } from "react";

import { CircleHelp, ClipboardList, Command, Database, File, Search, Settings } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { APP_CONFIG } from "@/config/app-config";
import { rootUser } from "@/data/users";
import { useBootstrapMeta } from "@/hooks/use-bootstrap-meta";
import { resolveMediaUrl } from "@/lib/api";
import { getSidebarNavForRole } from "@/navigation/sidebar/sidebar-items";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";
import { useAuthStore } from "@/stores/auth-store";

import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";

function sessionNavUser(session: { displayName: string | null; email: string } | null) {
  if (!session) {
    return { name: rootUser.name, email: rootUser.email, avatar: rootUser.avatar };
  }
  return {
    name: session.displayName?.trim() || session.email,
    email: session.email,
    avatar: "",
  };
}

const _data = {
  navSecondary: [
    {
      title: "Settings",
      url: "#",
      icon: Settings,
    },
    {
      title: "Get Help",
      url: "#",
      icon: CircleHelp,
    },
    {
      title: "Search",
      url: "#",
      icon: Search,
    },
  ],
  documents: [
    {
      name: "Data Library",
      url: "#",
      icon: Database,
    },
    {
      name: "Reports",
      url: "#",
      icon: ClipboardList,
    },
    {
      name: "Word Assistant",
      url: "#",
      icon: File,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const sessionUser = useAuthStore((s) => s.user);
  const userRole = sessionUser?.role;
  const navUser = sessionNavUser(sessionUser);
  const isMultiWarehouses = usePreferencesStore((s) => s.isMultiWarehouses === "1");
  const navGroups = useMemo(() => {
    const base = getSidebarNavForRole(userRole);
    if (isMultiWarehouses) {
      return base;
    }
    return base.map((g) => ({
      ...g,
      items: g.items.filter((it) => it.url !== "/dashboard/erp/warehouses"),
    }));
  }, [userRole, isMultiWarehouses]);
  const { company } = useBootstrapMeta();
  const brandName = company?.name?.trim() || APP_CONFIG.name;
  const logoSrc = company?.logoUrl ? resolveMediaUrl(company.logoUrl) : null;
  const { sidebarVariant, sidebarCollapsible, isSynced } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.sidebarVariant,
      sidebarCollapsible: s.sidebarCollapsible,
      isSynced: s.isSynced,
    })),
  );

  const variant = isSynced ? sidebarVariant : props.variant;
  const collapsible = isSynced ? sidebarCollapsible : props.collapsible;

  return (
    <Sidebar {...props} variant={variant} collapsible={collapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link prefetch={false} href="/dashboard/erp" className="gap-2">
                {logoSrc ? (
                  <img src={logoSrc} alt="" className="size-7 shrink-0 rounded-md border border-border/60 bg-background object-contain" />
                ) : (
                  <Command />
                )}
                <span className="font-semibold text-base">{brandName}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navGroups} />
        {/* <NavDocuments items={data.documents} /> */}
        {/* <NavSecondary items={data.navSecondary} className="mt-auto" /> */}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={navUser} />
      </SidebarFooter>
    </Sidebar>
  );
}
