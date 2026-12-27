"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Mail, Search, Users } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { PageHeader } from "@/components/provider/shared";
import { Avatar } from "@/components/shared/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel } from "@/lib/utils";

type OrderRow = {
  id: string;
  placedAt: string;
  customer?: { id?: string; name?: string | null; email?: string | null } | null;
};

type SubRow = {
  id: string;
  status: string;
  customer?: { id?: string; name?: string | null; email?: string | null } | null;
};

type DerivedCustomer = {
  id: string;
  name: string;
  email: string;
  totalOrders: number;
  activeSubscriptions: number;
  lastOrderDate: string;
};

export default function CustomersPage() {
  const { data: ordersRes } = useApiData<{ data: OrderRow[] }>("/api/provider/orders?page=1&pageSize=100");
  const { data: subsRes } = useApiData<{ data: SubRow[] }>("/api/provider/subscriptions?page=1&pageSize=100");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "subscribers" | "repeat">("all");

  const customers = useMemo(() => {
    const map = new Map<string, DerivedCustomer>();
    for (const o of ordersRes?.data ?? []) {
      const id = o.customer?.id ?? o.customer?.email ?? o.customer?.name;
      if (!id) continue;
      const cur = map.get(id) ?? {
        id,
        name: o.customer?.name ?? "Customer",
        email: o.customer?.email ?? "",
        totalOrders: 0,
        activeSubscriptions: 0,
        lastOrderDate: o.placedAt,
      };
      cur.totalOrders += 1;
      if (o.placedAt > cur.lastOrderDate) cur.lastOrderDate = o.placedAt;
      map.set(id, cur);
    }
    for (const s of subsRes?.data ?? []) {
      const id = s.customer?.id ?? s.customer?.email ?? s.customer?.name;
      if (!id) continue;
      const cur = map.get(id) ?? {
        id,
        name: s.customer?.name ?? "Customer",
        email: s.customer?.email ?? "",
        totalOrders: 0,
        activeSubscriptions: 0,
        lastOrderDate: "",
      };
      if (s.status.toUpperCase() === "ACTIVE") cur.activeSubscriptions += 1;
      map.set(id, cur);
    }
    return [...map.values()];
  }, [ordersRes, subsRes]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return customers.filter((c) => {
      const matchSearch = !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
      const matchFilter =
        filter === "all" ||
        (filter === "subscribers" ? c.activeSubscriptions > 0 : c.totalOrders >= 2);
      return matchSearch && matchFilter;
    });
  }, [customers, search, filter]);

  const totalOrders = customers.reduce((s, c) => s + c.totalOrders, 0);

  return (
    <div>
      <PageHeader title="Customers" subtitle="Derived from your live orders and subscriptions" />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <Card className="p-4"><p className="text-xs text-zinc-500">Total customers</p><p className="text-xl font-bold text-zinc-900">{customers.length}</p></Card>
        <Card className="p-4"><p className="text-xs text-zinc-500">Total orders</p><p className="text-xl font-bold text-zinc-900">{totalOrders}</p></Card>
        <Card className="p-4"><p className="text-xs text-zinc-500">Active subscribers</p><p className="text-xl font-bold text-zinc-900">{customers.filter((c) => c.activeSubscriptions > 0).length}</p></Card>
      </div>

      <Card className="mb-5 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="sm:w-44">
          <option value="all">All customers</option>
          <option value="subscribers">Subscribers</option>
          <option value="repeat">Repeat customers</option>
        </Select>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={<Users className="h-10 w-10" />} title="No customers found" description="Customers who place orders or subscribe will appear here." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <Link key={c.id} href={`/provider/customers/${encodeURIComponent(c.id)}`}>
              <Card className="flex items-center gap-3 p-4 transition-colors hover:border-brand-300">
                <Avatar name={c.name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-zinc-900">{c.name}</p>
                  {c.email && (
                    <p className="flex items-center gap-1 truncate text-xs text-zinc-500">
                      <Mail className="h-3 w-3 shrink-0" /> {c.email}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge className="bg-muted text-zinc-600">{c.totalOrders} order{c.totalOrders === 1 ? "" : "s"}</Badge>
                    {c.activeSubscriptions > 0 && <Badge className="bg-emerald-50 text-emerald-700">Subscriber</Badge>}
                    {c.lastOrderDate && <span className="text-[10px] text-zinc-400">Last: {formatDayLabel(c.lastOrderDate.slice(0, 10))}</span>}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
