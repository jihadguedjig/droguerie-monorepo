import { parseUiLocale, type UiLocale } from "./ui-locale";

export type UiMessageKey = "pdfDownload" | "view" | "print" | "pdfErrorTitle" | "errorGeneric" | "languageLabel";

const MESSAGES: Record<UiLocale, Record<UiMessageKey, string>> = {
  fr: {
    pdfDownload: "Télécharger en PDF",
    view: "Voir",
    print: "Imprimer",
    pdfErrorTitle: "PDF",
    errorGeneric: "Erreur",
    languageLabel: "Langue",
  },
  ar: {
    pdfDownload: "تحميل PDF",
    view: "عرض",
    print: "طباعة",
    pdfErrorTitle: "PDF",
    errorGeneric: "خطأ",
    languageLabel: "اللغة",
  },
};

export function getUiMessage(locale: UiLocale | string | undefined | null, key: UiMessageKey): string {
  const safe = parseUiLocale(locale == null ? undefined : String(locale));
  return MESSAGES[safe][key];
}
