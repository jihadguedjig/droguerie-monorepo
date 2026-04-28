/**
 * How each preference should be saved.
 *
 * "client-cookie"  → write cookie on the browser only.
 * "server-cookie"  → write cookie through a Server Action.
 * "localStorage"   → save only on the client (non-layout stuff).
 * "none"           → no saving, resets on reload.
 *
 * Layout-critical prefs (sidebar_variant / sidebar_collapsible)
 * must stay consistent during SSR → so they can’t use localStorage.
 * Others are flexible and can use any persistence.
 */

import type { FontKey } from "@/lib/fonts/registry";
import type { UiLocale } from "@/lib/i18n/ui-locale";

import type { ContentLayout, NavbarStyle, SidebarCollapsible, SidebarVariant } from "./layout";
import type { TablePaginationPosition, TableRowsPerPage } from "./table";
import type { ThemeMode, ThemePreset } from "./theme";

export type PreferencePersistence = "none" | "client-cookie" | "server-cookie" | "localStorage";

/**
 * All available preference keys and their value types.
 */
/** "1" = exiger une pièce jointe pour carte / chèque / virement ; "0" = optionnel */
export type RequireClientPaymentProofFlag = "0" | "1";

/** "1" = plusieurs entrepôts (navigation + sélecteurs) ; "0" = mode entrepôt unique (simplifié) */
export type IsMultiWarehousesFlag = "0" | "1";

/** "1" = à l’ouverture de la caisse (/pos), passer en plein écran (dès le 1er geste si le navigateur l’exige) */
export type PosAutoFullscreenFlag = "0" | "1";

/** "1" = boutons / actions « Télécharger PDF » (ventes, achats, factures, rapports) ; "0" = désactivé */
export type ErpPdfDownloadEnabledFlag = "0" | "1";

export type PreferenceValueMap = {
  theme_mode: ThemeMode;
  theme_preset: ThemePreset;
  font: FontKey;
  content_layout: ContentLayout;
  navbar_style: NavbarStyle;
  sidebar_variant: SidebarVariant;
  sidebar_collapsible: SidebarCollapsible;
  table_rows_per_page: TableRowsPerPage;
  table_pagination_position: TablePaginationPosition;
  require_client_payment_proof: RequireClientPaymentProofFlag;
  is_multi_warehouses: IsMultiWarehousesFlag;
  pos_auto_fullscreen: PosAutoFullscreenFlag;
  erp_pdf_download_enabled: ErpPdfDownloadEnabledFlag;
  ui_locale: UiLocale;
};

export type PreferenceKey = keyof PreferenceValueMap;

/**
 * Layout-critical keys → these affect SSR UI (sidebar shape)
 * so they must be accessible on the server.
 */
export const LAYOUT_CRITICAL_KEYS = ["sidebar_variant", "sidebar_collapsible"] as const;
export type LayoutCriticalKey = (typeof LAYOUT_CRITICAL_KEYS)[number];

/**
 * Everything else is non-critical and can be read from the client.
 */
export type NonCriticalKey = Exclude<PreferenceKey, LayoutCriticalKey>;

/**
 * Layout-critical cannot use "localStorage" because SSR needs the value.
 * So remove it from allowed persistence types for those keys.
 */
type LayoutCriticalPersistence = Exclude<PreferencePersistence, "localStorage">;

/**
 * Final config:
 * - layout-critical keys → restricted persistence
 * - non-critical keys → can use any persistence
 */
type PreferencePersistenceConfig = {
  [K in LayoutCriticalKey]: LayoutCriticalPersistence;
} & {
  [K in NonCriticalKey]: PreferencePersistence;
};

/**
 * Default preference values on first load.
 */
export const PREFERENCE_DEFAULTS: PreferenceValueMap = {
  theme_mode: "light",
  theme_preset: "default",
  font: "inter",
  content_layout: "centered",
  navbar_style: "sticky",
  sidebar_variant: "inset",
  sidebar_collapsible: "icon",
  table_rows_per_page: 25,
  table_pagination_position: "bottom",
  require_client_payment_proof: "0",
  is_multi_warehouses: "1",
  pos_auto_fullscreen: "0",
  erp_pdf_download_enabled: "1",
  ui_locale: "fr",
};

/**
 * How each preference is persisted.
 * You can change these per-key.
 */
export const PREFERENCE_PERSISTENCE: PreferencePersistenceConfig = {
  theme_mode: "client-cookie",
  theme_preset: "client-cookie",
  font: "client-cookie",
  content_layout: "client-cookie",
  navbar_style: "client-cookie",
  sidebar_variant: "client-cookie", // layout-critical → cannot be "localStorage"
  sidebar_collapsible: "client-cookie", // layout-critical → cannot be "localStorage"
  table_rows_per_page: "localStorage",
  table_pagination_position: "localStorage",
  require_client_payment_proof: "localStorage",
  is_multi_warehouses: "localStorage",
  pos_auto_fullscreen: "localStorage",
  erp_pdf_download_enabled: "localStorage",
  ui_locale: "localStorage",
};
