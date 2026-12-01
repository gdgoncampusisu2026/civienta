import type { Timestamp } from "firebase/firestore";
import { interpolate } from "@/i18n/interpolate";
import type { Locale } from "@/i18n/config";
import type { ListingMessages } from "./options";

const dayMs = 24 * 60 * 60 * 1000;

// "2 gün önce", "3 hafta önce" gibi. `now` dışarıdan verilir, böylece render saf kalır.
export function timeAgo(
  time: Timestamp | null,
  now: number,
  locale: Locale,
  t: ListingMessages,
): string {
  if (!time) return t.time.justNow;
  const days = Math.floor((now - time.toMillis()) / dayMs);
  if (days < 1) return t.time.today;
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (days < 7) return relative.format(-days, "day");
  if (days < 30) return relative.format(-Math.floor(days / 7), "week");
  return relative.format(-Math.floor(days / 30), "month");
}

// Kartta yayın zamanı: "bugün yayınlandı", "2 gün önce yayınlandı".
export function publishedAgo(
  time: Timestamp | null,
  now: number,
  locale: Locale,
  t: ListingMessages,
): string {
  return interpolate(t.time.published, {
    time: timeAgo(time, now, locale, t),
  });
}

export function formatShortDate(time: Timestamp, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  }).format(time.toDate());
}

export function formatLongDate(time: Timestamp, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(time.toDate());
}

export function daysLeft(time: Timestamp, now: number): number {
  return Math.ceil((time.toMillis() - now) / dayMs);
}
