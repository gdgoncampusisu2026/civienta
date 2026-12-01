"use client";

import { Timestamp } from "firebase/firestore";
import { ArrowLeft, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { createListing, isQuotaError } from "./api";
import { ListingCard } from "./listing-card";
import {
  descriptionMaxLength,
  durationOptions,
  maxListingSkills,
  ownerTypeOptions,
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

function validate(values: FormValues, today: string): FormErrors {
  const errors: FormErrors = {};
  if (!values.ownerType) errors.ownerType = "Kurum türünü seç.";
  if (!values.orgName.trim()) errors.orgName = "Kurum adını yaz.";
  if (!values.title.trim()) errors.title = "İlan başlığını yaz.";
  if (!values.description.trim()) errors.description = "Açıklamayı yaz.";
  if (values.requiredSkills.length === 0)
    errors.requiredSkills = "En az 1 gerekli beceri seç.";
  if (!values.duration) errors.duration = "Süreyi seç.";
  const hours = wholeNumber(values.weeklyHours);
  if (!(hours >= 1 && hours <= 40))
    errors.weeklyHours = "1 ile 40 arasında bir sayı yaz.";
  const slots = wholeNumber(values.slots);
  if (!(slots >= 1 && slots <= 20))
    errors.slots = "1 ile 20 arasında bir sayı yaz.";
  if (values.deadline && values.deadline < today)
    errors.deadline = "Son başvuru tarihi bugünden önce olamaz.";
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
    const found = validate(values, today);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSubmitError("Formda eksik ya da hatalı alanlar var.");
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
        isQuotaError(error)
          ? "Bugünlük limit doldu. İlanı yaklaşık 11:00'den (İstanbul saati) sonra yayınlayabilirsin."
          : "İlan yayınlanamadı. Bağlantını kontrol edip tekrar dene.",
      );
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <p className="py-14 text-center text-sm text-muted-foreground">
        Yükleniyor…
      </p>
    );
  }

  if (!user) {
    return (
      <StatePanel
        icon={LogIn}
        title="İlan açmak için giriş yap"
        description="İlanı kimin açtığını kaydedebilmemiz için önce okul hesabınla giriş yapmalısın."
      >
        <Link
          href="/listings"
          className={buttonVariants({ variant: "outline" })}
        >
          İlanlara dön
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
        İlanlara dön
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">Yeni ilan oluştur</h1>
        <p className="text-sm text-muted-foreground">
          Yıldızlı (*) alanlar zorunlu.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <Section title="Kurum bilgisi">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Kurum türü *</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {ownerTypeOptions.map((option) => (
                  <label
                    key={option.value}
                    className="flex cursor-pointer gap-2 rounded-md border p-3 text-sm has-checked:border-foreground"
                  >
                    <input
                      type="radio"
                      name="ownerType"
                      value={option.value}
                      checked={values.ownerType === option.value}
                      onChange={() => set("ownerType", option.value)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="block font-medium">{option.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {option.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <FieldError message={errors.ownerType} />
            </fieldset>
            <Field
              label="Kurum adı *"
              error={errors.orgName}
              hint="Girişim, kulüp ya da projenin adı."
            >
              <input
                value={values.orgName}
                onChange={(event) => set("orgName", event.target.value)}
                maxLength={80}
                className={inputClass}
              />
            </Field>
          </Section>

          <Section title="İlan içeriği">
            <Field
              label="İlan başlığı *"
              error={errors.title}
              hint={`Başlık rolü anlatsın: "Frontend Geliştirici" gibi. En fazla ${titleMaxLength} karakter.`}
            >
              <input
                value={values.title}
                onChange={(event) => set("title", event.target.value)}
                maxLength={titleMaxLength}
                className={inputClass}
              />
            </Field>
            <Field
              label="Açıklama *"
              error={errors.description}
              hint={`${values.description.length} / ${descriptionMaxLength} karakter`}
            >
              <textarea
                value={values.description}
                onChange={(event) => set("description", event.target.value)}
                maxLength={descriptionMaxLength}
                rows={6}
                placeholder="Ne yapacaksınız, kimi arıyorsunuz, nasıl çalışacaksınız?"
                className={`${inputClass} h-auto py-2`}
              />
            </Field>
          </Section>

          <Section
            title="Beceriler"
            description="Beceriler listeden seçilir; serbest metin girilmez."
          >
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Gerekli beceriler *</p>
              <SkillPicker
                value={values.requiredSkills}
                onChange={(skills) => set("requiredSkills", skills)}
                max={maxListingSkills}
                exclude={values.niceToHaveSkills}
                placeholder="Beceri ara ve ekle"
              />
              <FieldError message={errors.requiredSkills} />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Tercihen beceriler</p>
              <SkillPicker
                value={values.niceToHaveSkills}
                onChange={(skills) => set("niceToHaveSkills", skills)}
                max={maxListingSkills}
                exclude={values.requiredSkills}
                placeholder="Beceri ara ve ekle"
              />
              <p className="text-xs text-muted-foreground">
                İsteğe bağlı. Olursa artı sayılır.
              </p>
            </div>
          </Section>

          <Section title="Süre ve kapasite">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Süre *" error={errors.duration}>
                <select
                  value={values.duration}
                  onChange={(event) =>
                    set("duration", event.target.value as Duration | "")
                  }
                  className={inputClass}
                >
                  <option value="">Seç</option>
                  {durationOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Haftalık saat *" error={errors.weeklyHours}>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={values.weeklyHours}
                  onChange={(event) => set("weeklyHours", event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Kişi sayısı *" error={errors.slots}>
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
              label="Son başvuru tarihi"
              error={errors.deadline}
              hint="İsteğe bağlı. Boş bırakırsan ilan sen kapatana kadar açık kalır."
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
              Vazgeç
            </Link>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Yayınlanıyor…" : "Yayınla"}
            </Button>
          </div>
        </form>

        <aside className="space-y-2">
          <h2 className="text-sm font-semibold">Önizleme</h2>
          <p className="text-xs text-muted-foreground">
            Listede kartın böyle görünecek.
          </p>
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
