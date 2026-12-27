"use client";

import { useApiData } from "@/lib/api/hooks";

export type ProviderBusinessSummary = {
  id: string;
  slug: string;
  businessName: string;
  businessType: string;
  status: string;
  isPublished: boolean;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  deliveryMode: "DELIVERY" | "PICKUP" | "BOTH";
  baseDeliveryFee: string | number;
  minOrderAmount: string | number;
  prepTimeMinutes: number;
  avgDeliveryTimeMinutes: number;
  phone: string | null;
  whatsapp: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
};

export function useActiveProviderBusiness() {
  const result = useApiData<{ data: ProviderBusinessSummary[] }>("/api/provider/businesses");
  const business = result.data?.data?.[0] ?? null;
  return {
    business,
    businesses: result.data?.data ?? [],
    loading: result.loading,
    error: result.error,
    refetch: result.refetch,
  };
}

