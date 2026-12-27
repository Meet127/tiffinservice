"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Bike, Check, Clock, MapPin, Phone, Store, UtensilsCrossed } from "lucide-react";
import { apiPost, getErrorMessage } from "@/lib/api/client";
import { useApiData } from "@/lib/api/hooks";
import { useToast } from "@/lib/store";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button, buttonClasses } from "@/components/ui/button";
import { FoodImage } from "@/components/shared/food-image";
import { cn } from "@/lib/utils";

type ApiOrderDetail = {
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
  cancellationReason: string | null;
  estimatedReadyAt: string | null;
  placedAt: string;
  providerBusiness: { id: string; slug: string; businessName: string; phone: string | null; city: string | null; addressLine1: string | null; coverImageUrl?: string | null };
  addressSnapshot: { line1?: string; line2?: string | null; city?: string; pincode?: string } | null;
  items: Array<{ id: string; name: string; unitPrice: string | number; quantity: number; imageUrl: string | null }>;
  payments: Array<{ status: string; method: string }>;
};

const flow = ["PLACED", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"];
const cancellable = new Set(["PLACED", "CONFIRMED", "PREPARING"]);

const statusLabel: Record<string, string> = {
  PLACED: "Order placed",
  CONFIRMED: "Order confirmed",
  PREPARING: "Being prepared",
  READY: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

export default function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const [cancelling, setCancelling] = useState(false);
  const { data: order, loading, error, refetch } = useApiData<ApiOrderDetail>(
    id ? `/api/customer/orders/${encodeURIComponent(id)}` : null
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Card className="h-64 animate-pulse bg-muted/40 p-5" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-zinc-900">Order not found</h1>
        <p className="mt-2 text-sm text-zinc-500">{error?.message ?? "This order may have been removed."}</p>
        <Link href="/orders" className={buttonClasses({ className: "mt-4" })}>Back to orders</Link>
      </div>
    );
  }

  const isDelivery = order.fulfillment === "DELIVERY";
  const currentIdx = flow.indexOf(order.status);
  const isCancelled = order.status === "CANCELLED" || order.status === "REFUNDED";
  const paymentLabel = order.payments?.[0]?.status ?? "Unpaid / Pending";

  const cancelOrder = async () => {
    const reason = window.prompt("Reason for cancelling this order:");
    if (!reason?.trim()) return;
    setCancelling(true);
    try {
      await apiPost(`/api/customer/orders/${encodeURIComponent(order.orderNumber)}/cancel`, { reason: reason.trim() });
      toast("Order cancelled", "info");
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Could not cancel order"), "error");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/orders" className="text-sm text-zinc-500 hover:text-brand-600">← My orders</Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">
            Order #{order.orderNumber}
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500">
            Placed {formatDateTime(order.placedAt)} · {paymentLabel}
          </p>
        </div>
        {cancellable.has(order.status) && (
          <Button variant="outline" size="sm" disabled={cancelling} onClick={cancelOrder}>
            {cancelling ? "Cancelling..." : "Cancel order"}
          </Button>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Timeline */}
          {!isCancelled ? (
            <Card className="p-5">
              <h2 className="font-semibold text-zinc-900">Order status</h2>
              <div className="mt-4">
                {flow.map((s, i) => {
                  const done = currentIdx >= 0 && i <= currentIdx;
                  const isCurrent = i === currentIdx;
                  return (
                    <div key={s} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span
                          className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-full border-2",
                            done ? "border-brand-500 bg-brand-500 text-white" : "border-zinc-200 bg-white text-zinc-300"
                          )}
                        >
                          {done ? <Check className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                        </span>
                        {i < flow.length - 1 && (
                          <span className={cn("h-8 w-0.5", i < currentIdx ? "bg-brand-400" : "bg-zinc-200")} />
                        )}
                      </div>
                      <div className={cn("pb-5", i === flow.length - 1 && "pb-0")}>
                        <p className={cn("text-sm font-medium", isCurrent ? "text-brand-600" : done ? "text-zinc-900" : "text-zinc-400")}>
                          {statusLabel[s]}
                        </p>
                        {isCurrent && order.estimatedReadyAt && (
                          <p className="text-xs text-zinc-500">Expected {formatDateTime(order.estimatedReadyAt)}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : (
            <Card className="border-red-200 bg-red-50 p-5">
              <p className="font-semibold text-red-700">This order was {order.status.toLowerCase()}.</p>
              {order.cancellationReason && <p className="mt-1 text-sm text-red-600">{order.cancellationReason}</p>}
            </Card>
          )}

          {/* Items */}
          <Card className="p-5">
            <h2 className="font-semibold text-zinc-900">Items ordered</h2>
            <div className="mt-3 divide-y divide-border">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 py-3">
                  <FoodImage src={item.imageUrl || ""} alt={item.name} width={48} height={48} className="h-12 w-12 rounded-lg" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-zinc-900">{item.name}</p>
                    <p className="text-xs text-zinc-500">Qty {item.quantity} · {formatINR(Number(item.unitPrice))} each</p>
                  </div>
                  <span className="text-sm font-semibold text-zinc-900">{formatINR(Number(item.unitPrice) * item.quantity)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="font-semibold text-zinc-900">Provider</h2>
            <div className="mt-3 flex items-center gap-3">
              <FoodImage src={order.providerBusiness.coverImageUrl || ""} alt={order.providerBusiness.businessName} width={56} height={56} className="h-14 w-14 rounded-xl" />
              <div>
                <Link href={`/providers/${order.providerBusiness.slug}`} className="text-sm font-semibold text-zinc-900 hover:text-brand-600">
                  {order.providerBusiness.businessName}
                </Link>
                {order.providerBusiness.phone && <p className="text-xs text-zinc-500">{order.providerBusiness.phone}</p>}
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold text-zinc-900">{isDelivery ? "Delivery" : "Pickup"} details</h2>
            <div className="mt-3 space-y-2 text-sm text-zinc-600">
              <p className="flex items-center gap-2">
                {isDelivery ? <Bike className="h-4 w-4 text-brand-500" /> : <Store className="h-4 w-4 text-brand-500" />}
                {formatDate(order.serviceDate)}{order.serviceTime ? ` at ${order.serviceTime}` : ""}
              </p>
              {isDelivery && order.addressSnapshot ? (
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                  <span>
                    {order.addressSnapshot.line1}{order.addressSnapshot.line2 ? `, ${order.addressSnapshot.line2}` : ""},
                    {" "}{order.addressSnapshot.city} {order.addressSnapshot.pincode}
                  </span>
                </p>
              ) : (
                <p className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-brand-500" />
                  {order.providerBusiness.businessName}{order.providerBusiness.city ? `, ${order.providerBusiness.city}` : ""}
                </p>
              )}
              {order.providerBusiness.phone && (
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-brand-500" /> {order.providerBusiness.phone}
                </p>
              )}
              {order.estimatedReadyAt && (
                <p className="flex items-center gap-2">
                  <UtensilsCrossed className="h-4 w-4 text-brand-500" />
                  Est. {isDelivery ? "delivery" : "ready"}: {formatDateTime(order.estimatedReadyAt)}
                </p>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold text-zinc-900">Payment</h2>
            <div className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-zinc-600"><span>Items</span><span>{formatINR(Number(order.subtotal))}</span></div>
              <div className="flex justify-between text-zinc-600"><span>Delivery/Pickup</span><span>{Number(order.deliveryFee) === 0 ? "Free" : formatINR(Number(order.deliveryFee))}</span></div>
              <div className="flex justify-between text-zinc-600"><span>Taxes</span><span>{formatINR(Number(order.tax))}</span></div>
              {Number(order.discountAmount) > 0 && (
                <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-{formatINR(Number(order.discountAmount))}</span></div>
              )}
              <div className="flex justify-between border-t border-border pt-2 font-bold text-zinc-900"><span>Total</span><span>{formatINR(Number(order.total))}</span></div>
              <p className="pt-1 text-xs text-amber-700">Status: {paymentLabel}</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
