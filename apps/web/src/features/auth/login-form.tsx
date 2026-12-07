"use client";

import { signInWithEmailAndPassword } from "firebase/auth";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
  safeNextPath,
  type AuthErrorKey,
} from "./api";
import { AuthCard } from "./auth-card";
import { useAuthUser } from "./use-auth-user";

const inputClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50";

export function LoginForm() {
  const { auth: t } = useMessages();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuthUser();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorKey, setErrorKey] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Submit içinde yönlendirme sürerken useEffect'in ikinci kez getPostLoginRoute okumasını önler.
  const redirectingRef = useRef(false);

  const nextParam = safeNextPath(searchParams.get("next"));

  // Doğrulanmış okul hesabı zaten açıksa giriş ekranında tutma.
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
        if (!active) return;
        router.replace(
          route === "/onboarding" ? "/onboarding" : (nextParam ?? route),
        );
      })
      .catch(() => {
        if (active) router.replace(nextParam ?? "/listings");
      });
    return () => {
      active = false;
    };
  }, [user, loading, submitting, router, nextParam]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const schoolEmail = normalizeSchoolEmail(email);

    if (!isSchoolEmail(schoolEmail)) {
      setErrorKey("invalidEmail");
      return;
    }

    if (!password) {
      setErrorKey("missingPassword");
      return;
    }

    redirectingRef.current = true;
    setSubmitting(true);
    setErrorKey(null);

    try {
      const { user: signedInUser } = await signInWithEmailAndPassword(
        auth,
        schoolEmail,
        password,
      );
      await signedInUser.reload();
      const token = await signedInUser.getIdTokenResult(true);
      const verified =
        token.claims.email_verified === true || signedInUser.emailVerified;

      if (!verified) {
        router.replace("/verify-email");
        return;
      }

      const route = await getPostLoginRoute(signedInUser.uid);
      router.replace(
        route === "/onboarding" ? "/onboarding" : (nextParam ?? route),
      );
    } catch (error) {
      redirectingRef.current = false;
      console.error("Giriş başarısız:", error);
      setErrorKey(mapAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  const emailInvalid =
    errorKey === "invalidEmail" || errorKey === "invalidCredential";
  const passwordInvalid =
    errorKey === "missingPassword" || errorKey === "invalidCredential";
  const emailDescribedBy = errorKey
    ? "login-email-hint login-error"
    : "login-email-hint";
  const passwordDescribedBy = passwordInvalid ? "login-error" : undefined;

  return (
    <AuthCard
      title={t.login.title}
      description={t.login.description}
      footer={
        <>
          {t.login.noAccount}{" "}
          <Link
            href="/register"
            className="font-medium text-foreground hover:underline"
          >
            {t.login.registerLink}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-sm font-medium">
            {t.fields.email}
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder={t.fields.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            aria-invalid={emailInvalid || undefined}
            aria-describedby={emailDescribedBy}
            className={inputClass}
          />
          <p id="login-email-hint" className="text-xs text-muted-foreground">
            {t.fields.emailHint}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium"
            >
              {t.fields.password}
            </label>
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              {t.login.forgotLink}
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
            aria-invalid={passwordInvalid || undefined}
            aria-describedby={passwordDescribedBy}
            className={inputClass}
          />
        </div>

        {errorKey && (
          <p id="login-error" role="alert" className="text-sm text-destructive">
            {t.errors[errorKey]}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? t.login.submitting : t.login.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
