"use client";

import type { User } from "firebase/auth";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Clock,
  Hourglass,
  LogIn,
  SearchX,
  TriangleAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApplyPanel } from "@/features/applications/apply-panel";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import { getListing, isExpired, isQuotaError } from "./api";
import { daysLeft, formatLongDate, publishedAgo } from "./format";
import { durationShortLabel, ownerTypeLabel, skillLabel } from "./options";
import { StatePanel } from "./state-panel";
import type { Listing } from "./types";

type DetailState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "not-found" }
  | { status: "error"; quota: boolean }
  | { status: "ready"; listing: Listing; now: number; user: User };

export function ListingDetailView({ id }: { id: string }) {
  const t = useMessages().listings;
  const { user, loading: authLoading } = useAuthUser();
  const [result, setResult] = useState<{
    key: string;
    state: DetailState;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = user ? `${id}:${user.uid}:${reloadKey}` : "";

  useEffect(() => {
    if (!user) return;
    let active = true;
    getListing(id)
      .then((listing) => {
        if (!active) return;
        setResult({
          key: requestKey,
          state: listing
            ? { status: "ready", listing, now: Date.now(), user }
            : { status: "not-found" },
        });
      })
      .catch((error) => {
        console.error("İlan yüklenemedi:", error);
        if (active) {
          setResult({
            key: requestKey,
            state: { status: "error", quota: isQuotaError(error) },
          });
        }
      });
    return () => {
      active = false;
    };
  }, [id, user, requestKey]);

  let state: DetailState;
  if (authLoading) state = { status: "loading" };
  else if (!user) state = { status: "signed-out" };
  else state = result?.key === requestKey ? result.state : { status: "loading" };

  function retry() {
    setReloadKey((key) => key + 1);
  }

  function handleApplied() {
    setResult((current) => {
      if (!current || current.state.status !== "ready") return current;
      return {
        ...current,
        state: {
          ...current.state,
          listing: {
            ...current.state.listing,
            applicantCount: current.state.listing.applicantCount + 1,
          },
        },
      };
    });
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
      <DetailContent
        state={state}
        onRetry={retry}
        onApplied={handleApplied}
      />
    </div>
  );
}

function DetailContent({
  state,
  onRetry,
  onApplied,
}: {
  state: DetailState;
  onRetry: () => void;
  onApplied: () => void;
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

  if (state.status === "signed-out") {
    return (
      <StatePanel
        icon={LogIn}
        title={t.detail.signInTitle}
        description={t.detail.signInDescription}
      >
        <Link href="/login" className={buttonVariants()}>
          {t.detail.signIn}
        </Link>
      </StatePanel>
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

  const { listing, now, user } = state;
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
        <ApplyPanel
          key={user.uid}
          listing={listing}
          expired={expired}
          user={user}
          onApplied={onApplied}
        />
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
