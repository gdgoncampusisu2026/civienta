"use client";

import { signOut } from "firebase/auth";
import { LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useMessages } from "@/i18n/provider";
import { auth } from "@/lib/firebase";
import {
  clearManualSignOut,
  isPublicPath,
  isVerifiedSchoolUser,
  markManualSignOut,
} from "./api";
import { useAuthUser } from "./use-auth-user";

// Üst menüde oturum açıksa çıkış düğmesi, kapalıysa giriş bağlantısı gösterir.
export function NavAuthAction() {
  const { nav } = useMessages();
  const pathname = usePathname();
  const router = useRouter();
  const { user, signInProvider, loading } = useAuthUser();
  const [signingOut, setSigningOut] = useState(false);

  if (loading) return null;

  if (isVerifiedSchoolUser(user, signInProvider)) {
    async function handleSignOut() {
      if (signingOut) return;
      setSigningOut(true);
      try {
        if (!isPublicPath(pathname)) {
          markManualSignOut();
        } else {
          clearManualSignOut();
        }
        await signOut(auth);
        router.replace("/login");
      } catch (error) {
        clearManualSignOut();
        console.error("Çıkış yapılamadı:", error);
      } finally {
        setSigningOut(false);
      }
    }

    return (
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        aria-label={nav.signOut}
        title={nav.signOut}
        className="inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50 sm:px-2"
      >
        <LogOut className="size-3.5 shrink-0" aria-hidden />
        <span className="hidden sm:inline">{nav.signOut}</span>
      </button>
    );
  }

  if (
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/verify-email" ||
    pathname === "/forgot-password"
  ) {
    return null;
  }

  return (
    <Link
      href="/login"
      aria-label={nav.signIn}
      title={nav.signIn}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:px-2"
    >
      <LogIn className="size-3.5 shrink-0" aria-hidden />
      <span className="hidden sm:inline">{nav.signIn}</span>
    </Link>
  );
}
