"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bike, Check, MapPin, Navigation } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, StatusBadge } from "@/components/provider/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel, cn } from "@/lib/utils";

type ProviderOrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  fulfillmentType: string;
  scheduledDate: string | null;
  scheduledSlot: string | null;
  totalAmount: string | number;
  customer?: { name?: string | null; phone?: string | null } | null;
  address?: { line1?: string | null; city?: string | null; pincode?: string | null } | null;
  items: Array<{ id: string }>;
};

const stages = [
  { key: "ready", label: "Ready to dispatch", statuses: ["READY"] },
  { key: "out", label: "Out for delivery", statuses: ["OUT_FOR_DELIVERY"] },
  { key: "done", label: "Delivered", statuses: ["DELIVERED", "COMPLETED"] },
];

function badgeFor(status: string): string {
  const s = status.toUpperCase();
  if (s === "PLACED" || s === "PENDING") return "new";
  if (s === "CONFIRMED" || s === "ACCEPTED") return "accepted";
  if (s === "PREPARING") return "preparing";
  if (s === "READY") return "ready";
  if (s === "OUT_FOR_DELIVERY") return "out_for_delivery";
  if (s === "DELIVERED" || s === "COMPLETED") return "delivered";
  return "cancelled";
}

export default function DeliveryPage() {
  const { data: res, refetch } = useApiData<{ data: ProviderOrderRow[] }>("/api/provider/orders?page=1&pageSize=100");
  const { toast } = useToast();
  const [stage, setStage] = useState("ready");

  const deliveryOrders = useMemo(
    () =>
      (res?.data ?? []).filter(
        (o) =>
          o.fulfillmentType === "DELIVERY" &&
          !["REJECTED", "CANCELLED"].includes(o.status.toUpperCase())
      ),
    [res]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: deliveryOrders.length };
    for (const s of stages) {
      c[s.key] = deliveryOrders.filter((o) => s.statuses.includes(o.status.toUpperCase())).length;
    }
    return c;
  }, [deliveryOrders]);

  const filtered =
    stage === "all"
      ? deliveryOrders
      : deliveryOrders.filter((o) =>
          stages.find((s) => s.key === stage)?.statuses.includes(o.status.toUpperCase())
        );

  const act = async (id: string, status: string, label: string) => {
    try {
      await apiPatch(`/api/provider/orders/${id}/status`, { status });
      refetch();
      toast(label, "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader title="Delivery management" subtitle="Dispatch and track delivery orders" />

      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        {[{ key: "all", label: "All deliveries" }, ...stages].map((s) => (
          <button key={s.key} onClick={() => setStage(s.key)} className={cn("text-left", stage === s.key && "rounded-xl ring-2 ring-brand-400")}>
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500">{s.label}</p>
              <p className="mt-1 text-2xl font-bold text-zinc-900">{counts[s.key] ?? 0}</p>
            </Card>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bike className="h-10 w-10" />}
          title="No delivery orders"
          description="Delivery orders will appear here when customers choose home delivery."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const st = order.status.toUpperCase();
            const addr = [order.address?.line1, order.address?.city, order.address?.pincode]
              .filter(Boolean)
              .join(", ");
            return (
              <Card key={order.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/provider/orders/${order.id}`} className="font-semibold text-zinc-900 hover:text-brand-600">
                        {order.orderNumber}
                      </Link>
                      <StatusBadge status={badgeFor(st)} />
                      {order.scheduledSlot && <Badge className="bg-blue-50 text-blue-700">{order.scheduledSlot}</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-zinc-500">
                      {order.customer?.name ?? "Customer"} {order.customer?.phone ? `· ${order.customer.phone}` : ""} · {order.items.length} item{order.items.length > 1 ? "s" : ""} · {formatINR(Number(order.totalAmount ?? 0))}
                    </p>
                    {addr && (
                      <p className="mt-0.5 flex items-start gap-1.5 text-sm text-zinc-500">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="line-clamp-1">{addr}</span>
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {order.scheduledDate ? formatDayLabel(order.scheduledDate.slice(0, 10)) : "Flexible"} {order.scheduledSlot ? `· ${order.scheduledSlot}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {st === "READY" && (
                      <Button size="sm" onClick={() => act(order.id, "OUT_FOR_DELIVERY", "Out for delivery")}>
                        <Navigation className="h-3.5 w-3.5" /> Dispatch
                      </Button>
                    )}
                    {st === "OUT_FOR_DELIVERY" && (
                      <Button size="sm" onClick={() => act(order.id, "DELIVERED", "Marked as delivered")}>
                        <Check className="h-3.5 w-3.5" /> Mark delivered
                      </Button>
                    )}
                    {(st === "DELIVERED" || st === "COMPLETED") && (
                      <span className="text-sm font-medium text-emerald-600">✓ Delivered</span>
                    )}
                    <Link href={`/provider/orders/${order.id}`} className="text-sm font-medium text-brand-600 hover:underline">
                      Details
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
