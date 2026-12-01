"use client";

import { CalendarDays, Clock, Hourglass, Users } from "lucide-react";
import Link from "next/link";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import { formatShortDate, timeAgo } from "./format";
import { durationShortLabel, ownerTypeLabel, skillLabel } from "./options";
import type { Listing } from "./types";

export type ListingCardData = Pick<
  Listing,
  | "ownerType"
  | "orgName"
  | "title"
  | "description"
  | "requiredSkills"
  | "duration"
  | "weeklyHours"
  | "slots"
  | "deadline"
  | "createdAt"
>;

type ListingCardProps = {
  listing: ListingCardData;
  now: number;
  href?: string;
};

// Kartta ilk 3 beceri gösterilir, kalanı "+n" olarak yazılır (wireframe D-01).
export function ListingCard({ listing, now, href }: ListingCardProps) {
  const t = useMessages().listings;
  const locale = useLocale();
  const shownSkills = listing.requiredSkills.slice(0, 3);
  const hiddenCount = listing.requiredSkills.length - shownSkills.length;

  const body = (
    <article className="flex h-full flex-col gap-3 rounded-lg border bg-background p-4 transition-colors hover:border-foreground/30">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground">
          {ownerTypeLabel(t, listing.ownerType)}
        </span>
        <span>{timeAgo(listing.createdAt, now, locale, t)}</span>
      </div>
      <div>
        <h3 className="font-semibold leading-snug">
          {listing.title || t.card.titleFallback}
        </h3>
        <p className="text-xs text-muted-foreground">
          {listing.orgName || t.card.orgFallback}
        </p>
      </div>
      <p className="line-clamp-2 text-sm text-muted-foreground">
        {listing.description}
      </p>
      {shownSkills.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {shownSkills.map((slug) => (
            <li key={slug} className="rounded-full border px-2 py-0.5 text-xs">
              {skillLabel(slug, locale)}
            </li>
          ))}
          {hiddenCount > 0 && (
            <li className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
              +{hiddenCount}
            </li>
          )}
        </ul>
      )}
      <dl className="mt-auto flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <Hourglass className="size-3.5" aria-hidden />
          <dt className="sr-only">{t.card.duration}</dt>
          <dd>{durationShortLabel(t, listing.duration)}</dd>
        </div>
        <div className="flex items-center gap-1">
          <Clock className="size-3.5" aria-hidden />
          <dt className="sr-only">{t.card.weeklyHours}</dt>
          <dd>
            {interpolate(t.card.hoursPerWeek, { n: listing.weeklyHours })}
          </dd>
        </div>
        <div className="flex items-center gap-1">
          <Users className="size-3.5" aria-hidden />
          <dt className="sr-only">{t.card.slots}</dt>
          <dd>{interpolate(t.card.people, { n: listing.slots })}</dd>
        </div>
        <div className="flex items-center gap-1">
          <CalendarDays className="size-3.5" aria-hidden />
          <dt className="sr-only">{t.card.deadline}</dt>
          <dd>
            {listing.deadline
              ? interpolate(t.card.until, {
                  date: formatShortDate(listing.deadline, locale),
                })
              : t.card.noDeadline}
          </dd>
        </div>
      </dl>
    </article>
  );

  return href ? (
    <Link
      href={href}
      className="block h-full rounded-lg focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {body}
    </Link>
  ) : (
    body
  );
}
