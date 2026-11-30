"use client";

import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/firebase";
import { getUserDisplayName } from "./api";
import { useAuthUser } from "./use-auth-user";

// `firebase/seed.mjs` içindeki uydurma hesaplar; yalnız emulator'de vardır.
const fixtureNumbers = ["01", "02", "03"];

export function EmulatorSignIn() {
  const { user, loading } = useAuthUser();
  const [profile, setProfile] = useState<{ uid: string; text: string }>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const { uid } = user;
    getUserDisplayName(uid)
      .then((name) => setProfile({ uid, text: name ?? "profil yok" }))
      .catch((reason) => {
        console.error("Profil okunamadı:", reason);
        setProfile({ uid, text: "profil okunamadı" });
      });
  }, [user]);

  async function signInAs(number: string) {
    setError("");
    try {
      await signInWithEmailAndPassword(
        auth,
        `ornek.ogrenci${number}@stu.istinye.edu.tr`,
        `civienta-local-fixture-${number}`,
      );
    } catch (reason) {
      console.error("Örnek kullanıcıyla giriş yapılamadı:", reason);
      setError("Giriş yapılamadı. Emulator açık mı, seed çalıştı mı?");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-muted px-4 py-2 text-sm">
      <span className="font-medium">Emulator</span>
      {loading ? null : user ? (
        <>
          <span>{profile?.uid === user.uid ? profile.text : "yükleniyor"}</span>
          <Button size="sm" variant="outline" onClick={() => signOut(auth)}>
            Çıkış yap
          </Button>
        </>
      ) : (
        fixtureNumbers.map((number) => (
          <Button
            key={number}
            size="sm"
            variant="outline"
            onClick={() => signInAs(number)}
          >
            Örnek Öğrenci {number}
          </Button>
        ))
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
