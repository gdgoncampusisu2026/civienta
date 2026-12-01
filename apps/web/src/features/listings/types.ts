import type { Timestamp } from "firebase/firestore";

// Alanlar docs/data-model.md'deki `listings` koleksiyonuyla birebir aynıdır.
export type OwnerType = "startup" | "club" | "social";
export type Duration = "short" | "semester" | "long";
export type ListingStatus = "draft" | "open" | "closed";

export type Listing = {
  id: string;
  ownerId: string;
  ownerType: OwnerType;
  orgName: string;
  title: string;
  description: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  duration: Duration;
  weeklyHours: number;
  slots: number;
  deadline: Timestamp | null;
  status: ListingStatus;
  applicantCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

// Formdan gelen, kullanıcının girdiği alanlar. Geri kalanlar api.ts'de doldurulur.
export type NewListingInput = {
  ownerType: OwnerType;
  orgName: string;
  title: string;
  description: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  duration: Duration;
  weeklyHours: number;
  slots: number;
  deadline: Date | null;
};

export type ListingFilters = {
  ownerType: OwnerType | null;
  duration: Duration | null;
  skills: string[];
};

export const emptyFilters: ListingFilters = {
  ownerType: null,
  duration: null,
  skills: [],
};
