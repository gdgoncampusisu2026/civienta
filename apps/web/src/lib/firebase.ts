import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

export const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "true";

// Emulator modunda gerçek proje ayarı gerekmez; proje kimliği `npm run emulators` ile aynı olmalı.
// NEXT_PUBLIC_* değişkenleri derlemeye yalnız bu şekilde, adıyla yazıldığında gömülür.
const firebaseConfig = useEmulators
  ? {
      apiKey: "demo-api-key",
      authDomain: "demo-civienta.firebaseapp.com",
      projectId: "demo-civienta",
    }
  : {
      // Ayar yoksa `npm run build` kırılmasın diye geçici değer; istekler yine hata verir.
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "missing-api-key",
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    };

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

// Fast Refresh modülü yeniden çalıştırabilir; emulator'e yalnız bir kez bağlan.
// Adresler `firebase/firebase.json` ile aynı olmalı.
const globalState = globalThis as { emulatorsConnected?: boolean };

if (useEmulators && !globalState.emulatorsConnected) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  globalState.emulatorsConnected = true;
}
