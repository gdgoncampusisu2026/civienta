"use client";

import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Clock,
  Hourglass,
  SearchX,
  TriangleAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { getListing, isExpired, isQuotaError } from "./api";
import { daysLeft, formatLongDate, timeAgo } from "./format";
import { durationShortLabel, ownerTypeLabel, skillLabel } from "./options";
import { StatePanel } from "./state-panel";
import type { Listing } from "./types";

type DetailState =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; quota: boolean }
  | { status: "ready"; listing: Listing; now: number };

const statusLabels = {
  open: "Açık",
  closed: "Kapalı",
  draft: "Taslak",
} as const;

export function ListingDetailView({ id }: { id: string }) {
  const [state, setState] = useState<DetailState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getListing(id)
      .then((listing) => {
        if (!active) return;
        setState(
          listing
            ? { status: "ready", listing, now: Date.now() }
            : { status: "not-found" },
        );
      })
      .catch((error) => {
        console.error("İlan yüklenemedi:", error);
        if (active) setState({ status: "error", quota: isQuotaError(error) });
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  function retry() {
    setState({ status: "loading" });
    setReloadKey((key) => key + 1);
  }

  return (
    <div className="space-y-6">
      <Link
        href="/listings"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        İlanlara dön
      </Link>
      <DetailContent state={state} onRetry={retry} />
    </div>
  );
}

function DetailContent({
  state,
  onRetry,
}: {
  state: DetailState;
  onRetry: () => void;
}) {
  if (state.status === "loading") {
    return (
      <p className="py-14 text-center text-sm text-muted-foreground">
        İlan yükleniyor…
      </p>
    );
  }

  if (state.status === "not-found") {
    return (
      <StatePanel
        icon={SearchX}
        title="İlan bulunamadı"
        description="Bu ilan kaldırılmış ya da bağlantı hatalı olabilir."
      >
        <Link
          href="/listings"
          className={buttonVariants({ variant: "outline" })}
        >
          İlanlara dön
        </Link>
      </StatePanel>
    );
  }

  if (state.status === "error") {
    return (
      <StatePanel
        icon={TriangleAlert}
        title={state.quota ? "Bugünlük limit doldu" : "İlan yüklenemedi"}
        description={
          state.quota
            ? "Civienta ücretsiz plandaki günlük okuma limitine ulaştı. İlan yaklaşık 11:00'de (İstanbul saati) yeniden yüklenebilecek."
            : "Bir sorun oluştu. Bağlantını kontrol edip tekrar dene."
        }
      >
        <Button variant="outline" onClick={onRetry}>
          Tekrar dene
        </Button>
      </StatePanel>
    );
  }

  const { listing, now } = state;
  const expired = isExpired(listing, now);
  const statusLabel =
    expired && listing.status === "open"
      ? "Süresi geçti"
      : statusLabels[listing.status];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <article className="space-y-6">
        <header className="space-y-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
              {ownerTypeLabel(listing.ownerType)}
            </span>
            <span className="rounded-full border px-2 py-0.5">
              {statusLabel}
            </span>
          </div>
          <h1 className="text-3xl font-semibold leading-tight">
            {listing.title}
          </h1>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-md bg-muted">
              <Building2 className="size-4" aria-hidden />
            </span>
            <div className="text-sm">
              <p className="font-medium">{listing.orgName}</p>
              <p className="text-xs text-muted-foreground">
                {ownerTypeLabel(listing.ownerType)} ·{" "}
                {timeAgo(listing.createdAt, now)} yayınlandı
              </p>
            </div>
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Fact
            icon={Hourglass}
            label="Süre"
            value={durationShortLabel(listing.duration)}
          />
          <Fact
            icon={Clock}
            label="Haftalık saat"
            value={`${listing.weeklyHours} saat`}
          />
          <Fact
            icon={Users}
            label="Kişi sayısı"
            value={`${listing.slots} kişi`}
          />
          <Fact
            icon={CalendarDays}
            label="Son başvuru"
            value={
              listing.deadline ? formatLongDate(listing.deadline) : "Süresiz"
            }
          />
        </dl>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Açıklama</h2>
          <p className="text-sm leading-relaxed whitespace-pre-line">
            {listing.description}
          </p>
        </section>

        <SkillSection
          title="Gerekli beceriler"
          skills={listing.requiredSkills}
        />
        <SkillSection
          title="Tercihen beceriler"
          skills={listing.niceToHaveSkills}
        />
      </article>

      <aside className="h-fit space-y-3 rounded-lg border p-5">
        <h2 className="font-semibold">Başvuru</h2>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden />
          {listing.deadline
            ? expired
              ? `Son başvuru: ${formatLongDate(listing.deadline)} (geçti)`
              : `Son başvuru: ${formatLongDate(listing.deadline)} · ${daysLeft(listing.deadline, now)} gün kaldı`
            : "Son başvuru tarihi yok"}
        </p>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="size-4" aria-hidden />
          {listing.slots} kişi aranıyor · {listing.applicantCount} başvuru
        </p>
        {/* Başvur butonu, beceri eşleşmesi ve başvuru durumları #43'te (S1-06) eklenecek. */}
      </aside>
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border p-3">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium">{value}</dd>
    </div>
  );
}

function SkillSection({ title, skills }: { title: string; skills: string[] }) {
  if (skills.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="flex flex-wrap gap-1.5">
        {skills.map((slug) => (
          <li key={slug} className="rounded-full border px-2.5 py-0.5 text-xs">
            {skillLabel(slug)}
          </li>
        ))}
      </ul>
    </section>
  );
}
