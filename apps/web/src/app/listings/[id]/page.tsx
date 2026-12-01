"use client";

import { use } from "react";
import { ListingDetailView } from "@/features/listings/listing-detail-view";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ListingDetailView id={id} />;
}
