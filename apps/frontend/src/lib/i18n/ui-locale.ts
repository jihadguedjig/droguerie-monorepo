export const UI_LOCALE_VALUES = ["fr", "ar"] as const;
export type UiLocale = (typeof UI_LOCALE_VALUES)[number];

export function parseUiLocale(raw: string | null | undefined): UiLocale {
  return raw === "ar" ? "ar" : "fr";
}
