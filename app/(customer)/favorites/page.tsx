"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { apiDelete, getErrorMessage } from "@/lib/api/client";
import { useApiData } from "@/lib/api/hooks";
import { useToast } from "@/lib/store";
import type { TiffinProvider } from "@/types";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { ProviderCard } from "@/components/providers/provider-card";
import { Button } from "@/components/ui/button";

type FavoriteProviderItem = {
  id: string;
  providerBusinessId: string;
  providerBusiness: {
    id: string;
    slug: string;
    businessName: string;
    tagline: string | null;
    city: string | null;
    coverImageUrl: string | null;
    logoUrl: string | null;
    deliveryMode: "DELIVERY" | "PICKUP" | "BOTH";
    baseDeliveryFee: string | number;
    minOrderAmount: string | number;
    avgDeliveryTimeMinutes: number;
    ratingAverage: string | number;
    totalReviews: number;
    homeCook?: boolean;
  };
};

function toCardProvider(fav: FavoriteProviderItem): TiffinProvider {
  const b = fav.providerBusiness;
  const emptySection = { id: "empty", title: "", items: [] };
  return {
    id: b.id,
    slug: b.slug,
    name: b.businessName,
    tagline: b.tagline ?? "",
    description: b.tagline ?? "",
    coverImage: b.coverImageUrl || b.logoUrl || "",
    logoImage: b.logoUrl || undefined,
    rating: Number(b.ratingAverage) || 0,
    totalReviews: b.totalReviews || 0,
    location: b.city ?? "Ahmedabad",
    serviceAreas: [],
    deliveryMode: (b.deliveryMode?.toLowerCase() as TiffinProvider["deliveryMode"]) ?? "both",
    deliveryFee: Number(b.baseDeliveryFee) || 0,
    minOrder: Number(b.minOrderAmount) || 0,
    foodTypes: [],
    vegTypes: ["veg"],
    cuisines: [],
    phone: "",
    isOpen: true,
    deliveryTimeMinutes: b.avgDeliveryTimeMinutes || 30,
    establishedYear: 2024,
    homeCook: Boolean(b.homeCook),
    todayMenu: emptySection,
    lunchMenu: emptySection,
    dinnerMenu: emptySection,
    weeklyMenu: emptySection,
    plans: [{ id: "default", name: "Standard", description: "", mealsPerDay: 1, daysPerWeek: 7, pricePerMeal: 0, features: [] }],
    reviews: [],
  };
}

export default function FavoritesPage() {
  const { toast } = useToast();
  const { data, loading, error, refetch } = useApiData<{ data: FavoriteProviderItem[] }>(
    "/api/customer/favorites/providers"
  );
  const favProviders = (data?.data ?? []).map(toCardProvider);

  const removeFavorite = async (providerId: string, name: string) => {
    try {
      await apiDelete("/api/customer/favorites/providers", {
        query: { providerBusinessId: providerId },
      });
      toast(`Removed ${name} from favorites`, "info");
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Failed to remove favorite"), "error");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Favorites</h1>
      <p className="mt-1 text-sm text-zinc-500">Your saved tiffin providers.</p>

      {loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl bg-muted/40" />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          className="mt-8"
          icon={<Heart className="h-14 w-14" />}
          title="Could not load favorites"
          description={error.message}
        />
      ) : favProviders.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<Heart className="h-14 w-14" />}
          title="No favorites yet"
          description="Tap the heart on any provider to save it here for quick access."
          action={<Link href="/explore" className={buttonClasses()}>Explore providers</Link>}
        />
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favProviders.map((p) => (
            <div key={p.id} className="relative">
              <ProviderCard provider={p} />
              <Button
                size="sm"
                variant="outline"
                className="absolute bottom-4 right-4 bg-white/95 shadow-sm"
                onClick={() => removeFavorite(p.id, p.name)}
              >
                <Heart className="h-3.5 w-3.5 fill-red-500 text-red-500" /> Remove
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
