"use client";

import { sendPasswordResetEmail } from "firebase/auth";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/provider";
import { auth } from "@/lib/firebase";
import {
  authErrorCode,
  isSchoolEmail,
  mapAuthErrorKey,
  normalizeSchoolEmail,
  type AuthErrorKey,
} from "./api";
import { AuthCard } from "./auth-card";

const inputClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50";

export function ForgotPasswordForm() {
  const { auth: t } = useMessages();
  const [email, setEmail] = useState("");
  const [errorKey, setErrorKey] = useState<AuthErrorKey | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const schoolEmail = normalizeSchoolEmail(email);

    if (!isSchoolEmail(schoolEmail)) {
      setErrorKey("invalidEmail");
      setSent(false);
      return;
    }

    setSubmitting(true);
    setErrorKey(null);
    setSent(false);

    try {
      await sendPasswordResetEmail(auth, schoolEmail);
      setSent(true);
    } catch (error) {
      // Kayıtlı/kayıtsız okul e-postası ayrımını sızdırmamak için user-not-found durumunda da başarı mesajı göster.
      if (authErrorCode(error) === "auth/user-not-found") {
        setSent(true);
        return;
      }
      console.error("Şifre sıfırlama e-postası gönderilemedi:", error);
      setErrorKey(mapAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      title={t.forgot.title}
      description={t.forgot.description}
      footer={
        <Link
          href="/login"
          className="font-medium text-foreground hover:underline"
        >
          {t.forgot.backToLogin}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="forgot-email" className="block text-sm font-medium">
            {t.fields.email}
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            placeholder={t.fields.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            aria-invalid={errorKey === "invalidEmail" || undefined}
            aria-describedby={
              errorKey
                ? "forgot-email-hint forgot-error"
                : "forgot-email-hint"
            }
            className={inputClass}
          />
          <p id="forgot-email-hint" className="text-xs text-muted-foreground">
            {t.fields.emailHint}
          </p>
        </div>

        {sent && (
          <p role="status" className="text-sm font-medium text-success">
            {t.forgot.sent}
          </p>
        )}

        {errorKey && (
          <p
            id="forgot-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {t.errors[errorKey]}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? t.forgot.submitting : t.forgot.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
