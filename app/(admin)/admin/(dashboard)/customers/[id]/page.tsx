"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Phone } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Avatar } from "@/components/shared/avatar";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel } from "@/lib/utils";

type AdminCustomerDetail = {
  id: string;
  displayName?: string | null;
  createdAt?: string;
  user?: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    status: string;
    createdAt: string;
  } | null;
  addresses?: Array<{ id: string; label?: string | null; line1: string; city: string; pincode: string }>;
  orders?: Array<{ id: string; orderNumber: string; status: string; totalAmount: string | number; placedAt: string }>;
  subscriptions?: Array<{ id: string; status: string; startDate: string | null; endDate: string | null; plan?: { name?: string | null } | null }>;
  _count?: { orders?: number; subscriptions?: number; reviews?: number };
};

export default function AdminCustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { data: customer, loading, refetch } = useApiData<AdminCustomerDetail>(`/api/admin/customers/${id}`);

  if (loading) return <p className="py-10 text-center text-sm text-zinc-500">Loading customer...</p>;
  if (!customer) {
    return (
      <EmptyState
        title="Customer not found"
        action={<Link href="/admin/customers" className={buttonClasses({ size: "sm" })}>Back to customers</Link>}
      />
    );
  }

  const name = customer.user?.name ?? customer.displayName ?? "Customer";
  const email = customer.user?.email ?? "—";
  const phone = customer.user?.phone ?? "—";
  const joined = customer.user?.createdAt ?? customer.createdAt ?? "";
  const st = (customer.user?.status ?? "ACTIVE").toUpperCase();
  const isActive = st === "ACTIVE";

  const toggleStatus = async () => {
    const next = isActive ? "DEACTIVATED" : "ACTIVE";
    try {
      await apiPatch(`/api/admin/customers/${customer.id}`, { status: next });
      refetch();
      toast(`Customer ${next === "ACTIVE" ? "activated" : "deactivated"}`, "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <Link href="/admin/customers" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-800">
        <ArrowLeft className="h-4 w-4" /> Back to customers
      </Link>

      <PageHeader
        title={name}
        subtitle={`Customer ID: ${customer.id.slice(0, 8).toUpperCase()}${joined ? ` · Joined ${formatDayLabel(joined.slice(0, 10))}` : ""}`}
        actions={
          <div className="flex items-center gap-3">
            <AdminStatusBadge status={st.toLowerCase()} className="px-3 py-1 text-sm" />
            <Avatar name={name} size="lg" />
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={isActive ? "outline" : "primary"}
          className={!isActive ? "bg-emerald-600 hover:bg-emerald-700" : "border-red-200 text-red-600 hover:bg-red-50"}
          onClick={toggleStatus}
        >
          {isActive ? "Deactivate account" : "Activate account"}
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Contact</h2>
            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2 text-zinc-600"><Mail className="h-4 w-4 text-zinc-400" /> {email}</p>
              <p className="flex items-center gap-2 text-zinc-600"><Phone className="h-4 w-4 text-zinc-400" /> {phone}</p>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Saved addresses</h2>
            {(customer.addresses?.length ?? 0) === 0 ? (
              <p className="text-sm text-zinc-400">No saved addresses.</p>
            ) : (
              <div className="space-y-2">
                {customer.addresses!.map((a) => (
                  <div key={a.id} className="rounded-lg border border-border p-3">
                    <p className="text-xs font-semibold uppercase text-zinc-400">{a.label ?? "Address"}</p>
                    <p className="mt-0.5 flex items-start gap-1.5 text-sm text-zinc-700">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      {a.line1}, {a.city} {a.pincode}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Summary</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-zinc-500">Total orders</dt><dd className="font-medium">{customer._count?.orders ?? customer.orders?.length ?? 0}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Subscriptions</dt><dd className="font-medium">{customer._count?.subscriptions ?? customer.subscriptions?.length ?? 0}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Reviews</dt><dd className="font-medium">{customer._count?.reviews ?? 0}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Status</dt><dd><AdminStatusBadge status={st.toLowerCase()} /></dd></div>
            </dl>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Recent orders ({customer.orders?.length ?? 0})</h2>
            {(customer.orders?.length ?? 0) === 0 ? <p className="text-sm text-zinc-400">No orders.</p> : (
              <Table head={["Order", "Date", "Total", "Status"]}>
                {customer.orders!.map((o) => (
                  <tr key={o.id} className="hover:bg-muted/40">
                    <Td className="font-mono text-xs">
                      <Link href={`/admin/orders/${o.id}`} className="text-brand-600 hover:underline">{o.orderNumber}</Link>
                    </Td>
                    <Td className="text-zinc-500">{formatDayLabel(o.placedAt.slice(0, 10))}</Td>
                    <Td className="font-medium">{formatINR(Number(o.totalAmount ?? 0))}</Td>
                    <Td><AdminStatusBadge status={o.status.toLowerCase()} /></Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Subscriptions ({customer.subscriptions?.length ?? 0})</h2>
            {(customer.subscriptions?.length ?? 0) === 0 ? <p className="text-sm text-zinc-400">No subscriptions.</p> : (
              <div className="space-y-2">
                {customer.subscriptions!.map((s) => (
                  <Link key={s.id} href={`/admin/subscriptions/${s.id}`} className="flex items-center justify-between rounded-lg border border-border p-3 hover:border-zinc-300">
                    <div>
                      <p className="text-sm font-medium text-zinc-800">{s.plan?.name ?? "Plan"}</p>
                      <p className="text-xs text-zinc-400">
                        {s.startDate ? formatDayLabel(s.startDate.slice(0, 10)) : "—"} → {s.endDate ? formatDayLabel(s.endDate.slice(0, 10)) : "—"}
                      </p>
                    </div>
                    <AdminStatusBadge status={s.status.toLowerCase()} />
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-2 font-semibold text-zinc-900">Payment history</h2>
            <p className="text-sm text-zinc-400">Payment gateway is not yet configured. Orders remain in pending/unpaid status.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
