"use client";

import { LogIn, SearchX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/features/listings/state-panel";
import { useMessages } from "@/i18n/provider";

// Profil sayfalarının ortak yükleniyor / giriş / hata / bulunamadı durumları.

export function ProfileLoading() {
  const t = useMessages().profile;
  return (
    <p className="py-14 text-center text-sm text-muted-foreground">
      {t.loading}
    </p>
  );
}

export function ProfileSignIn() {
  const t = useMessages().profile;
  return (
    <StatePanel
      icon={LogIn}
      title={t.signInTitle}
      description={t.signInDescription}
    >
      <Link href="/login" className={buttonVariants()}>
        {t.signIn}
      </Link>
    </StatePanel>
  );
}

export function ProfileError({
  quota,
  onRetry,
}: {
  quota: boolean;
  onRetry: () => void;
}) {
  const t = useMessages().profile;
  return (
    <StatePanel
      icon={TriangleAlert}
      title={quota ? t.quotaTitle : t.failedTitle}
      description={quota ? t.quotaDescription : t.failedDescription}
    >
      {!quota && (
        <Button variant="outline" onClick={onRetry}>
          {t.retry}
        </Button>
      )}
    </StatePanel>
  );
}

export function ProfileNotFound() {
  const t = useMessages().profile;
  return (
    <StatePanel
      icon={SearchX}
      title={t.notFoundTitle}
      description={t.notFoundDescription}
    >
      <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
        {t.backToListings}
      </Link>
    </StatePanel>
  );
}
