"use client";

import type { Timestamp } from "firebase/firestore";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { useMessages } from "@/i18n/provider";
import type { ApplicationStatus } from "./types";

// Durum rozeti renkleri (bilinmeyen / withdrawn / completed durumlar için nötr).
export function applicationStatusBadgeClass(status: ApplicationStatus): string {
  switch (status) {
    case "pending":
      return "border border-border bg-background text-foreground";
    case "accepted":
      return "bg-primary text-primary-foreground";
    case "rejected":
      return "bg-destructive/10 text-destructive";
    case "withdrawn":
    case "completed":
    default:
      return "bg-muted text-muted-foreground";
  }
}

// Tarih biçimleme: "3 Ara 2026" / "Dec 3, 2026".
export function formatApplicationDate(
  time: Timestamp | null,
  locale: Locale,
  fallback = "",
): string {
  if (!time) return fallback;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(time.toDate());
}

// Başvurularım ve Gelen başvurular sayfalarının ortak üst başlığı ve sekmeleri.
// Okuma maliyeti nedeniyle sekmelerde sayaç rozeti gösterilmez (karar 2026-12-06).
export function ApplicationsHeader({
  activeTab,
}: {
  activeTab: "mine" | "incoming";
}) {
  const t = useMessages().applications.pages;

  return (
    <header className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">
          {activeTab === "mine" ? t.myTitle : t.incomingTitle}
        </h1>
        <p className="text-sm text-muted-foreground">
          {activeTab === "mine" ? t.mySubtitle : t.incomingSubtitle}
        </p>
      </div>

      <nav
        aria-label={t.tabsLabel}
        className="flex gap-6 border-b text-sm"
      >
        <Link
          href="/applications"
          aria-current={activeTab === "mine" ? "page" : undefined}
          className={
            activeTab === "mine"
              ? "-mb-px border-b-2 border-foreground pb-2.5 font-medium text-foreground"
              : "pb-2.5 text-muted-foreground hover:text-foreground"
          }
        >
          {t.tabMine}
        </Link>
        <Link
          href="/applications/incoming"
          aria-current={activeTab === "incoming" ? "page" : undefined}
          className={
            activeTab === "incoming"
              ? "-mb-px border-b-2 border-foreground pb-2.5 font-medium text-foreground"
              : "pb-2.5 text-muted-foreground hover:text-foreground"
          }
        >
          {t.tabIncoming}
        </Link>
      </nav>
    </header>
  );
}
