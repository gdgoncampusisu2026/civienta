import type { Timestamp } from "firebase/firestore";

// Alanlar docs/data-model.md'deki `users` koleksiyonuyla aynıdır. E-posta burada yoktur.
export type ProfileLinks = {
  github?: string;
  linkedin?: string;
  portfolio?: string;
};

export type LinkKey = keyof ProfileLinks;

export type Profile = {
  uid: string;
  displayName: string;
  department: string; // departments.json slug'ı
  classYear: number | null;
  bio: string;
  skills: string[]; // skills.json slug'ları
  links: ProfileLinks;
  role: string;
  onboarded: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

// Formdan gelen, kullanıcının girdiği alanlar. `role` ve `email` asla burada değildir.
export type ProfileInput = {
  displayName: string;
  department: string;
  classYear: number;
  bio: string;
  skills: string[];
  links: ProfileLinks;
};
