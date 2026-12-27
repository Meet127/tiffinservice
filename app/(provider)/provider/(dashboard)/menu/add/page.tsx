"use client";

import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { FoodItemForm } from "@/components/provider/menu/food-item-form";
import { PageHeader } from "@/components/provider/shared";
import type { ProviderFoodItem } from "@/types/provider";

function mapFoodType(t: ProviderFoodItem["foodType"]): string {
  if (t === "non-veg") return "NON_VEG";
  if (t === "jain") return "JAIN";
  if (t === "egg") return "EGG";
  return "VEG";
}

export default function AddFoodItemPage() {
  const { business } = useActiveProviderBusiness();
  const { toast } = useToast();

  const handleSubmit = async (item: ProviderFoodItem) => {
    if (!business) {
      toast("No active business found", "error");
      throw new Error("No active business found");
    }
    const mealTypes: string[] = [];
    if (item.availableLunch) mealTypes.push("LUNCH");
    if (item.availableDinner) mealTypes.push("DINNER");

    try {
      await apiPost(`/api/provider/businesses/${business.id}/food-items`, {
        name: item.name,
        description: item.description || null,
        price: item.price,
        foodType: mapFoodType(item.foodType),
        prepTimeMinutes: item.prepTimeMinutes,
        isAvailable: item.isAvailable,
        isFeatured: item.isPopular,
        mealTypes,
        ingredients: item.ingredients,
      });
    } catch (err) {
      toast(getErrorMessage(err), "error");
      throw err;
    }
  };

  return (
    <div>
      <PageHeader title="Add food item" subtitle="Create a new dish for your menu" />
      <FoodItemForm onSubmit={handleSubmit} submitLabel="Add to menu" />
    </div>
  );
}
