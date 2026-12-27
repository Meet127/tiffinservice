"use client";

import { useParams, useRouter } from "next/navigation";
import { useApiData } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiDelete, apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { FoodItemForm } from "@/components/provider/menu/food-item-form";
import { PageHeader } from "@/components/provider/shared";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import type { ProviderFoodItem } from "@/types/provider";

type ApiFoodDetail = {
  id: string;
  name: string;
  description: string | null;
  price: string | number;
  imageUrl: string | null;
  foodType: string;
  prepTimeMinutes: number | null;
  isAvailable: boolean;
  isFeatured: boolean;
  mealTypes?: string[];
  ingredients?: Array<string | { name: string }>;
  category?: { name: string } | null;
};

function mapApiFoodType(t: string): ProviderFoodItem["foodType"] {
  const u = t.toUpperCase();
  if (u === "NON_VEG") return "non-veg";
  if (u === "JAIN") return "jain";
  if (u === "EGG") return "egg";
  return "veg";
}

function mapUiFoodType(t: ProviderFoodItem["foodType"]): string {
  if (t === "non-veg") return "NON_VEG";
  if (t === "jain") return "JAIN";
  if (t === "egg") return "EGG";
  return "VEG";
}

export default function EditFoodItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const { business } = useActiveProviderBusiness();
  const { data: item, loading } = useApiData<ApiFoodDetail>(
    business ? `/api/provider/businesses/${business.id}/food-items/${id}` : null
  );

  if (loading) {
    return <p className="py-10 text-center text-sm text-zinc-500">Loading food item...</p>;
  }

  if (!item) {
    return (
      <EmptyState
        title="Food item not found"
        description="This item may have been deleted."
        action={<a href="/provider/menu" className={buttonClasses({ size: "sm" })}>Back to menu</a>}
      />
    );
  }

  const initial: ProviderFoodItem = {
    id: item.id,
    name: item.name,
    description: item.description ?? "",
    price: Number(item.price),
    image: item.imageUrl ?? "",
    category: item.category?.name ?? "Thali",
    foodType: mapApiFoodType(item.foodType ?? "VEG"),
    ingredients: (item.ingredients ?? []).map((i) => (typeof i === "string" ? i : i.name)),
    prepTimeMinutes: item.prepTimeMinutes ?? 30,
    availableLunch: (item.mealTypes ?? []).includes("LUNCH"),
    availableDinner: (item.mealTypes ?? []).includes("DINNER"),
    isAvailable: item.isAvailable,
    isPopular: item.isFeatured,
  };

  const handleUpdate = async (updated: ProviderFoodItem) => {
    if (!business) return;
    const mealTypes: string[] = [];
    if (updated.availableLunch) mealTypes.push("LUNCH");
    if (updated.availableDinner) mealTypes.push("DINNER");
    try {
      await apiPatch(`/api/provider/businesses/${business.id}/food-items/${id}`, {
        name: updated.name,
        description: updated.description || null,
        price: updated.price,
        foodType: mapUiFoodType(updated.foodType),
        prepTimeMinutes: updated.prepTimeMinutes,
        isAvailable: updated.isAvailable,
        isFeatured: updated.isPopular,
        mealTypes,
        ingredients: updated.ingredients,
      });
    } catch (err) {
      toast(getErrorMessage(err), "error");
      throw err;
    }
  };

  const handleDelete = async () => {
    if (!business) return;
    try {
      await apiDelete(`/api/provider/businesses/${business.id}/food-items/${id}`);
      toast(`${item.name} deleted`, "info");
      router.push("/provider/menu");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader
        title={`Edit: ${item.name}`}
        subtitle="Update details, pricing and availability"
        actions={
          <Button
            size="sm"
            variant="outline"
            className="border-red-200 text-red-600 hover:bg-red-50"
            onClick={handleDelete}
          >
            Delete item
          </Button>
        }
      />
      <FoodItemForm initial={initial} submitLabel="Save changes" onSubmit={handleUpdate} />
    </div>
  );
}
