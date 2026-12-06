import { Suspense } from "react";
import { IncomingApplicationsView } from "@/features/applications/incoming-applications-view";

export default function IncomingApplicationsPage() {
  return (
    <Suspense>
      <IncomingApplicationsView />
    </Suspense>
  );
}
