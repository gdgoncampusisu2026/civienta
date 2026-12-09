"use client";

import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useMessages } from "@/i18n/provider";
import { auth } from "@/lib/firebase";
import {
  getPostLoginRoute,
  isSchoolEmail,
  isVerifiedSchoolUser,
  mapAuthErrorKey,
  normalizeSchoolEmail,
  safeNextPath,
  signInWithMicrosoft,
  type AuthErrorKey,
} from "./api";
import { AuthCard } from "./auth-card";
import { MicrosoftSignInButton } from "./microsoft-sign-in-button";
import { useAuthUser } from "./use-auth-user";

const inputClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50";

// A-01 · Giriş ekranı.
export function LoginForm() {
  const { auth: t } = useMessages();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, signInProvider, loading } = useAuthUser();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Beyaz listeli yönlendirme nedeni (rastgele metin basılmaz).
  const initialReasonError: AuthErrorKey | null =
    searchParams.get("reason") === "school-only" ? "schoolOnly" : null;
  const [errorKey, setErrorKey] = useState<AuthErrorKey | null>(
    initialReasonError,
  );
  const [submitting, setSubmitting] = useState(false);
  const [microsoftBusy, setMicrosoftBusy] = useState(false);
  // Submit içinde yönlendirme sürerken useEffect'in ikinci kez getPostLoginRoute okumasını önler.
  const redirectingRef = useRef(false);

  const nextParam = safeNextPath(searchParams.get("next"));

  // Doğrulanmış okul hesabı zaten açıksa giriş ekranında tutma.
  useEffect(() => {
    if (
      loading ||
      submitting ||
      microsoftBusy ||
      redirectingRef.current ||
      !isVerifiedSchoolUser(user, signInProvider)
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
  }, [user, signInProvider, loading, submitting, microsoftBusy, router, nextParam]);

  async function handleMicrosoftSignIn() {
    if (submitting || microsoftBusy) return;
    redirectingRef.current = true;
    setMicrosoftBusy(true);
    setErrorKey(null);

    try {
      const signedInUser = await signInWithMicrosoft();
      await signedInUser.reload();
      await signedInUser.getIdTokenResult(true);

      if (!isSchoolEmail(signedInUser.email)) {
        await signOut(auth);
        redirectingRef.current = false;
        setErrorKey("schoolOnly");
        return;
      }

      const route = await getPostLoginRoute(signedInUser.uid);
      router.replace(
        route === "/onboarding" ? "/onboarding" : (nextParam ?? route),
      );
    } catch (error) {
      redirectingRef.current = false;
      console.error("Microsoft ile giriş başarısız:", error);
      setErrorKey(mapAuthErrorKey(error));
    } finally {
      setMicrosoftBusy(false);
    }
  }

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

  return (
    <AuthCard
      title={t.login.title}
      description={t.login.description}
      footer={
        <Link
          href="/register"
          className={`${buttonVariants({ variant: "outline" })} w-full`}
        >
          {t.login.registerButton}
        </Link>
      }
    >
      <div className="space-y-4">
        <MicrosoftSignInButton
          busy={microsoftBusy}
          disabled={submitting}
          onClick={handleMicrosoftSignIn}
        />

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
              aria-describedby={emailInvalid ? "login-error" : undefined}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium"
            >
              {t.fields.password}
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
              aria-invalid={passwordInvalid || undefined}
              aria-describedby={passwordInvalid ? "login-error" : undefined}
              className={inputClass}
            />
            <div>
              <Link
                href="/forgot-password"
                className="text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                {t.login.forgotLink}
              </Link>
            </div>
          </div>

          {errorKey && (
            <div
              id="login-error"
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{t.errors[errorKey]}</span>
            </div>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={submitting || microsoftBusy}
          >
            {submitting ? t.login.submitting : t.login.submit}
          </Button>
        </form>
      </div>
    </AuthCard>
  );
}
