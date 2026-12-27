"use client";

import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import type { PaginatedResponse } from "@/lib/api/types";
import { formatDate, formatINR } from "@/lib/utils";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { FoodImage } from "@/components/shared/food-image";
import { cn } from "@/lib/utils";

type ApiCustomerOrder = {
  id: string;
  orderNumber: string;
  status: string;
  fulfillment: "DELIVERY" | "PICKUP";
  serviceDate: string;
  serviceTime: string | null;
  total: string | number;
  providerBusiness: { id: string; slug: string; businessName: string; coverImageUrl?: string | null };
  _count: { items: number };
};

const statusStyles: Record<string, string> = {
  PLACED: "bg-blue-50 text-blue-700",
  CONFIRMED: "bg-blue-50 text-blue-700",
  PREPARING: "bg-amber-50 text-amber-700",
  READY: "bg-emerald-50 text-emerald-700",
  OUT_FOR_DELIVERY: "bg-brand-50 text-brand-700",
  DELIVERED: "bg-zinc-100 text-zinc-600",
  CANCELLED: "bg-red-50 text-red-600",
  REFUNDED: "bg-zinc-100 text-zinc-600",
};

const statusLabel: Record<string, string> = {
  PLACED: "Placed",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY: "Ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

function OrderRow({ order }: { order: ApiCustomerOrder }) {
  return (
    <Link href={`/orders/${order.orderNumber}`}>
      <Card className="flex items-center gap-4 p-4 transition-shadow hover:shadow-md">
        <FoodImage
          src={order.providerBusiness.coverImageUrl || ""}
          alt={order.providerBusiness.businessName}
          width={64}
          height={64}
          className="h-16 w-16 shrink-0 rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-zinc-900">{order.providerBusiness.businessName}</h3>
            <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", statusStyles[order.status] ?? "bg-zinc-100 text-zinc-600")}>
              {statusLabel[order.status] ?? order.status}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            #{order.orderNumber} · {order._count.items} item{order._count.items === 1 ? "" : "s"} ·{" "}
            {order.fulfillment === "DELIVERY" ? "Delivery" : "Pickup"} · {order.serviceTime || formatDate(order.serviceDate)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-sm font-bold text-zinc-900">{formatINR(Number(order.total))}</span>
          <ChevronRight className="h-4 w-4 text-zinc-300" />
        </div>
      </Card>
    </Link>
  );
}

export default function OrdersPage() {
  const { data, loading, error } = useApiData<PaginatedResponse<ApiCustomerOrder>>(
    "/api/customer/orders",
    { page: 1, pageSize: 50 }
  );
  const orders = data?.data ?? [];
  const active = orders.filter((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED" && o.status !== "REFUNDED");
  const past = orders.filter((o) => o.status === "DELIVERED" || o.status === "CANCELLED" || o.status === "REFUNDED");

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">My orders</h1>
        <div className="mt-6 space-y-3">
          {[1, 2, 3].map((i) => <Card key={i} className="h-24 animate-pulse bg-muted/40 p-4" />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={<Package className="h-14 w-14" />}
          title="Could not load orders"
          description={error.message}
        />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={<Package className="h-14 w-14" />}
          title="No orders yet"
          description="Your tiffin orders will appear here once you place one."
          action={<Link href="/explore" className={buttonClasses()}>Explore providers</Link>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">My orders</h1>

      {active.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Active</h2>
          <div className="space-y-3">
            {active.map((o) => <OrderRow key={o.id} order={o} />)}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Past orders</h2>
          <div className="space-y-3">
            {past.map((o) => <OrderRow key={o.id} order={o} />)}
          </div>
        </section>
      )}
    </div>
  );
}
