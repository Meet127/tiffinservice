"use client";

import Link from "next/link";
import { Bike, Minus, Plus, ShoppingBag, Store, Trash2 } from "lucide-react";
import { apiDelete, apiPatch, getErrorMessage } from "@/lib/api/client";
import { useApiData } from "@/lib/api/hooks";
import { useCart, useToast } from "@/lib/store";
import { formatINR, formatDayLabel } from "@/lib/utils";
import { FoodImage } from "@/components/shared/food-image";
import { VegBadge } from "@/components/shared/veg-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ApiCartItem = {
  id: string;
  foodItemId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  foodType: string | null;
  unitPrice: number;
  quantity: number;
  mealType: string;
  serviceDate: string;
  lineTotal: number;
};

type ApiCartResponse = {
  items: ApiCartItem[];
  providerBusinessId: string | null;
  providerBusiness?: { id: string; slug: string; businessName: string; city: string | null; coverImageUrl?: string | null; baseDeliveryFee?: number } | null;
  subtotal: number;
  itemCount: number;
};

export default function CartPage() {
  const { toast } = useToast();
  const { fulfillment, setFulfillment } = useCart();
  const { data, loading, error, refetch } = useApiData<ApiCartResponse>("/api/customer/cart");
  const items = data?.items ?? [];
  const itemCount = data?.itemCount ?? items.reduce((s, i) => s + i.quantity, 0);

  const updateQuantity = async (itemId: string, quantity: number) => {
    try {
      if (quantity < 1) {
        await apiDelete(`/api/customer/cart/items/${itemId}`);
      } else {
        await apiPatch(`/api/customer/cart/items/${itemId}`, { quantity });
      }
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update cart"), "error");
    }
  };

  const removeItem = async (itemId: string) => {
    try {
      await apiDelete(`/api/customer/cart/items/${itemId}`);
      toast("Item removed", "info");
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Could not remove item"), "error");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Card className="h-64 animate-pulse bg-muted/40 p-5" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={<ShoppingBag className="h-14 w-14" />}
          title={error.isUnauthorized ? "Sign in to view your cart" : "Could not load cart"}
          description={error.message}
          action={
            <Link href={error.isUnauthorized ? "/login" : "/explore"} className={buttonClasses({ size: "lg" })}>
              {error.isUnauthorized ? "Log in" : "Explore providers"}
            </Link>
          }
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={<ShoppingBag className="h-14 w-14" />}
          title="Your cart is empty"
          description="Add some delicious tiffin to get started. Your favourites are waiting!"
          action={
            <Link href="/explore" className={buttonClasses({ size: "lg" })}>
              Explore providers
            </Link>
          }
        />
      </div>
    );
  }

  const provider = data?.providerBusiness;
  const providerId = data?.providerBusinessId ?? "";
  const subtotal = Number(data?.subtotal ?? items.reduce((s, i) => s + Number(i.unitPrice) * i.quantity, 0));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
        Your cart <span className="text-base font-normal text-zinc-400">({itemCount} items)</span>
      </h1>

      {/* Fulfillment toggle */}
      <div className="mt-5 flex gap-2">
        {(
          [
            { value: "delivery", label: "Home delivery", icon: Bike },
            { value: "pickup", label: "Pickup", icon: Store },
          ] as const
        ).map((opt) => (
          <button
            key={opt.value}
            onClick={() => setFulfillment(opt.value)}
            className={cn(
              "flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              fulfillment === opt.value
                ? "border-brand-500 bg-brand-50 text-brand-700"
                : "border-border bg-white text-zinc-600 hover:border-zinc-300"
            )}
          >
            <opt.icon className="h-4 w-4" /> {opt.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            {provider && (
              <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-5 py-3">
                <FoodImage src={provider.coverImageUrl || ""} alt={provider.businessName} width={40} height={40} className="h-10 w-10 rounded-lg" />
                <div>
                  <Link href={`/providers/${provider.slug}`} className="text-sm font-semibold text-zinc-900 hover:text-brand-600">
                    {provider.businessName}
                  </Link>
                  {provider.city && <p className="text-xs text-zinc-500">{provider.city}</p>}
                </div>
              </div>
            )}

            <div className="divide-y divide-border">
              {items.map((item) => (
                <div key={item.id} className="flex gap-4 p-4">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                    <FoodImage src={item.imageUrl || ""} alt={item.name} fill sizes="80px" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <VegBadge type={item.foodType === "NON_VEG" ? "non-veg" : item.foodType === "EGG" ? "egg" : "veg"} className="mb-1" />
                        <h3 className="line-clamp-1 text-sm font-semibold text-zinc-900">{item.name}</h3>
                      </div>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="text-zinc-400 hover:text-red-500"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">
                      {item.mealType} · {formatDayLabel(item.serviceDate.slice(0, 10))}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center rounded-lg border border-border">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="flex h-8 w-8 items-center justify-center text-zinc-600 hover:bg-muted"
                          aria-label="Decrease"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="flex h-8 w-8 items-center justify-center text-zinc-600 hover:bg-muted"
                          aria-label="Increase"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-zinc-900">{formatINR(Number(item.unitPrice) * item.quantity)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-border bg-muted/30 px-5 py-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Item total</span><span>{formatINR(subtotal)}</span>
                </div>
                <p className="text-xs text-zinc-400">
                  Delivery fee, taxes, and discounts are calculated by the server at checkout.
                </p>
              </div>
              <Link
                href={`/checkout?provider=${encodeURIComponent(providerId)}&mode=${fulfillment}`}
                className={cn(buttonClasses({ size: "lg" }), "mt-4 w-full")}
              >
                Proceed to checkout
              </Link>
            </div>
          </Card>
        </div>

        {/* Sidebar summary */}
        <div className="hidden lg:block">
          <Card className="sticky top-24 p-5">
            <h3 className="font-semibold text-zinc-900">Order summary</h3>
            <div className="mt-3 space-y-2 text-sm text-zinc-600">
              <div className="flex justify-between">
                <span className="truncate">{provider?.businessName ?? "Cart"}</span>
                <span>{formatINR(subtotal)}</span>
              </div>
            </div>
            <p className="mt-4 border-t border-border pt-3 text-xs text-zinc-400">
              Final pricing is confirmed server-side at checkout.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
