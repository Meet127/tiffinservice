"use client";

import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PlanForm } from "@/components/provider/plans/plan-form";
import { PageHeader } from "@/components/provider/shared";
import type { ProviderPlan } from "@/types/provider";

export default function AddPlanPage() {
  const { business } = useActiveProviderBusiness();
  const { toast } = useToast();

  const handleSubmit = async (plan: ProviderPlan) => {
    if (!business) {
      toast("No active business found", "error");
      throw new Error("No active business found");
    }
    const mealTypes = plan.mealTypes.includes("both")
      ? ["LUNCH", "DINNER"]
      : plan.mealTypes.map((m) => m.toUpperCase());
    const deliveryMode =
      plan.fulfillment.includes("delivery") && plan.fulfillment.includes("pickup")
        ? "BOTH"
        : plan.fulfillment.includes("delivery")
          ? "DELIVERY"
          : "PICKUP";
    try {
      await apiPost(`/api/provider/businesses/${business.id}/subscription-plans`, {
        name: plan.name,
        description: plan.description || null,
        durationType: plan.duration.toUpperCase(),
        durationDays: plan.durationDays,
        mealsPerDay: plan.mealsPerDay,
        totalMeals: plan.totalMeals,
        mealTypes,
        price: plan.price,
        deliveryMode,
        skipPolicy: plan.skipMealPolicy || null,
        pausePolicy: plan.pausePolicy || null,
        isActive: plan.isActive,
        isPublished: plan.isActive,
      });
      toast("Subscription plan created", "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
      throw err;
    }
  };

  return (
    <div>
      <PageHeader title="Create subscription plan" subtitle="Define a meal plan customers can subscribe to" />
      <PlanForm onSubmit={handleSubmit} submitLabel="Create plan" />
    </div>
  );
}
