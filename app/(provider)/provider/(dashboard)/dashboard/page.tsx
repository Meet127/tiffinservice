"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bike,
  CalendarDays,
  ClipboardList,
  Crown,
  IndianRupee,
  Package,
  Pause,
  Play,
  Plus,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import { useApiData, useSessionUser } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiPut, getErrorMessage } from "@/lib/api/client";
import { formatINR, formatDate, toISODate, cn } from "@/lib/utils";
import { PageHeader, StatCard, StatusBadge, BarChart, LineChart } from "@/components/provider/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/store";

type ProviderDashboardApi = {
  totals: {
    businesses: number;
    foodItems: number;
    publishedMenus: number;
    activePlans: number;
  };
};

type ProviderOrderItem = {
  id: string;
  itemNameSnapshot?: string;
  quantity: number;
  unitPrice: string | number;
  foodItem?: { id: string; name?: string; imageUrl?: string | null } | null;
};

type ProviderOrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus?: string;
  fulfillmentType: string;
  scheduledDate: string | null;
  scheduledSlot: string | null;
  totalAmount: string | number;
  placedAt: string;
  customer?: { name?: string | null; email?: string | null } | null;
  items: ProviderOrderItem[];
};

type ProviderSubRow = {
  id: string;
  status: string;
  mealsPerDay?: number;
  nextDeliveryDate?: string | null;
  plan?: { name?: string | null } | null;
  customer?: { name?: string | null } | null;
};

type AvailabilityApi = {
  isOpen: boolean;
  ordersPaused: boolean;
};

function mapOrderStatusToBadge(status: string): string {
  const s = status.toUpperCase();
  if (s === "PLACED" || s === "PENDING") return "new";
  if (s === "CONFIRMED" || s === "ACCEPTED") return "accepted";
  if (s === "PREPARING") return "preparing";
  if (s === "READY" || s === "OUT_FOR_DELIVERY") return "ready";
  if (s === "DELIVERED" || s === "COMPLETED") return "delivered";
  if (s === "CANCELLED" || s === "REJECTED") return "cancelled";
  return "new";
}

export default function ProviderDashboardPage() {
  const { user } = useSessionUser();
  const { business } = useActiveProviderBusiness();
  const { toast } = useToast();

  const { data: dashData } = useApiData<ProviderDashboardApi>("/api/provider/dashboard");
  const { data: ordersRes } = useApiData<{ data: ProviderOrderRow[] }>("/api/provider/orders?page=1&pageSize=50");
  const { data: subsRes } = useApiData<{ data: ProviderSubRow[] }>("/api/provider/subscriptions?page=1&pageSize=50");
  const { data: availData, refetch: refetchAvail } = useApiData<AvailabilityApi>(
    business ? `/api/provider/businesses/${business.id}/availability` : null
  );

  const orders = ordersRes?.data ?? [];
  const subs = subsRes?.data ?? [];
  const isOpen = availData?.isOpen ?? business?.isPublished ?? true;
  const ordersPaused = availData?.ordersPaused ?? false;

  const today = toISODate(new Date());
  const todayOrders = orders.filter((o) => (o.scheduledDate ?? o.placedAt).slice(0, 10) === today);
  const pendingOrders = orders.filter((o) =>
    ["PLACED", "PENDING", "CONFIRMED", "ACCEPTED", "PREPARING"].includes(o.status.toUpperCase())
  );
  const completedToday = todayOrders.filter((o) =>
    ["DELIVERED", "COMPLETED"].includes(o.status.toUpperCase())
  ).length;
  const activeSubs = subs.filter((s) => s.status.toUpperCase() === "ACTIVE").length;
  const uniqueCustomerCount = new Set(
    [...orders.map((o) => o.customer?.email || o.customer?.name), ...subs.map((s) => s.customer?.name)].filter(Boolean)
  ).size;

  const recentOrders = [...orders].sort((a, b) => b.placedAt.localeCompare(a.placedAt)).slice(0, 6);
  const upcomingMeals = subs.filter((s) => s.status.toUpperCase() === "ACTIVE").slice(0, 5);

  // Build real 7-day chart series from live orders
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = toISODate(d);
    const dayOrders = orders.filter((o) => o.placedAt.slice(0, 10) === iso);
    return {
      label: d.toLocaleDateString("en-IN", { weekday: "short" }),
      count: dayOrders.length,
      value: dayOrders.reduce((s, o) => s + Number(o.totalAmount ?? 0), 0),
    };
  });
  const weeklyOrdersData = last7Days.map((d) => ({ label: d.label, value: d.count }));
  const weeklyOrderValueData = last7Days.map((d) => ({ label: d.label, value: d.value }));

  // Popular items by order frequency
  const popularity = new Map<string, { name: string; count: number; revenue: number }>();
  orders.forEach((o) =>
    o.items.forEach((i) => {
      const key = i.foodItem?.id ?? i.itemNameSnapshot ?? i.id;
      const name = i.foodItem?.name ?? i.itemNameSnapshot ?? "Item";
      const cur = popularity.get(key) ?? { name, count: 0, revenue: 0 };
      cur.count += i.quantity;
      cur.revenue += Number(i.unitPrice ?? 0) * i.quantity;
      popularity.set(key, cur);
    })
  );
  const topItems = [...popularity.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  const maxCount = topItems[0]?.count ?? 1;

  const togglePause = async () => {
    if (!business) return;
    const nextPaused = !ordersPaused;
    try {
      await apiPut(`/api/provider/businesses/${business.id}/availability`, {
        isOpen,
        ordersPaused: nextPaused,
      });
      refetchAvail();
      toast(nextPaused ? "Orders paused temporarily" : "Order intake resumed", "info");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const firstName = user?.name?.split(" ")[0] ?? "Provider";

  return (
    <div>
      <PageHeader
        title={`Namaste, ${firstName}!`}
        subtitle={`${business?.businessName ?? "Your kitchen"} · ${formatDate(today)}`}
        actions={
          <>
            <Link href="/provider/menu/add" className={buttonClasses({ variant: "outline" })}>
              <Plus className="h-4 w-4" /> Add item
            </Link>
            <Link href="/provider/daily-menu" className={buttonClasses()}>
              <CalendarDays className="h-4 w-4" /> Today’s menu
            </Link>
          </>
        }
      />

      {/* Status banner */}
      <Card
        className={cn(
          "mb-6 flex flex-wrap items-center justify-between gap-3 border p-4",
          isOpen && !ordersPaused
            ? "border-emerald-200 bg-emerald-50/50"
            : "border-amber-200 bg-amber-50/50"
        )}
      >
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full",
              isOpen && !ordersPaused ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
            )}
          >
            {isOpen && !ordersPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-sm font-semibold text-zinc-900">
              {isOpen && !ordersPaused ? "Accepting orders" : "Orders paused"}
            </p>
            <p className="text-xs text-zinc-500">
              {isOpen && !ordersPaused
                ? `${todayOrders.length} orders scheduled today · ${dashData?.totals.foodItems ?? 0} menu items`
                : "Customers can't place new orders right now"}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={togglePause} disabled={!business}>
            {ordersPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {ordersPaused ? "Resume orders" : "Pause orders"}
          </Button>
          <Link href="/provider/availability" className={buttonClasses({ size: "sm", variant: "ghost" })}>
            Manage <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Card>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={ClipboardList} label="Today's orders" value={String(todayOrders.length)} sub={`${pendingOrders.length} pending`} href="/provider/orders" accent="blue" />
        <StatCard icon={Package} label="Completed today" value={String(completedToday)} href="/provider/orders" accent="emerald" />
        <StatCard icon={IndianRupee} label="Today's earnings" value="Pending" sub="Payments not live" accent="brand" />
        <StatCard icon={TrendingUp} label="Monthly earnings" value="Pending" sub="Payments not live" href="/provider/earnings" accent="violet" />
        <StatCard icon={Crown} label="Active subscriptions" value={String(activeSubs)} href="/provider/subscriptions" accent="amber" />
        <StatCard icon={Users} label="Total customers" value={String(uniqueCustomerCount)} href="/provider/customers" accent="blue" />
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-zinc-900">Weekly orders</h3>
            <span className="text-xs text-zinc-400">Last 7 days</span>
          </div>
          <BarChart data={weeklyOrdersData} formatValue={(v) => `${v}`} />
        </Card>
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-zinc-900">Weekly order value</h3>
            <span className="text-xs text-zinc-400">Unpaid / placed orders</span>
          </div>
          <LineChart data={weeklyOrderValueData} formatValue={(v) => `₹${(v / 1000).toFixed(1)}k`} />
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {/* Recent orders */}
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-zinc-900">Recent orders</h3>
            <Link href="/provider/orders" className="text-sm font-medium text-brand-600 hover:underline">View all</Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500">No orders yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {recentOrders.map((o) => (
                <Link key={o.id} href={`/provider/orders/${o.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-muted/30">
                  <FoodImage src={o.items[0]?.foodItem?.imageUrl ?? ""} alt={o.customer?.name ?? "Order"} width={44} height={44} className="h-11 w-11 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-900">#{o.orderNumber} · {o.customer?.name ?? "Customer"}</p>
                    <p className="text-xs text-zinc-500">
                      {o.items.length} item{o.items.length > 1 ? "s" : ""} · {o.fulfillmentType === "DELIVERY" ? "Delivery" : "Pickup"} · {o.scheduledSlot ?? "Flexible"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-zinc-900">{formatINR(Number(o.totalAmount ?? 0))}</p>
                    <StatusBadge status={mapOrderStatusToBadge(o.status)} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* Right column */}
        <div className="space-y-4">
          {/* Upcoming subscription meals */}
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-zinc-900">Upcoming meals</h3>
              <Link href="/provider/subscriptions" className="text-xs font-medium text-brand-600 hover:underline">All</Link>
            </div>
            {upcomingMeals.length === 0 ? (
              <p className="py-3 text-xs text-zinc-500">No active subscriptions yet.</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingMeals.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900">{s.customer?.name ?? "Customer"}</p>
                      <p className="truncate text-xs text-zinc-500">{s.plan?.name ?? "Subscription Plan"}</p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-zinc-500">
                      {s.nextDeliveryDate ? formatDate(s.nextDeliveryDate) : "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Popular items */}
          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-zinc-900">Popular items</h3>
            {topItems.length === 0 ? (
              <p className="py-3 text-xs text-zinc-500">No sales data yet.</p>
            ) : (
              <div className="space-y-3">
                {topItems.map((item, i) => (
                  <div key={i}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="truncate font-medium text-zinc-700">{item.name}</span>
                      <span className="text-zinc-400">{item.count} sold</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
                      <div className="h-full rounded-full bg-brand-400" style={{ width: `${(item.count / maxCount) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Quick actions */}
          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-zinc-900">Quick actions</h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: "/provider/orders", label: "View orders", icon: ClipboardList },
                { href: "/provider/menu/add", label: "Add food", icon: Plus },
                { href: "/provider/daily-menu", label: "Daily menu", icon: CalendarDays },
                { href: "/provider/subscription-plans/add", label: "New plan", icon: Crown },
                { href: "/provider/offers", label: "Create offer", icon: Store },
                { href: "/provider/reports", label: "Reports", icon: Bike },
              ].map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  className="flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-700"
                >
                  <a.icon className="h-4 w-4" /> {a.label}
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
