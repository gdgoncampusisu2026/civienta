import skills from "../../../../../shared/skills.json";
import type { Locale, Messages } from "@/i18n/config";
import type { Duration, OwnerType } from "./types";

// Beceri listesi koda gömülmez, shared/skills.json'dan okunur (AGENTS.md).
export type Skill = {
  slug: string;
  label: string; // İngilizce
  labelTr: string; // Türkçe
  category: string;
};
export const allSkills: Skill[] = skills;

const skillsBySlug = new Map(allSkills.map((skill) => [skill.slug, skill]));

// Seçilen dile göre ad: Türkçede `labelTr`, İngilizcede `label`.
export function localizedSkillName(skill: Skill, locale: Locale): string {
  return locale === "tr" ? skill.labelTr : skill.label;
}

// Listede olmayan bir slug gelirse slug'ın kendisi gösterilir.
export function skillLabel(slug: string, locale: Locale): string {
  const skill = skillsBySlug.get(slug);
  return skill ? localizedSkillName(skill, locale) : slug;
}

export const ownerTypes: OwnerType[] = ["startup", "club", "social"];
export const durations: Duration[] = ["short", "semester", "long"];

// Etiketler ve ipuçları src/i18n/messages/*.json içindeki `listings` grubundadır.
export type ListingMessages = Messages["listings"];

// Beklenmeyen bir değer gelirse değerin kendisi gösterilir.
export function ownerTypeLabel(t: ListingMessages, value: OwnerType): string {
  return (
    (t.ownerType as Record<string, { label: string }>)[value]?.label ?? value
  );
}

export function ownerTypeHint(t: ListingMessages, value: OwnerType): string {
  return (t.ownerType as Record<string, { hint: string }>)[value]?.hint ?? "";
}

export function durationLabel(t: ListingMessages, value: Duration): string {
  return (
    (t.duration as Record<string, { label: string }>)[value]?.label ?? value
  );
}

// Kartlarda ve detayda kısa süre adı ("Kısa" gibi) gösterilir.
export function durationShortLabel(
  t: ListingMessages,
  value: Duration,
): string {
  return (
    (t.duration as Record<string, { short: string }>)[value]?.short ?? value
  );
}

// Firestore `array-contains-any` en fazla 30 değer kabul eder; arayüzde daha az tutuyoruz.
export const maxFilterSkills = 10;
export const maxListingSkills = 10;
export const pageSize = 10;
export const titleMaxLength = 80;
export const descriptionMaxLength = 2000;
