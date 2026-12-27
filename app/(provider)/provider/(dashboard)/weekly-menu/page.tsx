"use client";

import { useState } from "react";
import { Eye, Send } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiDelete, apiPatch, apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader } from "@/components/provider/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatINR, cn } from "@/lib/utils";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type FoodItemRow = {
  id: string;
  name: string;
  price: string | number;
  imageUrl: string | null;
  isAvailable: boolean;
};

type WeeklyMenuItem = {
  id: string;
  dayOfWeek: string;
  mealType: string;
  foodItemId: string;
};

type WeeklyMenuApi = {
  id: string;
  name: string;
  isActive: boolean;
  items?: WeeklyMenuItem[];
};

export default function WeeklyMenuPage() {
  const { business } = useActiveProviderBusiness();
  const { toast } = useToast();
  const [activeDay, setActiveDay] = useState("Monday");
  const [preview, setPreview] = useState(false);

  const { data: itemsRes } = useApiData<{ data: FoodItemRow[] }>(
    business ? `/api/provider/businesses/${business.id}/food-items?pageSize=100` : null
  );
  const { data: weeklyRes, refetch } = useApiData<{ data: WeeklyMenuApi[] }>(
    business ? `/api/provider/businesses/${business.id}/weekly-menus` : null
  );

  const menuItems = (itemsRes?.data ?? []).filter((m) => m.isAvailable);
  const activeMenu = weeklyRes?.data?.[0] ?? null;
  const allWeeklyItems = activeMenu?.items ?? [];
  const published = activeMenu?.isActive ?? false;

  const dayKey = activeDay.toUpperCase();
  const lunchIds = new Set(
    allWeeklyItems.filter((i) => i.dayOfWeek.toUpperCase() === dayKey && i.mealType.toUpperCase() === "LUNCH").map((i) => i.foodItemId)
  );
  const dinnerIds = new Set(
    allWeeklyItems.filter((i) => i.dayOfWeek.toUpperCase() === dayKey && i.mealType.toUpperCase() === "DINNER").map((i) => i.foodItemId)
  );

  const ensureMenu = async () => {
    if (activeMenu) return activeMenu.id;
    if (!business) return null;
    const created = await apiPost<WeeklyMenuApi>(`/api/provider/businesses/${business.id}/weekly-menus`, {
      name: "Weekly Menu",
      isActive: true,
    });
    return created.id;
  };

  const toggleItem = async (meal: "LUNCH" | "DINNER", foodItemId: string) => {
    if (!business) return;
    try {
      const menuId = await ensureMenu();
      if (!menuId) return;
      const existing = allWeeklyItems.find(
        (i) => i.dayOfWeek.toUpperCase() === dayKey && i.mealType.toUpperCase() === meal && i.foodItemId === foodItemId
      );
      if (existing) {
        await apiDelete(`/api/provider/businesses/${business.id}/weekly-menus/${menuId}/items/${existing.id}`);
      } else {
        await apiPost(`/api/provider/businesses/${business.id}/weekly-menus/${menuId}/items`, {
          dayOfWeek: dayKey,
          mealType: meal,
          foodItemId,
        });
      }
      refetch();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const togglePublish = async () => {
    if (!business || !activeMenu) return;
    try {
      await apiPatch(`/api/provider/businesses/${business.id}/weekly-menus/${activeMenu.id}`, {
        isActive: !published,
      });
      refetch();
      toast(published ? "Weekly menu unpublished" : "Weekly menu published", "info");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const mealPicker = (meal: "lunch" | "dinner", selectedIds: Set<string>) => {
    const mealKey = meal === "lunch" ? "LUNCH" : "DINNER";
    const selectedFoods = menuItems.filter((m) => selectedIds.has(m.id));
    return (
      <Card className="p-5">
        <h3 className="mb-1 font-semibold capitalize text-zinc-900">{meal} · {activeDay}</h3>
        <p className="mb-4 text-xs text-zinc-500">{selectedFoods.length} item{selectedFoods.length === 1 ? "" : "s"} selected</p>

        {preview ? (
          <div className="space-y-2">
            {selectedFoods.map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                <FoodImage src={m.imageUrl ?? ""} alt={m.name} width={44} height={44} className="h-11 w-11 rounded-lg" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-zinc-900">{m.name}</p>
                  <p className="text-xs text-zinc-500">{formatINR(Number(m.price))}</p>
                </div>
              </div>
            ))}
            {selectedFoods.length === 0 && <p className="text-sm text-zinc-400">No items</p>}
          </div>
        ) : (
          <div className="grid max-h-72 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {menuItems.map((m) => {
              const selected = selectedIds.has(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => toggleItem(mealKey, m.id)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors",
                    selected ? "border-brand-400 bg-brand-50" : "border-border hover:border-zinc-300"
                  )}
                >
                  <FoodImage src={m.imageUrl ?? ""} alt={m.name} width={32} height={32} className="h-8 w-8 rounded-md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-zinc-800">{m.name}</span>
                    <span className="text-xs text-zinc-400">{formatINR(Number(m.price))}</span>
                  </span>
                  {selected && <span className="text-brand-600">✓</span>}
                </button>
              );
            })}
            {menuItems.length === 0 && <p className="text-sm text-zinc-400">Add items in Menu Management first.</p>}
          </div>
        )}
      </Card>
    );
  };

  return (
    <div>
      <PageHeader
        title="Weekly menu"
        subtitle="Recurring Monday–Sunday menu for subscriptions"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setPreview(!preview)}>
              <Eye className="h-4 w-4" /> {preview ? "Edit" : "Preview"}
            </Button>
            <Button size="sm" variant={published ? "outline" : "primary"} onClick={togglePublish} disabled={!activeMenu}>
              <Send className="h-4 w-4" /> {published ? "Unpublish" : "Publish"}
            </Button>
          </div>
        }
      />

      <div className="mb-5 flex gap-1.5 overflow-x-auto rounded-xl border border-border bg-white p-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {days.map((day) => {
          const count = allWeeklyItems.filter((i) => i.dayOfWeek.toUpperCase() === day.toUpperCase()).length;
          return (
            <button
              key={day}
              onClick={() => setActiveDay(day)}
              className={cn(
                "flex shrink-0 flex-col items-center rounded-lg px-3 py-2 text-xs transition-colors",
                activeDay === day ? "bg-brand-500 text-white" : "text-zinc-600 hover:bg-muted"
              )}
            >
              <span className="font-semibold">{day.slice(0, 3)}</span>
              <span className={cn("text-[10px]", activeDay === day ? "text-white/70" : "text-zinc-400")}>{count} items</span>
            </button>
          );
        })}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {days.map((day) => {
          const count = allWeeklyItems.filter((i) => i.dayOfWeek.toUpperCase() === day.toUpperCase()).length;
          return (
            <Card
              key={day}
              className={cn("cursor-pointer p-3 text-center transition-shadow hover:shadow-md", activeDay === day && "ring-2 ring-brand-400")}
              onClick={() => setActiveDay(day)}
            >
              <p className="text-xs font-semibold text-zinc-500">{day.slice(0, 3)}</p>
              <p className="mt-1 text-lg font-bold text-zinc-900">{count}</p>
              <p className="text-[10px] text-zinc-400">items</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {mealPicker("lunch", lunchIds)}
        {mealPicker("dinner", dinnerIds)}
      </div>

      {!published && activeMenu && (
        <p className="mt-4 flex items-center gap-1.5 text-xs text-amber-600">
          <Badge className="bg-amber-50 text-amber-700">Draft</Badge> Weekly menu is not published — subscribers see your daily menus instead.
        </p>
      )}
    </div>
  );
}
