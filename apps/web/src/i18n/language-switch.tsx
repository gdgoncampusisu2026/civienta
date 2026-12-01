"use client";

import { useTransition } from "react";
import { cn } from "@/lib/utils";
import { setLocale } from "./actions";
import { locales } from "./config";
import { useLocale, useMessages } from "./provider";

export function LanguageSwitch() {
  const current = useLocale();
  const t = useMessages();
  const [pending, startTransition] = useTransition();

  return (
    // translate="no": tarayıcı çevirisi "EN"i "en" (Türkçe) sanıp değiştirmesin.
    <div
      role="group"
      translate="no"
      aria-label={t.languageSwitch.label}
      className="flex rounded-md border text-xs font-medium"
    >
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-label={t.languageSwitch[locale]}
          aria-pressed={locale === current}
          disabled={pending}
          onClick={() => startTransition(() => setLocale(locale))}
          className={cn(
            "px-2 py-1 uppercase first:rounded-l-md last:rounded-r-md disabled:opacity-60",
            locale === current
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {locale}
        </button>
      ))}
    </div>
  );
}
