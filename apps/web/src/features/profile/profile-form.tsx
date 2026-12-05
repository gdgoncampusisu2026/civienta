"use client";

import type { User } from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { SkillPicker } from "@/features/listings/skill-picker";
import type { Messages } from "@/i18n/config";
import { interpolate } from "@/i18n/interpolate";
import { useLocale, useMessages } from "@/i18n/provider";
import { isQuotaError, saveProfile } from "./api";
import {
  bioMaxLength,
  checkLink,
  classYears,
  displayNameMaxLength,
  isDepartment,
  linkKeys,
  maxProfileSkills,
  normalizeLink,
  sortedDepartments,
} from "./options";
import type { LinkKey, Profile, ProfileInput } from "./types";

type ProfileMessages = Messages["profile"];

type FormValues = {
  displayName: string;
  department: string;
  classYear: string;
  bio: string;
  skills: string[];
  github: string;
  linkedin: string;
  portfolio: string;
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

function initialValues(profile: Profile | null, user: User): FormValues {
  return {
    // E-posta ile girişte ad gelmez; varsa Auth'taki ad öneri olarak doldurulur.
    displayName: profile?.displayName || user.displayName || "",
    department: profile?.department ?? "",
    classYear: profile?.classYear ? String(profile.classYear) : "",
    bio: profile?.bio ?? "",
    skills: profile?.skills ?? [],
    github: profile?.links.github ?? "",
    linkedin: profile?.links.linkedin ?? "",
    portfolio: profile?.links.portfolio ?? "",
  };
}

function validate(values: FormValues, t: ProfileMessages): FormErrors {
  const errors: FormErrors = {};
  const name = values.displayName.trim();
  if (!name) errors.displayName = t.form.errors.displayName;
  else if (name.length > displayNameMaxLength)
    errors.displayName = interpolate(t.form.errors.displayNameLength, {
      max: displayNameMaxLength,
    });
  if (!isDepartment(values.department))
    errors.department = t.form.errors.department;
  if (!classYears.includes(Number(values.classYear)))
    errors.classYear = t.form.errors.classYear;
  if (values.bio.trim().length > bioMaxLength)
    errors.bio = interpolate(t.form.errors.bio, { max: bioMaxLength });
  if (values.skills.length === 0) errors.skills = t.form.errors.skills;
  for (const key of linkKeys) {
    const problem = checkLink(key, normalizeLink(values[key]));
    if (problem) errors[key] = t.form.errors[problem];
  }
  return errors;
}

function toInput(values: FormValues): ProfileInput {
  const links: ProfileInput["links"] = {};
  for (const key of linkKeys) {
    const link = normalizeLink(values[key]);
    if (link) links[key] = link;
  }
  return {
    displayName: values.displayName.trim(),
    department: values.department,
    classYear: Number(values.classYear),
    bio: values.bio.trim(),
    skills: values.skills,
    links,
  };
}

// Onboarding (ilk kez) ve düzenleme aynı formu kullanır; yalnız başlık ve düğmeler değişir.
export function ProfileForm({
  mode,
  user,
  profile,
}: {
  mode: "onboarding" | "edit";
  user: User;
  profile: Profile | null;
}) {
  const t = useMessages().profile;
  const locale = useLocale();
  const router = useRouter();
  const [values, setValues] = useState(() => initialValues(profile, user));
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const departments = sortedDepartments(locale);

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate(values, t);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSubmitError(t.form.errors.invalid);
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      await saveProfile(user.uid, toInput(values), profile !== null);
      router.push("/profile");
    } catch (error) {
      console.error("Profil kaydedilemedi:", error);
      setSubmitError(
        isQuotaError(error) ? t.form.errors.quota : t.form.errors.failed,
      );
      setSubmitting(false);
    }
  }

  const onboarding = mode === "onboarding";

  // Düzen Figma P-01 / P-02 wireframe'lerini izler: temel bilgiler, beceriler, bağlantılar.
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">
          {onboarding ? t.form.onboardingTitle : t.form.editTitle}
        </h1>
        {onboarding && (
          <p className="text-sm text-muted-foreground">
            {t.form.onboardingDescription}
          </p>
        )}
      </header>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <Section title={t.form.sectionBasics}>
          <Field label={t.form.displayName} error={errors.displayName}>
            <input
              value={values.displayName}
              onChange={(event) => set("displayName", event.target.value)}
              maxLength={displayNameMaxLength}
              autoComplete="name"
              aria-invalid={Boolean(errors.displayName)}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.form.department} error={errors.department}>
              <select
                value={values.department}
                onChange={(event) => set("department", event.target.value)}
                aria-invalid={Boolean(errors.department)}
                className={inputClass}
              >
                <option value="" disabled>
                  {t.form.departmentPlaceholder}
                </option>
                {departments.map((department) => (
                  <option key={department.slug} value={department.slug}>
                    {locale === "tr" ? department.labelTr : department.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label={t.form.classYear}
              error={errors.classYear}
              hint={t.form.classYearHint}
            >
              <select
                value={values.classYear}
                onChange={(event) => set("classYear", event.target.value)}
                aria-invalid={Boolean(errors.classYear)}
                className={inputClass}
              >
                <option value="" disabled>
                  {t.form.classYearPlaceholder}
                </option>
                {classYears.map((year) => (
                  <option key={year} value={year}>
                    {interpolate(t.form.classYearOption, { n: year })}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field
            label={t.form.bio}
            error={errors.bio}
            hint={interpolate(t.form.bioHint, {
              count: values.bio.trim().length,
              max: bioMaxLength,
            })}
          >
            <textarea
              value={values.bio}
              onChange={(event) => set("bio", event.target.value)}
              maxLength={bioMaxLength}
              rows={3}
              placeholder={t.form.bioPlaceholder}
              aria-invalid={Boolean(errors.bio)}
              className={`${inputClass} h-auto py-2`}
            />
          </Field>
        </Section>

        <Section title={t.form.sectionSkills}>
          {/* SkillPicker kendi arama kutusunu içerdiği için <label> yerine <div> kullanılır. */}
          <div className="space-y-1.5">
            <span className="text-sm font-medium">{t.form.skillsPick}</span>
            <SkillPicker
              value={values.skills}
              onChange={(skills) => set("skills", skills)}
              max={maxProfileSkills}
            />
            {errors.skills ? (
              <FieldError message={errors.skills} />
            ) : (
              <span className="block text-xs text-muted-foreground">
                {t.form.skillsHint}
              </span>
            )}
          </div>
        </Section>

        <Section title={t.form.sectionLinks}>
          {linkKeys.map((key: LinkKey) => (
            <Field key={key} label={t.links[key]} error={errors[key]}>
              <input
                type="url"
                inputMode="url"
                value={values[key]}
                onChange={(event) => set(key, event.target.value)}
                onBlur={() => set(key, normalizeLink(values[key]))}
                placeholder={t.form.linkPlaceholders[key]}
                aria-invalid={Boolean(errors[key])}
                className={inputClass}
              />
            </Field>
          ))}
        </Section>

        {submitError && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {submitError}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {!onboarding && (
            <Link
              href="/profile"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              {t.form.cancel}
            </Link>
          )}
          <Button type="submit" size="lg" disabled={submitting}>
            {submitting
              ? t.form.saving
              : onboarding
                ? t.form.submitOnboarding
                : t.form.submitEdit}
          </Button>
        </div>
      </form>
    </div>
  );
}

const inputClass =
  "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 aria-invalid:border-destructive";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-lg border p-5">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error ? (
        <FieldError message={error} />
      ) : (
        hint && (
          <span className="block text-xs text-muted-foreground">{hint}</span>
        )
      )}
    </label>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span role="alert" className="block text-xs text-destructive">
      {message}
    </span>
  );
}
