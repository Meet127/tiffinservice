"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Search } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import type { PaginatedResponse } from "@/lib/api/types";
import { PageHeader, StatusBadge } from "@/components/provider/shared";
import { Avatar } from "@/components/shared/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel, cn } from "@/lib/utils";

type ApiProviderSub = {
  id: string;
  status: string;
  planName: string;
  fulfillment: "DELIVERY" | "PICKUP";
  startDate: string;
  endDate: string | null;
  totalAmount: string | number;
  nextServiceDate: string | null;
  skippedMeals: number;
  pausedDays: number;
  customer: { name: string };
};

const tabs = ["all", "active", "paused", "pending", "expired", "cancelled"] as const;

export default function SubscriptionsPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("all");
  const [search, setSearch] = useState("");
  const [fulfillment, setFulfillment] = useState("all");

  const { data, loading, error } = useApiData<PaginatedResponse<ApiProviderSub>>(
    "/api/provider/subscriptions",
    {
      page: 1,
      pageSize: 50,
      status: tab !== "all" ? tab.toUpperCase() : undefined,
      q: search.trim() || undefined,
    }
  );
  const subscriptions = useMemo(() => data?.data ?? [], [data]);

  const filtered = useMemo(
    () =>
      subscriptions.filter((s) =>
        fulfillment === "all" ? true : s.fulfillment.toLowerCase() === fulfillment
      ),
    [subscriptions, fulfillment]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: subscriptions.length };
    for (const s of subscriptions) {
      const k = s.status.toLowerCase();
      c[k] = (c[k] ?? 0) + 1;
    }
    return c;
  }, [subscriptions]);

  return (
    <div>
      <PageHeader title="Subscriptions" subtitle="Recurring meal plan subscribers" />

      <Card className="mb-4 p-3">
        <div className="flex gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium capitalize transition-colors",
                tab === t ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-muted"
              )}
            >
              {t}
              <span className={cn("rounded-full px-1.5 text-[10px]", tab === t ? "bg-white/20" : "bg-muted")}>
                {counts[t] ?? 0}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search customer or plan..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={fulfillment} onChange={(e) => setFulfillment(e.target.value)} className="sm:w-40">
          <option value="all">All types</option>
          <option value="delivery">Delivery</option>
          <option value="pickup">Pickup</option>
        </Select>
      </Card>

      {loading ? (
        <Card className="h-40 animate-pulse bg-muted/40" />
      ) : error ? (
        <EmptyState icon={<CalendarClock className="h-10 w-10" />} title="Could not load subscriptions" description={error.message} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<CalendarClock className="h-10 w-10" />} title="No subscriptions" description="Subscriptions matching your filters will appear here." />
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => (
            <Link key={s.id} href={`/provider/subscriptions/${s.id}`}>
              <Card className="flex flex-wrap items-center gap-4 p-4 transition-shadow hover:shadow-md sm:px-5">
                <Avatar name={s.customer.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-zinc-900">{s.customer.name}</span>
                    <StatusBadge status={s.status.toLowerCase()} />
                    <Badge className="bg-muted text-zinc-600 capitalize">{s.fulfillment.toLowerCase()}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-zinc-500">{s.planName}</p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {formatDayLabel(s.startDate.slice(0, 10))} → {s.endDate ? formatDayLabel(s.endDate.slice(0, 10)) : "Pending"}
                    {s.skippedMeals > 0 && ` · ${s.skippedMeals} skipped`}
                    {s.pausedDays > 0 && ` · ${s.pausedDays} paused days`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-zinc-900">{formatINR(Number(s.totalAmount))}</p>
                  {s.nextServiceDate && <p className="text-xs text-zinc-400">Next: {formatDayLabel(s.nextServiceDate.slice(0, 10))}</p>}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
