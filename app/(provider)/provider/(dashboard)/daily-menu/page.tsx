"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Eye, Send, UtensilsCrossed } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiDelete, apiPatch, apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, Toggle } from "@/components/provider/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDayLabel, formatINR, toISODate, cn } from "@/lib/utils";

type FoodItemRow = {
  id: string;
  name: string;
  price: string | number;
  imageUrl: string | null;
  isAvailable: boolean;
  mealTypes?: string[];
};

type DailyMenuItem = {
  id: string;
  mealType: string;
  foodItemId: string;
  foodItem?: FoodItemRow;
};

type DailyMenuApi = {
  id?: string;
  date?: string;
  isPublished?: boolean;
  lunchAvailable?: boolean;
  dinnerAvailable?: boolean;
  items?: DailyMenuItem[];
};

export default function DailyMenuPage() {
  const { business } = useActiveProviderBusiness();
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState(toISODate(new Date()));
  const [preview, setPreview] = useState(false);

  const { data: itemsRes } = useApiData<{ data: FoodItemRow[] }>(
    business ? `/api/provider/businesses/${business.id}/food-items?pageSize=100` : null
  );
  const { data: menuData, refetch } = useApiData<DailyMenuApi>(
    business ? `/api/provider/businesses/${business.id}/daily-menus/${selectedDate}` : null
  );

  const dates = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return toISODate(d);
      }),
    []
  );

  const menuItems = (itemsRes?.data ?? []).filter((m) => m.isAvailable);
  const dailyItems = menuData?.items ?? [];
  const published = menuData?.isPublished ?? false;
  const lunchAvailable = menuData?.lunchAvailable ?? true;
  const dinnerAvailable = menuData?.dinnerAvailable ?? true;

  const ensureMenuAndToggle = async (meal: "LUNCH" | "DINNER", foodItemId: string) => {
    if (!business) return;
    const existing = dailyItems.find(
      (i) => i.foodItemId === foodItemId && i.mealType.toUpperCase() === meal
    );
    try {
      if (existing) {
        await apiDelete(`/api/provider/businesses/${business.id}/daily-menus/${selectedDate}/items/${existing.id}`);
      } else {
        await apiPost(`/api/provider/businesses/${business.id}/daily-menus/${selectedDate}/items`, {
          foodItemId,
          mealType: meal,
        });
      }
      refetch();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const publish = async () => {
    if (!business) return;
    try {
      await apiPatch(`/api/provider/businesses/${business.id}/daily-menus/${selectedDate}`, {
        isPublished: !published,
      });
      refetch();
      toast(
        published ? "Menu unpublished" : "Menu published — customers can now see it",
        published ? "info" : "success"
      );
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const updateMealFlag = async (patch: { lunchAvailable?: boolean; dinnerAvailable?: boolean }) => {
    if (!business) return;
    try {
      await apiPatch(`/api/provider/businesses/${business.id}/daily-menus/${selectedDate}`, patch);
      refetch();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const mealSection = (meal: "lunch" | "dinner") => {
    const isLunch = meal === "lunch";
    const mealKey = isLunch ? "LUNCH" : "DINNER";
    const available = isLunch ? lunchAvailable : dinnerAvailable;
    const selectedEntries = dailyItems.filter((i) => i.mealType.toUpperCase() === mealKey);
    const selectedIds = new Set(selectedEntries.map((i) => i.foodItemId));
    const selectedFoods = menuItems.filter((m) => selectedIds.has(m.id));

    return (
      <Card className={cn("p-5", !available && "opacity-60")}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-semibold text-zinc-900">
            <UtensilsCrossed className="h-4 w-4 text-brand-500" />
            {isLunch ? "Lunch" : "Dinner"} menu
            <Badge className={cn("text-[10px]", available ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500")}>
              {available ? "Available" : "Off"}
            </Badge>
          </h3>
          <Toggle
            checked={available}
            onChange={(v) => updateMealFlag(isLunch ? { lunchAvailable: v } : { dinnerAvailable: v })}
            label=""
          />
        </div>

        {preview ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {selectedFoods.map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                <FoodImage src={m.imageUrl ?? ""} alt={m.name} width={48} height={48} className="h-12 w-12 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-900">{m.name}</p>
                  <p className="text-xs text-zinc-500">{formatINR(Number(m.price))}</p>
                </div>
              </div>
            ))}
            {selectedFoods.length === 0 && <p className="text-sm text-zinc-400">No items selected</p>}
          </div>
        ) : (
          <div className="grid max-h-80 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {menuItems.map((m) => {
              const selected = selectedIds.has(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => ensureMenuAndToggle(mealKey, m.id)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors",
                    selected ? "border-brand-400 bg-brand-50" : "border-border hover:border-zinc-300"
                  )}
                >
                  <FoodImage src={m.imageUrl ?? ""} alt={m.name} width={36} height={36} className="h-9 w-9 rounded-md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-zinc-800">{m.name}</span>
                    <span className="text-xs text-zinc-400">{formatINR(Number(m.price))}</span>
                  </span>
                  <span className={cn("flex h-4 w-4 items-center justify-center rounded border text-[10px]", selected ? "border-brand-500 bg-brand-500 text-white" : "border-zinc-300")}>
                    {selected ? "✓" : ""}
                  </span>
                </button>
              );
            })}
            {menuItems.length === 0 && (
              <p className="text-sm text-zinc-400">Add items in Menu Management first.</p>
            )}
          </div>
        )}
        <p className="mt-3 text-xs text-zinc-400">{selectedFoods.length} item{selectedFoods.length === 1 ? "" : "s"} selected</p>
      </Card>
    );
  };

  return (
    <div>
      <PageHeader
        title="Daily menu"
        subtitle="Set today's lunch & dinner offerings"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setPreview(!preview)}>
              <Eye className="h-4 w-4" /> {preview ? "Edit view" : "Preview"}
            </Button>
            <Button size="sm" variant={published ? "outline" : "primary"} onClick={publish} disabled={!business}>
              <Send className="h-4 w-4" /> {published ? "Unpublish" : "Publish"}
            </Button>
          </div>
        }
      />

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {dates.map((d) => (
          <button
            key={d}
            onClick={() => setSelectedDate(d)}
            className={cn(
              "flex shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-xs transition-colors",
              selectedDate === d ? "border-brand-500 bg-brand-50" : "border-border bg-white hover:border-zinc-300"
            )}
          >
            <span className={cn("font-semibold", selectedDate === d ? "text-brand-700" : "text-zinc-700")}>{formatDayLabel(d)}</span>
            <span className="mt-0.5 text-[10px] text-zinc-400">
              {new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
            </span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center gap-2 text-sm text-zinc-500">
        <CalendarDays className="h-4 w-4" />
        {formatDayLabel(selectedDate)} · {published ? "Published" : "Draft"}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {mealSection("lunch")}
        {mealSection("dinner")}
      </div>
    </div>
  );
}
