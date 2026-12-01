"use client";

import { Search, X } from "lucide-react";
import { useId, useState } from "react";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import { allSkills, localizedSkillName, skillLabel } from "./options";

type SkillPickerProps = {
  value: string[];
  onChange: (value: string[]) => void;
  max: number;
  placeholder?: string;
  exclude?: string[];
};

// Aramada büyük/küçük harf ve Türkçe i/ı farkı yok sayılır: "fastapi" yazınca "FastAPI" bulunur.
function normalize(text: string): string {
  return text.toLocaleLowerCase("tr").replaceAll("ı", "i");
}

// Beceriler yalnız shared/skills.json'dan seçilir; serbest metin girilmez.
export function SkillPicker({
  value,
  onChange,
  max,
  placeholder,
  exclude = [],
}: SkillPickerProps) {
  const t = useMessages().listings;
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const listId = useId();
  const term = normalize(search.trim());
  const full = value.length >= max;

  const suggestions = term
    ? allSkills
        .filter(
          (skill) =>
            !value.includes(skill.slug) &&
            !exclude.includes(skill.slug) &&
            // İki dilde de aranır: Türkçe arayüzde "react", İngilizce arayüzde "veri" de bulunur.
            (normalize(skill.label).includes(term) ||
              normalize(skill.labelTr).includes(term)),
        )
        .slice(0, 8)
    : [];

  function add(slug: string) {
    onChange([...value, slug]);
    setSearch("");
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={
            full
              ? interpolate(t.skillPicker.max, { max })
              : (placeholder ?? t.skillPicker.placeholder)
          }
          disabled={full}
          aria-controls={listId}
          className="h-9 w-full rounded-md border bg-background pr-3 pl-8 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60"
        />
        {suggestions.length > 0 && (
          <ul
            id={listId}
            className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-background py-1 text-sm shadow-md"
          >
            {suggestions.map((skill) => (
              <li key={skill.slug}>
                <button
                  type="button"
                  onClick={() => add(skill.slug)}
                  className="w-full px-3 py-1.5 text-left hover:bg-muted"
                >
                  {localizedSkillName(skill, locale)}
                </button>
              </li>
            ))}
          </ul>
        )}
        {term && suggestions.length === 0 && (
          <p className="mt-1 text-xs text-muted-foreground">
            {t.skillPicker.none}
          </p>
        )}
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((slug) => (
            <li key={slug}>
              <button
                type="button"
                onClick={() => onChange(value.filter((item) => item !== slug))}
                className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-xs text-primary-foreground hover:bg-primary/80"
                aria-label={interpolate(t.skillPicker.remove, {
                  skill: skillLabel(slug, locale),
                })}
              >
                {skillLabel(slug, locale)}
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
