"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useMessages } from "@/i18n/provider";
import {
  clearManualSignOut,
  consumeManualSignOut,
  isPublicPath,
  isVerifiedSchoolUser,
} from "./api";
import { useAuthUser } from "./use-auth-user";

// Korumalı sayfalarda oturumsuz kullanıcıyı /login'e, doğrulanmamış kullanıcıyı /verify-email'e yönlendirir.
export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { auth: t } = useMessages();
  const { user, signInProvider, loading } = useAuthUser();

  const publicRoute = isPublicPath(pathname);
  const verifiedSchool = isVerifiedSchoolUser(user, signInProvider);

  useEffect(() => {
    if (publicRoute) {
      clearManualSignOut();
      return;
    }
    if (loading) return;
    if (!user) {
      if (consumeManualSignOut()) {
        router.replace("/login");
        return;
      }
      const search = typeof window !== "undefined" ? window.location.search : "";
      const next = `${pathname}${search}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (!verifiedSchool) {
      router.replace("/verify-email");
    }
  }, [publicRoute, loading, user, verifiedSchool, pathname, router]);

  if (publicRoute) {
    return <>{children}</>;
  }

  if (loading || !verifiedSchool) {
    return (
      <div
        role="status"
        className="py-12 text-center text-sm text-muted-foreground"
      >
        {t.guard.checking}
      </div>
    );
  }

  return <>{children}</>;
}
