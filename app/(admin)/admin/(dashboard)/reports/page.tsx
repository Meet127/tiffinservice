"use client";

import { useState } from "react";
import { Download, IndianRupee, Store, TrendingUp, Users } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { useToast } from "@/lib/store";
import { PageHeader, StatCard, Table, Td, AdminStatusBadge } from "@/components/admin/shared";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { formatINR } from "@/lib/utils";

type ReportSummaryApi = {
  orders?: number;
  totalOrders?: number;
  customers?: number;
  totalCustomers?: number;
  providers?: number;
  totalProviders?: number;
  activeSubscriptions?: number;
  openComplaints?: number;
};

type AdminOrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: string | number;
  customer?: { name?: string | null } | null;
  providerBusiness?: { businessName?: string | null } | null;
};

export default function AdminReportsPage() {
  const { toast } = useToast();
  const [range, setRange] = useState("30d");

  const { data: summary } = useApiData<ReportSummaryApi>(`/api/admin/reports/summary?range=${range}`);
  const { data: ordersRes } = useApiData<{ data: AdminOrderRow[] }>("/api/admin/orders?page=1&pageSize=10");

  const orders = ordersRes?.data ?? [];
  const totalOrders = summary?.totalOrders ?? summary?.orders ?? orders.length;
  const totalCustomers = summary?.totalCustomers ?? summary?.customers ?? 0;
  const totalProviders = summary?.totalProviders ?? summary?.providers ?? 0;
  const activeSubs = summary?.activeSubscriptions ?? 0;

  const exportReport = () => {
    const csv = [
      "Metric,Value",
      `Orders,${totalOrders}`,
      `Customers,${totalCustomers}`,
      `Providers,${totalProviders}`,
      `Active subscriptions,${activeSubs}`,
      "Revenue,Pending (payment gateway not configured)",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tiffinwala-report-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Report exported", "success");
  };

  return (
    <div>
      <PageHeader
        title="Reports & analytics"
        subtitle="Marketplace performance overview"
        actions={
          <div className="flex items-center gap-2">
            <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-40">
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </Select>
            <button onClick={exportReport} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-muted">
              <Download className="h-4 w-4" /> Export
            </button>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard icon={IndianRupee} label="Revenue" value="Pending" sub="Payments not live" accent="emerald" />
        <StatCard icon={TrendingUp} label="Orders" value={String(totalOrders)} sub="Total" accent="brand" />
        <StatCard icon={Users} label="Customers" value={String(totalCustomers)} sub="Registered" accent="blue" />
        <StatCard icon={Store} label="Providers" value={String(totalProviders)} sub="On platform" accent="violet" />
        <StatCard icon={Users} label="Active subs" value={String(activeSubs)} sub="Subscriptions" accent="amber" />
      </div>

      <Card className="p-5">
        <h2 className="mb-4 font-semibold text-zinc-900">Recent orders</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-zinc-400">No orders yet.</p>
        ) : (
          <Table head={["Order", "Customer", "Provider", "Total", "Status"]}>
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-muted/40">
                <Td className="font-mono text-xs text-zinc-500">{o.orderNumber}</Td>
                <Td className="font-medium text-zinc-800">{o.customer?.name ?? "Customer"}</Td>
                <Td className="max-w-36 truncate text-zinc-500">{o.providerBusiness?.businessName ?? "—"}</Td>
                <Td className="font-medium">{formatINR(Number(o.totalAmount ?? 0))}</Td>
                <Td><AdminStatusBadge status={o.status.toLowerCase()} /></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
