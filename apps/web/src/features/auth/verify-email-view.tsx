"use client";

import { sendEmailVerification, signOut } from "firebase/auth";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { interpolate } from "@/i18n/interpolate";
import { useMessages } from "@/i18n/provider";
import { auth } from "@/lib/firebase";
import {
  getPostLoginRoute,
  isSchoolEmail,
  isVerifiedSchoolUser,
  mapAuthErrorKey,
  type AuthErrorKey,
} from "./api";
import { AuthCard } from "./auth-card";
import { useAuthUser } from "./use-auth-user";

type StatusKind = "sent" | "notYetVerified" | null;

export function VerifyEmailView() {
  const { auth: t } = useMessages();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuthUser();

  const initialSendFailed = searchParams.get("failed") === "1";
  const [status, setStatus] = useState<StatusKind>(null);
  const [errorKey, setErrorKey] = useState<AuthErrorKey | null>(
    initialSendFailed ? "generic" : null,
  );
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const redirectingRef = useRef(false);

  // Doğrulanmış okul hesabı varsa doğrudan ilgili sayfaya yönlendir.
  useEffect(() => {
    if (
      loading ||
      checking ||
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
  }, [user, loading, checking, router]);

  async function handleCheckVerified() {
    if (!auth.currentUser || checking) return;
    redirectingRef.current = true;
    setChecking(true);
    setErrorKey(null);
    setStatus(null);
    try {
      await auth.currentUser.reload();
      const token = await auth.currentUser.getIdTokenResult(true);
      const verified =
        token.claims.email_verified === true || auth.currentUser.emailVerified;

      if (!verified) {
        redirectingRef.current = false;
        setStatus("notYetVerified");
        return;
      }

      if (!isSchoolEmail(auth.currentUser.email)) {
        await signOut(auth);
        router.replace("/login");
        return;
      }

      const route = await getPostLoginRoute(auth.currentUser.uid);
      router.replace(route);
    } catch (error) {
      redirectingRef.current = false;
      console.error("Doğrulama durumu kontrol edilemedi:", error);
      setErrorKey(mapAuthErrorKey(error));
    } finally {
      setChecking(false);
    }
  }

  async function handleResend() {
    if (!auth.currentUser || resending) return;
    setResending(true);
    setErrorKey(null);
    setStatus(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setStatus("sent");
    } catch (error) {
      console.error("Doğrulama e-postası yeniden gönderilemedi:", error);
      setErrorKey(mapAuthErrorKey(error));
    } finally {
      setResending(false);
    }
  }

  async function handleSwitchAccount() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
      router.replace("/login");
    } finally {
      setSigningOut(false);
    }
  }

  if (loading) {
    return (
      <AuthCard title={t.verify.title} description={t.verify.loading}>
        <div className="h-10 animate-pulse rounded-md bg-muted" />
      </AuthCard>
    );
  }

  if (!user) {
    return (
      <AuthCard title={t.verify.title} description={t.verify.signedOutHint}>
        <Link href="/login" className={`${buttonVariants()} w-full`}>
          {t.verify.backToLogin}
        </Link>
      </AuthCard>
    );
  }

  const busy = resending || checking || signingOut;

  return (
    <AuthCard
      title={t.verify.title}
      description={interpolate(t.verify.description, {
        email: user.email ?? "",
      })}
      footer={
        <button
          type="button"
          onClick={handleSwitchAccount}
          disabled={busy}
          className="font-medium text-foreground hover:underline disabled:opacity-50"
        >
          {t.verify.switchAccount}
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
          <MailCheck className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
          <p>{t.verify.spamNote}</p>
        </div>

        {status === "sent" && (
          <p role="status" className="text-sm font-medium text-success">
            {t.verify.resent}
          </p>
        )}

        {status === "notYetVerified" && (
          <p role="status" className="text-sm text-muted-foreground">
            {t.verify.notYetVerified}
          </p>
        )}

        {errorKey && (
          <p role="alert" className="text-sm text-destructive">
            {initialSendFailed && errorKey === "generic"
              ? t.verify.sendFailed
              : t.errors[errorKey]}
          </p>
        )}

        <div className="space-y-2">
          <Button
            type="button"
            className="w-full"
            onClick={handleCheckVerified}
            disabled={busy}
          >
            {checking ? t.verify.checking : t.verify.continueButton}
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleResend}
            disabled={busy}
          >
            {resending ? t.verify.resending : t.verify.resendButton}
          </Button>
        </div>
      </div>
    </AuthCard>
  );
}
