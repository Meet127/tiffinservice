"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Bike, CheckCircle2, MapPin, Package, Store } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { formatINR, formatDateTime } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FoodImage } from "@/components/shared/food-image";

type ApiOrderSuccess = {
  id: string;
  orderNumber: string;
  status: string;
  fulfillment: "DELIVERY" | "PICKUP";
  serviceDate: string;
  serviceTime: string | null;
  subtotal: string | number;
  deliveryFee: string | number;
  tax: string | number;
  discountAmount: string | number;
  total: string | number;
  estimatedReadyAt: string | null;
  placedAt: string;
  providerBusiness: { slug: string; businessName: string; coverImageUrl?: string | null };
  addressSnapshot: { line1?: string; line2?: string | null; city?: string; pincode?: string } | null;
  items: Array<{ id: string; name: string; imageUrl: string | null; unitPrice: string | number; quantity: number }>;
  payments: Array<{ status: string }>;
};

function SuccessInner() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order") ?? "";
  const { data: order, loading, error } = useApiData<ApiOrderSuccess>(
    orderId ? `/api/customer/orders/${encodeURIComponent(orderId)}` : null
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card className="h-64 animate-pulse bg-muted/40 p-5" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-xl font-bold">Order not found</h1>
        <Link href="/orders" className={buttonClasses({ className: "mt-4" })}>View my orders</Link>
      </div>
    );
  }

  const isDelivery = order.fulfillment === "DELIVERY";
  const paymentStatus = order.payments?.[0]?.status ?? "Unpaid / Pending";

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
          <CheckCircle2 className="h-9 w-9 text-emerald-600" />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
          Order placed!
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          Order <span className="font-semibold text-zinc-800">#{order.orderNumber}</span> placed with{" "}
          <span className="font-semibold text-zinc-800">{order.providerBusiness.businessName}</span>
        </p>
      </div>

      <Card className="mt-8 p-5">
        <div className="flex items-center gap-4">
          <FoodImage src={order.providerBusiness.coverImageUrl || ""} alt={order.providerBusiness.businessName} width={64} height={64} className="h-16 w-16 rounded-xl" />
          <div className="flex-1">
            <p className="font-semibold text-zinc-900">{order.providerBusiness.businessName}</p>
            <p className="text-sm text-zinc-500">{order.providerBusiness.slug}</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            {order.status}
          </span>
        </div>

        <div className="mt-4 space-y-2 rounded-xl bg-muted/50 p-4 text-sm">
          <div className="flex items-center gap-2 text-zinc-700">
            {isDelivery ? <Bike className="h-4 w-4 text-brand-500" /> : <Store className="h-4 w-4 text-brand-500" />}
            {isDelivery ? "Home delivery" : "Pickup"}{order.serviceTime ? ` · ${order.serviceTime}` : ""}
          </div>
          {isDelivery && order.addressSnapshot && (
            <div className="flex items-start gap-2 text-zinc-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
              <span>
                {order.addressSnapshot.line1}{order.addressSnapshot.line2 ? `, ${order.addressSnapshot.line2}` : ""},{" "}
                {order.addressSnapshot.city} {order.addressSnapshot.pincode}
              </span>
            </div>
          )}
          {!isDelivery && (
            <div className="flex items-center gap-2 text-zinc-700">
              <Store className="h-4 w-4 text-brand-500" /> Pickup from {order.providerBusiness.businessName}
            </div>
          )}
        </div>

        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold text-zinc-900">Your order</p>
          <div className="space-y-2">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 text-sm">
                <FoodImage src={item.imageUrl || ""} alt={item.name} width={40} height={40} className="h-10 w-10 rounded-lg" />
                <span className="flex-1 truncate text-zinc-700">
                  {item.name} <span className="text-zinc-400">× {item.quantity}</span>
                </span>
                <span className="font-medium text-zinc-900">{formatINR(Number(item.unitPrice) * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between text-zinc-600"><span>Item total</span><span>{formatINR(Number(order.subtotal))}</span></div>
            <div className="flex justify-between text-zinc-600"><span>{isDelivery ? "Delivery fee" : "Pickup"}</span><span>{Number(order.deliveryFee) === 0 ? "Free" : formatINR(Number(order.deliveryFee))}</span></div>
            <div className="flex justify-between text-zinc-600"><span>Taxes</span><span>{formatINR(Number(order.tax))}</span></div>
            <div className="flex justify-between text-base font-bold text-zinc-900"><span>Total due</span><span>{formatINR(Number(order.total))}</span></div>
          </div>
        </div>
      </Card>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Card className="flex items-center gap-3 p-4">
          <Package className="h-5 w-5 text-brand-500" />
          <div>
            <p className="text-sm font-semibold text-zinc-900">Estimated {isDelivery ? "delivery" : "ready"} time</p>
            <p className="text-xs text-zinc-500">
              {order.estimatedReadyAt ? formatDateTime(order.estimatedReadyAt) : "Pending confirmation"}
            </p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <CheckCircle2 className="h-5 w-5 text-amber-500" />
          <div>
            <p className="text-sm font-semibold text-zinc-900">Payment: {paymentStatus}</p>
            <p className="text-xs text-zinc-500">{order.placedAt ? `Placed ${formatDateTime(order.placedAt)}` : ""}</p>
          </div>
        </Card>
      </div>

      <div className="mt-8 flex justify-center gap-3">
        <Link href={`/orders/${order.orderNumber}`} className={buttonClasses({ variant: "outline" })}>View order</Link>
        <Link href="/explore" className={buttonClasses()}>Order more</Link>
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense>
      <SuccessInner />
    </Suspense>
  );
}
