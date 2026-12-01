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
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import { getListing, isExpired, isQuotaError } from "./api";
import { daysLeft, formatLongDate, publishedAgo } from "./format";
import { durationShortLabel, ownerTypeLabel, skillLabel } from "./options";
import { StatePanel } from "./state-panel";
import type { Listing } from "./types";

type DetailState =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; quota: boolean }
  | { status: "ready"; listing: Listing; now: number };

export function ListingDetailView({ id }: { id: string }) {
  const t = useMessages().listings;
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
        {t.backToListings}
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
  const t = useMessages().listings;
  const locale = useLocale();

  if (state.status === "loading") {
    return (
      <p className="py-14 text-center text-sm text-muted-foreground">
        {t.detail.loading}
      </p>
    );
  }

  if (state.status === "not-found") {
    return (
      <StatePanel
        icon={SearchX}
        title={t.detail.notFoundTitle}
        description={t.detail.notFoundDescription}
      >
        <Link
          href="/listings"
          className={buttonVariants({ variant: "outline" })}
        >
          {t.backToListings}
        </Link>
      </StatePanel>
    );
  }

  if (state.status === "error") {
    return (
      <StatePanel
        icon={TriangleAlert}
        title={state.quota ? t.detail.quotaTitle : t.detail.failedTitle}
        description={
          state.quota ? t.detail.quotaDescription : t.detail.failedDescription
        }
      >
        <Button variant="outline" onClick={onRetry}>
          {t.retry}
        </Button>
      </StatePanel>
    );
  }

  const { listing, now } = state;
  const expired = isExpired(listing, now);
  const statusLabel =
    expired && listing.status === "open"
      ? t.status.expired
      : t.status[listing.status];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <article className="space-y-6">
        <header className="space-y-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
              {ownerTypeLabel(t, listing.ownerType)}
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
                {ownerTypeLabel(t, listing.ownerType)} ·{" "}
                {publishedAgo(listing.createdAt, now, locale, t)}
              </p>
            </div>
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Fact
            icon={Hourglass}
            label={t.detail.duration}
            value={durationShortLabel(t, listing.duration)}
          />
          <Fact
            icon={Clock}
            label={t.detail.weeklyHours}
            value={interpolate(t.detail.hours, { n: listing.weeklyHours })}
          />
          <Fact
            icon={Users}
            label={t.detail.slots}
            value={interpolate(t.detail.people, { n: listing.slots })}
          />
          <Fact
            icon={CalendarDays}
            label={t.detail.deadline}
            value={
              listing.deadline
                ? formatLongDate(listing.deadline, locale)
                : t.detail.noDeadlineShort
            }
          />
        </dl>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t.detail.description}</h2>
          <p className="text-sm leading-relaxed whitespace-pre-line">
            {listing.description}
          </p>
        </section>

        <SkillSection
          title={t.detail.requiredSkills}
          skills={listing.requiredSkills}
        />
        <SkillSection
          title={t.detail.niceToHaveSkills}
          skills={listing.niceToHaveSkills}
        />
      </article>

      <aside className="h-fit space-y-3 rounded-lg border p-5">
        <h2 className="font-semibold">{t.detail.apply}</h2>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden />
          {listing.deadline
            ? expired
              ? interpolate(t.detail.deadlinePassed, {
                  date: formatLongDate(listing.deadline, locale),
                })
              : interpolate(t.detail.deadlineLeft, {
                  date: formatLongDate(listing.deadline, locale),
                  days: daysLeft(listing.deadline, now),
                })
            : t.detail.noDeadline}
        </p>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="size-4" aria-hidden />
          {interpolate(t.detail.seeking, {
            slots: listing.slots,
            count: listing.applicantCount,
          })}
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
  const locale = useLocale();
  if (skills.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="flex flex-wrap gap-1.5">
        {skills.map((slug) => (
          <li key={slug} className="rounded-full border px-2.5 py-0.5 text-xs">
            {skillLabel(slug, locale)}
          </li>
        ))}
      </ul>
    </section>
  );
}
