"use client";

import { createContext, useContext } from "react";
import { dictionaries, type Locale } from "./config";

const LocaleContext = createContext<Locale | null>(null);

// layout.tsx bunu sunucudan gelen dille sarar; Client Component'ler dili buradan alır.
export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale() {
  const locale = useContext(LocaleContext);
  if (!locale) throw new Error("useLocale, I18nProvider içinde kullanılmalı.");
  return locale;
}

// Client Component'lerde metinler: `const t = useMessages();` sonra `t.nav.listings`.
export function useMessages() {
  return dictionaries[useLocale()];
}
