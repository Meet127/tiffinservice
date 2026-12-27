"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, PackageCheck, Store } from "lucide-react";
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
  specialInstructions?: string | null;
  totalAmount: string | number;
  customer?: { name?: string | null } | null;
  items: Array<{ id: string }>;
};

const stages = [
  { key: "awaiting", label: "Awaiting prep", statuses: ["PLACED", "PENDING", "CONFIRMED", "ACCEPTED", "PREPARING"] },
  { key: "ready", label: "Ready for pickup", statuses: ["READY"] },
  { key: "picked", label: "Picked up", statuses: ["DELIVERED", "COMPLETED"] },
];

function badgeFor(status: string): string {
  const s = status.toUpperCase();
  if (s === "PLACED" || s === "PENDING") return "new";
  if (s === "CONFIRMED" || s === "ACCEPTED") return "accepted";
  if (s === "PREPARING") return "preparing";
  if (s === "READY") return "ready";
  if (s === "DELIVERED" || s === "COMPLETED") return "delivered";
  return "cancelled";
}

export default function PickupPage() {
  const { data: res, refetch } = useApiData<{ data: ProviderOrderRow[] }>("/api/provider/orders?page=1&pageSize=100");
  const { toast } = useToast();
  const [stage, setStage] = useState("awaiting");

  const pickupOrders = useMemo(
    () =>
      (res?.data ?? []).filter(
        (o) =>
          o.fulfillmentType === "PICKUP" &&
          !["REJECTED", "CANCELLED"].includes(o.status.toUpperCase())
      ),
    [res]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: pickupOrders.length };
    for (const s of stages) {
      c[s.key] = pickupOrders.filter((o) => s.statuses.includes(o.status.toUpperCase())).length;
    }
    return c;
  }, [pickupOrders]);

  const filtered =
    stage === "all"
      ? pickupOrders
      : pickupOrders.filter((o) =>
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
      <PageHeader
        title="Pickup management"
        subtitle="Orders customers will collect from your kitchen"
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        {[{ key: "all", label: "All pickups" }, ...stages].map((s) => (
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
          icon={<Store className="h-10 w-10" />}
          title="No pickup orders"
          description="Pickup orders will appear here when customers choose to collect their meals."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((order) => {
            const st = order.status.toUpperCase();
            return (
              <Card key={order.id} className="flex flex-col p-5">
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <Link href={`/provider/orders/${order.id}`} className="font-semibold text-zinc-900 hover:text-brand-600">
                      {order.orderNumber}
                    </Link>
                    <p className="text-sm text-zinc-500">{order.customer?.name ?? "Customer"}</p>
                  </div>
                  <StatusBadge status={badgeFor(st)} />
                </div>
                <div className="mb-3 space-y-1 text-sm text-zinc-600">
                  <p>{order.items.length} item{order.items.length > 1 ? "s" : ""} · {formatINR(Number(order.totalAmount ?? 0))}</p>
                  <p className="flex items-center gap-1.5">
                    <PackageCheck className="h-3.5 w-3.5 text-zinc-400" />
                    {order.scheduledDate ? formatDayLabel(order.scheduledDate.slice(0, 10)) : "Flexible"} {order.scheduledSlot ? `at ${order.scheduledSlot}` : ""}
                  </p>
                  {order.scheduledSlot && <Badge className="bg-violet-50 text-violet-700">{order.scheduledSlot}</Badge>}
                </div>
                {order.specialInstructions && (
                  <p className="mb-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-700">“{order.specialInstructions}”</p>
                )}
                <div className="mt-auto flex gap-2">
                  {(st === "PLACED" || st === "PENDING") && (
                    <Button size="sm" className="flex-1" onClick={() => act(order.id, "CONFIRMED", "Pickup order accepted")}>
                      <Check className="h-3.5 w-3.5" /> Accept
                    </Button>
                  )}
                  {(st === "CONFIRMED" || st === "ACCEPTED") && (
                    <Button size="sm" className="flex-1" onClick={() => act(order.id, "PREPARING", "Started preparing")}>
                      <Check className="h-3.5 w-3.5" /> Start prep
                    </Button>
                  )}
                  {st === "PREPARING" && (
                    <Button size="sm" className="flex-1" onClick={() => act(order.id, "READY", "Marked ready for pickup")}>
                      <Check className="h-3.5 w-3.5" /> Mark ready
                    </Button>
                  )}
                  {st === "READY" && (
                    <Button size="sm" className="flex-1" onClick={() => act(order.id, "COMPLETED", "Marked as picked up")}>
                      <Check className="h-3.5 w-3.5" /> Picked up
                    </Button>
                  )}
                  {["DELIVERED", "COMPLETED", "REJECTED", "CANCELLED"].includes(st) && (
                    <Link href={`/provider/orders/${order.id}`} className="flex-1 text-center text-sm font-medium text-brand-600 hover:underline">
                      View details
                    </Link>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
