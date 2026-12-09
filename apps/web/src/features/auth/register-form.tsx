"use client";

import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  updateProfile,
} from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { displayNameMaxLength } from "@/features/profile/options";
import { interpolate } from "@/i18n/interpolate";
import { useMessages } from "@/i18n/provider";
import { auth } from "@/lib/firebase";
import {
  getPostLoginRoute,
  isSchoolEmail,
  isVerifiedSchoolUser,
  mapAuthErrorKey,
  normalizeSchoolEmail,
  signInWithMicrosoft,
  type AuthErrorKey,
} from "./api";
import { AuthCard } from "./auth-card";
import { MicrosoftSignInButton } from "./microsoft-sign-in-button";
import { useAuthUser } from "./use-auth-user";

const inputClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50";

// A-02 · Kayıt ekranı.
export function RegisterForm() {
  const { auth: t } = useMessages();
  const router = useRouter();
  const { user, signInProvider, loading } = useAuthUser();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorKey, setErrorKey] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [microsoftBusy, setMicrosoftBusy] = useState(false);
  const redirectingRef = useRef(false);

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
        if (active) router.replace(route);
      })
      .catch(() => {
        if (active) router.replace("/listings");
      });
    return () => {
      active = false;
    };
  }, [user, signInProvider, loading, submitting, microsoftBusy, router]);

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
      router.replace(route);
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
    const trimmedName = displayName.trim();
    const schoolEmail = normalizeSchoolEmail(email);

    if (!trimmedName) {
      setErrorKey("missingName");
      return;
    }

    if (trimmedName.length > displayNameMaxLength) {
      setErrorKey("nameTooLong");
      return;
    }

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

      // Firestore kuralı doğrulanmamış hesaba users yazımını engeller; ad yalnız Auth profiline yazılır.
      try {
        await updateProfile(createdUser, { displayName: trimmedName });
      } catch (profileError) {
        console.error("Auth profil adı kaydedilemedi:", profileError);
      }

      let sendFailed = false;
      try {
        await sendEmailVerification(createdUser);
      } catch (verifyError) {
        console.error("Doğrulama e-postası gönderilemedi:", verifyError);
        sendFailed = true;
      }

      router.replace(
        sendFailed ? "/verify-email?failed=1" : "/verify-email?sent=1",
      );
    } catch (error) {
      redirectingRef.current = false;
      console.error("Kayıt başarısız:", error);
      setErrorKey(mapAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  const nameInvalid = errorKey === "missingName" || errorKey === "nameTooLong";
  const emailDomainError = errorKey === "invalidEmail";
  const emailInvalid = emailDomainError || errorKey === "emailInUse";
  const passwordInvalid = errorKey === "weakPassword";
  const confirmInvalid = errorKey === "passwordMismatch";
  const showFormError = errorKey !== null && !emailDomainError;

  return (
    <AuthCard
      title={t.register.title}
      description={t.register.description}
      footer={
        <Link
          href="/login"
          className={`${buttonVariants({ variant: "outline" })} w-full`}
        >
          {t.register.loginButton}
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
            <label htmlFor="register-name" className="block text-sm font-medium">
              {t.fields.fullName}
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              maxLength={displayNameMaxLength}
              placeholder={t.fields.fullNamePlaceholder}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              disabled={submitting}
              aria-invalid={nameInvalid || undefined}
              aria-describedby={nameInvalid ? "register-error" : undefined}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-email"
              className="block text-sm font-medium"
            >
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
                emailDomainError
                  ? "register-email-error"
                  : errorKey === "emailInUse"
                    ? "register-error"
                    : undefined
              }
              className={inputClass}
            />
            {emailDomainError && (
              <p
                id="register-email-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {t.register.domainError}
              </p>
            )}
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

          {showFormError && (
            <p
              id="register-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errorKey === "nameTooLong"
                ? interpolate(t.errors.nameTooLong, {
                    max: displayNameMaxLength,
                  })
                : t.errors[errorKey]}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={submitting || microsoftBusy}
          >
            {submitting ? t.register.submitting : t.register.submit}
          </Button>
        </form>
      </div>
    </AuthCard>
  );
}
