import { OAuthProvider, signInWithPopup, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const SCHOOL_EMAIL_REGEX = /^[^@\s]+@stu\.istinye\.edu\.tr$/;
const SAFE_ORIGIN = "https://civienta.local";
const UNSAFE_NEXT_PATTERN = /[\\\u0000-\u001F\u007F]|%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i;

// Tenant kimliği koda gömülmez; ortam değişkeninden okunur.
const MICROSOFT_TENANT_ID =
  process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID?.trim() || "";

export const isMicrosoftLoginConfigured = Boolean(MICROSOFT_TENANT_ID);

export const PUBLIC_PATHS = new Set([
  "/",
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
]);

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname);
}

export type AuthErrorKey =
  | "missingName"
  | "nameTooLong"
  | "schoolOnly"
  | "invalidEmail"
  | "missingPassword"
  | "weakPassword"
  | "passwordMismatch"
  | "invalidCredential"
  | "emailInUse"
  | "tooManyRequests"
  | "networkFailed"
  | "userDisabled"
  | "microsoftNotConfigured"
  | "popupClosed"
  | "popupBlocked"
  | "accountExistsDifferentCredential"
  | "microsoftUnavailable"
  | "generic";

export function normalizeSchoolEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isSchoolEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return SCHOOL_EMAIL_REGEX.test(normalizeSchoolEmail(email));
}

// Korumalı sayfalar ve Firestore kurallarıyla uyumlu okul hesabı kontrolü.
// Tek-kiracı Microsoft Entra girişinde email_verified false gelebildiğinden microsoft.com sağlayıcısı doğrulanmış sayılır.
export function isVerifiedSchoolUser(user: User | null): user is User {
  if (!user || !isSchoolEmail(user.email)) return false;
  const isMicrosoft = user.providerData.some(
    (provider) => provider.providerId === "microsoft.com",
  );
  return user.emailVerified || isMicrosoft;
}

// Tek-kiracı (single-tenant) Microsoft Entra pop-up girişi.
export async function signInWithMicrosoft(): Promise<User> {
  if (!MICROSOFT_TENANT_ID) {
    throw { code: "civienta/microsoft-not-configured" };
  }

  const provider = new OAuthProvider("microsoft.com");
  provider.setCustomParameters({
    tenant: MICROSOFT_TENANT_ID,
    prompt: "select_account",
  });
  provider.addScope("openid");
  provider.addScope("profile");
  provider.addScope("email");
  provider.addScope("User.Read");

  const result = await signInWithPopup(auth, provider);
  return result.user;
}

let manualSignOutPending = false;

// Bilinçli çıkışta önceki kullanıcının rotasının ?next= olarak taşınmasını önler.
export function markManualSignOut() {
  manualSignOutPending = true;
}

export function clearManualSignOut() {
  manualSignOutPending = false;
}

export function consumeManualSignOut(): boolean {
  if (!manualSignOutPending) return false;
  manualSignOutPending = false;
  return true;
}

// Giriş sonrası açık yönlendirmeyi (open redirect) engelleyen dahili rota kontrolü.
export function safeNextPath(next: string | null | undefined): string | null {
  if (
    !next ||
    next.length > 2048 ||
    !next.startsWith("/") ||
    next.startsWith("//")
  ) {
    return null;
  }
  if (UNSAFE_NEXT_PATTERN.test(next)) return null;

  let parsed: URL;
  try {
    parsed = new URL(next, SAFE_ORIGIN);
  } catch {
    return null;
  }

  if (parsed.origin !== SAFE_ORIGIN) return null;
  if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) {
    return null;
  }
  if (
    UNSAFE_NEXT_PATTERN.test(parsed.pathname) ||
    UNSAFE_NEXT_PATTERN.test(parsed.search)
  ) {
    return null;
  }

  const excludedPaths = [
    "/login",
    "/register",
    "/verify-email",
    "/forgot-password",
    "/onboarding",
  ];
  if (excludedPaths.includes(parsed.pathname)) {
    return null;
  }

  return `${parsed.pathname}${parsed.search}`;
}

export function authErrorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code?: unknown }).code)
    : "";
}

// Firebase Auth hata kodlarını kullanıcı dostu i18n anahtarlarına eşler.
export function mapAuthErrorKey(error: unknown): AuthErrorKey {
  switch (authErrorCode(error)) {
    case "civienta/microsoft-not-configured":
      return "microsoftNotConfigured";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "popupClosed";
    case "auth/popup-blocked":
      return "popupBlocked";
    case "auth/account-exists-with-different-credential":
      return "accountExistsDifferentCredential";
    case "auth/operation-not-allowed":
    case "auth/unauthorized-domain":
      return "microsoftUnavailable";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "invalidCredential";
    case "auth/email-already-in-use":
      return "emailInUse";
    case "auth/weak-password":
      return "weakPassword";
    case "auth/invalid-email":
      return "invalidEmail";
    case "auth/too-many-requests":
      return "tooManyRequests";
    case "auth/network-request-failed":
      return "networkFailed";
    case "auth/user-disabled":
      return "userDisabled";
    default:
      return "generic";
  }
}

export async function getUserDisplayName(uid: string): Promise<string | null> {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? (snapshot.data().displayName ?? null) : null;
}

// Profil belgesi yoksa veya onboarded !== true ise /onboarding, aksi halde /listings döner.
export async function getPostLoginRoute(
  uid: string,
): Promise<"/onboarding" | "/listings"> {
  const snapshot = await getDoc(doc(db, "users", uid));
  if (!snapshot.exists() || snapshot.data().onboarded !== true) {
    return "/onboarding";
  }
  return "/listings";
}
