import type { Timestamp } from "firebase/firestore";

const dayMs = 24 * 60 * 60 * 1000;
const relative = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });
const shortDate = new Intl.DateTimeFormat("tr", {
  day: "numeric",
  month: "short",
});
const longDate = new Intl.DateTimeFormat("tr", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

// "2 gün önce", "3 hafta önce" gibi. `now` dışarıdan verilir, böylece render saf kalır.
export function timeAgo(time: Timestamp | null, now: number): string {
  if (!time) return "az önce";
  const days = Math.floor((now - time.toMillis()) / dayMs);
  if (days < 1) return "bugün";
  if (days < 7) return relative.format(-days, "day");
  if (days < 30) return relative.format(-Math.floor(days / 7), "week");
  return relative.format(-Math.floor(days / 30), "month");
}

export function formatShortDate(time: Timestamp): string {
  return shortDate.format(time.toDate());
}

export function formatLongDate(time: Timestamp): string {
  return longDate.format(time.toDate());
}

export function daysLeft(time: Timestamp, now: number): number {
  return Math.ceil((time.toMillis() - now) / dayMs);
}
