"use client";

import { Inbox, LogIn, ShieldAlert, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { getListing } from "@/features/listings/api";
import { StatePanel } from "@/features/listings/state-panel";
import { departmentLabel } from "@/features/profile/options";
import { useProfile } from "@/features/profile/use-profile";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import {
  applicationsPageSize,
  getApplicationById,
  getIncomingApplications,
  getMyListingsForFilter,
  getUserSummaries,
  isPermissionDeniedError,
  isQuotaError,
  respondToApplication,
  type ApplicationCursor,
  type ListingFilterOption,
  type UserSummary,
} from "./api";
import {
  ApplicationsHeader,
  ApplicationsLoadingSkeleton,
  applicationStatusBadgeClass,
  formatApplicationDate,
} from "./applications-header";
import { DecisionDialog } from "./decision-dialog";
import type { Application } from "./types";

type ListState =
  | { status: "loading" }
  | { status: "unauthorized" }
  | { status: "error"; kind: "quota" | "denied" | "failed" }
  | {
      status: "ready";
      applications: Application[];
      cursor: ApplicationCursor | null;
      hasMore: boolean;
      hasListings: boolean;
    };

type PendingDecision = {
  application: Application;
  decision: "accepted" | "rejected";
};

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// Gelen başvurular sayfası (D-08, D-08b/c/d, D-09, M-08, M-08b/c/d).
export function IncomingApplicationsView() {
  const t = useMessages().applications;
  const profileMessages = useMessages().profile;
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedListingId = searchParams.get("listing")?.trim() || "";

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
  const [applicantSummaries, setApplicantSummaries] = useState<
    Record<string, UserSummary | null>
  >({});
  // İlan filtresi seçenekleri kullanıcının kendi ilanlarından (getMyListingsForFilter) gelir.
  const [myListings, setMyListings] = useState<ListingFilterOption[]>([]);
  const [extraListingOption, setExtraListingOption] =
    useState<ListingFilterOption | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");
  const [pendingDecision, setPendingDecision] =
    useState<PendingDecision | null>(null);
  const [deciding, setDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState("");
  const [feedback, setFeedback] = useState<"accepted" | "rejected" | null>(
    null,
  );

  const requestKey =
    user && !needsOnboarding
      ? `${user.uid}:${selectedListingId}:${reloadKey}`
      : "";

  useEffect(() => {
    if (!user || needsOnboarding) return;
    let active = true;

    async function load() {
      if (!user) return;
      const ownedListings = await getMyListingsForFilter(user.uid);
      if (!active) return;
      setMyListings(ownedListings);

      // ?listing= verilmişse önce kendi ilan listesinde ara; yoksa getListing ile sahipliği doğrula.
      if (selectedListingId) {
        const matchedOwned = ownedListings.find(
          (item) => item.id === selectedListingId,
        );
        if (!matchedOwned) {
          let listing = null;
          try {
            listing = await getListing(selectedListingId);
          } catch (error) {
            if (isPermissionDeniedError(error)) {
              if (active) {
                setResult({
                  key: requestKey,
                  state: { status: "unauthorized" },
                });
              }
              return;
            }
            throw error;
          }
          if (!active) return;
          if (!listing || listing.ownerId !== user.uid) {
            setResult({ key: requestKey, state: { status: "unauthorized" } });
            return;
          }
          setExtraListingOption({
            id: listing.id,
            title: listing.title,
            createdAtMs: listing.createdAt?.toMillis() ?? 0,
          });
        } else {
          setExtraListingOption(null);
        }
      } else {
        setExtraListingOption(null);
      }

      // Kullanıcının hiç ilanı yoksa (ve ?listing= yoksa) başvuru sorgusu çalıştırmadan boş durum göster.
      if (!selectedListingId && ownedListings.length === 0) {
        setResult({
          key: requestKey,
          state: {
            status: "ready",
            applications: [],
            cursor: null,
            hasMore: false,
            hasListings: false,
          },
        });
        return;
      }

      const page = await getIncomingApplications(
        user.uid,
        selectedListingId ? { listingId: selectedListingId } : {},
        null,
      );
      if (!active) return;

      setResult({
        key: requestKey,
        state: {
          status: "ready",
          applications: page.applications,
          cursor: page.cursor,
          hasMore: page.hasMore,
          hasListings: true,
        },
      });
      const applicantIds = page.applications.map((item) => item.applicantId);
      if (applicantIds.length > 0) {
        getUserSummaries(applicantIds).then((map) => {
          if (!active) return;
          setApplicantSummaries((current) => ({
            ...current,
            ...Object.fromEntries(map),
          }));
        });
      }
    }

    load().catch((error) => {
      console.error("Gelen başvurular yüklenemedi:", error);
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
  }, [user, needsOnboarding, selectedListingId, requestKey]);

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
      const next = await getIncomingApplications(
        user.uid,
        selectedListingId ? { listingId: selectedListingId } : {},
        result.state.cursor,
      );
      setResult((current) => {
        if (!current || current.state.status !== "ready") return current;
        return {
          ...current,
          state: {
            ...current.state,
            applications: [...current.state.applications, ...next.applications],
            cursor: next.cursor,
            hasMore: next.hasMore,
          },
        };
      });
      const applicantIds = next.applications.map((item) => item.applicantId);
      if (applicantIds.length > 0) {
        const map = await getUserSummaries(applicantIds);
        setApplicantSummaries((current) => ({
          ...current,
          ...Object.fromEntries(map),
        }));
      }
    } catch (error) {
      console.error("Daha fazla gelen başvuru yüklenemedi:", error);
      setMoreError(
        isQuotaError(error) ? t.pages.moreQuota : t.pages.moreFailed,
      );
    } finally {
      setLoadingMore(false);
    }
  }

  function updateRow(updated: Application) {
    setResult((current) => {
      if (!current || current.state.status !== "ready") return current;
      return {
        ...current,
        state: {
          ...current.state,
          applications: current.state.applications.map((item) =>
            item.id === updated.id ? updated : item,
          ),
        },
      };
    });
  }

  async function handleConfirmDecision() {
    if (!pendingDecision || deciding) return;
    const { application, decision } = pendingDecision;
    setDeciding(true);
    setDecisionError("");
    setFeedback(null);

    try {
      const updatedAt = await respondToApplication(application.id, decision);
      updateRow({
        ...application,
        status: decision,
        updatedAt,
      });
      setPendingDecision(null);
      setFeedback(decision);
    } catch (error) {
      console.error("Başvuru yanıtlanamadı:", error);
      if (isQuotaError(error)) {
        setDecisionError(t.decision.errors.quota);
      } else if (isPermissionDeniedError(error)) {
        // Başvuru başka sekmede değişmiş olabilir; satırı sunucudan yenile.
        try {
          const freshApp = await getApplicationById(application.id);
          if (freshApp) updateRow(freshApp);
        } catch (refreshError) {
          console.error("Başvuru satırı yenilenemedi:", refreshError);
        }
        setDecisionError(t.decision.errors.stale);
      } else {
        setDecisionError(t.decision.errors.failed);
      }
    } finally {
      setDeciding(false);
    }
  }

  function handleFilterChange(listingId: string) {
    setFeedback(null);
    if (listingId) {
      router.replace(
        `/applications/incoming?listing=${encodeURIComponent(listingId)}`,
      );
    } else {
      router.replace("/applications/incoming");
    }
  }

  if (profileState.status === "loading" || needsOnboarding) {
    return (
      <div className="space-y-6">
        <ApplicationsHeader activeTab="incoming" />
        <ApplicationsLoadingSkeleton />
      </div>
    );
  }

  if (profileState.status === "signed-out") {
    return (
      <div className="space-y-6">
        <ApplicationsHeader activeTab="incoming" />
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
        <ApplicationsHeader activeTab="incoming" />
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

  const filterOptions = extraListingOption
    ? [extraListingOption, ...myListings]
    : myListings;
  const selectedOutsideKnown =
    selectedListingId !== "" &&
    !filterOptions.some((option) => option.id === selectedListingId);
  // Hiç ilanı olmayan kullanıcıda ve yetkisiz ?listing= durumunda filtre gizlenir (D-08d, D-09).
  const showFilter =
    state.status !== "unauthorized" &&
    !(state.status === "ready" && !state.hasListings);

  return (
    <div className="space-y-6">
      <ApplicationsHeader activeTab="incoming" />

      {showFilter && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {t.incoming.filterLabel}
            </span>
            <select
              aria-label={t.incoming.filterLabel}
              value={selectedListingId}
              onChange={(event) => handleFilterChange(event.target.value)}
              className="h-9 min-w-56 rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <option value="">{t.incoming.allListings}</option>
              {filterOptions.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
              {selectedOutsideKnown && (
                <option value={selectedListingId}>
                  {t.incoming.selectedListingFallback}
                </option>
              )}
            </select>
          </label>

          {feedback && (
            <p role="status" className="text-sm font-medium text-success">
              {feedback === "accepted"
                ? t.decision.acceptedFeedback
                : t.decision.rejectedFeedback}
            </p>
          )}
        </div>
      )}

      {state.status === "loading" && <ApplicationsLoadingSkeleton />}

      {state.status === "unauthorized" && (
        <StatePanel
          icon={ShieldAlert}
          title={t.incoming.unauthorizedTitle}
          description={t.incoming.unauthorizedDescription}
        >
          <Button
            type="button"
            variant="outline"
            onClick={() => handleFilterChange("")}
          >
            {t.incoming.backToIncoming}
          </Button>
        </StatePanel>
      )}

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
          title={
            !state.hasListings
              ? t.incoming.noListingsTitle
              : selectedListingId
                ? t.incoming.emptyFilteredTitle
                : t.incoming.emptyTitle
          }
          description={
            !state.hasListings
              ? t.incoming.noListingsDescription
              : selectedListingId
                ? t.incoming.emptyFilteredDescription
                : t.incoming.emptyDescription
          }
        >
          {!state.hasListings ? (
            <Link href="/listings/new" className={buttonVariants()}>
              {t.incoming.createListing}
            </Link>
          ) : selectedListingId ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => handleFilterChange("")}
            >
              {t.incoming.showAllListings}
            </Button>
          ) : (
            <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
              {t.incoming.goToListings}
            </Link>
          )}
        </StatePanel>
      )}

      {state.status === "ready" && state.applications.length > 0 && (
        <div className="space-y-4">
          <ul className="space-y-3">
            {state.applications.map((item) => {
              const summary = applicantSummaries[item.applicantId];
              const summaryLoaded = item.applicantId in applicantSummaries;
              const applicantName = !summaryLoaded
                ? t.pages.loadingShort
                : summary?.displayName || t.incoming.profileUnavailable;
              const metaParts: string[] = [];
              if (summary?.department) {
                metaParts.push(departmentLabel(summary.department, locale));
              }
              if (summary?.classYear) {
                metaParts.push(
                  interpolate(profileMessages.view.classYear, {
                    n: summary.classYear,
                  }),
                );
              }
              const statusLabel =
                t.status[item.status] ?? t.status.pending;
              const appliedDate = formatApplicationDate(
                item.createdAt,
                locale,
                "—",
              );
              const decidedDate = formatApplicationDate(
                item.updatedAt,
                locale,
                appliedDate,
              );

              return (
                <li
                  key={item.id}
                  className="rounded-lg border bg-card p-5 space-y-3"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        aria-hidden
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground"
                      >
                        {summary?.displayName
                          ? initialsFor(summary.displayName)
                          : "?"}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <h2 className="font-semibold leading-snug">
                          {applicantName}
                        </h2>
                        {metaParts.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            {metaParts.join(" · ")}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {interpolate(t.incoming.listingPrefix, {
                            title: item.listingTitle,
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-start gap-2 sm:items-end shrink-0">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${applicationStatusBadgeClass(item.status)}`}
                      >
                        {statusLabel}
                      </span>

                      {item.status === "accepted" && (
                        <span className="text-xs text-muted-foreground">
                          {interpolate(t.incoming.acceptedAt, {
                            date: decidedDate,
                          })}
                        </span>
                      )}

                      {item.status === "rejected" && (
                        <span className="text-xs text-muted-foreground">
                          {interpolate(t.incoming.rejectedAt, {
                            date: decidedDate,
                          })}
                        </span>
                      )}

                      {item.status === "withdrawn" && (
                        <span className="text-xs text-muted-foreground">
                          {interpolate(t.incoming.withdrawnAt, {
                            date: decidedDate,
                          })}
                        </span>
                      )}

                      {item.status === "completed" && (
                        <span className="text-xs text-muted-foreground">
                          {interpolate(t.incoming.completedAt, {
                            date: decidedDate,
                          })}
                        </span>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {item.status === "pending" && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setDecisionError("");
                                setPendingDecision({
                                  application: item,
                                  decision: "rejected",
                                });
                              }}
                            >
                              {t.incoming.reject}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                setDecisionError("");
                                setPendingDecision({
                                  application: item,
                                  decision: "accepted",
                                });
                              }}
                            >
                              {t.incoming.accept}
                            </Button>
                          </>
                        )}
                        <Link
                          href={`/profile/${item.applicantId}`}
                          className={buttonVariants({
                            variant: "ghost",
                            size: "sm",
                          })}
                        >
                          {t.incoming.viewProfile}
                        </Link>
                      </div>
                    </div>
                  </div>

                  {item.status !== "completed" && (
                    <div className="rounded-md bg-muted/40 px-3 py-2 text-sm">
                      {item.message ? (
                        <p className="whitespace-pre-line">{item.message}</p>
                      ) : (
                        <p className="italic text-muted-foreground">
                          {t.incoming.noMessage}
                        </p>
                      )}
                    </div>
                  )}

                  <p className="text-xs text-muted-foreground">
                    {interpolate(t.my.appliedAt, { date: appliedDate })}
                  </p>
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

      {pendingDecision && (() => {
        const summary =
          applicantSummaries[pendingDecision.application.applicantId];
        const applicantMetaParts: string[] = [];
        if (summary?.department) {
          applicantMetaParts.push(departmentLabel(summary.department, locale));
        }
        if (summary?.classYear) {
          applicantMetaParts.push(
            interpolate(profileMessages.view.classYear, {
              n: summary.classYear,
            }),
          );
        }
        return (
          <DecisionDialog
            decision={pendingDecision.decision}
            applicantName={summary?.displayName || t.incoming.profileUnavailable}
            applicantMeta={applicantMetaParts.join(", ")}
            listingTitle={pendingDecision.application.listingTitle}
            submitting={deciding}
            error={decisionError}
            onCancel={() => {
              if (!deciding) {
                setPendingDecision(null);
                setDecisionError("");
              }
            }}
            onConfirm={handleConfirmDecision}
          />
        );
      })()}
    </div>
  );
}
