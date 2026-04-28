"use client";

import { Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type FontKey, fontOptions } from "@/lib/fonts/registry";
import type { UiLocale } from "@/lib/i18n/ui-locale";
import { getUiMessage } from "@/lib/i18n/ui-messages";
import type { ContentLayout, NavbarStyle, SidebarCollapsible, SidebarVariant } from "@/lib/preferences/layout";
import {
  applyContentLayout,
  applyFont,
  applyNavbarStyle,
  applySidebarCollapsible,
  applySidebarVariant,
} from "@/lib/preferences/layout-utils";
import {
  type ErpPdfDownloadEnabledFlag,
  PREFERENCE_DEFAULTS,
  type IsMultiWarehousesFlag,
  type PosAutoFullscreenFlag,
  type RequireClientPaymentProofFlag,
} from "@/lib/preferences/preferences-config";
import { persistPreference } from "@/lib/preferences/preferences-storage";
import {
  TABLE_PAGE_SIZE_VALUES,
  TABLE_PAGINATION_POSITION_VALUES,
  type TablePaginationPosition,
  type TableRowsPerPage,
} from "@/lib/preferences/table";
import { THEME_PRESET_OPTIONS, type ThemeMode, type ThemePreset } from "@/lib/preferences/theme";
import { applyThemePreset } from "@/lib/preferences/theme-utils";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

export function LayoutControls() {
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const resolvedThemeMode = usePreferencesStore((s) => s.resolvedThemeMode);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const themePreset = usePreferencesStore((s) => s.themePreset);
  const setThemePreset = usePreferencesStore((s) => s.setThemePreset);
  const contentLayout = usePreferencesStore((s) => s.contentLayout);
  const setContentLayout = usePreferencesStore((s) => s.setContentLayout);
  const navbarStyle = usePreferencesStore((s) => s.navbarStyle);
  const setNavbarStyle = usePreferencesStore((s) => s.setNavbarStyle);
  const variant = usePreferencesStore((s) => s.sidebarVariant);
  const setSidebarVariant = usePreferencesStore((s) => s.setSidebarVariant);
  const collapsible = usePreferencesStore((s) => s.sidebarCollapsible);
  const setSidebarCollapsible = usePreferencesStore((s) => s.setSidebarCollapsible);
  const font = usePreferencesStore((s) => s.font);
  const setFont = usePreferencesStore((s) => s.setFont);
  const tableRowsPerPage = usePreferencesStore((s) => s.tableRowsPerPage);
  const setTableRowsPerPage = usePreferencesStore((s) => s.setTableRowsPerPage);
  const tablePaginationPosition = usePreferencesStore((s) => s.tablePaginationPosition);
  const setTablePaginationPosition = usePreferencesStore((s) => s.setTablePaginationPosition);
  const requireClientPaymentProof = usePreferencesStore((s) => s.requireClientPaymentProof);
  const setRequireClientPaymentProof = usePreferencesStore((s) => s.setRequireClientPaymentProof);
  const isMultiWarehouses = usePreferencesStore((s) => s.isMultiWarehouses);
  const setIsMultiWarehouses = usePreferencesStore((s) => s.setIsMultiWarehouses);
  const posAutoFullscreen = usePreferencesStore((s) => s.posAutoFullscreen);
  const setPosAutoFullscreen = usePreferencesStore((s) => s.setPosAutoFullscreen);
  const erpPdfDownloadEnabled = usePreferencesStore((s) => s.erpPdfDownloadEnabled);
  const setErpPdfDownloadEnabled = usePreferencesStore((s) => s.setErpPdfDownloadEnabled);
  const uiLocale = usePreferencesStore((s) => s.uiLocale);
  const setUiLocale = usePreferencesStore((s) => s.setUiLocale);

  const onThemePresetChange = async (preset: ThemePreset) => {
    applyThemePreset(preset);
    setThemePreset(preset);
    persistPreference("theme_preset", preset);
  };

  const onThemeModeChange = async (mode: ThemeMode | "") => {
    if (!mode) return;
    setThemeMode(mode);
    persistPreference("theme_mode", mode);
  };

  const onContentLayoutChange = async (layout: ContentLayout | "") => {
    if (!layout) return;
    applyContentLayout(layout);
    setContentLayout(layout);
    persistPreference("content_layout", layout);
  };

  const onNavbarStyleChange = async (style: NavbarStyle | "") => {
    if (!style) return;
    applyNavbarStyle(style);
    setNavbarStyle(style);
    persistPreference("navbar_style", style);
  };

  const onSidebarStyleChange = async (value: SidebarVariant | "") => {
    if (!value) return;
    setSidebarVariant(value);
    applySidebarVariant(value);
    persistPreference("sidebar_variant", value);
  };

  const onSidebarCollapseModeChange = async (value: SidebarCollapsible | "") => {
    if (!value) return;
    setSidebarCollapsible(value);
    applySidebarCollapsible(value);
    persistPreference("sidebar_collapsible", value);
  };

  const onFontChange = async (value: FontKey | "") => {
    if (!value) return;
    applyFont(value);
    setFont(value);
    persistPreference("font", value);
  };

  const onTableRowsPerPageChange = async (value: TableRowsPerPage | "") => {
    if (!value) {
      return;
    }
    setTableRowsPerPage(value);
    await persistPreference("table_rows_per_page", String(value));
  };

  const onTablePaginationPositionChange = async (value: TablePaginationPosition | "") => {
    if (!value) {
      return;
    }
    setTablePaginationPosition(value);
    await persistPreference("table_pagination_position", value);
  };

  const onRequireClientPaymentProofChange = async (checked: boolean) => {
    const next: RequireClientPaymentProofFlag = checked ? "1" : "0";
    setRequireClientPaymentProof(next);
    await persistPreference("require_client_payment_proof", next);
  };

  const onIsMultiWarehousesChange = async (checked: boolean) => {
    const next: IsMultiWarehousesFlag = checked ? "1" : "0";
    setIsMultiWarehouses(next);
    await persistPreference("is_multi_warehouses", next);
  };

  const onPosAutoFullscreenChange = async (checked: boolean) => {
    const next: PosAutoFullscreenFlag = checked ? "1" : "0";
    setPosAutoFullscreen(next);
    await persistPreference("pos_auto_fullscreen", next);
  };

  const onErpPdfDownloadEnabledChange = async (checked: boolean) => {
    const next: ErpPdfDownloadEnabledFlag = checked ? "1" : "0";
    setErpPdfDownloadEnabled(next);
    await persistPreference("erp_pdf_download_enabled", next);
  };

  const onUiLocaleChange = async (value: string) => {
    if (value !== "fr" && value !== "ar") {
      return;
    }
    const next = value as UiLocale;
    setUiLocale(next);
    await persistPreference("ui_locale", next);
  };

  const handleRestore = () => {
    onThemePresetChange(PREFERENCE_DEFAULTS.theme_preset);
    onThemeModeChange(PREFERENCE_DEFAULTS.theme_mode);
    onContentLayoutChange(PREFERENCE_DEFAULTS.content_layout);
    onNavbarStyleChange(PREFERENCE_DEFAULTS.navbar_style);
    onSidebarStyleChange(PREFERENCE_DEFAULTS.sidebar_variant);
    onSidebarCollapseModeChange(PREFERENCE_DEFAULTS.sidebar_collapsible);
    onFontChange(PREFERENCE_DEFAULTS.font);
    void onTableRowsPerPageChange(PREFERENCE_DEFAULTS.table_rows_per_page);
    void onTablePaginationPositionChange(PREFERENCE_DEFAULTS.table_pagination_position);
    void onRequireClientPaymentProofChange(false);
    void persistPreference("ui_locale", PREFERENCE_DEFAULTS.ui_locale);
    setUiLocale(PREFERENCE_DEFAULTS.ui_locale);
    void persistPreference("is_multi_warehouses", PREFERENCE_DEFAULTS.is_multi_warehouses);
    setIsMultiWarehouses(PREFERENCE_DEFAULTS.is_multi_warehouses);
    void persistPreference("pos_auto_fullscreen", PREFERENCE_DEFAULTS.pos_auto_fullscreen);
    setPosAutoFullscreen(PREFERENCE_DEFAULTS.pos_auto_fullscreen);
    void persistPreference("erp_pdf_download_enabled", PREFERENCE_DEFAULTS.erp_pdf_download_enabled);
    setErpPdfDownloadEnabled(PREFERENCE_DEFAULTS.erp_pdf_download_enabled);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="icon">
          <Settings />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(100vw-1.5rem,22rem)] p-0">
        <div className="flex max-h-[min(85vh,34rem)] flex-col">
          <div className="space-y-1.5 border-b px-4 py-3">
            <h4 className="font-medium text-sm leading-none">Preferences</h4>
            <p className="text-muted-foreground text-xs">Customize your dashboard layout preferences.</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-3">
            <div className="space-y-3 **:data-[slot=toggle-group]:w-full **:data-[slot=toggle-group-item]:flex-1 **:data-[slot=toggle-group-item]:text-xs">
            <div className="space-y-1">
              <Label className="font-medium text-xs">Theme Preset</Label>
              <Select value={themePreset} onValueChange={onThemePresetChange}>
                <SelectTrigger size="sm" className="w-full text-xs">
                  <SelectValue placeholder="Preset" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {THEME_PRESET_OPTIONS.map((preset) => (
                      <SelectItem key={preset.value} className="text-xs" value={preset.value}>
                        <span
                          className="size-2.5 rounded-full"
                          style={{
                            backgroundColor:
                              (resolvedThemeMode ?? "light") === "dark" ? preset.primary.dark : preset.primary.light,
                          }}
                        />
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">Fonts</Label>
              <Select value={font} onValueChange={onFontChange}>
                <SelectTrigger size="sm" className="w-full text-xs">
                  <SelectValue placeholder="Select font" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {fontOptions.map((font) => (
                      <SelectItem key={font.key} className="text-xs" value={font.key}>
                        {font.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">{getUiMessage(uiLocale, "languageLabel")} · Langue</Label>
              <Select value={uiLocale} onValueChange={(v) => void onUiLocaleChange(v)}>
                <SelectTrigger size="sm" className="w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem className="text-xs" value="fr">
                      Français
                    </SelectItem>
                    <SelectItem className="text-xs" value="ar">
                      العربية
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">Theme Mode</Label>
              <ToggleGroup
                size="sm"
                variant="outline"
                type="single"
                value={themeMode}
                onValueChange={onThemeModeChange}
              >
                <ToggleGroupItem value="light" aria-label="Toggle light">
                  Light
                </ToggleGroupItem>
                <ToggleGroupItem value="dark" aria-label="Toggle dark">
                  Dark
                </ToggleGroupItem>
                <ToggleGroupItem value="system" aria-label="Toggle system">
                  System
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">Page Layout</Label>
              <ToggleGroup
                size="sm"
                variant="outline"
                type="single"
                value={contentLayout}
                onValueChange={onContentLayoutChange}
              >
                <ToggleGroupItem value="centered" aria-label="Toggle centered">
                  Centered
                </ToggleGroupItem>
                <ToggleGroupItem value="full-width" aria-label="Toggle full-width">
                  Full Width
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">Navbar Behavior</Label>
              <ToggleGroup
                size="sm"
                variant="outline"
                type="single"
                value={navbarStyle}
                onValueChange={onNavbarStyleChange}
              >
                <ToggleGroupItem value="sticky" aria-label="Toggle sticky">
                  Sticky
                </ToggleGroupItem>
                <ToggleGroupItem value="scroll" aria-label="Toggle scroll">
                  Scroll
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">Sidebar Style</Label>
              <ToggleGroup
                size="sm"
                variant="outline"
                type="single"
                value={variant}
                onValueChange={onSidebarStyleChange}
              >
                <ToggleGroupItem value="inset" aria-label="Toggle inset">
                  Inset
                </ToggleGroupItem>
                <ToggleGroupItem value="sidebar" aria-label="Toggle sidebar">
                  Sidebar
                </ToggleGroupItem>
                <ToggleGroupItem value="floating" aria-label="Toggle floating">
                  Floating
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">Sidebar Collapse Mode</Label>
              <ToggleGroup
                size="sm"
                variant="outline"
                type="single"
                value={collapsible}
                onValueChange={onSidebarCollapseModeChange}
              >
                <ToggleGroupItem value="icon" aria-label="Toggle icon">
                  Icon
                </ToggleGroupItem>
                <ToggleGroupItem value="offcanvas" aria-label="Toggle offcanvas">
                  OffCanvas
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">Tableaux ERP — lignes par page</Label>
              <Select
                value={String(tableRowsPerPage)}
                onValueChange={(v) => void onTableRowsPerPageChange(Number(v) as TableRowsPerPage)}
              >
                <SelectTrigger size="sm" className="w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TABLE_PAGE_SIZE_VALUES.map((n) => (
                    <SelectItem key={n} className="text-xs" value={String(n)}>
                      {n} lignes
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="font-medium text-xs">Tableaux ERP — pagination</Label>
              <ToggleGroup
                size="sm"
                variant="outline"
                type="single"
                value={tablePaginationPosition}
                onValueChange={onTablePaginationPositionChange}
              >
                {TABLE_PAGINATION_POSITION_VALUES.map((p) => (
                  <ToggleGroupItem key={p} value={p} className="text-xs capitalize" aria-label={p}>
                    {p === "top" ? "Haut" : p === "bottom" ? "Bas" : "Haut + bas"}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>

            <div className="space-y-2 rounded-md border p-2">
              <Label className="font-medium text-xs">Encaissements clients</Label>
              <div className="flex items-start gap-2">
                <Checkbox
                  id="require-client-payment-proof"
                  checked={requireClientPaymentProof === "1"}
                  onCheckedChange={(v) => void onRequireClientPaymentProofChange(v === true)}
                />
                <label
                  htmlFor="require-client-payment-proof"
                  className="cursor-pointer font-normal text-muted-foreground text-xs leading-snug"
                >
                  Exiger une pièce jointe pour les paiements carte / chèque / virement (photo chèque, reçu carte ou
                  virement)
                </label>
              </div>
            </div>

            <div className="space-y-2 rounded-md border p-2">
              <Label className="font-medium text-xs">Entrepôts</Label>
              <div className="flex items-start gap-2">
                <Checkbox
                  id="is-multi-warehouses"
                  checked={isMultiWarehouses === "1"}
                  onCheckedChange={(v) => void onIsMultiWarehousesChange(v === true)}
                />
                <label
                  htmlFor="is-multi-warehouses"
                  className="cursor-pointer font-normal text-muted-foreground text-xs leading-snug"
                >
                  Mode plusieurs entrepôts (page Entrepôts, sélecteurs, transferts). Désactivé = un seul entrepôt
                  (parcours simplifié).
                </label>
              </div>
            </div>

            <div className="space-y-2 rounded-md border p-2">
              <Label className="font-medium text-xs">Caisse (POS)</Label>
              <div className="flex items-start gap-2">
                <Checkbox
                  id="pos-auto-fullscreen"
                  checked={posAutoFullscreen === "1"}
                  onCheckedChange={(v) => void onPosAutoFullscreenChange(v === true)}
                />
                <label
                  htmlFor="pos-auto-fullscreen"
                  className="cursor-pointer font-normal text-muted-foreground text-xs leading-snug"
                >
                  Plein écran automatique sur la page caisse : au chargement ou au premier clic/touche, la fenêtre
                  passe en plein écran (selon le navigateur).
                </label>
              </div>
            </div>

            <div className="space-y-2 rounded-md border p-2">
              <Label className="font-medium text-xs">Documents PDF (ERP)</Label>
              <div className="flex items-start gap-2">
                <Checkbox
                  id="erp-pdf-download-enabled"
                  checked={erpPdfDownloadEnabled === "1"}
                  onCheckedChange={(v) => void onErpPdfDownloadEnabledChange(v === true)}
                />
                <label
                  htmlFor="erp-pdf-download-enabled"
                  className="cursor-pointer font-normal text-muted-foreground text-xs leading-snug"
                >
                  Autoriser le téléchargement des PDF (ventes, achats, factures, synthèse, ticket depuis la caisse).
                  Désactivé = boutons grisés.
                </label>
              </div>
            </div>

            <Button type="button" size="sm" variant="outline" className="w-full text-xs" onClick={handleRestore}>
              Restore Defaults
            </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
