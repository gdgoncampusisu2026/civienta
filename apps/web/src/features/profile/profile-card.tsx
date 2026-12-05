"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { skillLabel } from "@/features/listings/options";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import { departmentLabel, linkKeys, safeLink } from "./options";
import type { Profile } from "./types";

// Profil sayfası (Figma P-03): kendi profilin ve başka öğrencilerin profili aynı görünür,
// yalnız kendi profilinde "Profili düzenle" vardır. E-posta bu belgede yoktur, gösterilmez.
// Onaylı katkılar ve paylaşılan notlar bölümleri #41'in kapsamı dışında.
export function ProfileCard({
  profile,
  isOwn,
}: {
  profile: Profile;
  isOwn: boolean;
}) {
  const t = useMessages().profile;
  const locale = useLocale();
  const links = linkKeys
    .map((key) => ({ key, href: safeLink(profile.links[key]) }))
    .filter((link): link is { key: typeof link.key; href: string } =>
      Boolean(link.href),
    );
  const subtitle = [
    profile.department && departmentLabel(profile.department, locale),
    profile.classYear &&
      interpolate(t.view.classYear, { n: profile.classYear }),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-4xl">
      <section className="space-y-4 rounded-lg border bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-xl font-semibold text-muted-foreground"
            >
              {initials(profile.displayName)}
            </span>
            <div>
              <h1 className="text-2xl font-semibold">{profile.displayName}</h1>
              {subtitle && (
                <p className="text-sm text-muted-foreground">{subtitle}</p>
              )}
            </div>
          </div>
          {isOwn && (
            <Link
              href="/profile/edit"
              className={buttonVariants({ variant: "outline" })}
            >
              {t.view.edit}
            </Link>
          )}
        </div>

        {profile.bio ? (
          <p className="text-sm whitespace-pre-line">{profile.bio}</p>
        ) : (
          <p className="text-sm text-muted-foreground">{t.view.noBio}</p>
        )}

        {profile.skills.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label={t.view.skills}>
            {profile.skills.map((slug) => (
              <li key={slug} className="rounded-full border px-3 py-1 text-xs">
                {skillLabel(slug, locale)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t.view.noSkills}</p>
        )}

        {links.length > 0 && (
          <ul className="flex flex-wrap gap-5" aria-label={t.view.links}>
            {links.map(({ key, href }) => (
              <li key={key}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 text-sm hover:underline"
                >
                  {t.links[key]}
                  <ArrowUpRight className="size-3.5" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// Fotoğraf yüklemesi kapsam dışı; yerine adın baş harfleri gösterilir.
function initials(name: string): string {
  // Yalnız harfle başlayan parçalar sayılır: "Örnek Öğrenci 02" → "ÖÖ".
  const letters = name
    .trim()
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part))
    .map((part) => part[0].toLocaleUpperCase("tr"));
  if (letters.length === 0) return "?";
  return letters.length === 1
    ? letters[0]
    : `${letters[0]}${letters[letters.length - 1]}`;
}
