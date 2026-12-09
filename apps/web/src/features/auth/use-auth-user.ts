"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";

type AuthUserState = {
  user: User | null;
  signInProvider: string | null;
  loading: boolean;
};

// `loading` true iken oturum durumu henüz bilinmiyor; yönlendirme yapmadan bekle.
export function useAuthUser(): AuthUserState {
  const [state, setState] = useState<AuthUserState>({
    user: null,
    signInProvider: null,
    loading: true,
  });

  useEffect(() => {
    let active = true;
    let latestRequest = 0;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const requestId = ++latestRequest;
      if (!user) {
        if (active) {
          setState({ user: null, signInProvider: null, loading: false });
        }
        return;
      }

      try {
        const token = await user.getIdTokenResult();
        if (!active || requestId !== latestRequest) return;
        const firebaseClaim = token.claims.firebase as
          | { sign_in_provider?: unknown }
          | undefined;
        const signInProvider =
          token.signInProvider ??
          (typeof firebaseClaim?.sign_in_provider === "string"
            ? firebaseClaim.sign_in_provider
            : null);
        setState({ user, signInProvider, loading: false });
      } catch (error) {
        console.error("Oturum belirteci okunamadı:", error);
        if (active && requestId === latestRequest) {
          setState({ user, signInProvider: null, loading: false });
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return state;
}
