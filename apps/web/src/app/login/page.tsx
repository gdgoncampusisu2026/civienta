"use client";

import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { auth } from "../../lib/firebase";

type Action = "register" | "login" | "reset" | "resend";

export default function Page() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleAction(action: Action) {
    const schoolEmail = email.trim().toLowerCase();

    if (!/^[^@\s]+@stu\.istinye\.edu\.tr$/.test(schoolEmail)) {
      setMessage("Lütfen İstinye öğrenci e-posta adresini giriniz.");
      return;
    }

    if (action !== "reset" && !password) {
      setMessage("Lütfen Civienta şifrenizi giriniz.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      if (action === "register") {
        const { user } = await createUserWithEmailAndPassword(
          auth,
          schoolEmail,
          password,
        );

        try {
          await sendEmailVerification(user);
          setMessage("Doğrulama e-postası gönderildi. Bağlantıya tıklayıp giriş yap.");
        } catch {
          setMessage(
            "Hesap oluşturuldu ama doğrulama e-postası gönderilemedi. Yeniden gönder düğmesini kullan.",
          );
        } finally {
          await signOut(auth);
        }
        return;
      }

      if (action === "reset") {
        await sendPasswordResetEmail(auth, schoolEmail);
        setMessage("Şifre sıfırlama isteği alındı. E-posta kutunu kontrol et.");
        return;
      }

      const { user } = await signInWithEmailAndPassword(
        auth,
        schoolEmail,
        password,
      );

      let keepSignedIn = false;

      try {
        const token = await user.getIdTokenResult(true);
        const verified = token.claims.email_verified === true;

        if (action === "resend") {
          if (verified) {
            setMessage("E-posta adresin zaten doğrulanmış. Giriş yapabilirsin.");
          } else {
            await sendEmailVerification(user);
            setMessage(
              "Doğrulama e-postası yeniden istendi. Okul e-posta kutunu kontrol et.",
            );
          }
          return;
        }

        if (!verified) {
          setMessage("Giriş yapmadan önce e-posta adresini doğrula.");
          return;
        }

        keepSignedIn = true;
        setMessage("Giriş başarılı. email_verified: true");
      } finally {
        if (!keepSignedIn) {
          await signOut(auth);
        }
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      setMessage(code ? `İşlem tamamlanamadı (${code}).` : "İşlem tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Civienta Giriş</h1>

      <label className="block">
        Okul e-postası
        <input
          className="mt-1 block w-full rounded border p-2"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>

      <label className="block">
        Şifre
        <input
          className="mt-1 block w-full rounded border p-2"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded border px-3 py-2"
          disabled={busy}
          onClick={() => void handleAction("register")}
        >
          Kayıt ol
        </button>

        <button
          type="button"
          className="rounded border px-3 py-2"
          disabled={busy}
          onClick={() => void handleAction("login")}
        >
          Giriş yap
        </button>

        <button
          type="button"
          className="rounded border px-3 py-2"
          disabled={busy}
          onClick={() => void handleAction("reset")}
        >
          Şifremi unuttum
        </button>

        <button
          type="button"
          className="rounded border px-3 py-2"
          disabled={busy}
          onClick={() => void handleAction("resend")}
        >
          Doğrulama e-postasını yeniden gönder
        </button>
      </div>

      <p role="status">{message}</p>
    </main>
  );
}