"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ClipboardList,
  CreditCard,
  MessageSquareWarning,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import {
  BarChart,
  LineChart,
  PageHeader,
  StatCard,
  Table,
  Td,
  AdminStatusBadge,
} from "@/components/admin/shared";
import { Avatar } from "@/components/shared/avatar";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { formatINR, formatDayLabel, toISODate } from "@/lib/utils";
import { useState } from "react";

type AdminDashboardApi = {
  counts?: {
    totalCustomers?: number;
    totalProviders?: number;
    totalOrders?: number;
    activeSubscriptions?: number;
    pendingVerifications?: number;
    openComplaints?: number;
  };
  totalCustomers?: number;
  totalProviders?: number;
  totalOrders?: number;
  activeSubscriptions?: number;
  pendingVerifications?: number;
  openComplaints?: number;
};

type AdminOrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: string | number;
  placedAt: string;
  customer?: { name?: string | null } | null;
  providerBusiness?: { businessName?: string | null } | null;
};

type AdminCustomerRow = {
  id: string;
  name?: string | null;
  email?: string | null;
  createdAt?: string;
  user?: { name?: string | null; email?: string | null; createdAt?: string } | null;
};

type VerificationRow = {
  id: string;
  status: string;
  submittedAt: string | null;
  providerBusiness?: { businessName?: string | null } | null;
};

type ComplaintRow = {
  id: string;
  subject?: string | null;
  description?: string | null;
  priority?: string | null;
  status: string;
  customer?: { name?: string | null } | null;
  providerBusiness?: { businessName?: string | null } | null;
};

function mapOrderBadge(status: string): string {
  const s = status.toUpperCase();
  if (s === "PLACED" || s === "PENDING") return "placed";
  if (s === "CONFIRMED" || s === "ACCEPTED") return "confirmed";
  if (s === "PREPARING") return "preparing";
  if (s === "READY") return "ready";
  if (s === "OUT_FOR_DELIVERY") return "out_for_delivery";
  if (s === "DELIVERED" || s === "COMPLETED") return "delivered";
  return "cancelled";
}

export default function AdminDashboardPage() {
  const [range, setRange] = useState("30d");

  const { data: dashData } = useApiData<AdminDashboardApi>("/api/admin/dashboard");
  const { data: ordersRes } = useApiData<{ data: AdminOrderRow[] }>("/api/admin/orders?page=1&pageSize=20");
  const { data: customersRes } = useApiData<{ data: AdminCustomerRow[] }>("/api/admin/customers?page=1&pageSize=5");
  const { data: verRes } = useApiData<{ data: VerificationRow[] }>("/api/admin/verification?page=1&pageSize=4");
  const { data: compRes } = useApiData<{ data: ComplaintRow[] }>("/api/admin/complaints?page=1&pageSize=4");

  const orders = ordersRes?.data ?? [];
  const customers = customersRes?.data ?? [];
  const pendingApps = (verRes?.data ?? []).filter((v) =>
    ["PENDING", "UNDER_REVIEW", "SUBMITTED"].includes(v.status.toUpperCase())
  );
  const openComplaints = (compRes?.data ?? []).filter(
    (c) => !["RESOLVED", "CLOSED"].includes(c.status.toUpperCase())
  );

  const c = dashData?.counts ?? dashData;
  const totalCustomers = c?.totalCustomers ?? customers.length;
  const totalProviders = c?.totalProviders ?? 0;
  const totalOrders = c?.totalOrders ?? orders.length;
  const activeSubscriptions = c?.activeSubscriptions ?? 0;
  const pendingApprovals = c?.pendingVerifications ?? pendingApps.length;

  // Build real 7-day order count & order value chart from live orders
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

  const ordersChartData = last7Days.map((d) => ({ label: d.label, value: d.count }));
  const orderValueChartData = last7Days.map((d) => ({ label: d.label, value: d.value }));
  const recentOrders = orders.slice(0, 6);

  return (
    <div>
      <PageHeader
        title="Marketplace overview"
        subtitle="Real-time health of the TiffinWala platform"
        actions={
          <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-36">
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="12m">Last 12 months</option>
          </Select>
        }
      />

      {/* Stat cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Total customers" value={totalCustomers.toLocaleString("en-IN")} accent="brand" href="/admin/customers" />
        <StatCard icon={Building2} label="Total providers" value={String(totalProviders)} sub={`${pendingApprovals} pending approval`} accent="blue" href="/admin/providers" />
        <StatCard icon={ClipboardList} label="Total orders" value={totalOrders.toLocaleString("en-IN")} accent="emerald" href="/admin/orders" />
        <StatCard icon={BadgeCheck} label="Active subscriptions" value={String(activeSubscriptions)} sub="Recurring plans" accent="violet" href="/admin/subscriptions" />
        <StatCard icon={TrendingUp} label="Total revenue" value="Pending" sub="Payments not live" accent="emerald" href="/admin/reports" />
        <StatCard icon={CreditCard} label="Commission earned" value="Pending" sub="Not configured" accent="amber" href="/admin/commissions" />
        <StatCard icon={Wallet} label="Pending payouts" value="Pending" sub="Not configured" accent="amber" href="/admin/payouts" />
        <StatCard icon={UserCheck} label="Pending approvals" value={String(pendingApprovals)} sub="Provider verifications" accent="blue" href="/admin/provider-verification" />
      </div>

      {/* Charts */}
      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-zinc-900">Recent order value (unpaid/placed)</h2>
          </div>
          <LineChart data={orderValueChartData} formatValue={(v) => `₹${(v / 1000).toFixed(1)}k`} />
        </Card>
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-zinc-900">Orders (last 7 days)</h2>
          </div>
          <BarChart data={ordersChartData} />
        </Card>
      </div>

      {/* Lists row */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Recent orders */}
        <Card>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="font-semibold text-zinc-900">Recent orders</h2>
            <Link href="/admin/orders" className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-5 py-6 text-sm text-zinc-400">No orders yet.</p>
          ) : (
            <Table head={["Order", "Customer", "Provider", "Amount", "Status"]}>
              {recentOrders.map((o) => (
                <tr key={o.id} className="hover:bg-muted/40">
                  <Td className="font-mono text-xs">
                    <Link href={`/admin/orders/${o.id}`} className="text-brand-600 hover:underline">{o.orderNumber}</Link>
                  </Td>
                  <Td>{o.customer?.name ?? "Customer"}</Td>
                  <Td className="max-w-28 truncate text-zinc-500">{o.providerBusiness?.businessName ?? "—"}</Td>
                  <Td className="font-medium">{formatINR(Number(o.totalAmount ?? 0))}</Td>
                  <Td><AdminStatusBadge status={mapOrderBadge(o.status)} /></Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        {/* Pending approvals */}
        <Card>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="font-semibold text-zinc-900">Pending verifications</h2>
            <Link href="/admin/provider-verification" className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-border">
            {pendingApps.map((app) => (
              <div key={app.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar name={app.providerBusiness?.businessName ?? "P"} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-800">{app.providerBusiness?.businessName ?? "Provider"}</p>
                  <p className="text-xs text-zinc-400">{app.submittedAt ? `Submitted ${formatDayLabel(app.submittedAt.slice(0, 10))}` : "Pending review"}</p>
                </div>
                <Link href="/admin/provider-verification" className={buttonClasses({ variant: "outline", size: "sm" })}>Review</Link>
              </div>
            ))}
            {pendingApps.length === 0 && <p className="px-5 py-6 text-sm text-zinc-400">No pending verifications.</p>}
          </div>
        </Card>

        {/* Recent customers */}
        <Card>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="font-semibold text-zinc-900">New customers</h2>
            <Link href="/admin/customers" className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-border">
            {customers.map((cust) => {
              const name = cust.user?.name ?? cust.name ?? "Customer";
              const email = cust.user?.email ?? cust.email ?? "";
              const joined = cust.user?.createdAt ?? cust.createdAt ?? "";
              return (
                <Link key={cust.id} href={`/admin/customers/${cust.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/50">
                  <Avatar name={name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-800">{name}</p>
                    <p className="truncate text-xs text-zinc-400">{email}</p>
                  </div>
                  {joined && <span className="text-xs text-zinc-400">{formatDayLabel(joined.slice(0, 10))}</span>}
                </Link>
              );
            })}
            {customers.length === 0 && <p className="px-5 py-6 text-sm text-zinc-400">No customers yet.</p>}
          </div>
        </Card>

        {/* Complaints */}
        <Card>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
              <MessageSquareWarning className="h-4 w-4 text-red-500" /> Open complaints
            </h2>
            <Link href="/admin/complaints" className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-border">
            {openComplaints.map((comp) => (
              <Link key={comp.id} href="/admin/complaints" className="flex items-center gap-3 px-5 py-3 hover:bg-muted/50">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-800">{(comp.subject ?? comp.description ?? "Complaint").slice(0, 60)}</p>
                  <p className="text-xs text-zinc-400">{comp.customer?.name ?? "Customer"} {comp.providerBusiness?.businessName ? `→ ${comp.providerBusiness.businessName}` : ""}</p>
                </div>
                <AdminStatusBadge status={(comp.priority ?? "medium").toLowerCase()} />
              </Link>
            ))}
            {openComplaints.length === 0 && <p className="px-5 py-6 text-sm text-zinc-400">No open complaints.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
