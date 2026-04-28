"use client";

import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import type { UiLocale } from "./ui-locale";
import { getUiMessage, type UiMessageKey } from "./ui-messages";

export function useUiMessages(): { locale: UiLocale; t: (key: UiMessageKey) => string } {
  const locale = usePreferencesStore((s) => s.uiLocale);
  return {
    locale,
    t: (key: UiMessageKey) => getUiMessage(locale, key),
  };
}
