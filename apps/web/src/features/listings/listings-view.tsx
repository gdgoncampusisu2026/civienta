"use client";

import { Inbox, Plus, Search, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import { getOpenListings, isQuotaError, type ListingCursor } from "./api";
import { ListingCard } from "./listing-card";
import { ListingFilters } from "./listing-filters";
import {
  durationShortLabel,
  ownerTypeLabel,
  pageSize,
  skillLabel,
} from "./options";
import { StatePanel } from "./state-panel";
import {
  emptyFilters,
  type Listing,
  type ListingFilters as Filters,
} from "./types";

type ErrorKind = "quota" | "other";

type ViewState =
  | { status: "loading" }
  | { status: "error"; kind: ErrorKind }
  | {
      status: "ready";
      listings: Listing[];
      cursor: ListingCursor | null;
      hasMore: boolean;
      now: number;
      loadingMore: boolean;
      moreError: ErrorKind | null;
    };

function errorKind(error: unknown): ErrorKind {
  return isQuotaError(error) ? "quota" : "other";
}

function hasFilters(filters: Filters): boolean {
  return (
    filters.ownerType !== null ||
    filters.duration !== null ||
    filters.skills.length > 0
  );
}

export function ListingsView() {
  const t = useMessages().listings;
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<ViewState>({ status: "loading" });

  // İlk sayfa: uygulanan filtreler değişince ya da "Tekrar dene"ye basınca bir kez okunur.
  useEffect(() => {
    let active = true;
    getOpenListings(applied, null)
      .then((page) => {
        if (!active) return;
        setState({
          status: "ready",
          ...page,
          now: Date.now(),
          loadingMore: false,
          moreError: null,
        });
      })
      .catch((error) => {
        console.error("İlanlar yüklenemedi:", error);
        if (active) setState({ status: "error", kind: errorKind(error) });
      });
    return () => {
      active = false;
    };
  }, [applied, reloadKey]);

  function reload(filters: Filters) {
    setState({ status: "loading" });
    setApplied(filters);
    setReloadKey((key) => key + 1);
  }

  function applyDraft() {
    reload(draft);
  }

  function clearFilters() {
    setDraft(emptyFilters);
    if (hasFilters(applied)) reload(emptyFilters);
  }

  function removeFilter(next: Filters) {
    setDraft(next);
    reload(next);
  }

  async function loadMore() {
    if (state.status !== "ready") return;
    setState({ ...state, loadingMore: true, moreError: null });
    try {
      const page = await getOpenListings(applied, state.cursor);
      setState({
        ...state,
        listings: [...state.listings, ...page.listings],
        cursor: page.cursor,
        hasMore: page.hasMore,
        loadingMore: false,
        moreError: null,
      });
    } catch (error) {
      console.error("Daha fazla ilan yüklenemedi:", error);
      setState({ ...state, loadingMore: false, moreError: errorKind(error) });
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t.title}</h1>
          <p className="text-sm text-muted-foreground">{t.subtitle}</p>
        </div>
        <Link href="/listings/new" className={buttonVariants()}>
          <Plus /> {t.create}
        </Link>
      </header>

      <div className="grid gap-6 md:grid-cols-[16rem_1fr]">
        <ListingFilters
          draft={draft}
          onDraftChange={setDraft}
          onApply={applyDraft}
          onClear={clearFilters}
          disabled={state.status === "loading"}
        />

        <section className="space-y-4" aria-live="polite">
          {hasFilters(applied) && (
            <ActiveFilters filters={applied} onChange={removeFilter} />
          )}
          <ListingsContent
            state={state}
            filtered={hasFilters(applied)}
            onRetry={() => reload(applied)}
            onClear={clearFilters}
            onLoadMore={loadMore}
          />
        </section>
      </div>
    </div>
  );
}

type ListingsContentProps = {
  state: ViewState;
  filtered: boolean;
  onRetry: () => void;
  onClear: () => void;
  onLoadMore: () => void;
};

function ListingsContent({
  state,
  filtered,
  onRetry,
  onClear,
  onLoadMore,
}: ListingsContentProps) {
  const t = useMessages().listings;

  if (state.status === "loading") {
    return (
      <p className="py-14 text-center text-sm text-muted-foreground">
        {t.list.loading}
      </p>
    );
  }

  if (state.status === "error") {
    return <ErrorPanel kind={state.kind} onRetry={onRetry} />;
  }

  if (state.listings.length === 0 && !state.hasMore) {
    return filtered ? (
      <StatePanel
        icon={Search}
        title={t.list.noMatchTitle}
        description={t.list.noMatchDescription}
      >
        <Button variant="outline" onClick={onClear}>
          {t.filters.clearAll}
        </Button>
      </StatePanel>
    ) : (
      <StatePanel
        icon={Inbox}
        title={t.list.emptyTitle}
        description={t.list.emptyDescription}
      >
        <Link href="/listings/new" className={buttonVariants()}>
          <Plus /> {t.createFirst}
        </Link>
      </StatePanel>
    );
  }

  return (
    <>
      <ul className="grid gap-4 lg:grid-cols-2">
        {state.listings.map((listing) => (
          <li key={listing.id}>
            <ListingCard
              listing={listing}
              now={state.now}
              href={`/listings/${listing.id}`}
            />
          </li>
        ))}
      </ul>

      {state.moreError && (
        <p
          role="alert"
          className="flex items-center justify-center gap-2 text-sm text-destructive"
        >
          <TriangleAlert className="size-4" aria-hidden />
          {state.moreError === "quota" ? t.list.moreQuota : t.list.moreFailed}
        </p>
      )}

      {state.hasMore && (
        <div className="flex flex-col items-center gap-1">
          <Button
            variant="outline"
            onClick={onLoadMore}
            disabled={state.loadingMore}
          >
            {state.loadingMore
              ? t.loadingShort
              : state.moreError
                ? t.retry
                : t.list.loadMore}
          </Button>
          <p className="text-xs text-muted-foreground">
            {interpolate(t.list.loadMoreHint, { n: pageSize })}
          </p>
        </div>
      )}
    </>
  );
}

function ErrorPanel({
  kind,
  onRetry,
}: {
  kind: ErrorKind;
  onRetry: () => void;
}) {
  const t = useMessages().listings;
  return kind === "quota" ? (
    <StatePanel
      icon={TriangleAlert}
      title={t.list.quotaTitle}
      description={t.list.quotaDescription}
    >
      <Button variant="outline" onClick={onRetry}>
        {t.retry}
      </Button>
      <Link href="/" className={buttonVariants({ variant: "ghost" })}>
        {t.backHome}
      </Link>
    </StatePanel>
  ) : (
    <StatePanel
      icon={TriangleAlert}
      title={t.list.failedTitle}
      description={t.list.failedDescription}
    >
      <Button variant="outline" onClick={onRetry}>
        {t.retry}
      </Button>
    </StatePanel>
  );
}

function ActiveFilters({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (next: Filters) => void;
}) {
  const t = useMessages().listings;
  const locale = useLocale();
  const chips: { key: string; label: string; next: Filters }[] = [];
  if (filters.ownerType) {
    chips.push({
      key: "ownerType",
      label: ownerTypeLabel(t, filters.ownerType),
      next: { ...filters, ownerType: null },
    });
  }
  if (filters.duration) {
    chips.push({
      key: "duration",
      label: durationShortLabel(t, filters.duration),
      next: { ...filters, duration: null },
    });
  }
  for (const slug of filters.skills) {
    chips.push({
      key: slug,
      label: skillLabel(slug, locale),
      next: {
        ...filters,
        skills: filters.skills.filter((item) => item !== slug),
      },
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground">{t.filters.active}</span>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => onChange(chip.next)}
          className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-primary-foreground hover:bg-primary/80"
          aria-label={interpolate(t.filters.remove, { label: chip.label })}
        >
          {chip.label}
          <X className="size-3" />
        </button>
      ))}
      <span className="ml-auto text-muted-foreground">
        {t.filters.newestFirst}
      </span>
    </div>
  );
}
