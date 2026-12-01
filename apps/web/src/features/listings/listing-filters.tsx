"use client";

import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkillPicker } from "./skill-picker";
import { durationOptions, maxFilterSkills, ownerTypeOptions } from "./options";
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
  return (
    <aside className="space-y-5 rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <ListFilter className="size-4" aria-hidden />
          Filtreler
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Temizle
        </button>
      </div>

      <RadioGroup
        legend="Tür"
        name="ownerType"
        value={draft.ownerType}
        options={ownerTypeOptions}
        onChange={(ownerType) =>
          onDraftChange({ ...draft, ownerType: ownerType as OwnerType | null })
        }
      />

      <RadioGroup
        legend="Süre"
        name="duration"
        value={draft.duration}
        options={durationOptions}
        onChange={(duration) =>
          onDraftChange({ ...draft, duration: duration as Duration | null })
        }
      />

      <fieldset className="space-y-2 border-t pt-4">
        <legend className="mb-2 text-sm font-medium">Beceriler</legend>
        <SkillPicker
          value={draft.skills}
          onChange={(skills) => onDraftChange({ ...draft, skills })}
          max={maxFilterSkills}
        />
        <p className="text-xs text-muted-foreground">
          Seçtiğin becerilerden en az birini isteyen ilanlar listelenir.
        </p>
      </fieldset>

      <Button className="w-full" onClick={onApply} disabled={disabled}>
        Filtreleri uygula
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
  const all = [{ value: "", label: "Tümü" }, ...options];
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
