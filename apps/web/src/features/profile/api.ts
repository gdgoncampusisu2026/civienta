import {
  collection,
  doc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Profile, ProfileInput, ProfileLinks } from "./types";

// Firestore'a profiller için yalnız bu dosyadan erişilir (AGENTS.md). Canlı dinleyici yok.
// `role` ve `email` hiçbir zaman yazılmaz; kurallar da bunları reddeder.
const usersRef = collection(db, "users");

// Okuma kotası için ~5 dakikalık istemci önbelleği (docs/data-model.md, Spark kotası).
const cacheMs = 5 * 60 * 1000;
const profileCache = new Map<string, { profile: Profile | null; at: number }>();

function toLinks(value: unknown): ProfileLinks {
  if (typeof value !== "object" || value === null) return {};
  const links: ProfileLinks = {};
  for (const key of ["github", "linkedin", "portfolio"] as const) {
    const item = (value as Record<string, unknown>)[key];
    if (typeof item === "string" && item) links[key] = item;
  }
  return links;
}

function toProfile(uid: string, data: DocumentData): Profile {
  return {
    uid,
    displayName: data.displayName ?? "",
    department: data.department ?? "",
    classYear: typeof data.classYear === "number" ? data.classYear : null,
    bio: data.bio ?? "",
    skills: Array.isArray(data.skills) ? data.skills : [],
    links: toLinks(data.links),
    role: data.role ?? "student",
    onboarded: data.onboarded === true,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

// Belge yoksa null döner (henüz onboarding yapılmamış).
export async function getProfile(uid: string): Promise<Profile | null> {
  const cached = profileCache.get(uid);
  if (cached && Date.now() - cached.at < cacheMs) return cached.profile;

  const snapshot = await getDocFromServer(doc(usersRef, uid));
  const profile = snapshot.exists()
    ? toProfile(snapshot.id, snapshot.data())
    : null;
  profileCache.set(uid, { profile, at: Date.now() });
  return profile;
}

// Onboarding ve düzenleme aynı fonksiyonu kullanır. Belge yoksa oluşturulur (`createdAt` ile),
// varsa yalnız formdaki alanlar güncellenir. Her iki durumda `onboarded` true olur.
export async function saveProfile(
  uid: string,
  input: ProfileInput,
  exists: boolean,
): Promise<void> {
  const reference = doc(usersRef, uid);
  const data = {
    displayName: input.displayName,
    department: input.department,
    classYear: input.classYear,
    bio: input.bio,
    skills: input.skills,
    links: input.links, // harita bütün olarak yazılır, silinen bağlantı da kalkar
    onboarded: true,
    updatedAt: serverTimestamp(),
  };
  if (exists) await updateDoc(reference, data);
  else await setDoc(reference, { ...data, createdAt: serverTimestamp() });
  profileCache.delete(uid);
}

// Spark'ta günlük kota dolunca Firestore "resource-exhausted" döner.
export function isQuotaError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "resource-exhausted"
  );
}
