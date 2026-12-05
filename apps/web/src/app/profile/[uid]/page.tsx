import { StudentProfileView } from "@/features/profile/profile-pages";

export default async function Page({
  params,
}: {
  params: Promise<{ uid: string }>;
}) {
  const { uid } = await params;
  return <StudentProfileView uid={uid} />;
}
