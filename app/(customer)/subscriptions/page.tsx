"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, Pause, Play, Repeat, SkipForward, XCircle } from "lucide-react";
import { apiPost, getErrorMessage } from "@/lib/api/client";
import { useApiData } from "@/lib/api/hooks";
import type { PaginatedResponse } from "@/lib/api/types";
import { useToast } from "@/lib/store";
import { formatDate, formatINR } from "@/lib/utils";
import { EmptyState } from "@/components/shared/empty-state";
import { FoodImage } from "@/components/shared/food-image";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type ApiSubscription = {
  id: string;
  status: "PENDING" | "ACTIVE" | "PAUSED" | "EXPIRED" | "CANCELLED";
  startDate: string;
  endDate: string | null;
  nextServiceDate: string | null;
  planName: string;
  planMealsPerDay: number;
  planDaysPerWeek: number;
  pricePerMeal: string | number;
  totalAmount: string | number;
  providerBusiness: { id: string; slug: string; businessName: string; coverImageUrl?: string | null };
};

const statusStyles: Record<ApiSubscription["status"], string> = {
  PENDING: "bg-sky-50 text-sky-700",
  ACTIVE: "bg-emerald-50 text-emerald-700",
  PAUSED: "bg-amber-50 text-amber-700",
  EXPIRED: "bg-zinc-100 text-zinc-500",
  CANCELLED: "bg-red-50 text-red-600",
};

function SubscriptionCard({ sub, onChanged }: { sub: ApiSubscription; onChanged: () => void }) {
  const { toast } = useToast();
  const [showSkip, setShowSkip] = useState(false);

  const pause = async () => {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    try {
      await apiPost(`/api/customer/subscriptions/${sub.id}/pause`, { startDate: tomorrow, endDate: tomorrow, reason: "Customer paused" });
      toast("Subscription paused");
      onChanged();
    } catch (err) {
      toast(getErrorMessage(err, "Could not pause subscription"), "error");
    }
  };

  const resume = async () => {
    try {
      await apiPost(`/api/customer/subscriptions/${sub.id}/resume`);
      toast("Subscription resumed");
      onChanged();
    } catch (err) {
      toast(getErrorMessage(err, "Could not resume subscription"), "error");
    }
  };

  const cancel = async () => {
    try {
      await apiPost(`/api/customer/subscriptions/${sub.id}/cancel`, { reason: "Cancelled by customer" });
      toast("Subscription cancelled", "info");
      onChanged();
    } catch (err) {
      toast(getErrorMessage(err, "Could not cancel subscription"), "error");
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
        <FoodImage src={sub.providerBusiness.coverImageUrl || ""} alt={sub.providerBusiness.businessName} width={80} height={80} className="h-20 w-20 rounded-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/providers/${sub.providerBusiness.slug}`} className="font-semibold text-zinc-900 hover:text-brand-600">
              {sub.providerBusiness.businessName}
            </Link>
            <Badge className={statusStyles[sub.status]}>{sub.status.toLowerCase()}</Badge>
          </div>
          <p className="mt-0.5 text-sm text-zinc-500">
            {sub.planName} · {sub.planMealsPerDay} meal{sub.planMealsPerDay > 1 ? "s" : ""}/day · {sub.planDaysPerWeek} days/week
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
            <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {formatDate(sub.startDate)} → {sub.endDate ? formatDate(sub.endDate) : "Pending activation"}</span>
            <span>{formatINR(Number(sub.pricePerMeal))}/meal · Total {formatINR(Number(sub.totalAmount))}</span>
            {sub.nextServiceDate && <span>Next: {formatDate(sub.nextServiceDate)}</span>}
          </div>
          {sub.status === "PENDING" && (
            <p className="mt-2 text-xs text-sky-700">Payment pending / awaiting activation.</p>
          )}
        </div>

        {sub.status !== "EXPIRED" && sub.status !== "CANCELLED" && (
          <div className="flex shrink-0 flex-row gap-2 sm:flex-col">
            {sub.status === "ACTIVE" ? (
              <>
                <Button size="sm" variant="outline" onClick={pause}>
                  <Pause className="h-3.5 w-3.5" /> Pause
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowSkip(!showSkip)}>
                  <SkipForward className="h-3.5 w-3.5" /> Skip meal
                </Button>
                <Button size="sm" variant="ghost" className="text-red-500 hover:bg-red-50" onClick={cancel}>
                  <XCircle className="h-3.5 w-3.5" /> Cancel
                </Button>
              </>
            ) : sub.status === "PAUSED" ? (
              <Button size="sm" onClick={resume}>
                <Play className="h-3.5 w-3.5" /> Resume
              </Button>
            ) : (
              <Button size="sm" variant="ghost" className="text-red-500 hover:bg-red-50" onClick={cancel}>
                <XCircle className="h-3.5 w-3.5" /> Cancel
              </Button>
            )}
          </div>
        )}
      </div>
      {showSkip && (
        <div className="border-t border-border bg-amber-50/60 px-5 py-3 text-xs text-amber-800">
          Use the skip meal action on your upcoming scheduled meal once activated.
        </div>
      )}
    </Card>
  );
}

export default function SubscriptionsPage() {
  const { data, loading, error, refetch } = useApiData<PaginatedResponse<ApiSubscription>>(
    "/api/customer/subscriptions",
    { page: 1, pageSize: 50 }
  );
  const subscriptions = data?.data ?? [];
  const active = subscriptions.filter((s) => s.status === "PENDING" || s.status === "ACTIVE" || s.status === "PAUSED");
  const inactive = subscriptions.filter((s) => s.status === "EXPIRED" || s.status === "CANCELLED");

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">My subscriptions</h1>
          <p className="mt-1 text-sm text-zinc-500">Manage your meal plans — pause, skip or resume anytime.</p>
        </div>
        <Link href="/explore" className={buttonClasses({ variant: "outline" })}>
          <Repeat className="h-4 w-4" /> Browse plans
        </Link>
      </div>

      {loading ? (
        <div className="mt-6 space-y-4">
          {[1, 2].map((i) => <Card key={i} className="h-32 animate-pulse bg-muted/40 p-5" />)}
        </div>
      ) : error ? (
        <EmptyState className="mt-8" icon={<Repeat className="h-14 w-14" />} title="Could not load subscriptions" description={error.message} />
      ) : (
        <>
          {active.length > 0 && (
            <section className="mt-6 space-y-4">
              {active.map((s) => <SubscriptionCard key={s.id} sub={s} onChanged={refetch} />)}
            </section>
          )}

          {inactive.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Past subscriptions</h2>
              <div className="space-y-4 opacity-80">
                {inactive.map((s) => <SubscriptionCard key={s.id} sub={s} onChanged={refetch} />)}
              </div>
            </section>
          )}

          {subscriptions.length === 0 && (
            <EmptyState
              className="mt-8"
              icon={<Repeat className="h-14 w-14" />}
              title="No subscriptions yet"
              description="Subscribe to a weekly or monthly meal plan and never worry about lunch again"
              action={<Link href="/explore" className={buttonClasses()}>Explore providers</Link>}
            />
          )}
        </>
      )}
    </div>
  );
}
