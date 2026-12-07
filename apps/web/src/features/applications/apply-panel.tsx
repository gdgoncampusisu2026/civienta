"use client";

import type { User } from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Listing } from "@/features/listings/types";
import { useProfile } from "@/features/profile/use-profile";
import { interpolate } from "@/i18n/interpolate";
import { useMessages } from "@/i18n/provider";
import { getMyApplication, isQuotaError } from "./api";
import { ApplyDialog } from "./apply-dialog";
import { computeSkillMatch } from "./skill-match";
import type { Application, ApplicationStatus } from "./types";

type ApplicationLoadState =
  | { status: "loading" }
  | { status: "error"; quota: boolean }
  | { status: "ready"; application: Application | null };

const statusBadgeClass: Record<ApplicationStatus, string> = {
  pending: "bg-secondary text-secondary-foreground",
  accepted: "bg-accent text-accent-foreground",
  completed: "bg-accent text-accent-foreground",
  rejected: "bg-destructive/10 text-destructive",
  withdrawn: "bg-muted text-muted-foreground",
};

// İlan detayı sağ panelindeki D-02b başvuru durumları.
export function ApplyPanel({
  listing,
  expired,
  user,
  onApplied,
}: {
  listing: Listing;
  expired: boolean;
  user: User;
  onApplied: () => void;
}) {
  const t = useMessages().applications;
  const router = useRouter();
  const isOwner = user.uid === listing.ownerId;
  const { state: profileState, retry: retryProfile } = useProfile();

  const [appState, setAppState] = useState<ApplicationLoadState>({
    status: "loading",
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (isOwner) return;
    let active = true;
    getMyApplication(listing.id, user.uid)
      .then((application) => {
        if (active) setAppState({ status: "ready", application });
      })
      .catch((error) => {
        console.error("Başvuru durumu okunamadı:", error);
        if (active) setAppState({ status: "error", quota: isQuotaError(error) });
      });
    return () => {
      active = false;
    };
  }, [isOwner, listing.id, user.uid, reloadKey]);

  if (isOwner) {
    return (
      <div className="space-y-2 border-t pt-3">
        <Link
          href={`/applications/incoming?listing=${encodeURIComponent(listing.id)}`}
          className={`${buttonVariants()} w-full`}
        >
          {interpolate(t.panel.viewApplications, {
            count: listing.applicantCount,
          })}
        </Link>
        <p className="text-xs text-muted-foreground">{t.panel.ownerNote}</p>
      </div>
    );
  }

  if (appState.status === "loading" || profileState.status === "loading") {
    return (
      <div className="border-t pt-3">
        <p className="text-xs text-muted-foreground">{t.panel.loading}</p>
      </div>
    );
  }

  if (profileState.status === "signed-out") {
    return (
      <div className="space-y-3 border-t pt-3">
        <p className="text-xs text-muted-foreground">{t.panel.signInHint}</p>
        <Link href="/login" className={`${buttonVariants()} w-full`}>
          {t.panel.signIn}
        </Link>
      </div>
    );
  }

  if (appState.status === "error" || profileState.status === "error") {
    const quota =
      (appState.status === "error" && appState.quota) ||
      (profileState.status === "error" && profileState.quota);
    return (
      <div className="space-y-2 border-t pt-3">
        <p role="alert" className="text-xs text-destructive">
          {quota ? t.panel.quotaError : t.panel.loadError}
        </p>
        {!quota && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => {
              if (appState.status === "error") {
                setAppState({ status: "loading" });
                setReloadKey((value) => value + 1);
              }
              if (profileState.status === "error") retryProfile();
            }}
          >
            {t.panel.retry}
          </Button>
        )}
      </div>
    );
  }

  if (appState.application) {
    const statusText = t.status[appState.application.status];
    return (
      <div className="space-y-2 border-t pt-3">
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusBadgeClass[appState.application.status]}`}
        >
          {interpolate(t.panel.appliedBadge, { status: statusText })}
        </span>
        {appState.application.status === "pending" && (
          <p className="text-xs text-muted-foreground">{t.panel.appliedHint}</p>
        )}
      </div>
    );
  }

  if (listing.status !== "open" || expired) {
    return (
      <div className="space-y-2 border-t pt-3">
        <Button type="button" disabled className="w-full">
          {t.panel.closedButton}
        </Button>
        <p className="text-xs text-muted-foreground">{t.panel.closedHint}</p>
      </div>
    );
  }

  const profile = profileState.profile;
  const onboarded = profile?.onboarded === true;

  if (!onboarded) {
    return (
      <div className="space-y-2 border-t pt-3">
        <Button
          type="button"
          className="w-full"
          onClick={() => router.push("/onboarding")}
        >
          {t.panel.applyButton}
        </Button>
        <p className="text-xs text-muted-foreground">
          {t.panel.completeProfileHint}
        </p>
      </div>
    );
  }

  const requiredMatch = computeSkillMatch(
    listing.requiredSkills,
    profile.skills,
  );
  const niceMatch = computeSkillMatch(listing.niceToHaveSkills, profile.skills);

  return (
    <div className="space-y-4 border-t pt-3">
      <div className="space-y-2.5">
        <h3 className="text-sm font-semibold">{t.panel.skillMatchTitle}</h3>
        <MatchBar
          label={t.panel.required}
          matched={requiredMatch.matchedCount}
          total={requiredMatch.total}
          percent={requiredMatch.percent}
        />
        {niceMatch.total > 0 && (
          <MatchBar
            label={t.panel.niceToHave}
            matched={niceMatch.matchedCount}
            total={niceMatch.total}
            percent={niceMatch.percent}
          />
        )}
      </div>

      <div className="space-y-2">
        <Button
          type="button"
          className="w-full"
          onClick={() => setDialogOpen(true)}
        >
          {t.panel.applyButton}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {t.panel.onceNote}
        </p>
      </div>

      {dialogOpen && (
        <ApplyDialog
          listing={listing}
          profile={profile}
          onClose={() => setDialogOpen(false)}
          onApplied={(created) => {
            setAppState({ status: "ready", application: created });
            setDialogOpen(false);
            onApplied();
          }}
        />
      )}
    </div>
  );
}

function MatchBar({
  label,
  matched,
  total,
  percent,
}: {
  label: string;
  matched: number;
  total: number;
  percent: number;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">
          {matched}/{total}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
