"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ClipboardList, Search } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel, cn } from "@/lib/utils";

type AdminOrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus?: string;
  fulfillmentType: string;
  placedAt: string;
  scheduledDate: string | null;
  totalAmount: string | number;
  customer?: { name?: string | null } | null;
  providerBusiness?: { businessName?: string | null } | null;
};

const statusTabs = [
  { key: "all", label: "All" },
  { key: "placed", label: "Placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
] as const;

function normStatus(s: string): string {
  const u = s.toUpperCase();
  if (u === "PENDING") return "placed";
  if (u === "ACCEPTED") return "confirmed";
  if (u === "COMPLETED") return "delivered";
  if (u === "REJECTED") return "cancelled";
  return u.toLowerCase();
}

export default function AdminOrdersPage() {
  const { data: res } = useApiData<{ data: AdminOrderRow[] }>("/api/admin/orders?page=1&pageSize=100");
  const [tab, setTab] = useState<(typeof statusTabs)[number]["key"]>("all");
  const [search, setSearch] = useState("");
  const [fulfillment, setFulfillment] = useState("all");
  const [sort, setSort] = useState("newest");

  const orders = useMemo(() => res?.data ?? [], [res]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) {
      const k = normStatus(o.status);
      c[k] = (c[k] ?? 0) + 1;
    }
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orders.filter((o) => {
      const st = normStatus(o.status);
      const matchTab = tab === "all" || st === tab;
      const matchSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        (o.customer?.name ?? "").toLowerCase().includes(q) ||
        (o.providerBusiness?.businessName ?? "").toLowerCase().includes(q);
      const matchF = fulfillment === "all" || o.fulfillmentType.toLowerCase() === fulfillment;
      return matchTab && matchSearch && matchF;
    });
    return [...list].sort((a, b) => {
      switch (sort) {
        case "oldest": return a.placedAt.localeCompare(b.placedAt);
        case "highest": return Number(b.totalAmount ?? 0) - Number(a.totalAmount ?? 0);
        case "lowest": return Number(a.totalAmount ?? 0) - Number(b.totalAmount ?? 0);
        default: return b.placedAt.localeCompare(a.placedAt);
      }
    });
  }, [orders, tab, search, fulfillment, sort]);

  return (
    <div>
      <PageHeader title="Orders" subtitle={`${orders.length} marketplace orders`} />

      <Card className="mb-4 p-3">
        <div className="flex gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {statusTabs.map((t) => (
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
          <Input className="pl-9" placeholder="Search order #, customer or provider..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={fulfillment} onChange={(e) => setFulfillment(e.target.value)} className="sm:w-40">
          <option value="all">All types</option>
          <option value="delivery">Delivery</option>
          <option value="pickup">Pickup</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="sm:w-40">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="highest">Highest value</option>
          <option value="lowest">Lowest value</option>
        </Select>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<ClipboardList className="h-10 w-10" />} title="No orders" description="Orders matching your filters will appear here." />
        ) : (
          <Table head={["Order", "Customer", "Provider", "Date", "Amount", "Type", "Payment", "Status"]}>
            {filtered.map((o) => {
              const fType = o.fulfillmentType.toLowerCase();
              return (
                <tr key={o.id} className="transition-colors hover:bg-muted/40">
                  <Td className="font-mono text-xs">
                    <Link href={`/admin/orders/${o.id}`} className="font-semibold text-brand-600 hover:underline">{o.orderNumber}</Link>
                    <p className="text-[10px] text-zinc-400">{formatDayLabel(o.placedAt.slice(0, 10))}</p>
                  </Td>
                  <Td className="font-medium text-zinc-800">{o.customer?.name ?? "Customer"}</Td>
                  <Td className="max-w-36 truncate text-zinc-500">{o.providerBusiness?.businessName ?? "—"}</Td>
                  <Td className="text-zinc-500">{o.scheduledDate ? formatDayLabel(o.scheduledDate.slice(0, 10)) : "—"}</Td>
                  <Td className="font-medium">{formatINR(Number(o.totalAmount ?? 0))}</Td>
                  <Td><Badge className={cn("capitalize", fType === "delivery" ? "bg-blue-50 text-blue-700" : "bg-violet-50 text-violet-700")}>{fType}</Badge></Td>
                  <Td><AdminStatusBadge status={(o.paymentStatus ?? "pending").toLowerCase()} /></Td>
                  <Td><AdminStatusBadge status={normStatus(o.status)} /></Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}
