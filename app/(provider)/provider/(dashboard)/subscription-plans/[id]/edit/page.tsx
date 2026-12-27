"use client";

import { useParams, useRouter } from "next/navigation";
import { useApiData } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiDelete, apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PlanForm } from "@/components/provider/plans/plan-form";
import { PageHeader } from "@/components/provider/shared";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import type { ProviderPlan } from "@/types/provider";

type ApiPlanDetail = {
  id: string;
  name: string;
  description: string | null;
  durationType: string;
  durationDays: number;
  mealsPerDay: number;
  totalMeals: number;
  mealTypes?: string[];
  price: string | number;
  deliveryMode?: string;
  skipPolicy?: string | null;
  pausePolicy?: string | null;
  isActive: boolean;
};

export default function EditPlanPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const { business } = useActiveProviderBusiness();
  const { data: plan, loading } = useApiData<ApiPlanDetail>(
    business ? `/api/provider/businesses/${business.id}/subscription-plans/${id}` : null
  );

  if (loading) {
    return <p className="py-10 text-center text-sm text-zinc-500">Loading subscription plan...</p>;
  }

  if (!plan) {
    return (
      <EmptyState
        title="Plan not found"
        description="This plan may have been deleted."
        action={<a href="/provider/subscription-plans" className={buttonClasses({ size: "sm" })}>Back to plans</a>}
      />
    );
  }

  const dMode = (plan.deliveryMode ?? "BOTH").toUpperCase();
  const initial: ProviderPlan = {
    id: plan.id,
    name: plan.name,
    description: plan.description ?? "",
    duration: (plan.durationType?.toLowerCase() ?? "weekly") as ProviderPlan["duration"],
    durationDays: plan.durationDays,
    mealsPerDay: plan.mealsPerDay,
    totalMeals: plan.totalMeals,
    mealTypes: (plan.mealTypes ?? ["LUNCH", "DINNER"]).map((m) => m.toLowerCase()) as ProviderPlan["mealTypes"],
    price: Number(plan.price),
    includedServices: [],
    skipMealPolicy: plan.skipPolicy ?? "",
    pausePolicy: plan.pausePolicy ?? "",
    fulfillment: dMode === "BOTH" ? ["delivery", "pickup"] : [dMode.toLowerCase() as "delivery" | "pickup"],
    isActive: plan.isActive,
  };

  const handleUpdate = async (updated: ProviderPlan) => {
    if (!business) return;
    const mealTypes = updated.mealTypes.includes("both")
      ? ["LUNCH", "DINNER"]
      : updated.mealTypes.map((m) => m.toUpperCase());
    const deliveryMode =
      updated.fulfillment.includes("delivery") && updated.fulfillment.includes("pickup")
        ? "BOTH"
        : updated.fulfillment.includes("delivery")
          ? "DELIVERY"
          : "PICKUP";
    try {
      await apiPatch(`/api/provider/businesses/${business.id}/subscription-plans/${id}`, {
        name: updated.name,
        description: updated.description || null,
        durationType: updated.duration.toUpperCase(),
        durationDays: updated.durationDays,
        mealsPerDay: updated.mealsPerDay,
        totalMeals: updated.totalMeals,
        mealTypes,
        price: updated.price,
        deliveryMode,
        skipPolicy: updated.skipMealPolicy || null,
        pausePolicy: updated.pausePolicy || null,
        isActive: updated.isActive,
        isPublished: updated.isActive,
      });
      toast("Subscription plan updated", "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
      throw err;
    }
  };

  const handleDelete = async () => {
    if (!business) return;
    try {
      await apiDelete(`/api/provider/businesses/${business.id}/subscription-plans/${id}`);
      toast(`"${plan.name}" deleted`, "info");
      router.push("/provider/subscription-plans");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader
        title={`Edit: ${plan.name}`}
        subtitle="Update plan pricing, meals and policies"
        actions={
          <Button
            size="sm"
            variant="outline"
            className="border-red-200 text-red-600 hover:bg-red-50"
            onClick={handleDelete}
          >
            Delete plan
          </Button>
        }
      />
      <PlanForm initial={initial} submitLabel="Save changes" onSubmit={handleUpdate} />
    </div>
  );
}
