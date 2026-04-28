"use client";

import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

import { type StoreApi, useStore } from "zustand";

import { type FontKey, fontRegistry } from "@/lib/fonts/registry";
import { parseUiLocale } from "@/lib/i18n/ui-locale";
import { getLocalStorageValue } from "@/lib/local-storage.client";
import {
  CONTENT_LAYOUT_VALUES,
  NAVBAR_STYLE_VALUES,
  SIDEBAR_COLLAPSIBLE_VALUES,
  SIDEBAR_VARIANT_VALUES,
} from "@/lib/preferences/layout";
import {
  PREFERENCE_DEFAULTS,
  type ErpPdfDownloadEnabledFlag,
  type IsMultiWarehousesFlag,
  type PosAutoFullscreenFlag,
  type RequireClientPaymentProofFlag,
} from "@/lib/preferences/preferences-config";
import { parseTablePaginationPosition, parseTableRowsPerPage } from "@/lib/preferences/table";
import { THEME_MODE_VALUES, THEME_PRESET_VALUES } from "@/lib/preferences/theme";
import { applyThemeMode, subscribeToSystemTheme } from "@/lib/preferences/theme-utils";

import { createPreferencesStore, type PreferencesState } from "./preferences-store";

const PreferencesStoreContext = createContext<StoreApi<PreferencesState> | null>(null);

const FONT_VALUES = Object.keys(fontRegistry) as FontKey[];

function getSafeValue<T extends string>(raw: string | null, allowed: readonly T[]): T | undefined {
  if (!raw) return undefined;
  return allowed.includes(raw as T) ? (raw as T) : undefined;
}

function readDomState(): Partial<PreferencesState> {
  const root = document.documentElement;

  const themeModeAttr = getSafeValue(root.getAttribute("data-theme-mode"), THEME_MODE_VALUES);
  const resolvedMode = root.classList.contains("dark") ? "dark" : "light";

  return {
    themeMode: themeModeAttr ?? resolvedMode,
    resolvedThemeMode: resolvedMode,
    themePreset: getSafeValue(root.getAttribute("data-theme-preset"), THEME_PRESET_VALUES),
    font: getSafeValue(root.getAttribute("data-font"), FONT_VALUES),
    contentLayout: getSafeValue(root.getAttribute("data-content-layout"), CONTENT_LAYOUT_VALUES),
    navbarStyle: getSafeValue(root.getAttribute("data-navbar-style"), NAVBAR_STYLE_VALUES),
    sidebarVariant: getSafeValue(root.getAttribute("data-sidebar-variant"), SIDEBAR_VARIANT_VALUES),
    sidebarCollapsible: getSafeValue(root.getAttribute("data-sidebar-collapsible"), SIDEBAR_COLLAPSIBLE_VALUES),
  };
}

export const PreferencesStoreProvider = ({
  children,
  themeMode,
  themePreset,
  font,
  contentLayout,
  navbarStyle,
}: {
  children: React.ReactNode;
  themeMode: PreferencesState["themeMode"];
  themePreset: PreferencesState["themePreset"];
  font: PreferencesState["font"];
  contentLayout: PreferencesState["contentLayout"];
  navbarStyle: PreferencesState["navbarStyle"];
}) => {
  const [store] = useState<StoreApi<PreferencesState>>(() =>
    createPreferencesStore({
      themeMode,
      themePreset,
      font,
      contentLayout,
      navbarStyle,
    }),
  );

  const domSnapshotRef = useRef<Partial<PreferencesState> | null>(null);

  useEffect(() => {
    const domState = readDomState();
    domSnapshotRef.current = domState;

    store.setState((prev) => ({
      ...prev,
      ...domState,
      isSynced: true,
    }));
  }, [store]);

  useEffect(() => {
    const rows = parseTableRowsPerPage(getLocalStorageValue("table_rows_per_page"));
    const pos = parseTablePaginationPosition(getLocalStorageValue("table_pagination_position"));
    const proofRaw = getLocalStorageValue("require_client_payment_proof");
    const requireClientPaymentProof: RequireClientPaymentProofFlag =
      proofRaw === "1" ? "1" : PREFERENCE_DEFAULTS.require_client_payment_proof;
    const uiLocale = parseUiLocale(getLocalStorageValue("ui_locale"));
    const multiRaw = getLocalStorageValue("is_multi_warehouses");
    const isMultiWarehouses: IsMultiWarehousesFlag =
      multiRaw === "0" ? "0" : multiRaw === "1" ? "1" : PREFERENCE_DEFAULTS.is_multi_warehouses;
    const fsRaw = getLocalStorageValue("pos_auto_fullscreen");
    const posAutoFullscreen: PosAutoFullscreenFlag =
      fsRaw === "1" ? "1" : fsRaw === "0" ? "0" : PREFERENCE_DEFAULTS.pos_auto_fullscreen;
    const pdfDlRaw = getLocalStorageValue("erp_pdf_download_enabled");
    const erpPdfDownloadEnabled: ErpPdfDownloadEnabledFlag =
      pdfDlRaw === "0" ? "0" : pdfDlRaw === "1" ? "1" : PREFERENCE_DEFAULTS.erp_pdf_download_enabled;
    store.setState((prev) => ({
      ...prev,
      tableRowsPerPage: rows,
      tablePaginationPosition: pos,
      requireClientPaymentProof,
      uiLocale,
      isMultiWarehouses,
      posAutoFullscreen,
      erpPdfDownloadEnabled,
    }));
  }, [store]);

  useEffect(() => {
    let unsubscribeMedia: (() => void) | undefined;

    const applyFromMode = (mode: PreferencesState["themeMode"]) => {
      unsubscribeMedia?.();
      const resolved = applyThemeMode(mode);
      store.setState((prev) => ({ ...prev, resolvedThemeMode: resolved }));

      if (mode === "system") {
        unsubscribeMedia = subscribeToSystemTheme(() => {
          const next = applyThemeMode("system");
          store.setState((prev) => ({ ...prev, resolvedThemeMode: next }));
        });
      }
    };

    const startMode = domSnapshotRef.current?.themeMode ?? store.getState().themeMode;
    applyFromMode(startMode);

    const unsubscribeStore = store.subscribe((s, p) => {
      if (s.themeMode !== p.themeMode) applyFromMode(s.themeMode);
    });

    return () => {
      unsubscribeMedia?.();
      unsubscribeStore();
    };
  }, [store]);

  return (
    <PreferencesStoreContext.Provider value={store}>
      <UiLocaleHtmlEffect />
      {children}
    </PreferencesStoreContext.Provider>
  );
};

export const usePreferencesStore = <T,>(selector: (state: PreferencesState) => T): T => {
  const store = useContext(PreferencesStoreContext);
  if (!store) throw new Error("Missing PreferencesStoreProvider");
  return useStore(store, selector);
};

function UiLocaleHtmlEffect(): ReactNode {
  const locale = usePreferencesStore((s) => s.uiLocale);
  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale === "ar" ? "ar" : "fr";
    root.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);
  return null;
}
