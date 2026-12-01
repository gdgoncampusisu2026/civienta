"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { isLocale, localeCookieMaxAge, localeCookieName } from "./config";

// Dil düğmesi bunu çağırır: dili çereze yazar ve sayfayı yeni dille yeniden çizer.
export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(localeCookieName, locale, {
    maxAge: localeCookieMaxAge,
    sameSite: "lax",
    path: "/",
  });
  refresh();
}
