import {
  collection,
  doc,
  getDocFromServer,
  increment,
  serverTimestamp,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { invalidateListingCache } from "@/features/listings/api";
import type { Listing } from "@/features/listings/types";
import { db } from "@/lib/firebase";
import {
  applicationMessageMaxLength,
  type Application,
  type ApplicationCompletion,
} from "./types";

// Firestore'a başvurular için yalnız bu dosyadan erişilir (AGENTS.md). Canlı dinleyici yok.
const applicationsRef = collection(db, "applications");
const listingsRef = collection(db, "listings");

// Okuma kotası için ~5 dakikalık istemci önbelleği (docs/data-model.md, Spark kotası).
const cacheMs = 5 * 60 * 1000;
const applicationCache = new Map<
  string,
  { application: Application | null; at: number }
>();

function applicationDocId(listingId: string, uid: string): string {
  return `${listingId}_${uid}`;
}

function toCompletion(value: unknown): ApplicationCompletion | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const map = value as Record<string, unknown>;
  return {
    approvedAt: (map.approvedAt as ApplicationCompletion["approvedAt"]) ?? null,
    roleTitle: typeof map.roleTitle === "string" ? map.roleTitle : "",
    note: typeof map.note === "string" ? map.note : "",
  };
}

function toApplication(id: string, data: DocumentData): Application {
  return {
    id,
    listingId: data.listingId ?? "",
    applicantId: data.applicantId ?? "",
    listingOwnerId: data.listingOwnerId ?? "",
    listingTitle: data.listingTitle ?? "",
    message: typeof data.message === "string" ? data.message : undefined,
    status: data.status ?? "pending",
    completion: toCompletion(data.completion),
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }
  const { code } = error as { code: unknown };
  return typeof code === "string" ? code : null;
}

export function isQuotaError(error: unknown): boolean {
  return errorCode(error) === "resource-exhausted";
}

export function isPermissionDeniedError(error: unknown): boolean {
  return errorCode(error) === "permission-denied";
}

// Kullanıcının belirli bir ilana yaptığı başvuruyu tek `get` ile okur; belge yoksa null döner.
export async function getMyApplication(
  listingId: string,
  uid: string,
): Promise<Application | null> {
  const id = applicationDocId(listingId, uid);
  const cached = applicationCache.get(id);
  if (cached && Date.now() - cached.at < cacheMs) return cached.application;

  const snapshot = await getDocFromServer(doc(applicationsRef, id));
  const application = snapshot.exists()
    ? toApplication(snapshot.id, snapshot.data())
    : null;
  applicationCache.set(id, { application, at: Date.now() });
  return application;
}

// Başvuru belgesi ve ilan `applicantCount` artışı tek `writeBatch` içinde yazılır.
// Güvenlik kuralları (`matchesListingAndCounter`) bu iki yazmayı `getAfter` ile doğrular.
export async function createApplication(
  listing: Pick<Listing, "id" | "ownerId" | "title">,
  applicant: { uid: string },
  message = "",
): Promise<Application> {
  const trimmed = message.trim();
  if (trimmed.length > applicationMessageMaxLength) {
    throw new Error("Başvuru mesajı 500 karakter sınırını aşıyor.");
  }

  const id = applicationDocId(listing.id, applicant.uid);
  const applicationRef = doc(applicationsRef, id);
  const listingRef = doc(listingsRef, listing.id);

  const payload: Record<string, unknown> = {
    listingId: listing.id,
    applicantId: applicant.uid,
    listingOwnerId: listing.ownerId,
    listingTitle: listing.title,
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (trimmed.length > 0) payload.message = trimmed;

  const batch = writeBatch(db);
  batch.set(applicationRef, payload);
  batch.update(listingRef, {
    applicantCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  const created: Application = {
    id,
    listingId: listing.id,
    applicantId: applicant.uid,
    listingOwnerId: listing.ownerId,
    listingTitle: listing.title,
    message: trimmed.length > 0 ? trimmed : undefined,
    status: "pending",
    createdAt: null,
    updatedAt: null,
  };
  applicationCache.set(id, { application: created, at: Date.now() });
  invalidateListingCache(listing.id);
  return created;
}
