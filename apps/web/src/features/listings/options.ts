import skills from "../../../../../shared/skills.json";
import type { Duration, OwnerType } from "./types";

// Beceri listesi koda gömülmez, shared/skills.json'dan okunur (AGENTS.md).
export type Skill = { slug: string; label: string; category: string };
export const allSkills: Skill[] = skills;

const skillLabels = new Map(
  allSkills.map((skill) => [skill.slug, skill.label]),
);

// Listede olmayan bir slug gelirse slug'ın kendisi gösterilir.
export function skillLabel(slug: string): string {
  return skillLabels.get(slug) ?? slug;
}

export const ownerTypeOptions: {
  value: OwnerType;
  label: string;
  hint: string;
}[] = [
  {
    value: "startup",
    label: "Girişim",
    hint: "Kampüs girişimi veya öğrenci startup'ı",
  },
  { value: "club", label: "Kulüp", hint: "Öğrenci kulübü veya topluluk" },
  {
    value: "social",
    label: "Sosyal sorumluluk",
    hint: "Gönüllülük veya sosyal proje",
  },
];

export const durationOptions: { value: Duration; label: string }[] = [
  { value: "short", label: "Kısa (1 aydan az)" },
  { value: "semester", label: "Dönemlik" },
  { value: "long", label: "Uzun dönem" },
];

export function ownerTypeLabel(value: OwnerType): string {
  return (
    ownerTypeOptions.find((option) => option.value === value)?.label ?? value
  );
}

export function durationLabel(value: Duration): string {
  return (
    durationOptions.find((option) => option.value === value)?.label ?? value
  );
}

// Kartlarda ve detayda kısa süre adı ("Kısa" gibi) gösterilir.
export function durationShortLabel(value: Duration): string {
  return durationLabel(value).replace(/ \(.*\)$/, "");
}

// Firestore `array-contains-any` en fazla 30 değer kabul eder; arayüzde daha az tutuyoruz.
export const maxFilterSkills = 10;
export const maxListingSkills = 10;
export const pageSize = 10;
export const titleMaxLength = 80;
export const descriptionMaxLength = 2000;
