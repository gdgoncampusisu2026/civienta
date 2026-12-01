import en from "./messages/en.json";
import tr from "./messages/tr.json";

export const locales = ["tr", "en"] as const;
export type Locale = (typeof locales)[number];

// Varsayılan dil Türkçe.
export const defaultLocale: Locale = "tr";

// Seçilen dil bu çerezde saklanır (1 yıl).
export const localeCookieName = "locale";
export const localeCookieMaxAge = 60 * 60 * 24 * 365;

// tr.json ana kaynaktır. en.json'da eksik bir anahtar varsa TypeScript hata verir.
export type Messages = typeof tr;
export const dictionaries: Record<Locale, Messages> = { tr, en };

export function isLocale(value: unknown): value is Locale {
  return locales.includes(value as Locale);
}
