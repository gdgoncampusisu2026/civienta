import {
  addDoc,
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  Timestamp,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { pageSize } from "./options";
import type { Listing, ListingFilters, NewListingInput } from "./types";

// Firestore'a ilanlar için yalnız bu dosyadan erişilir (AGENTS.md). Canlı dinleyici yok.
const listingsRef = collection(db, "listings");

// Okuma kotası için ~5 dakikalık istemci önbelleği (docs/data-model.md, Spark kotası).
// Sorgular `...FromServer` ile yapılır: sunucuya ulaşılamazsa Firestore boş önbellek
// sonucu döndürmez, hata verir. Böylece "Henüz ilan yok" yerine hata ekranı görünür.
const cacheMs = 5 * 60 * 1000;
const pageCache = new Map<string, { page: ListingPage; at: number }>();
const listingCache = new Map<string, { listing: Listing | null; at: number }>();

function fresh(at: number): boolean {
  return Date.now() - at < cacheMs;
}

export type ListingCursor = QueryDocumentSnapshot<DocumentData>;

export type ListingPage = {
  listings: Listing[];
  cursor: ListingCursor | null;
  hasMore: boolean;
};

function toListing(id: string, data: DocumentData): Listing {
  return {
    id,
    ownerId: data.ownerId,
    ownerType: data.ownerType,
    orgName: data.orgName ?? "",
    title: data.title ?? "",
    description: data.description ?? "",
    requiredSkills: data.requiredSkills ?? [],
    niceToHaveSkills: data.niceToHaveSkills ?? [],
    duration: data.duration,
    weeklyHours: data.weeklyHours ?? 0,
    slots: data.slots ?? 0,
    deadline: data.deadline ?? null,
    status: data.status,
    applicantCount: data.applicantCount ?? 0,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

// Süresi geçmiş ilanlar gösterilmez. `deadline` isteğe bağlı olduğu için sorguda değil,
// gelen sayfada elenir (eşitsizlik filtresi deadline'ı olmayan ilanları da dışarıda bırakırdı).
export function isExpired(listing: Listing, now: number): boolean {
  return listing.deadline !== null && listing.deadline.toMillis() < now;
}

export async function getOpenListings(
  filters: ListingFilters,
  cursor: ListingCursor | null,
): Promise<ListingPage> {
  const constraints: QueryConstraint[] = [where("status", "==", "open")];
  if (filters.ownerType)
    constraints.push(where("ownerType", "==", filters.ownerType));
  if (filters.duration)
    constraints.push(where("duration", "==", filters.duration));
  if (filters.skills.length > 0) {
    constraints.push(
      where("requiredSkills", "array-contains-any", filters.skills),
    );
  }
  constraints.push(orderBy("createdAt", "desc"));
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(pageSize));

  const cacheKey = JSON.stringify([filters, cursor?.id ?? null]);
  const cached = pageCache.get(cacheKey);
  if (cached && fresh(cached.at)) return cached.page;

  const snapshot = await getDocsFromServer(query(listingsRef, ...constraints));
  const now = Date.now();
  const listings = snapshot.docs
    .map((document) => toListing(document.id, document.data()))
    .filter((listing) => !isExpired(listing, now));

  const page = {
    listings,
    cursor: snapshot.docs.at(-1) ?? cursor,
    hasMore: snapshot.docs.length === pageSize,
  };
  pageCache.set(cacheKey, { page, at: now });
  for (const listing of listings)
    listingCache.set(listing.id, { listing, at: now });
  return page;
}

export async function getListing(id: string): Promise<Listing | null> {
  const cached = listingCache.get(id);
  if (cached && fresh(cached.at)) return cached.listing;

  const snapshot = await getDocFromServer(doc(listingsRef, id));
  const listing = snapshot.exists()
    ? toListing(snapshot.id, snapshot.data())
    : null;
  listingCache.set(id, { listing, at: Date.now() });
  return listing;
}

export async function createListing(
  ownerId: string,
  input: NewListingInput,
): Promise<string> {
  const reference = await addDoc(listingsRef, {
    ownerId,
    ownerType: input.ownerType,
    orgName: input.orgName,
    title: input.title,
    description: input.description,
    requiredSkills: input.requiredSkills,
    niceToHaveSkills: input.niceToHaveSkills,
    duration: input.duration,
    weeklyHours: input.weeklyHours,
    slots: input.slots,
    deadline: input.deadline ? Timestamp.fromDate(input.deadline) : null,
    status: "open",
    applicantCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  // Yeni ilan listede hemen görünsün diye liste önbelleği temizlenir.
  pageCache.clear();
  return reference.id;
}

// Başvuru sonrası `applicantCount` güncel görünsün diye ilgili ilan önbelleğini temizler.
export function invalidateListingCache(id: string): void {
  listingCache.delete(id);
  pageCache.clear();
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
