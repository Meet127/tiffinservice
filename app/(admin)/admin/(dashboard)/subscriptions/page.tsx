"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarRange, Search } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel, cn } from "@/lib/utils";

type AdminSubRow = {
  id: string;
  subscriptionNumber?: string;
  status: string;
  paymentStatus?: string;
  startDate: string | null;
  endDate: string | null;
  totalMeals?: number;
  completedMeals?: number;
  totalAmount?: string | number;
  plan?: { name?: string | null; totalMeals?: number } | null;
  customer?: { name?: string | null } | null;
  providerBusiness?: { businessName?: string | null } | null;
};

const statusTabs = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "pending", label: "Pending" },
  { key: "paused", label: "Paused" },
  { key: "expired", label: "Expired" },
  { key: "cancelled", label: "Cancelled" },
] as const;

export default function AdminSubscriptionsPage() {
  const { data: res } = useApiData<{ data: AdminSubRow[] }>("/api/admin/subscriptions?page=1&pageSize=100");
  const [tab, setTab] = useState<(typeof statusTabs)[number]["key"]>("all");
  const [search, setSearch] = useState("");

  const subscriptions = useMemo(() => res?.data ?? [], [res]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscriptions.filter((s) => {
      const st = s.status.toLowerCase();
      const matchTab = tab === "all" || st === tab;
      const matchSearch =
        !q ||
        s.id.toLowerCase().includes(q) ||
        (s.subscriptionNumber ?? "").toLowerCase().includes(q) ||
        (s.customer?.name ?? "").toLowerCase().includes(q) ||
        (s.providerBusiness?.businessName ?? "").toLowerCase().includes(q) ||
        (s.plan?.name ?? "").toLowerCase().includes(q);
      return matchTab && matchSearch;
    });
  }, [subscriptions, tab, search]);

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
      <PageHeader title="Subscriptions" subtitle={`${subscriptions.length} marketplace subscriptions`} />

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
              <span className={cn("rounded-full px-1.5 text-[10px]", tab === t.key ? "bg-white/20" : "bg-muted")}>{counts[t.key] ?? 0}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search subscription, customer, provider or plan..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<CalendarRange className="h-10 w-10" />} title="No subscriptions" description="Subscriptions matching your filters will appear here." />
        ) : (
          <Table head={["Subscription", "Customer", "Provider", "Plan", "Dates", "Meals", "Price", "Payment", "Status"]}>
            {filtered.map((s) => (
              <tr key={s.id} className="transition-colors hover:bg-muted/40">
                <Td className="font-mono text-xs">
                  <Link href={`/admin/subscriptions/${s.id}`} className="font-semibold text-brand-600 hover:underline">
                    {s.subscriptionNumber ?? s.id.slice(0, 8).toUpperCase()}
                  </Link>
                </Td>
                <Td className="font-medium text-zinc-800">{s.customer?.name ?? "Customer"}</Td>
                <Td className="max-w-36 truncate text-zinc-500">{s.providerBusiness?.businessName ?? "—"}</Td>
                <Td className="max-w-36 truncate text-zinc-500">{s.plan?.name ?? "Plan"}</Td>
                <Td className="whitespace-nowrap text-xs text-zinc-500">
                  {s.startDate ? formatDayLabel(s.startDate.slice(0, 10)) : "—"} → {s.endDate ? formatDayLabel(s.endDate.slice(0, 10)) : "—"}
                </Td>
                <Td>{s.completedMeals ?? 0}/{s.totalMeals ?? s.plan?.totalMeals ?? 0}</Td>
                <Td className="font-medium">{formatINR(Number(s.totalAmount ?? 0))}</Td>
                <Td><AdminStatusBadge status={(s.paymentStatus ?? "pending").toLowerCase()} /></Td>
                <Td><AdminStatusBadge status={s.status.toLowerCase()} /></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
