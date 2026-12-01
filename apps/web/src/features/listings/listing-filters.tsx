"use client";

import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/provider";
import { SkillPicker } from "./skill-picker";
import {
  durationLabel,
  durations,
  maxFilterSkills,
  ownerTypeLabel,
  ownerTypes,
} from "./options";
import type { Duration, ListingFilters as Filters, OwnerType } from "./types";

type ListingFiltersProps = {
  draft: Filters;
  onDraftChange: (draft: Filters) => void;
  onApply: () => void;
  onClear: () => void;
  disabled?: boolean;
};

// Filtreler "Filtreleri uygula"ya basınca çalışır; her değişiklikte yeni sorgu atılmaz (okuma kotası).
export function ListingFilters({
  draft,
  onDraftChange,
  onApply,
  onClear,
  disabled,
}: ListingFiltersProps) {
  const t = useMessages().listings;
  return (
    <aside className="space-y-5 rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <ListFilter className="size-4" aria-hidden />
          {t.filters.title}
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          {t.filters.clear}
        </button>
      </div>

      <RadioGroup
        legend={t.filters.type}
        name="ownerType"
        value={draft.ownerType}
        options={ownerTypes.map((value) => ({
          value,
          label: ownerTypeLabel(t, value),
        }))}
        onChange={(ownerType) =>
          onDraftChange({ ...draft, ownerType: ownerType as OwnerType | null })
        }
      />

      <RadioGroup
        legend={t.filters.duration}
        name="duration"
        value={draft.duration}
        options={durations.map((value) => ({
          value,
          label: durationLabel(t, value),
        }))}
        onChange={(duration) =>
          onDraftChange({ ...draft, duration: duration as Duration | null })
        }
      />

      <fieldset className="space-y-2 border-t pt-4">
        <legend className="mb-2 text-sm font-medium">{t.filters.skills}</legend>
        <SkillPicker
          value={draft.skills}
          onChange={(skills) => onDraftChange({ ...draft, skills })}
          max={maxFilterSkills}
        />
        <p className="text-xs text-muted-foreground">{t.filters.skillsHint}</p>
      </fieldset>

      <Button className="w-full" onClick={onApply} disabled={disabled}>
        {t.filters.apply}
      </Button>
    </aside>
  );
}

type RadioGroupProps = {
  legend: string;
  name: string;
  value: string | null;
  options: { value: string; label: string }[];
  onChange: (value: string | null) => void;
};

function RadioGroup({
  legend,
  name,
  value,
  options,
  onChange,
}: RadioGroupProps) {
  const t = useMessages().listings;
  const all = [{ value: "", label: t.filters.all }, ...options];
  return (
    <fieldset className="space-y-1.5 border-t pt-4 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      {all.map((option) => (
        <label
          key={option.value}
          className="flex cursor-pointer items-center gap-2 text-sm"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={(value ?? "") === option.value}
            onChange={() => onChange(option.value || null)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
