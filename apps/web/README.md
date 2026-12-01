# apps/web

The Civienta web app (Next.js). Setup and run steps are in the root [README](../../README.md#local-setup).

## Theme

Colors, radius and font come from the approved Figma tokens and live in `src/app/globals.css` (`:root`). Use the Tailwind classes built from them (`bg-primary`, `text-muted-foreground`, `bg-success`, `rounded-lg` and so on) instead of hardcoded colors. The font is Inter, loaded in `src/app/layout.tsx` as `--font-inter` with the `latin-ext` subset for Turkish letters.

## UI text in Turkish and English

The UI is bilingual. Turkish is the default. The language switch in the navbar saves the choice in a cookie (`locale`), so it is kept after a reload.

All UI text lives in two files:

- `src/i18n/messages/tr.json` (Turkish, the main file)
- `src/i18n/messages/en.json` (English)

Only UI text goes here. Content written by users (listings, notes, profiles) is not translated.

### Adding a new string

1. Add the key and the Turkish text to `tr.json`, in a group named after the page or component:
   ```json
   "listings": {
     "title": "İlanlar"
   }
   ```
2. Add the same key with the English text to `en.json`. If you only know one language, write it in both files and say so in the PR; the other language is added during review. A key missing from `en.json` fails `npm run build` (TypeScript checks it).
3. Use it in the component:
   - **Server Component** (no `"use client"`):
     ```tsx
     import { getMessages } from "@/i18n/server";

     export default async function ListingsPage() {
       const t = await getMessages();
       return <h1>{t.listings.title}</h1>;
     }
     ```
   - **Client Component** (`"use client"`):
     ```tsx
     import { useMessages } from "@/i18n/provider";

     export function ListingsTitle() {
       const t = useMessages();
       return <h1>{t.listings.title}</h1>;
     }
     ```
4. Run the app and switch the language in the navbar to check both versions.

To read the current language itself (for example to format a date), use `getLocale()` from `@/i18n/server` or `useLocale()` from `@/i18n/provider`. It returns `"tr"` or `"en"`.
