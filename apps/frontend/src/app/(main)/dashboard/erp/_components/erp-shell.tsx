"use client";

import type { ReactNode } from "react";

import { usePathname } from "next/navigation";

import { translateNavTitle } from "@/lib/i18n/nav-ar";
import { parseUiLocale } from "@/lib/i18n/ui-locale";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

export function ErpShell({
  title,
  description,
  children,
}: {
  readonly title: string;
  readonly description?: string;
  readonly children?: ReactNode;
}) {
  const pathname = usePathname();
  const uiLocale = usePreferencesStore((s) => parseUiLocale(s.uiLocale));
  const displayTitle = translateNavTitle(pathname, title, uiLocale);

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{displayTitle}</h1>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}
