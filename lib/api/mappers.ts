import type {
  DeliveryMode,
  FoodCategory,
  FoodItem,
  MenuItem,
  MenuSection,
  SubscriptionPlan,
  TiffinProvider,
  VegType,
} from "@/types";

export type ApiProviderSummary = {
  id: string;
  slug: string;
  businessName: string;
  tagline: string | null;
  description?: string | null;
  city: string | null;
  coverImageUrl: string | null;
  logoUrl: string | null;
  deliveryMode: "DELIVERY" | "PICKUP" | "BOTH";
  baseDeliveryFee: string | number;
  minOrderAmount: string | number;
  avgDeliveryTimeMinutes?: number;
  establishedYear?: number | null;
  homeCook?: boolean;
  phone?: string | null;
  whatsapp?: string | null;
  ratingAverage: string | number;
  totalReviews: number;
  foodCategories?: Array<{ foodCategory: { name: string; slug: string } }>;
  serviceAreas?: Array<{ location: { name: string; pincode: string | null } }>;
  availability?: { isOpen: boolean; ordersPaused: boolean } | null;
  subscriptionPlans?: Array<{
    id: string;
    name: string;
    description: string | null;
    mealsPerDay: number;
    durationDays: number;
    price: string | number;
    totalMeals: number;
    includedServices?: string[];
  }>;
};

export type ApiFoodItem = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: string | number;
  compareAtPrice?: string | number | null;
  foodType: "VEG" | "JAIN" | "NON_VEG" | "EGG";
  availableMealTypes?: string[];
  prepTimeMinutes?: number;
  isPopular?: boolean;
  isBestSeller?: boolean;
  images: Array<{ url: string; altText?: string | null }>;
  category: { id: string; name: string; slug: string };
  providerBusiness: {
    id: string;
    slug: string;
    businessName: string;
    city: string | null;
    ratingAverage?: string | number;
    deliveryMode?: "DELIVERY" | "PICKUP" | "BOTH";
  };
};

function mapVegType(raw: string | undefined): VegType {
  if (raw === "NON_VEG") return "non-veg";
  if (raw === "EGG") return "egg";
  return "veg";
}

function mapDeliveryMode(raw: string | undefined): DeliveryMode {
  if (raw === "DELIVERY") return "delivery";
  if (raw === "PICKUP") return "pickup";
  return "both";
}

export function mapApiFoodToUi(item: ApiFoodItem): FoodItem {
  return {
    id: item.id,
    slug: item.slug,
    providerId: item.providerBusiness.id,
    providerSlug: item.providerBusiness.slug,
    providerName: item.providerBusiness.businessName,
    name: item.name,
    description: item.description ?? "",
    price: Number(item.price) || 0,
    vegType: mapVegType(item.foodType),
    category: item.category.name as FoodCategory,
    image: item.images?.[0]?.url ?? "",
    ingredients: [],
    isPopular: Boolean(item.isPopular),
    isBestSeller: Boolean(item.isBestSeller),
  };
}

export function mapApiProviderToUi(
  p: ApiProviderSummary,
  menuFoodItems: ApiFoodItem[] = [],
  plans: SubscriptionPlan[] = []
): TiffinProvider {
  const mappedMenuItems: MenuItem[] = menuFoodItems.map((i) => ({
    id: i.id,
    name: i.name,
    description: i.description ?? "",
    price: Number(i.price) || 0,
    vegType: mapVegType(i.foodType),
    image: i.images?.[0]?.url ?? "",
    isPopular: Boolean(i.isPopular || i.isBestSeller),
  }));

  const makeSection = (id: string, title: string, items: MenuItem[]): MenuSection => ({
    id,
    title,
    items,
  });

  const resolvedPlans: SubscriptionPlan[] =
    plans.length > 0
      ? plans
      : (p.subscriptionPlans ?? []).map((pl) => ({
          id: pl.id,
          name: pl.name,
          description: pl.description ?? "",
          mealsPerDay: pl.mealsPerDay,
          daysPerWeek: Math.min(7, pl.durationDays),
          pricePerMeal:
            pl.totalMeals > 0 ? Math.round(Number(pl.price) / pl.totalMeals) : Number(pl.price),
          features: pl.includedServices ?? [],
        }));

  const safePlans: SubscriptionPlan[] =
    resolvedPlans.length > 0
      ? resolvedPlans
      : [
          {
            id: "placeholder",
            name: "Standard",
            description: "",
            mealsPerDay: 1,
            daysPerWeek: 7,
            pricePerMeal: 0,
            features: [],
          },
        ];

  return {
    id: p.id,
    slug: p.slug,
    name: p.businessName,
    tagline: p.tagline ?? "",
    description: p.description ?? p.tagline ?? "",
    coverImage: p.coverImageUrl || p.logoUrl || "",
    logoImage: p.logoUrl || undefined,
    rating: Number(p.ratingAverage) || 0,
    totalReviews: p.totalReviews || 0,
    location: p.city ?? "",
    serviceAreas: (p.serviceAreas ?? []).map((sa) => sa.location.name),
    deliveryMode: mapDeliveryMode(p.deliveryMode),
    deliveryFee: Number(p.baseDeliveryFee) || 0,
    minOrder: Number(p.minOrderAmount) || 0,
    foodTypes: (p.foodCategories ?? []).map((fc) => fc.foodCategory.name as FoodCategory),
    vegTypes: ["veg"],
    cuisines: (p.foodCategories ?? []).map((fc) => fc.foodCategory.name),
    phone: p.phone ?? "",
    whatsapp: p.whatsapp ?? undefined,
    isOpen: p.availability ? p.availability.isOpen && !p.availability.ordersPaused : true,
    deliveryTimeMinutes: p.avgDeliveryTimeMinutes ?? 30,
    establishedYear: p.establishedYear ?? 2024,
    homeCook: Boolean(p.homeCook),
    todayMenu: makeSection("today", "Today's Menu", mappedMenuItems),
    lunchMenu: makeSection("lunch", "Lunch", mappedMenuItems),
    dinnerMenu: makeSection("dinner", "Dinner", mappedMenuItems),
    weeklyMenu: makeSection("weekly", "Weekly Menu", mappedMenuItems),
    plans: safePlans,
    reviews: [],
  };
}
