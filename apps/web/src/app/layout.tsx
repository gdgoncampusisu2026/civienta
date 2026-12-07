import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { NavLink } from "@/components/nav-link";
import { AuthGate } from "@/features/auth/auth-gate";
import { EmulatorSignIn } from "@/features/auth/emulator-sign-in";
import { NavAuthAction } from "@/features/auth/nav-auth-action";
import { LanguageSwitch } from "@/i18n/language-switch";
import { I18nProvider } from "@/i18n/provider";
import { getLocale, getMessages } from "@/i18n/server";
import "./globals.css";

// latin-ext, Türkçe harfler (ş, ğ, ı, İ) için gerekli.
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getMessages();
  return {
    title: "Civienta",
    description: t.metadata.description,
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const t = await getMessages();

  const navLinks = [
    { href: "/listings", label: t.nav.listings },
    { href: "/applications", label: t.nav.applications },
    { href: "/notes", label: t.nav.notes },
    { href: "/profile", label: t.nav.profile },
  ];

  return (
    <html lang={locale} className={inter.variable}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <I18nProvider locale={locale}>
          <header className="border-b">
            <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1.5 px-2 sm:gap-2 sm:px-4">
              <Link
                href="/"
                className="text-sm font-semibold sm:text-base"
                translate="no"
              >
                Civienta
              </Link>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground sm:gap-4 sm:text-sm">
                {navLinks.map(({ href, label }) => (
                  <NavLink key={href} href={href}>
                    {label}
                  </NavLink>
                ))}
                <LanguageSwitch />
                <NavAuthAction />
              </div>
            </nav>
          </header>
          {process.env.NEXT_PUBLIC_USE_EMULATORS === "true" && (
            <EmulatorSignIn />
          )}
          <main className="mx-auto max-w-6xl px-4 py-8">
            <AuthGate>{children}</AuthGate>
          </main>
        </I18nProvider>
      </body>
    </html>
  );
}
