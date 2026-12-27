"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { PageHeader, StatusBadge } from "@/components/provider/shared";
import { Avatar } from "@/components/shared/avatar";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel } from "@/lib/utils";

type OrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: string | number;
  placedAt: string;
  customer?: { id?: string; name?: string | null; email?: string | null } | null;
};

type SubRow = {
  id: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  plan?: { name?: string | null } | null;
  customer?: { id?: string; name?: string | null; email?: string | null } | null;
};

export default function CustomerDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const decodedId = decodeURIComponent(id);
  const { data: ordersRes } = useApiData<{ data: OrderRow[] }>("/api/provider/orders?page=1&pageSize=100");
  const { data: subsRes } = useApiData<{ data: SubRow[] }>("/api/provider/subscriptions?page=1&pageSize=100");

  const customerOrders = (ordersRes?.data ?? []).filter(
    (o) => o.customer?.id === decodedId || o.customer?.email === decodedId || o.customer?.name === decodedId
  );
  const customerSubs = (subsRes?.data ?? []).filter(
    (s) => s.customer?.id === decodedId || s.customer?.email === decodedId || s.customer?.name === decodedId
  );

  const info = customerOrders[0]?.customer ?? customerSubs[0]?.customer;
  if (!info && customerOrders.length === 0 && customerSubs.length === 0) {
    return (
      <EmptyState
        title="Customer not found"
        description="No live orders or subscriptions found for this customer."
        action={<Link href="/provider/customers" className={buttonClasses({ size: "sm" })}>Back to customers</Link>}
      />
    );
  }

  const name = info?.name ?? "Customer";

  return (
    <div>
      <Link href="/provider/customers" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-800">
        <ArrowLeft className="h-4 w-4" /> Back to customers
      </Link>

      <PageHeader
        title={name}
        subtitle={`${customerOrders.length} orders · ${customerSubs.length} subscriptions`}
        actions={<Avatar name={name} size="lg" />}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="mb-3 font-semibold text-zinc-900">Contact</h2>
          <div className="space-y-2 text-sm">
            {info?.email && <p className="flex items-center gap-2 text-zinc-600"><Mail className="h-4 w-4 text-zinc-400" /> {info.email}</p>}
            {!info?.email && <p className="text-zinc-400">Private contact details are protected.</p>}
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Orders ({customerOrders.length})</h2>
            <div className="divide-y divide-border">
              {customerOrders.map((o) => (
                <Link key={o.id} href={`/provider/orders/${o.id}`} className="flex items-center justify-between py-3 hover:bg-muted/40">
                  <div>
                    <p className="text-sm font-medium text-zinc-900">#{o.orderNumber}</p>
                    <p className="text-xs text-zinc-400">{formatDayLabel(o.placedAt.slice(0, 10))}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">{formatINR(Number(o.totalAmount ?? 0))}</span>
                    <StatusBadge status={o.status.toLowerCase()} />
                  </div>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Subscriptions ({customerSubs.length})</h2>
            {customerSubs.length === 0 ? (
              <p className="text-sm text-zinc-400">No subscriptions.</p>
            ) : (
              <div className="space-y-2">
                {customerSubs.map((s) => (
                  <Link key={s.id} href={`/provider/subscriptions/${s.id}`} className="flex items-center justify-between rounded-lg border border-border p-3 hover:border-zinc-300">
                    <div>
                      <p className="text-sm font-medium text-zinc-800">{s.plan?.name ?? "Plan"}</p>
                      <p className="text-xs text-zinc-400">{s.startDate ? formatDayLabel(s.startDate.slice(0, 10)) : "—"} → {s.endDate ? formatDayLabel(s.endDate.slice(0, 10)) : "—"}</p>
                    </div>
                    <StatusBadge status={s.status.toLowerCase()} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
