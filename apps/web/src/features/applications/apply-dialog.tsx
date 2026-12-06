"use client";

import { ArrowRight, Check, Info, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { skillLabel } from "@/features/listings/options";
import type { Listing } from "@/features/listings/types";
import type { Profile } from "@/features/profile/types";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import {
  createApplication,
  isPermissionDeniedError,
  isQuotaError,
} from "./api";
import { computeSkillMatch, type SkillMatchGroup } from "./skill-match";
import { applicationMessageMaxLength, type Application } from "./types";

type ApplyDialogProps = {
  listing: Listing;
  profile: Profile;
  onClose: () => void;
  onApplied: (application: Application) => void;
};

// D-04 başvuru penceresi: beceri eşleşmesi, isteğe bağlı kısa mesaj ve onaylı kapatma.
export function ApplyDialog({
  listing,
  profile,
  onClose,
  onApplied,
}: ApplyDialogProps) {
  const t = useMessages().applications.modal;
  const locale = useLocale();
  const titleId = useId();
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmingClose, setConfirmingClose] = useState(false);

  const requiredMatch = computeSkillMatch(
    listing.requiredSkills,
    profile.skills,
  );
  const niceMatch = computeSkillMatch(listing.niceToHaveSkills, profile.skills);

  function requestClose() {
    if (submitting) return;
    if (message.trim().length > 0 && !confirmingClose) {
      setConfirmingClose(true);
      return;
    }
    onClose();
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || submitting) return;
      if (message.trim().length > 0 && !confirmingClose) {
        setConfirmingClose(true);
      } else {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, message, confirmingClose, onClose]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const trimmed = message.trim();
    if (trimmed.length > applicationMessageMaxLength) {
      setError(
        interpolate(t.errors.tooLong, { max: applicationMessageMaxLength }),
      );
      return;
    }

    setSubmitting(true);
    setError("");
    setConfirmingClose(false);
    try {
      const created = await createApplication(listing, profile, trimmed);
      onApplied(created);
    } catch (reason) {
      console.error("Başvuru gönderilemedi:", reason);
      if (isQuotaError(reason)) setError(t.errors.quota);
      else if (isPermissionDeniedError(reason)) setError(t.errors.denied);
      else setError(t.errors.failed);
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border bg-background p-6 shadow-lg"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id={titleId} className="text-lg font-semibold">
              {t.title}
            </h2>
            <p className="text-sm text-muted-foreground">
              {listing.title} · {listing.orgName}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={requestClose}
            disabled={submitting}
            aria-label={t.close}
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>

        <section className="mt-5 space-y-3 rounded-lg border bg-muted/30 p-4">
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold">{t.skillMatchTitle}</h3>
            <p className="text-xs text-muted-foreground">
              {interpolate(t.skillMatchSummary, {
                matched: requiredMatch.matchedCount,
                total: requiredMatch.total,
              })}
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${requiredMatch.percent}%` }}
              />
            </div>
          </div>

          <SkillChipGroup
            label={t.required}
            group={requiredMatch}
            locale={locale}
          />
          {niceMatch.total > 0 && (
            <SkillChipGroup
              label={t.niceToHave}
              group={niceMatch}
              locale={locale}
            />
          )}

          <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Check className="size-3.5 text-success" aria-hidden />
              {t.legendMatched}
            </span>
            <span className="inline-flex items-center gap-1">
              <X className="size-3.5" aria-hidden />
              {t.legendMissing}
            </span>
          </div>

          <p className="text-xs text-muted-foreground">{t.missingHint}</p>

          <Link
            href="/profile/edit"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            {t.editProfileSkills}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </section>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">{t.messageLabel}</span>
            <textarea
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                if (confirmingClose) setConfirmingClose(false);
                if (error) setError("");
              }}
              maxLength={applicationMessageMaxLength}
              rows={4}
              placeholder={t.messagePlaceholder}
              disabled={submitting}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60"
            />
            <span className="block text-xs text-muted-foreground">
              {interpolate(t.messageCounter, {
                count: message.length,
                max: applicationMessageMaxLength,
              })}
            </span>
          </label>

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{t.onceNote}</span>
          </p>

          {confirmingClose && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warning/50 bg-warning/10 p-3 text-xs"
            >
              <span>{t.discardTitle}</span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmingClose(false)}
                >
                  {t.keepEditing}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={onClose}
                >
                  {t.discardAndClose}
                </Button>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={requestClose}
              disabled={submitting}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t.submitting : t.submit}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SkillChipGroup({
  label,
  group,
  locale,
}: {
  label: string;
  group: SkillMatchGroup;
  locale: "tr" | "en";
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <ul className="flex flex-wrap gap-1.5">
        {group.items.map(({ slug, matched }) => (
          <li
            key={slug}
            className={
              matched
                ? "inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground"
                : "inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-xs text-muted-foreground"
            }
          >
            {matched ? (
              <Check className="size-3 text-success" aria-hidden />
            ) : (
              <X className="size-3" aria-hidden />
            )}
            {skillLabel(slug, locale)}
          </li>
        ))}
      </ul>
    </div>
  );
}
