"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarRange } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel } from "@/lib/utils";

type AdminSubDetail = {
  id: string;
  subscriptionNumber?: string;
  status: string;
  paymentStatus?: string;
  startDate: string | null;
  endDate: string | null;
  totalAmount?: string | number;
  plan?: { name?: string | null; durationType?: string; mealsPerDay?: number; totalMeals?: number } | null;
  customer?: { id?: string; name?: string | null } | null;
  providerBusiness?: { id?: string; businessName?: string | null } | null;
  meals?: Array<{ id: string; scheduledDate: string; mealType: string; status: string }>;
};

export default function AdminSubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: sub, loading } = useApiData<AdminSubDetail>(`/api/admin/subscriptions/${id}`);

  if (loading) return <p className="py-10 text-center text-sm text-zinc-500">Loading subscription...</p>;
  if (!sub) {
    return (
      <EmptyState
        title="Subscription not found"
        action={<Link href="/admin/subscriptions" className={buttonClasses({ size: "sm" })}>Back to subscriptions</Link>}
      />
    );
  }

  const meals = sub.meals ?? [];
  const totalMeals = sub.plan?.totalMeals ?? meals.length;
  const completedMeals = meals.filter((m) => m.status.toUpperCase() === "COMPLETED" || m.status.toUpperCase() === "DELIVERED").length;
  const skippedMeals = meals.filter((m) => m.status.toUpperCase() === "SKIPPED").length;
  const remaining = Math.max(0, totalMeals - completedMeals - skippedMeals);

  return (
    <div>
      <Link href="/admin/subscriptions" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-800">
        <ArrowLeft className="h-4 w-4" /> Back to subscriptions
      </Link>

      <PageHeader
        title={`${sub.plan?.name ?? "Plan"} — ${sub.customer?.name ?? "Customer"}`}
        subtitle={`Subscription ${sub.subscriptionNumber ?? sub.id.slice(0, 8).toUpperCase()}`}
        actions={
          <div className="flex items-center gap-2">
            <AdminStatusBadge status={sub.status.toLowerCase()} className="px-3 py-1 text-sm" />
            <AdminStatusBadge status={(sub.paymentStatus ?? "pending").toLowerCase()} className="px-3 py-1 text-sm" />
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Plan details</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-zinc-500">Plan</dt><dd className="font-medium text-zinc-800">{sub.plan?.name ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Duration</dt><dd className="font-medium capitalize text-zinc-800">{(sub.plan?.durationType ?? "—").toLowerCase()}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Meals/day</dt><dd className="font-medium text-zinc-800">{sub.plan?.mealsPerDay ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Total price</dt><dd className="font-bold text-zinc-900">{formatINR(Number(sub.totalAmount ?? 0))}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Payment</dt><dd className="text-zinc-400">Pending (no gateway)</dd></div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Progress</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-zinc-500">Completed</dt><dd className="font-medium text-emerald-600">{completedMeals} meals</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Skipped</dt><dd className="font-medium text-zinc-600">{skippedMeals} meals</dd></div>
              <div className="flex justify-between border-t border-border pt-2"><dt className="font-medium text-zinc-700">Remaining</dt><dd className="font-bold text-zinc-900">{remaining} meals</dd></div>
            </dl>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">Customer</h2>
              {sub.customer?.id ? (
                <Link href={`/admin/customers/${sub.customer.id}`} className="font-medium text-brand-600 hover:underline">{sub.customer.name ?? "Customer"}</Link>
              ) : (
                <p className="text-sm text-zinc-800">{sub.customer?.name ?? "Customer"}</p>
              )}
            </Card>
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">Provider</h2>
              {sub.providerBusiness?.id ? (
                <Link href={`/admin/providers/${sub.providerBusiness.id}`} className="font-medium text-brand-600 hover:underline">{sub.providerBusiness.businessName ?? "Provider"}</Link>
              ) : (
                <p className="text-sm text-zinc-800">{sub.providerBusiness?.businessName ?? "—"}</p>
              )}
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-zinc-900">
              <CalendarRange className="h-4 w-4" /> Scheduled meals ({meals.length})
            </h2>
            {meals.length === 0 ? (
              <p className="text-sm text-zinc-400">No meals scheduled yet.</p>
            ) : (
              <Table head={["Date", "Meal", "Status"]}>
                {meals.map((m) => (
                  <tr key={m.id} className="hover:bg-muted/40">
                    <Td className="whitespace-nowrap text-zinc-600">{formatDayLabel(m.scheduledDate.slice(0, 10))}</Td>
                    <Td className="capitalize">{m.mealType.toLowerCase()}</Td>
                    <Td><Badge className="bg-muted text-zinc-700 capitalize">{m.status.toLowerCase()}</Badge></Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
