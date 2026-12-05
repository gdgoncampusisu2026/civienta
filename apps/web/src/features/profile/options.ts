import departments from "../../../../../shared/departments.json";
import type { Locale } from "@/i18n/config";
import type { LinkKey } from "./types";

// Bölüm listesi koda gömülmez, shared/departments.json'dan okunur (AGENTS.md).
export type Department = { slug: string; label: string; labelTr: string };
export const allDepartments: Department[] = departments;

const departmentsBySlug = new Map(
  allDepartments.map((department) => [department.slug, department]),
);

export function isDepartment(slug: string): boolean {
  return departmentsBySlug.has(slug);
}

// Seçilen dile göre ad. Listede olmayan bir slug gelirse slug'ın kendisi gösterilir.
export function departmentLabel(slug: string, locale: Locale): string {
  const department = departmentsBySlug.get(slug);
  if (!department) return slug;
  return locale === "tr" ? department.labelTr : department.label;
}

// Seçim kutusu için seçilen dilde alfabetik sıra.
export function sortedDepartments(locale: Locale): Department[] {
  return [...allDepartments].sort((a, b) =>
    departmentLabel(a.slug, locale).localeCompare(
      departmentLabel(b.slug, locale),
      locale,
    ),
  );
}

export const classYears = [1, 2, 3, 4, 5, 6];
export const displayNameMaxLength = 60;
export const bioMaxLength = 500;
export const maxProfileSkills = 15;
export const linkKeys: LinkKey[] = ["github", "linkedin", "portfolio"];

// GitHub ve LinkedIn bağlantıları kendi sitelerine gitmeli; portfolyo herhangi bir https adresi olabilir.
const linkHosts: Partial<Record<LinkKey, string>> = {
  github: "github.com",
  linkedin: "linkedin.com",
};

// "github.com/ad" gibi https'siz yazılan adrese https:// eklenir.
export function normalizeLink(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export type LinkProblem = "url" | "github" | "linkedin" | null;

export function checkLink(key: LinkKey, value: string): LinkProblem {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "url";
  }
  if (url.protocol !== "https:" || !url.hostname.includes(".")) return "url";
  const host = linkHosts[key];
  if (host && url.hostname !== host && !url.hostname.endsWith(`.${host}`)) {
    return key as "github" | "linkedin";
  }
  return null;
}

// Profil sayfasında yalnız https bağlantıları gösterilir. Kurallar alanların biçimini
// denetlemediği için başka biri `javascript:` gibi bir değer yazmış olabilir.
export function safeLink(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}
