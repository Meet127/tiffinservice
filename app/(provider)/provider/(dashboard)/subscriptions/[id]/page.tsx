"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Phone } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { PageHeader, StatusBadge } from "@/components/provider/shared";
import { Avatar } from "@/components/shared/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel } from "@/lib/utils";

type ApiProviderSubDetail = {
  id: string;
  status: string;
  planName: string;
  fulfillment: "DELIVERY" | "PICKUP";
  startDate: string;
  endDate: string | null;
  planMealsPerDay: number;
  planDaysPerWeek: number;
  pricePerMeal: string | number;
  totalAmount: string | number;
  nextServiceDate: string | null;
  skippedMeals: number;
  pausedDays: number;
  customer: { name: string; phone: string | null };
  meals: Array<{ id: string; serviceDate: string; mealType: string; scheduleStatus: string; fulfillmentStatus: string }>;
  orders: Array<{ id: string; orderNumber: string; status: string; serviceDate: string }>;
};

export default function SubscriptionDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: sub, loading, error } = useApiData<ApiProviderSubDetail>(
    id ? `/api/provider/subscriptions/${encodeURIComponent(id)}` : null
  );

  if (loading) return <Card className="h-64 animate-pulse bg-muted/40 p-5" />;
  if (error || !sub) {
    return (
      <EmptyState
        title="Subscription not found"
        description={error?.message ?? "This subscription may have been removed."}
        action={<Link href="/provider/subscriptions" className={buttonClasses({ size: "sm" })}>Back to subscriptions</Link>}
      />
    );
  }

  return (
    <div>
      <Link href="/provider/subscriptions" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-800">
        <ArrowLeft className="h-4 w-4" /> Back to subscriptions
      </Link>

      <PageHeader
        title={`${sub.customer.name} — ${sub.planName}`}
        subtitle={`Subscription ${sub.id}`}
        actions={<StatusBadge status={sub.status.toLowerCase()} className="px-3 py-1 text-sm" />}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Plan & schedule</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-zinc-500">Plan</p>
                <p className="font-semibold text-zinc-900">{sub.planName}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-zinc-500">Duration</p>
                <p className="font-semibold text-zinc-900">{formatDayLabel(sub.startDate.slice(0, 10))} → {sub.endDate ? formatDayLabel(sub.endDate.slice(0, 10)) : "Pending"}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-zinc-500">Meals</p>
                <p className="font-semibold text-zinc-900">{sub.planMealsPerDay}/day · {sub.planDaysPerWeek} days/week</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-zinc-500">Fulfillment</p>
                <p className="font-semibold capitalize text-zinc-900">{sub.fulfillment.toLowerCase()}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge className="bg-brand-50 text-brand-700">{formatINR(Number(sub.pricePerMeal))}/meal</Badge>
              <Badge className="bg-emerald-50 text-emerald-700">{formatINR(Number(sub.totalAmount))} total</Badge>
              {sub.nextServiceDate && <Badge className="bg-muted text-zinc-600">Next delivery: {formatDayLabel(sub.nextServiceDate.slice(0, 10))}</Badge>}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-zinc-900">
              <CalendarDays className="h-4 w-4" /> Scheduled meals ({sub.meals.length})
            </h2>
            {sub.meals.length === 0 ? (
              <p className="text-sm text-zinc-400">No meals scheduled yet.</p>
            ) : (
              <div className="space-y-2">
                {sub.meals.slice(0, 20).map((m) => (
                  <div key={m.id} className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0">
                    <span>{formatDayLabel(m.serviceDate.slice(0, 10))} · {m.mealType}</span>
                    <Badge className="bg-muted text-zinc-600">{m.scheduleStatus} / {m.fulfillmentStatus}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Linked fulfillment orders ({sub.orders.length})</h2>
            {sub.orders.length === 0 ? (
              <p className="text-sm text-zinc-400">No fulfillment orders generated yet.</p>
            ) : (
              <div className="space-y-2">
                {sub.orders.map((o) => (
                  <Link key={o.id} href={`/provider/orders/${o.orderNumber}`} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm hover:bg-muted/40">
                    <span className="font-medium text-zinc-900">#{o.orderNumber} · {formatDayLabel(o.serviceDate.slice(0, 10))}</span>
                    <StatusBadge status={o.status.toLowerCase()} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar name={sub.customer.name} size="lg" />
              <div>
                <p className="font-semibold text-zinc-900">{sub.customer.name}</p>
                {sub.customer.phone && <p className="flex items-center gap-1 text-xs text-zinc-500"><Phone className="h-3 w-3" /> {sub.customer.phone}</p>}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
