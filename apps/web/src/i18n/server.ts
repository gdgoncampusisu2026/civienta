import { cookies } from "next/headers";
import {
  defaultLocale,
  dictionaries,
  isLocale,
  localeCookieName,
} from "./config";

// Server Component'lerde kullanılır: çerezdeki dili okur, yoksa Türkçe döner.
export async function getLocale() {
  const value = (await cookies()).get(localeCookieName)?.value;
  return isLocale(value) ? value : defaultLocale;
}

// Server Component'lerde metinler: `const t = await getMessages();` sonra `t.nav.listings`.
export async function getMessages() {
  return dictionaries[await getLocale()];
}
