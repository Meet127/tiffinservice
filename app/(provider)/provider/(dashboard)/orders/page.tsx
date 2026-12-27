"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Search, X } from "lucide-react";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useApiData } from "@/lib/api/hooks";
import type { PaginatedResponse } from "@/lib/api/types";
import { useToast } from "@/lib/store";
import { PageHeader, StatusBadge } from "@/components/provider/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel, cn } from "@/lib/utils";

type ApiProviderOrder = {
  id: string;
  orderNumber: string;
  status: string;
  fulfillment: "DELIVERY" | "PICKUP";
  serviceDate: string;
  serviceTime: string | null;
  total: string | number;
  customer: { name: string; phone: string | null };
  _count: { items: number };
};

const tabs = [
  { key: "ALL", label: "All" },
  { key: "PLACED", label: "New" },
  { key: "CONFIRMED", label: "Accepted" },
  { key: "PREPARING", label: "Preparing" },
  { key: "READY", label: "Ready" },
  { key: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { key: "DELIVERED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
] as const;

export default function OrdersPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("ALL");
  const [search, setSearch] = useState("");
  const [fulfillment, setFulfillment] = useState("ALL");

  const { data, loading, error, refetch } = useApiData<PaginatedResponse<ApiProviderOrder>>(
    "/api/provider/orders",
    {
      page: 1,
      pageSize: 50,
      status: tab !== "ALL" ? tab : undefined,
      fulfillment: fulfillment !== "ALL" ? fulfillment : undefined,
      q: search.trim() || undefined,
    }
  );
  const orders = data?.data ?? [];

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: orders.length };
    for (const o of orders) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [orders]);

  const quickAction = async (orderNumber: string, status: string, label: string) => {
    let note: string | undefined;
    if (status === "CANCELLED") {
      const entered = window.prompt("Reason for rejecting this order:");
      if (!entered?.trim()) return;
      note = entered.trim();
    }
    try {
      await apiPatch(`/api/provider/orders/${encodeURIComponent(orderNumber)}/status`, { status, note });
      toast(`Order ${label.toLowerCase()}`, "success");
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Failed to update order"), "error");
    }
  };

  return (
    <div>
      <PageHeader title="Orders" subtitle="Manage incoming and historical orders" />

      <Card className="mb-4 p-3">
        <div className="flex gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                tab === t.key ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-muted"
              )}
            >
              {t.label}
              <span className={cn("rounded-full px-1.5 text-[10px]", tab === t.key ? "bg-white/20" : "bg-muted")}>
                {counts[t.key] ?? 0}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search order #, customer or food..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={fulfillment} onChange={(e) => setFulfillment(e.target.value)} className="sm:w-44">
          <option value="ALL">All types</option>
          <option value="DELIVERY">Delivery</option>
          <option value="PICKUP">Pickup</option>
        </Select>
      </Card>

      {loading ? (
        <Card className="h-40 animate-pulse bg-muted/40" />
      ) : error ? (
        <EmptyState title="Could not load orders" description={error.message} />
      ) : orders.length === 0 ? (
        <EmptyState title="No orders" description="Orders matching your filters will appear here." />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Card key={order.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
                <Link href={`/provider/orders/${order.orderNumber}`} className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-zinc-900">{order.orderNumber}</span>
                    <StatusBadge status={order.status.toLowerCase()} />
                    <Badge className={cn("text-[10px] capitalize", order.fulfillment === "DELIVERY" ? "bg-blue-50 text-blue-700" : "bg-violet-50 text-violet-700")}>
                      {order.fulfillment.toLowerCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-zinc-500">
                    {order.customer.name} · {order._count.items} item{order._count.items === 1 ? "" : "s"} · {formatINR(Number(order.total))}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {formatDayLabel(order.serviceDate.slice(0, 10))}{order.serviceTime ? ` · ${order.serviceTime}` : ""}
                  </p>
                </Link>
                <div className="flex items-center gap-2">
                  {order.status === "PLACED" && (
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={() => quickAction(order.orderNumber, "CONFIRMED", "accepted")}>
                        <Check className="h-3.5 w-3.5" /> Accept
                      </Button>
                      <Button size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => quickAction(order.orderNumber, "CANCELLED", "rejected")}>
                        <X className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  )}
                  <Link href={`/provider/orders/${order.orderNumber}`} className="text-sm font-medium text-brand-600 hover:underline">
                    Details →
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
