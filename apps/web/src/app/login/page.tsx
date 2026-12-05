"use client";

import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { useMessages } from "@/i18n/provider";
import { auth } from "../../lib/firebase";

type Action = "register" | "login" | "reset" | "resend";

export default function Page() {
  const { login } = useMessages();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleAction(action: Action) {
    const schoolEmail = email.trim().toLowerCase();

    if (!/^[^@\s]+@stu\.istinye\.edu\.tr$/.test(schoolEmail)) {
      setMessage(login.invalidEmail);
      return;
    }

    if (action !== "reset" && !password) {
      setMessage(login.missingPassword);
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
          setMessage(login.verificationSent);
        } catch {
          setMessage(login.verificationFailed);
        } finally {
          await signOut(auth);
        }
        return;
      }

      if (action === "reset") {
        await sendPasswordResetEmail(auth, schoolEmail);
        setMessage(login.resetRequested);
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
            setMessage(login.alreadyVerified);
          } else {
            await sendEmailVerification(user);
            setMessage(login.verificationRequested);
          }
          return;
        }

        if (!verified) {
          setMessage(login.verifyFirst);
          return;
        }

        keepSignedIn = true;
        setMessage(login.signInSuccess);
      } finally {
        if (!keepSignedIn) {
          await signOut(auth);
        }
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      setMessage(code ? `${login.error} (${code})` : login.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">{login.title}</h1>

      <label className="block">
        {login.email}
        <input
          className="mt-1 block w-full rounded border p-2"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>

      <label className="block">
        {login.password}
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
          {login.register}
        </button>

        <button
          type="button"
          className="rounded border px-3 py-2"
          disabled={busy}
          onClick={() => void handleAction("login")}
        >
          {login.signIn}
        </button>

        <button
          type="button"
          className="rounded border px-3 py-2"
          disabled={busy}
          onClick={() => void handleAction("reset")}
        >
          {login.reset}
        </button>

        <button
          type="button"
          className="rounded border px-3 py-2"
          disabled={busy}
          onClick={() => void handleAction("resend")}
        >
          {login.resend}
        </button>
      </div>

      <p role="status">{message}</p>
    </div>
  );
}