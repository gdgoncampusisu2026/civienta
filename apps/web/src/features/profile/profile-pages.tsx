"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ProfileCard } from "./profile-card";
import { ProfileForm } from "./profile-form";
import {
  ProfileError,
  ProfileLoading,
  ProfileNotFound,
  ProfileSignIn,
} from "./profile-states";
import { useProfile } from "./use-profile";

// /onboarding, /profile, /profile/edit ve /profile/[uid] sayfalarının içerikleri.

// Profili tamamlanmış kişi onboarding'e, tamamlanmamış kişi profil ve düzenleme sayfasına
// girerse doğru sayfaya yönlendirilir.
function useRedirect(to: string | null) {
  const router = useRouter();
  useEffect(() => {
    if (to) router.replace(to);
  }, [router, to]);
}

export function OnboardingView() {
  const { state, retry } = useProfile();
  const done = state.status === "ready" && state.profile?.onboarded === true;
  useRedirect(done ? "/profile" : null);

  if (state.status === "signed-out") return <ProfileSignIn />;
  if (state.status === "error")
    return <ProfileError quota={state.quota} onRetry={retry} />;
  if (state.status === "loading" || done) return <ProfileLoading />;
  return (
    <ProfileForm mode="onboarding" user={state.user} profile={state.profile} />
  );
}

export function MyProfileView() {
  const { state, retry } = useProfile();
  const needsOnboarding =
    state.status === "ready" && state.profile?.onboarded !== true;
  useRedirect(needsOnboarding ? "/onboarding" : null);

  if (state.status === "signed-out") return <ProfileSignIn />;
  if (state.status === "error")
    return <ProfileError quota={state.quota} onRetry={retry} />;
  if (state.status === "loading" || needsOnboarding || !state.profile)
    return <ProfileLoading />;
  return <ProfileCard profile={state.profile} isOwn />;
}

export function EditProfileView() {
  const { state, retry } = useProfile();
  const needsOnboarding =
    state.status === "ready" && state.profile?.onboarded !== true;
  useRedirect(needsOnboarding ? "/onboarding" : null);

  if (state.status === "signed-out") return <ProfileSignIn />;
  if (state.status === "error")
    return <ProfileError quota={state.quota} onRetry={retry} />;
  if (state.status === "loading" || needsOnboarding || !state.profile)
    return <ProfileLoading />;
  return <ProfileForm mode="edit" user={state.user} profile={state.profile} />;
}

// Başka bir öğrencinin profili. Profilini tamamlamamış öğrenci "bulunamadı" olarak görünür.
export function StudentProfileView({ uid }: { uid: string }) {
  const { state, retry } = useProfile(uid);

  if (state.status === "signed-out") return <ProfileSignIn />;
  if (state.status === "error")
    return <ProfileError quota={state.quota} onRetry={retry} />;
  if (state.status === "loading") return <ProfileLoading />;
  if (!state.profile?.onboarded) return <ProfileNotFound />;
  return <ProfileCard profile={state.profile} isOwn={state.user.uid === uid} />;
}
