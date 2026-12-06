import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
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
const usersRef = collection(db, "users");

export const applicationsPageSize = 10;

export type ApplicationCursor = QueryDocumentSnapshot<DocumentData>;

export type ApplicationPage = {
  applications: Application[];
  cursor: ApplicationCursor | null;
  hasMore: boolean;
};

export type UserSummary = {
  uid: string;
  displayName: string;
  department: string;
  classYear: number | null;
  hasContactLinks: boolean;
};

export type ListingFilterOption = {
  id: string;
  title: string;
  createdAtMs: number;
};

// Okuma kotası için ~5 dakikalık istemci önbelleği (docs/data-model.md, Spark kotası).
const cacheMs = 5 * 60 * 1000;
const applicationCache = new Map<
  string,
  { application: Application | null; at: number }
>();
const myApplicationsCache = new Map<
  string,
  { page: ApplicationPage; at: number }
>();
const incomingApplicationsCache = new Map<
  string,
  { page: ApplicationPage; at: number }
>();
const userSummaryCache = new Map<
  string,
  { summary: UserSummary | null; at: number }
>();
const myListingsFilterCache = new Map<
  string,
  { listings: ListingFilterOption[]; at: number }
>();
// Aynı sayfadaki eşzamanlı isteklerde aynı kullanıcıyı tekrar okumamak için beklemedeki istekler.
const inFlightUserSummaries = new Map<string, Promise<UserSummary | null>>();

function fresh(at: number): boolean {
  return Date.now() - at < cacheMs;
}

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

function hasAnyContactLink(links: unknown): boolean {
  if (typeof links !== "object" || links === null) return false;
  const map = links as Record<string, unknown>;
  return (["github", "linkedin", "portfolio"] as const).some(
    (key) => typeof map[key] === "string" && map[key].trim().length > 0,
  );
}

function toUserSummary(uid: string, data: DocumentData): UserSummary {
  return {
    uid,
    displayName: typeof data.displayName === "string" ? data.displayName : "",
    department: typeof data.department === "string" ? data.department : "",
    classYear: typeof data.classYear === "number" ? data.classYear : null,
    hasContactLinks: hasAnyContactLink(data.links),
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
  if (cached && fresh(cached.at)) return cached.application;

  const snapshot = await getDocFromServer(doc(applicationsRef, id));
  const application = snapshot.exists()
    ? toApplication(snapshot.id, snapshot.data())
    : null;
  applicationCache.set(id, { application, at: Date.now() });
  return application;
}

// Kural reddi gibi durumlarda tek başvuru satırını sunucudan yeniden okur.
export async function getApplicationById(
  id: string,
): Promise<Application | null> {
  const snapshot = await getDocFromServer(doc(applicationsRef, id));
  const application = snapshot.exists()
    ? toApplication(snapshot.id, snapshot.data())
    : null;
  applicationCache.set(id, { application, at: Date.now() });
  return application;
}

// Başvurularım: `applicantId == uid`, en yeni önce, sayfa başına 10 belge.
export async function getMyApplications(
  uid: string,
  cursor: ApplicationCursor | null = null,
): Promise<ApplicationPage> {
  const cacheKey = JSON.stringify([uid, cursor?.id ?? null]);
  const cached = myApplicationsCache.get(cacheKey);
  if (cached && fresh(cached.at)) return cached.page;

  const constraints: QueryConstraint[] = [
    where("applicantId", "==", uid),
    orderBy("createdAt", "desc"),
  ];
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(applicationsPageSize));

  const snapshot = await getDocsFromServer(
    query(applicationsRef, ...constraints),
  );
  const applications = snapshot.docs.map((document) =>
    toApplication(document.id, document.data()),
  );
  const page: ApplicationPage = {
    applications,
    cursor: snapshot.docs.at(-1) ?? cursor,
    hasMore: snapshot.docs.length === applicationsPageSize,
  };
  myApplicationsCache.set(cacheKey, { page, at: Date.now() });
  return page;
}

// Gelen başvurular: `listingOwnerId == ownerUid`, isteğe bağlı `listingId`, en yeni önce, 10'ar belge.
export async function getIncomingApplications(
  ownerUid: string,
  options: { listingId?: string } = {},
  cursor: ApplicationCursor | null = null,
): Promise<ApplicationPage> {
  const listingId = options.listingId?.trim() || "";
  const cacheKey = JSON.stringify([ownerUid, listingId, cursor?.id ?? null]);
  const cached = incomingApplicationsCache.get(cacheKey);
  if (cached && fresh(cached.at)) return cached.page;

  const constraints: QueryConstraint[] = [
    where("listingOwnerId", "==", ownerUid),
  ];
  if (listingId) constraints.push(where("listingId", "==", listingId));
  constraints.push(orderBy("createdAt", "desc"));
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(applicationsPageSize));

  const snapshot = await getDocsFromServer(
    query(applicationsRef, ...constraints),
  );
  const applications = snapshot.docs.map((document) =>
    toApplication(document.id, document.data()),
  );
  const page: ApplicationPage = {
    applications,
    cursor: snapshot.docs.at(-1) ?? cursor,
    hasMore: snapshot.docs.length === applicationsPageSize,
  };
  incomingApplicationsCache.set(cacheKey, { page, at: Date.now() });
  return page;
}

// Gelen başvurular ilan filtresi ve "Henüz ilanın yok" kontrolü için kullanıcının kendi ilanları.
// Yeni index gerekmemesi için sorguda orderBy kullanılmaz; sıralama istemcide createdAt'e göre yapılır.
export async function getMyListingsForFilter(
  uid: string,
): Promise<ListingFilterOption[]> {
  const cached = myListingsFilterCache.get(uid);
  if (cached && fresh(cached.at)) return cached.listings;

  const snapshot = await getDocsFromServer(
    query(listingsRef, where("ownerId", "==", uid), limit(20)),
  );
  const listings = snapshot.docs
    .map((document) => {
      const data = document.data();
      const createdAt = data.createdAt as Timestamp | null | undefined;
      return {
        id: document.id,
        title: typeof data.title === "string" ? data.title : "",
        createdAtMs:
          createdAt && typeof createdAt.toMillis === "function"
            ? createdAt.toMillis()
            : 0,
      };
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  myListingsFilterCache.set(uid, { listings, at: Date.now() });
  return listings;
}

// Başvuran veya kabul edilen ilanın sahibi için profil özeti. Aynı `uid` bellekte önbelleklenir.
export async function getUserSummary(uid: string): Promise<UserSummary | null> {
  const cached = userSummaryCache.get(uid);
  if (cached && fresh(cached.at)) return cached.summary;

  const pending = inFlightUserSummaries.get(uid);
  if (pending) return pending;

  const request = getDocFromServer(doc(usersRef, uid))
    .then((snapshot) => {
      const summary = snapshot.exists()
        ? toUserSummary(snapshot.id, snapshot.data())
        : null;
      userSummaryCache.set(uid, { summary, at: Date.now() });
      return summary;
    })
    .catch((error) => {
      console.error("Kullanıcı özeti okunamadı:", error);
      return null;
    })
    .finally(() => {
      inFlightUserSummaries.delete(uid);
    });

  inFlightUserSummaries.set(uid, request);
  return request;
}

// Benzersiz `uid` listesi için profil özetlerini topluca okur; sayfa başına en çok 10 ek okuma.
export async function getUserSummaries(
  uids: string[],
): Promise<Map<string, UserSummary | null>> {
  const unique = Array.from(new Set(uids.filter(Boolean)));
  const entries = await Promise.all(
    unique.map(async (uid) => [uid, await getUserSummary(uid)] as const),
  );
  return new Map(entries);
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
  myApplicationsCache.clear();
  incomingApplicationsCache.clear();
  invalidateListingCache(listing.id);
  return created;
}

// İlan sahibi bekleyen başvuruyu kabul eder veya reddeder.
// Güvenlik kuralları (`canUpdateApplication`) yalnız `status` ve `updatedAt` değişimine izin verir.
export async function respondToApplication(
  id: string,
  status: "accepted" | "rejected",
): Promise<Timestamp> {
  await updateDoc(doc(applicationsRef, id), {
    status,
    updatedAt: serverTimestamp(),
  });
  applicationCache.delete(id);
  myApplicationsCache.clear();
  incomingApplicationsCache.clear();
  return Timestamp.now();
}
