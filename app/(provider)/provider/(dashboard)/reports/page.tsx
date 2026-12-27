"use client";

import { useMemo, useState } from "react";
import { BarChart3, Download, Users } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { PageHeader, BarChart, StatCard } from "@/components/provider/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { useToast } from "@/lib/store";
import { toISODate } from "@/lib/utils";

type OrderRow = {
  id: string;
  placedAt: string;
  totalAmount: string | number;
  items: Array<{ itemNameSnapshot?: string; quantity: number; foodItem?: { name?: string } | null }>;
};

type SubRow = {
  id: string;
  status: string;
};

export default function ReportsPage() {
  const { toast } = useToast();
  const [range, setRange] = useState<"7d" | "30d" | "90d">("7d");
  const { data: ordersRes } = useApiData<{ data: OrderRow[] }>("/api/provider/orders?page=1&pageSize=100");
  const { data: subsRes } = useApiData<{ data: SubRow[] }>("/api/provider/subscriptions?page=1&pageSize=100");

  const orders = ordersRes?.data ?? [];
  const subs = subsRes?.data ?? [];
  const activeSubs = subs.filter((s) => s.status.toUpperCase() === "ACTIVE").length;

  const orderChart = useMemo(() => {
    const days = range === "7d" ? 7 : 14;
    return Array.from({ length: days }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (days - 1 - i));
      const iso = toISODate(d);
      return {
        label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        value: orders.filter((o) => o.placedAt.slice(0, 10) === iso).length,
      };
    });
  }, [orders, range]);

  const popularItems = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      for (const item of o.items) {
        const name = item.foodItem?.name ?? item.itemNameSnapshot ?? "Item";
        counts.set(name, (counts.get(name) ?? 0) + item.quantity);
      }
    }
    return [...counts.entries()].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 8);
  }, [orders]);

  const maxQty = Math.max(...popularItems.map((p) => p.qty), 1);

  const exportReport = () => {
    const csv = [
      "Metric,Value",
      `Total orders,${orders.length}`,
      `Active subscriptions,${activeSubs}`,
      "Revenue,Pending (payment gateway not configured)",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `provider-report-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Report exported as CSV", "success");
  };

  return (
    <div>
      <PageHeader
        title="Reports & analytics"
        subtitle="Live order and subscription metrics"
        actions={
          <div className="flex gap-2">
            <Select value={range} onChange={(e) => setRange(e.target.value as typeof range)} className="w-32">
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </Select>
            <Button size="sm" variant="outline" onClick={exportReport}>
              <Download className="h-4 w-4" /> Export
            </Button>
          </div>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={BarChart3} label="Total orders" value={String(orders.length)} accent="brand" />
        <StatCard icon={Users} label="Active subscriptions" value={String(activeSubs)} accent="emerald" />
        <StatCard icon={BarChart3} label="Collected revenue" value="Pending" sub="Payments not live" accent="amber" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-zinc-900">Order volume</h2>
          <BarChart data={orderChart} formatValue={(v) => `${v}`} />
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-zinc-900">Popular items</h2>
          {popularItems.length === 0 ? (
            <p className="text-sm text-zinc-400">No orders yet.</p>
          ) : (
            <div className="space-y-3">
              {popularItems.map((p) => (
                <div key={p.name}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-zinc-700">{p.name}</span>
                    <span className="text-zinc-400">{p.qty} sold</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-brand-400" style={{ width: `${(p.qty / maxQty) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
