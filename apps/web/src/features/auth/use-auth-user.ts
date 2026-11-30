"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";

// `loading` true iken oturum durumu henüz bilinmiyor; yönlendirme yapmadan bekle.
export function useAuthUser() {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>({
    user: null,
    loading: true,
  });

  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => setState({ user, loading: false })),
    [],
  );

  return state;
}
