"use client";

import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
} from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/provider";
import { auth } from "@/lib/firebase";
import {
  getPostLoginRoute,
  isSchoolEmail,
  isVerifiedSchoolUser,
  mapAuthErrorKey,
  normalizeSchoolEmail,
  type AuthErrorKey,
} from "./api";
import { AuthCard } from "./auth-card";
import { useAuthUser } from "./use-auth-user";

const inputClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50";

export function RegisterForm() {
  const { auth: t } = useMessages();
  const router = useRouter();
  const { user, loading } = useAuthUser();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorKey, setErrorKey] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const redirectingRef = useRef(false);

  useEffect(() => {
    if (
      loading ||
      submitting ||
      redirectingRef.current ||
      !isVerifiedSchoolUser(user)
    ) {
      return;
    }
    redirectingRef.current = true;
    let active = true;
    getPostLoginRoute(user.uid)
      .then((route) => {
        if (active) router.replace(route);
      })
      .catch(() => {
        if (active) router.replace("/listings");
      });
    return () => {
      active = false;
    };
  }, [user, loading, submitting, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const schoolEmail = normalizeSchoolEmail(email);

    if (!isSchoolEmail(schoolEmail)) {
      setErrorKey("invalidEmail");
      return;
    }

    if (password.length < 6) {
      setErrorKey("weakPassword");
      return;
    }

    if (password !== confirmPassword) {
      setErrorKey("passwordMismatch");
      return;
    }

    redirectingRef.current = true;
    setSubmitting(true);
    setErrorKey(null);

    try {
      const { user: createdUser } = await createUserWithEmailAndPassword(
        auth,
        schoolEmail,
        password,
      );

      let sendFailed = false;
      try {
        await sendEmailVerification(createdUser);
      } catch (verifyError) {
        console.error("Doğrulama e-postası gönderilemedi:", verifyError);
        sendFailed = true;
      }

      router.replace(sendFailed ? "/verify-email?failed=1" : "/verify-email");
    } catch (error) {
      redirectingRef.current = false;
      console.error("Kayıt başarısız:", error);
      setErrorKey(mapAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  const emailInvalid =
    errorKey === "invalidEmail" || errorKey === "emailInUse";
  const passwordInvalid = errorKey === "weakPassword";
  const confirmInvalid = errorKey === "passwordMismatch";

  return (
    <AuthCard
      title={t.register.title}
      description={t.register.description}
      footer={
        <>
          {t.register.hasAccount}{" "}
          <Link
            href="/login"
            className="font-medium text-foreground hover:underline"
          >
            {t.register.loginLink}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="register-email" className="block text-sm font-medium">
            {t.fields.email}
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder={t.fields.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            aria-invalid={emailInvalid || undefined}
            aria-describedby={
              emailInvalid
                ? "register-email-hint register-error"
                : "register-email-hint"
            }
            className={inputClass}
          />
          <p id="register-email-hint" className="text-xs text-muted-foreground">
            {t.fields.emailHint}
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-password"
            className="block text-sm font-medium"
          >
            {t.fields.password}
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
            aria-invalid={passwordInvalid || undefined}
            aria-describedby={
              passwordInvalid
                ? "register-password-hint register-error"
                : "register-password-hint"
            }
            className={inputClass}
          />
          <p
            id="register-password-hint"
            className="text-xs text-muted-foreground"
          >
            {t.fields.passwordHint}
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-password-confirm"
            className="block text-sm font-medium"
          >
            {t.fields.confirmPassword}
          </label>
          <input
            id="register-password-confirm"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            disabled={submitting}
            aria-invalid={confirmInvalid || undefined}
            aria-describedby={confirmInvalid ? "register-error" : undefined}
            className={inputClass}
          />
        </div>

        {errorKey && (
          <p
            id="register-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {t.errors[errorKey]}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? t.register.submitting : t.register.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
