"use client";

import { Timestamp } from "firebase/firestore";
import { ArrowLeft, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { interpolate } from "@/i18n/interpolate";
import { useMessages } from "@/i18n/provider";
import { createListing, isQuotaError } from "./api";
import { ListingCard } from "./listing-card";
import {
  descriptionMaxLength,
  durationLabel,
  durations,
  type ListingMessages,
  maxListingSkills,
  ownerTypeHint,
  ownerTypeLabel,
  ownerTypes,
  titleMaxLength,
} from "./options";
import { SkillPicker } from "./skill-picker";
import { StatePanel } from "./state-panel";
import type { Duration, NewListingInput, OwnerType } from "./types";

type FormValues = {
  ownerType: OwnerType | null;
  orgName: string;
  title: string;
  description: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  duration: Duration | "";
  weeklyHours: string;
  slots: string;
  deadline: string; // yyyy-mm-dd, boş bırakılabilir
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

const initialValues: FormValues = {
  ownerType: null,
  orgName: "",
  title: "",
  description: "",
  requiredSkills: [],
  niceToHaveSkills: [],
  duration: "",
  weeklyHours: "",
  slots: "",
  deadline: "",
};

function todayString(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

// Son başvuru günü sonuna kadar açık kalır (yerel saatle 23:59).
function deadlineDate(value: string): Date | null {
  return value ? new Date(`${value}T23:59:59`) : null;
}

function wholeNumber(value: string): number {
  return /^\d+$/.test(value.trim()) ? Number(value) : NaN;
}

function validate(
  values: FormValues,
  today: string,
  t: ListingMessages,
): FormErrors {
  const errors: FormErrors = {};
  if (!values.ownerType) errors.ownerType = t.form.errors.ownerType;
  if (!values.orgName.trim()) errors.orgName = t.form.errors.orgName;
  if (!values.title.trim()) errors.title = t.form.errors.title;
  if (!values.description.trim())
    errors.description = t.form.errors.description;
  if (values.requiredSkills.length === 0)
    errors.requiredSkills = t.form.errors.requiredSkills;
  if (!values.duration) errors.duration = t.form.errors.duration;
  const hours = wholeNumber(values.weeklyHours);
  if (!(hours >= 1 && hours <= 40))
    errors.weeklyHours = interpolate(t.form.errors.range, { min: 1, max: 40 });
  const slots = wholeNumber(values.slots);
  if (!(slots >= 1 && slots <= 20))
    errors.slots = interpolate(t.form.errors.range, { min: 1, max: 20 });
  if (values.deadline && values.deadline < today)
    errors.deadline = t.form.errors.deadline;
  return errors;
}

function toInput(values: FormValues): NewListingInput {
  return {
    ownerType: values.ownerType as OwnerType,
    orgName: values.orgName.trim(),
    title: values.title.trim(),
    description: values.description.trim(),
    requiredSkills: values.requiredSkills,
    niceToHaveSkills: values.niceToHaveSkills,
    duration: values.duration as Duration,
    weeklyHours: wholeNumber(values.weeklyHours),
    slots: wholeNumber(values.slots),
    deadline: deadlineDate(values.deadline),
  };
}

export function NewListingForm() {
  const t = useMessages().listings;
  const router = useRouter();
  const { user, loading } = useAuthUser();
  const [today] = useState(todayString);
  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const found = validate(values, today, t);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSubmitError(t.form.errors.invalid);
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const id = await createListing(user.uid, toInput(values));
      router.push(`/listings/${id}`);
    } catch (error) {
      console.error("İlan oluşturulamadı:", error);
      setSubmitError(
        isQuotaError(error) ? t.form.errors.quota : t.form.errors.failed,
      );
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <p className="py-14 text-center text-sm text-muted-foreground">
        {t.form.loading}
      </p>
    );
  }

  if (!user) {
    return (
      <StatePanel
        icon={LogIn}
        title={t.form.signInTitle}
        description={t.form.signInDescription}
      >
        <Link
          href="/listings"
          className={buttonVariants({ variant: "outline" })}
        >
          {t.backToListings}
        </Link>
      </StatePanel>
    );
  }

  const preview = {
    ownerType: values.ownerType ?? "startup",
    orgName: values.orgName,
    title: values.title,
    description: values.description,
    requiredSkills: values.requiredSkills,
    duration: values.duration || "semester",
    weeklyHours: wholeNumber(values.weeklyHours) || 0,
    slots: wholeNumber(values.slots) || 0,
    deadline: values.deadline
      ? Timestamp.fromDate(deadlineDate(values.deadline) as Date)
      : null,
    createdAt: null,
  };

  return (
    <div className="space-y-6">
      <Link
        href="/listings"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t.backToListings}
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">{t.form.title}</h1>
        <p className="text-sm text-muted-foreground">{t.form.requiredNote}</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <Section title={t.form.sectionOrg}>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">
                {t.form.ownerType}
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {ownerTypes.map((value) => (
                  <label
                    key={value}
                    className="flex cursor-pointer gap-2 rounded-md border p-3 text-sm has-checked:border-foreground"
                  >
                    <input
                      type="radio"
                      name="ownerType"
                      value={value}
                      checked={values.ownerType === value}
                      onChange={() => set("ownerType", value)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="block font-medium">
                        {ownerTypeLabel(t, value)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {ownerTypeHint(t, value)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <FieldError message={errors.ownerType} />
            </fieldset>
            <Field
              label={t.form.orgName}
              error={errors.orgName}
              hint={t.form.orgNameHint}
            >
              <input
                value={values.orgName}
                onChange={(event) => set("orgName", event.target.value)}
                maxLength={80}
                className={inputClass}
              />
            </Field>
          </Section>

          <Section title={t.form.sectionContent}>
            <Field
              label={t.form.listingTitle}
              error={errors.title}
              hint={interpolate(t.form.listingTitleHint, {
                max: titleMaxLength,
              })}
            >
              <input
                value={values.title}
                onChange={(event) => set("title", event.target.value)}
                maxLength={titleMaxLength}
                className={inputClass}
              />
            </Field>
            <Field
              label={t.form.description}
              error={errors.description}
              hint={interpolate(t.form.descriptionHint, {
                count: values.description.length,
                max: descriptionMaxLength,
              })}
            >
              <textarea
                value={values.description}
                onChange={(event) => set("description", event.target.value)}
                maxLength={descriptionMaxLength}
                rows={6}
                placeholder={t.form.descriptionPlaceholder}
                className={`${inputClass} h-auto py-2`}
              />
            </Field>
          </Section>

          <Section title={t.form.sectionSkills} description={t.form.skillsNote}>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">{t.form.requiredSkills}</p>
              <SkillPicker
                value={values.requiredSkills}
                onChange={(skills) => set("requiredSkills", skills)}
                max={maxListingSkills}
                exclude={values.niceToHaveSkills}
                placeholder={t.skillPicker.addPlaceholder}
              />
              <FieldError message={errors.requiredSkills} />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">{t.form.niceToHaveSkills}</p>
              <SkillPicker
                value={values.niceToHaveSkills}
                onChange={(skills) => set("niceToHaveSkills", skills)}
                max={maxListingSkills}
                exclude={values.requiredSkills}
                placeholder={t.skillPicker.addPlaceholder}
              />
              <p className="text-xs text-muted-foreground">
                {t.form.niceToHaveHint}
              </p>
            </div>
          </Section>

          <Section title={t.form.sectionCapacity}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={t.form.duration} error={errors.duration}>
                <select
                  value={values.duration}
                  onChange={(event) =>
                    set("duration", event.target.value as Duration | "")
                  }
                  className={inputClass}
                >
                  <option value="">{t.form.durationPlaceholder}</option>
                  {durations.map((value) => (
                    <option key={value} value={value}>
                      {durationLabel(t, value)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t.form.weeklyHours} error={errors.weeklyHours}>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={values.weeklyHours}
                  onChange={(event) => set("weeklyHours", event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label={t.form.slots} error={errors.slots}>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={values.slots}
                  onChange={(event) => set("slots", event.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field
              label={t.form.deadline}
              error={errors.deadline}
              hint={t.form.deadlineHint}
            >
              <input
                type="date"
                min={today}
                value={values.deadline}
                onChange={(event) => set("deadline", event.target.value)}
                className={`${inputClass} sm:w-56`}
              />
            </Field>
          </Section>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {submitError && (
              <p role="alert" className="mr-auto text-sm text-destructive">
                {submitError}
              </p>
            )}
            <Link
              href="/listings"
              className={buttonVariants({ variant: "ghost" })}
            >
              {t.form.cancel}
            </Link>
            <Button type="submit" disabled={submitting}>
              {submitting ? t.form.submitting : t.form.submit}
            </Button>
          </div>
        </form>

        <aside className="space-y-2">
          <h2 className="text-sm font-semibold">{t.form.previewTitle}</h2>
          <p className="text-xs text-muted-foreground">{t.form.previewHint}</p>
          <ListingCard listing={preview} now={0} />
        </aside>
      </div>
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
