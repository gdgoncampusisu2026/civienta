"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useId } from "react";
import { Button } from "@/components/ui/button";
import { interpolate } from "@/i18n/interpolate";
import { useMessages } from "@/i18n/provider";

type DecisionDialogProps = {
  decision: "accepted" | "rejected";
  applicantName: string;
  applicantMeta?: string;
  listingTitle: string;
  submitting: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
};

// Masaüstünde ortalanmış onay penceresi (D-08b/c), mobilde alt sayfa (M-08b/c).
// AlertDialog davranışı: X düğmesi yok, karartmaya tıklama kapatmaz; Escape ve Vazgeç kapatır.
export function DecisionDialog({
  decision,
  applicantName,
  applicantMeta,
  listingTitle,
  submitting,
  error,
  onCancel,
  onConfirm,
}: DecisionDialogProps) {
  const t = useMessages().applications.decision;
  const titleId = useId();
  const descriptionId = useId();
  const isAccept = decision === "accepted";
  const applicantSummary = applicantMeta
    ? `${applicantName} · ${applicantMeta}`
    : applicantName;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) onCancel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/50 sm:items-center sm:p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-w-md rounded-t-2xl border bg-background p-6 shadow-lg sm:rounded-xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted sm:hidden" />

        <h2 id={titleId} className="text-lg font-semibold">
          {isAccept ? t.acceptTitle : t.rejectTitle}
        </h2>

        <p id={descriptionId} className="mt-2 text-sm text-muted-foreground">
          {interpolate(isAccept ? t.acceptDescription : t.rejectDescription, {
            name: applicantName,
          })}
        </p>

        <dl className="mt-4 space-y-2 rounded-md border bg-muted/30 p-3 text-sm">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3">
            <dt className="shrink-0 text-xs font-medium text-muted-foreground">
              {t.applicantLabel}
            </dt>
            <dd className="min-w-0 font-medium sm:text-right">
              {applicantSummary}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3">
            <dt className="shrink-0 text-xs font-medium text-muted-foreground">
              {t.listingLabel}
            </dt>
            <dd className="min-w-0 font-medium sm:text-right">
              {listingTitle}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex items-start gap-2 rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{t.irreversibleNotice}</span>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
            className="w-full sm:w-auto"
          >
            {t.cancel}
          </Button>
          <Button
            type="button"
            variant={isAccept ? "default" : "destructive"}
            onClick={onConfirm}
            disabled={submitting}
            className="w-full sm:w-auto"
          >
            {submitting
              ? t.saving
              : isAccept
                ? t.confirmAccept
                : t.confirmReject}
          </Button>
        </div>
      </div>
    </div>
  );
}
