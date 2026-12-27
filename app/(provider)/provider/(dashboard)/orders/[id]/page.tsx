"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Bike, Check, MapPin, Phone, Store, X } from "lucide-react";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useApiData } from "@/lib/api/hooks";
import { useToast } from "@/lib/store";
import { PageHeader, StatusBadge } from "@/components/provider/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel, cn } from "@/lib/utils";

type ApiProviderOrderDetail = {
  id: string;
  orderNumber: string;
  status: string;
  fulfillment: "DELIVERY" | "PICKUP";
  serviceDate: string;
  serviceTime: string | null;
  subtotal: string | number;
  deliveryFee: string | number;
  tax: string | number;
  total: string | number;
  placedAt: string;
  specialInstructions: string | null;
  customer: { name: string; phone: string | null };
  addressSnapshot: { line1?: string; line2?: string | null; city?: string; pincode?: string } | null;
  items: Array<{ id: string; name: string; imageUrl: string | null; unitPrice: string | number; quantity: number; notes: string | null }>;
};

const timeline = [
  { status: "PLACED", label: "Order placed" },
  { status: "CONFIRMED", label: "Accepted" },
  { status: "PREPARING", label: "Preparing" },
  { status: "READY", label: "Ready" },
  { status: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { status: "DELIVERED", label: "Delivered" },
];

export default function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { data: order, loading, error, refetch } = useApiData<ApiProviderOrderDetail>(
    id ? `/api/provider/orders/${encodeURIComponent(id)}` : null
  );

  if (loading) return <Card className="h-64 animate-pulse bg-muted/40 p-5" />;
  if (error || !order) {
    return (
      <EmptyState
        title="Order not found"
        description={error?.message ?? "This order may have been removed."}
        action={<Link href="/provider/orders" className={buttonClasses({ size: "sm" })}>Back to orders</Link>}
      />
    );
  }

  const act = async (status: string, label: string) => {
    let note: string | undefined;
    if (status === "CANCELLED") {
      const entered = window.prompt("Reason for rejecting this order:");
      if (!entered?.trim()) return;
      note = entered.trim();
    }
    try {
      await apiPatch(`/api/provider/orders/${encodeURIComponent(order.orderNumber)}/status`, { status, note });
      toast(label, "success");
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Failed to update order"), "error");
    }
  };

  const statusIdx = order.status === "CANCELLED" || order.status === "REFUNDED"
    ? -1
    : timeline.findIndex((t) => t.status === order.status);
  const addressText = order.addressSnapshot
    ? `${order.addressSnapshot.line1 ?? ""}${order.addressSnapshot.line2 ? `, ${order.addressSnapshot.line2}` : ""}, ${order.addressSnapshot.city ?? ""} ${order.addressSnapshot.pincode ?? ""}`
    : "";

  return (
    <div>
      <Link href="/provider/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-800">
        <ArrowLeft className="h-4 w-4" /> Back to orders
      </Link>

      <PageHeader
        title={order.orderNumber}
        subtitle={`Placed ${new Date(order.placedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`}
        actions={<StatusBadge status={order.status.toLowerCase()} className="px-3 py-1 text-sm" />}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Items</h2>
            <div className="space-y-3">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3">
                  <FoodImage src={item.imageUrl || ""} alt={item.name} width={48} height={48} className="h-12 w-12 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-zinc-800">{item.name}</p>
                    {item.notes && <p className="text-xs text-zinc-400">Note: {item.notes}</p>}
                  </div>
                  <span className="text-sm text-zinc-500">×{item.quantity}</span>
                  <span className="w-20 text-right font-medium text-zinc-800">{formatINR(Number(item.unitPrice) * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
              <div className="flex justify-between text-zinc-500"><span>Subtotal</span><span>{formatINR(Number(order.subtotal))}</span></div>
              <div className="flex justify-between text-zinc-500"><span>Delivery fee</span><span>{Number(order.deliveryFee) === 0 ? "Free" : formatINR(Number(order.deliveryFee))}</span></div>
              <div className="flex justify-between text-zinc-500"><span>Tax (GST)</span><span>{formatINR(Number(order.tax))}</span></div>
              <div className="flex justify-between text-base font-bold text-zinc-900"><span>Total</span><span>{formatINR(Number(order.total))}</span></div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Timeline</h2>
            {order.status === "CANCELLED" || order.status === "REFUNDED" ? (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                This order was {order.status.toLowerCase()}. No further action needed.
              </p>
            ) : (
              <div className="space-y-0">
                {timeline.map((step, i) => {
                  const done = i <= statusIdx;
                  const isPickupSkipped = step.status === "OUT_FOR_DELIVERY" && order.fulfillment === "PICKUP";
                  return (
                    <div key={step.status} className={cn("flex gap-3", isPickupSkipped && "opacity-40")}>
                      <div className="flex flex-col items-center">
                        <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold", done ? "bg-brand-500 text-white" : "bg-zinc-200 text-zinc-500")}>
                          {done ? "✓" : i + 1}
                        </span>
                        {i < timeline.length - 1 && <span className={cn("w-px flex-1", done && i < statusIdx ? "bg-brand-400" : "bg-border")} />}
                      </div>
                      <div className="pb-4">
                        <p className={cn("text-sm font-medium", done ? "text-zinc-900" : "text-zinc-400")}>{step.label}</p>
                        {isPickupSkipped && <p className="text-xs text-zinc-400">(skipped — pickup order)</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Customer</h2>
            <div className="space-y-2 text-sm">
              <p className="font-medium text-zinc-800">{order.customer.name}</p>
              {order.customer.phone && <p className="flex items-center gap-2 text-zinc-500"><Phone className="h-3.5 w-3.5" /> {order.customer.phone}</p>}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-zinc-900">
              {order.fulfillment === "DELIVERY" ? <Bike className="h-4 w-4" /> : <Store className="h-4 w-4" />}
              {order.fulfillment === "DELIVERY" ? "Delivery" : "Pickup"}
            </h2>
            <div className="space-y-2 text-sm">
              {order.fulfillment === "DELIVERY" ? (
                <p className="flex items-start gap-2 text-zinc-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" /> {addressText}</p>
              ) : (
                <p className="text-zinc-600">Customer collects from your kitchen at the scheduled time.</p>
              )}
              <div className="space-y-1 border-t border-border pt-3">
                <div className="flex justify-between"><span className="text-zinc-500">Date</span><span className="font-medium text-zinc-800">{formatDayLabel(order.serviceDate.slice(0, 10))}</span></div>
                {order.serviceTime && <div className="flex justify-between"><span className="text-zinc-500">Time</span><span className="font-medium text-zinc-800">{order.serviceTime}</span></div>}
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Payment</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-zinc-500">Status</span><span className="font-medium text-amber-700">Unpaid / Pending</span></div>
              <div className="flex justify-between"><span className="text-zinc-500">Amount</span><span className="font-medium text-zinc-800">{formatINR(Number(order.total))}</span></div>
            </div>
          </Card>

          {order.specialInstructions && (
            <Card className="border-amber-200 bg-amber-50/50 p-5">
              <h2 className="mb-2 font-semibold text-amber-800">Special instructions</h2>
              <p className="text-sm text-amber-700">{order.specialInstructions}</p>
            </Card>
          )}

          {!["DELIVERED", "CANCELLED", "REFUNDED"].includes(order.status) && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold text-zinc-900">Actions</h2>
              <div className="space-y-2">
                {order.status === "PLACED" && (
                  <>
                    <Button className="w-full" onClick={() => act("CONFIRMED", "Order accepted")}><Check className="h-4 w-4" /> Accept order</Button>
                    <Button variant="outline" className="w-full border-red-200 text-red-600 hover:bg-red-50" onClick={() => act("CANCELLED", "Order rejected")}><X className="h-4 w-4" /> Reject order</Button>
                  </>
                )}
                {order.status === "CONFIRMED" && (
                  <Button className="w-full" onClick={() => act("PREPARING", "Order is being prepared")}><Check className="h-4 w-4" /> Start preparing</Button>
                )}
                {order.status === "PREPARING" && (
                  <Button className="w-full" onClick={() => act("READY", "Order marked ready")}><Check className="h-4 w-4" /> Mark as ready</Button>
                )}
                {order.status === "READY" && order.fulfillment === "PICKUP" && (
                  <Button className="w-full" onClick={() => act("DELIVERED", "Marked as picked up")}><Check className="h-4 w-4" /> Mark as picked up</Button>
                )}
                {order.status === "READY" && order.fulfillment === "DELIVERY" && (
                  <Button className="w-full" onClick={() => act("OUT_FOR_DELIVERY", "Out for delivery")}><Bike className="h-4 w-4" /> Mark out for delivery</Button>
                )}
                {order.status === "OUT_FOR_DELIVERY" && (
                  <Button className="w-full" onClick={() => act("DELIVERED", "Order delivered")}><Check className="h-4 w-4" /> Mark as delivered</Button>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
