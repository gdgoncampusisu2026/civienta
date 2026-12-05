"use client";

import type { User } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { getProfile, isQuotaError } from "./api";
import type { Profile } from "./types";

export type ProfileState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; quota: boolean }
  | { status: "ready"; user: User; profile: Profile | null };

// Oturumu bekler, sonra `uid`'nin profilini yükler. `uid` verilmezse giriş yapanın profili.
// Profiller yalnız giriş yapmış okul hesaplarına açık olduğu için önce oturum gerekir.
export function useProfile(uid?: string) {
  const { user, loading } = useAuthUser();
  const [result, setResult] = useState<{
    key: string;
    state: ProfileState;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const targetUid = uid ?? user?.uid;
  const key = `${targetUid}:${reloadKey}`;

  useEffect(() => {
    if (!user || !targetUid) return;
    let active = true;
    getProfile(targetUid)
      .then((profile) => {
        if (active)
          setResult({ key, state: { status: "ready", user, profile } });
      })
      .catch((error) => {
        console.error("Profil yüklenemedi:", error);
        if (active)
          setResult({
            key,
            state: { status: "error", quota: isQuotaError(error) },
          });
      });
    return () => {
      active = false;
    };
  }, [user, targetUid, key]);

  const retry = useCallback(() => setReloadKey((value) => value + 1), []);

  let state: ProfileState;
  if (loading) state = { status: "loading" };
  else if (!user) state = { status: "signed-out" };
  else state = result?.key === key ? result.state : { status: "loading" };

  return { state, retry };
}
