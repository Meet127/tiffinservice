"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bike,
  Loader2,
  Lock,
  MapPin,
  Store,
  Tag,
} from "lucide-react";
import { apiGet, apiPost, getErrorMessage } from "@/lib/api/client";
import { useCart, useToast } from "@/lib/store";
import { formatINR, formatDayLabel } from "@/lib/utils";
import type { Address } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FoodImage } from "@/components/shared/food-image";
import { cn } from "@/lib/utils";

type CartResponse = {
  items: Array<{ id: string; name: string; imageUrl: string | null; unitPrice: number; quantity: number; mealType: string; serviceDate: string }>;
  providerBusinessId: string | null;
  providerBusiness?: { id: string; slug: string; businessName: string; city: string | null; coverImageUrl?: string | null } | null;
  subtotal: number;
};

type QuoteResponse = {
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discountAmount: number;
  total: number;
};

function CheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { fulfillment, setFulfillment } = useCart();
  const { toast } = useToast();

  const [cart, setCart] = useState<CartResponse | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [quoting, setQuoting] = useState(false);
  const [placing, setPlacing] = useState(false);

  const initialMode = searchParams.get("mode");

  useEffect(() => {
    if (initialMode === "delivery" || initialMode === "pickup") setFulfillment(initialMode);
  }, [initialMode, setFulfillment]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [cartRes, addrRes] = await Promise.all([
          apiGet<CartResponse>("/api/customer/cart"),
          apiGet<{ data: Array<Address & { isDefault?: boolean }> }>("/api/customer/addresses"),
        ]);
        if (!active) return;
        setCart(cartRes);
        setAddresses(addrRes.data ?? []);
        const def = addrRes.data.find((a) => a.isDefault) ?? addrRes.data[0];
        if (def) setAddressId(def.id);
      } catch (err) {
        if (active) toast(getErrorMessage(err, "Failed to load checkout"), "error");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [toast]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Card className="h-64 animate-pulse bg-muted/40 p-5" />
      </div>
    );
  }

  const cartItems = cart?.items ?? [];
  const providerId = cart?.providerBusinessId ?? "";
  const providerName = cart?.providerBusiness?.businessName ?? "Kitchen";
  const providerCity = cart?.providerBusiness?.city ?? "";
  const providerImage = cart?.providerBusiness?.coverImageUrl ?? "";
  const subtotal = Number(quote ? quote.subtotal : cart?.subtotal ?? 0);
  const itemCount = cartItems.reduce((s, i) => s + i.quantity, 0);

  if (!providerId || cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-zinc-900">Nothing to check out</h1>
        <p className="mt-2 text-sm text-zinc-500">Your cart for this provider is empty.</p>
        <Link href="/cart" className="mt-4 inline-block text-sm font-semibold text-brand-600 hover:underline">
          Back to cart
        </Link>
      </div>
    );
  }

  const apiFulfillment = fulfillment === "delivery" ? "DELIVERY" : "PICKUP";

  const refreshQuote = async () => {
    if (fulfillment === "delivery" && !addressId) {
      toast("Please select a delivery address", "error");
      return;
    }
    setQuoting(true);
    try {
      const q = await apiPost<QuoteResponse>("/api/customer/checkout/quote", {
        providerBusinessId: providerId,
        fulfillment: apiFulfillment,
        addressId: fulfillment === "delivery" ? addressId : null,
        couponCode: couponCode.trim() || null,
      });
      setQuote(q);
      toast("Quote updated");
    } catch (err) {
      setQuote(null);
      toast(getErrorMessage(err, "Could not calculate quote"), "error");
    } finally {
      setQuoting(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (fulfillment === "delivery" && !addressId) {
      toast("Please select a delivery address", "error");
      return;
    }
    setPlacing(true);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `order-${Date.now()}`;
      const res = await apiPost<{ order: { orderNumber: string } }>("/api/customer/orders", {
        providerBusinessId: providerId,
        fulfillment: apiFulfillment,
        addressId: fulfillment === "delivery" ? addressId : null,
        couponCode: couponCode.trim() || null,
        idempotencyKey,
      });
      toast("Order placed (payment pending)");
      router.push(`/order-success?order=${encodeURIComponent(res.order.orderNumber)}`);
    } catch (err) {
      toast(getErrorMessage(err, "Failed to place order"), "error");
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Checkout</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {itemCount} item{itemCount === 1 ? "" : "s"} from {providerName}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {/* Fulfillment */}
          <Card className="p-5">
            <h2 className="font-semibold text-zinc-900">How would you like your order?</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(
                [
                  { value: "delivery", label: "Home delivery", icon: Bike, desc: "Delivered to your address" },
                  { value: "pickup", label: "Pickup", icon: Store, desc: "Pick up directly from kitchen" },
                ] as const
              ).map((opt) => {
                const selected = fulfillment === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => { setFulfillment(opt.value); setQuote(null); }}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors",
                      selected ? "border-brand-500 bg-brand-50" : "border-border hover:border-zinc-300"
                    )}
                  >
                    <opt.icon className={cn("mt-0.5 h-5 w-5", selected ? "text-brand-600" : "text-zinc-400")} />
                    <span>
                      <span className={cn("block text-sm font-semibold", selected ? "text-brand-700" : "text-zinc-800")}>
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-zinc-500">{opt.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Address (delivery only) */}
          {fulfillment === "delivery" && (
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
                  <MapPin className="h-4 w-4 text-brand-500" /> Delivery address
                </h2>
                <Link href="/profile" className="text-xs font-medium text-brand-600 hover:underline">Manage</Link>
              </div>
              <div className="mt-4 space-y-2">
                {addresses.length === 0 ? (
                  <p className="text-sm text-zinc-500">No saved addresses yet. Add one in your profile.</p>
                ) : (
                  addresses.map((a) => (
                    <label
                      key={a.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm",
                        addressId === a.id ? "border-brand-500 bg-brand-50" : "border-border hover:border-zinc-300"
                      )}
                    >
                      <input
                        type="radio"
                        name="address"
                        checked={addressId === a.id}
                        onChange={() => { setAddressId(a.id); setQuote(null); }}
                        className="mt-1 accent-brand-500"
                      />
                      <span>
                        <span className="block font-semibold text-zinc-900">{a.label}</span>
                        <span className="text-zinc-600">
                          {a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.city} {a.pincode}
                        </span>
                      </span>
                    </label>
                  ))
                )}
              </div>
            </Card>
          )}

          {/* Coupon */}
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
              <Tag className="h-4 w-4 text-brand-500" /> Coupon code
            </h2>
            <div className="mt-3 flex gap-2">
              <Input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Enter coupon code (optional)"
              />
              <Button type="button" variant="outline" onClick={refreshQuote} disabled={quoting}>
                {quoting ? "Checking..." : "Get quote"}
              </Button>
            </div>
          </Card>

          {/* Payment status */}
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
              <Lock className="h-4 w-4 text-brand-500" /> Payment status
              <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">UNPAID / PENDING</span>
            </h2>
            <p className="mt-2 text-xs text-zinc-500">
              Online payment gateway integration is not enabled yet. Placing an order creates a real backend order in unpaid/pending state without fake payment capture.
            </p>
          </Card>
        </div>

        {/* Right: summary */}
        <div>
          <Card className="sticky top-24 p-5">
            <h2 className="font-semibold text-zinc-900">Order summary</h2>
            <div className="mt-3 flex items-center gap-3 rounded-lg bg-muted/50 p-3">
              <FoodImage src={providerImage} alt={providerName} width={44} height={44} className="h-11 w-11 rounded-lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-zinc-900">{providerName}</p>
                {providerCity && <p className="text-xs text-zinc-500">{providerCity}</p>}
              </div>
            </div>
            <div className="mt-4 max-h-64 space-y-3 overflow-y-auto">
              {cartItems.map((i) => (
                <div key={i.id} className="flex gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                    <FoodImage src={i.imageUrl || ""} alt={i.name} fill sizes="48px" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-900">{i.name}</p>
                    <p className="text-xs text-zinc-500">
                      {i.mealType} · {formatDayLabel(i.serviceDate.slice(0, 10))} · Qty {i.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-zinc-900">{formatINR(Number(i.unitPrice) * i.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-1.5 border-t border-border pt-3 text-sm">
              <div className="flex justify-between text-zinc-600"><span>Item total</span><span>{formatINR(subtotal)}</span></div>
              {quote && (
                <>
                  <div className="flex justify-between text-zinc-600">
                    <span>{fulfillment === "delivery" ? "Delivery fee" : "Pickup"}</span>
                    <span>{quote.deliveryFee === 0 ? "Free" : formatINR(quote.deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-600"><span>Taxes & charges</span><span>{formatINR(quote.tax)}</span></div>
                  {quote.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-{formatINR(quote.discountAmount)}</span></div>
                  )}
                  <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-zinc-900">
                    <span>Total</span><span>{formatINR(quote.total)}</span>
                  </div>
                </>
              )}
            </div>
            <Button size="lg" className="mt-5 w-full" onClick={handlePlaceOrder} disabled={placing}>
              {placing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              {placing ? "Placing order..." : `Place order (unpaid / pending)`}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense>
      <CheckoutInner />
    </Suspense>
  );
}
