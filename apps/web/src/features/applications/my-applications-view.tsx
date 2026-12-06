"use client";

import {
  CheckCircle2,
  Inbox,
  LogIn,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/features/listings/state-panel";
import { useProfile } from "@/features/profile/use-profile";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import {
  applicationsPageSize,
  getMyApplications,
  getUserSummaries,
  isPermissionDeniedError,
  isQuotaError,
  type ApplicationCursor,
  type UserSummary,
} from "./api";
import {
  ApplicationsHeader,
  ApplicationsLoadingSkeleton,
  applicationStatusBadgeClass,
  formatApplicationDate,
} from "./applications-header";
import type { Application } from "./types";

type ListState =
  | { status: "loading" }
  | { status: "error"; kind: "quota" | "denied" | "failed" }
  | {
      status: "ready";
      applications: Application[];
      cursor: ApplicationCursor | null;
      hasMore: boolean;
    };

// Başvurularım sayfası (D-07, D-07b, D-09, M-07, M-07b).
export function MyApplicationsView() {
  const t = useMessages().applications;
  const locale = useLocale();
  const router = useRouter();
  const { state: profileState, retry: retryProfile } = useProfile();

  const user = profileState.status === "ready" ? profileState.user : null;
  const needsOnboarding =
    profileState.status === "ready" && profileState.profile?.onboarded !== true;

  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding");
  }, [router, needsOnboarding]);

  const [result, setResult] = useState<{
    key: string;
    state: ListState;
  } | null>(null);
  const [ownerSummaries, setOwnerSummaries] = useState<
    Record<string, UserSummary | null>
  >({});
  const [reloadKey, setReloadKey] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");

  const requestKey =
    user && !needsOnboarding ? `${user.uid}:${reloadKey}` : "";

  useEffect(() => {
    if (!user || needsOnboarding) return;
    let active = true;
    getMyApplications(user.uid, null)
      .then((page) => {
        if (!active) return;
        setResult({
          key: requestKey,
          state: {
            status: "ready",
            applications: page.applications,
            cursor: page.cursor,
            hasMore: page.hasMore,
          },
        });
        const acceptedOwners = page.applications
          .filter((item) => item.status === "accepted")
          .map((item) => item.listingOwnerId);
        if (acceptedOwners.length > 0) {
          getUserSummaries(acceptedOwners).then((map) => {
            if (!active) return;
            setOwnerSummaries((current) => ({
              ...current,
              ...Object.fromEntries(map),
            }));
          });
        }
      })
      .catch((error) => {
        console.error("Başvurularım yüklenemedi:", error);
        if (!active) return;
        const kind = isQuotaError(error)
          ? "quota"
          : isPermissionDeniedError(error)
            ? "denied"
            : "failed";
        setResult({ key: requestKey, state: { status: "error", kind } });
      });
    return () => {
      active = false;
    };
  }, [user, needsOnboarding, requestKey]);

  async function loadMore() {
    if (
      !user ||
      !result ||
      result.key !== requestKey ||
      result.state.status !== "ready" ||
      !result.state.cursor ||
      loadingMore
    ) {
      return;
    }
    setLoadingMore(true);
    setMoreError("");
    try {
      const next = await getMyApplications(user.uid, result.state.cursor);
      setResult((current) => {
        if (!current || current.state.status !== "ready") return current;
        return {
          ...current,
          state: {
            status: "ready",
            applications: [...current.state.applications, ...next.applications],
            cursor: next.cursor,
            hasMore: next.hasMore,
          },
        };
      });
      const acceptedOwners = next.applications
        .filter((item) => item.status === "accepted")
        .map((item) => item.listingOwnerId);
      if (acceptedOwners.length > 0) {
        const map = await getUserSummaries(acceptedOwners);
        setOwnerSummaries((current) => ({
          ...current,
          ...Object.fromEntries(map),
        }));
      }
    } catch (error) {
      console.error("Daha fazla başvuru yüklenemedi:", error);
      setMoreError(
        isQuotaError(error) ? t.pages.moreQuota : t.pages.moreFailed,
      );
    } finally {
      setLoadingMore(false);
    }
  }

  if (profileState.status === "loading" || needsOnboarding) {
    return (
      <div className="space-y-6">
        <ApplicationsHeader activeTab="mine" />
        <ApplicationsLoadingSkeleton />
      </div>
    );
  }

  if (profileState.status === "signed-out") {
    return (
      <div className="space-y-6">
        <ApplicationsHeader activeTab="mine" />
        <StatePanel
          icon={LogIn}
          title={t.pages.signInTitle}
          description={t.pages.signInDescription}
        >
          <Link href="/login" className={buttonVariants()}>
            {t.pages.signIn}
          </Link>
        </StatePanel>
      </div>
    );
  }

  if (profileState.status === "error") {
    return (
      <div className="space-y-6">
        <ApplicationsHeader activeTab="mine" />
        <StatePanel
          icon={TriangleAlert}
          title={
            profileState.quota ? t.pages.quotaTitle : t.pages.failedTitle
          }
          description={
            profileState.quota
              ? t.pages.quotaDescription
              : t.pages.failedDescription
          }
        >
          {!profileState.quota && (
            <Button variant="outline" onClick={retryProfile}>
              {t.pages.retry}
            </Button>
          )}
        </StatePanel>
      </div>
    );
  }

  const state: ListState =
    result?.key === requestKey ? result.state : { status: "loading" };

  return (
    <div className="space-y-6">
      <ApplicationsHeader activeTab="mine" />

      {state.status === "loading" && <ApplicationsLoadingSkeleton />}

      {state.status === "error" && (
        <StatePanel
          icon={TriangleAlert}
          title={
            state.kind === "quota"
              ? t.pages.quotaTitle
              : state.kind === "denied"
                ? t.pages.deniedTitle
                : t.pages.failedTitle
          }
          description={
            state.kind === "quota"
              ? t.pages.quotaDescription
              : state.kind === "denied"
                ? t.pages.deniedDescription
                : t.pages.failedDescription
          }
        >
          {state.kind !== "quota" && (
            <Button
              variant="outline"
              onClick={() => setReloadKey((value) => value + 1)}
            >
              {t.pages.retry}
            </Button>
          )}
        </StatePanel>
      )}

      {state.status === "ready" && state.applications.length === 0 && (
        <StatePanel
          icon={Inbox}
          title={t.my.emptyTitle}
          description={t.my.emptyDescription}
        >
          <Link href="/listings" className={buttonVariants()}>
            {t.my.browseListings}
          </Link>
        </StatePanel>
      )}

      {state.status === "ready" && state.applications.length > 0 && (
        <div className="space-y-4">
          <ul className="space-y-3">
            {state.applications.map((item) => {
              const statusLabel =
                t.status[item.status] ?? t.status.pending;
              const appliedDate = formatApplicationDate(
                item.createdAt,
                locale,
                "—",
              );
              const updatedDate = formatApplicationDate(
                item.updatedAt,
                locale,
                appliedDate,
              );
              const ownerSummary =
                item.status === "accepted"
                  ? ownerSummaries[item.listingOwnerId]
                  : undefined;
              const ownerMissingLinks =
                ownerSummary !== undefined &&
                ownerSummary !== null &&
                !ownerSummary.hasContactLinks;

              return (
                <li
                  key={item.id}
                  className="rounded-lg border bg-card p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-medium ${applicationStatusBadgeClass(item.status)}`}
                      >
                        {statusLabel}
                      </span>
                      <span className="text-muted-foreground">
                        {interpolate(t.my.appliedAt, { date: appliedDate })}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {interpolate(t.my.updatedAt, { date: updatedDate })}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5 min-w-0">
                      <h2 className="font-semibold leading-snug">
                        {item.listingTitle}
                      </h2>

                      {item.status !== "completed" &&
                        (item.message ? (
                          <p className="text-sm text-muted-foreground whitespace-pre-line">
                            {interpolate(t.my.yourMessage, {
                              message: item.message,
                            })}
                          </p>
                        ) : (
                          <p className="text-sm italic text-muted-foreground">
                            {t.my.noMessage}
                          </p>
                        ))}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href={`/listings/${item.listingId}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        {t.my.viewListing}
                      </Link>
                      {item.status === "accepted" && (
                        <Link
                          href={`/profile/${item.listingOwnerId}`}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          {t.my.ownerProfile}
                        </Link>
                      )}
                    </div>
                  </div>

                  {item.status === "accepted" && (
                    <p className="flex items-start gap-2 text-xs text-muted-foreground">
                      <CheckCircle2
                        className="mt-0.5 size-3.5 shrink-0 text-success"
                        aria-hidden
                      />
                      <span>
                        {ownerMissingLinks
                          ? t.my.acceptedNoLinks
                          : t.my.acceptedWithLinks}
                      </span>
                    </p>
                  )}

                  {item.status === "rejected" && (
                    <p className="flex items-start gap-2 text-xs text-muted-foreground">
                      <XCircle
                        className="mt-0.5 size-3.5 shrink-0 text-destructive"
                        aria-hidden
                      />
                      <span>{t.my.rejectedNote}</span>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          {moreError && (
            <p role="alert" className="text-center text-sm text-destructive">
              {moreError}
            </p>
          )}

          {state.hasMore && (
            <div className="flex flex-col items-center gap-1.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? t.pages.loadingShort : t.pages.loadMore}
              </Button>
              <p className="text-xs text-muted-foreground">
                {interpolate(t.pages.loadMoreHint, { n: applicationsPageSize })}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
