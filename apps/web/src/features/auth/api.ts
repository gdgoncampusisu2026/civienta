import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export async function getUserDisplayName(uid: string): Promise<string | null> {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? (snapshot.data().displayName ?? null) : null;
}
