export type SkillMatchItem = {
  slug: string;
  matched: boolean;
};

export type SkillMatchGroup = {
  items: SkillMatchItem[];
  matchedCount: number;
  total: number;
  percent: number;
};

// İlanın istediği becerileri öğrencinin profil becerileriyle eşleştirir.
export function computeSkillMatch(
  listingSkills: string[],
  profileSkills: string[],
): SkillMatchGroup {
  const owned = new Set(profileSkills);
  const items = listingSkills.map((slug) => ({
    slug,
    matched: owned.has(slug),
  }));
  const matchedCount = items.filter((item) => item.matched).length;
  const total = items.length;
  const percent = total > 0 ? Math.round((matchedCount / total) * 100) : 0;
  return { items, matchedCount, total, percent };
}
