import type { Timestamp } from "firebase/firestore";

// Alanlar docs/data-model.md'deki `applications` koleksiyonuyla aynıdır.
export type ApplicationStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "withdrawn"
  | "completed";

export type ApplicationCompletion = {
  approvedAt: Timestamp | null;
  roleTitle: string;
  note: string;
};

export type Application = {
  id: string;
  listingId: string;
  applicantId: string;
  listingOwnerId: string;
  listingTitle: string;
  message?: string;
  status: ApplicationStatus;
  completion?: ApplicationCompletion;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

// `validNewApplication` kuralıyla (firebase/firestore.rules) aynı üst sınır.
export const applicationMessageMaxLength = 500;
