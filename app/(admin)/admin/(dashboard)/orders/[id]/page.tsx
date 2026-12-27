"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Bike, MapPin, Store } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR, formatDayLabel, cn } from "@/lib/utils";

type AdminOrderDetail = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus?: string;
  fulfillmentType: string;
  placedAt: string;
  scheduledDate: string | null;
  subtotalAmount: string | number;
  deliveryFee: string | number;
  taxAmount?: string | number;
  discountAmount?: string | number;
  totalAmount: string | number;
  cancellationReason?: string | null;
  customer?: { id?: string; name?: string | null } | null;
  providerBusiness?: { id?: string; businessName?: string | null } | null;
  address?: { line1?: string | null; city?: string | null; pincode?: string | null } | null;
  items: Array<{ id: string; itemNameSnapshot?: string; quantity: number; unitPrice: string | number; foodItem?: { name?: string } | null }>;
};

const nextStatuses: Record<string, Array<{ status: string; label: string }>> = {
  PLACED: [
    { status: "CONFIRMED", label: "Confirm order" },
    { status: "CANCELLED", label: "Cancel order" },
  ],
  CONFIRMED: [{ status: "PREPARING", label: "Start preparing" }],
  PREPARING: [{ status: "READY", label: "Mark ready" }],
  READY: [
    { status: "OUT_FOR_DELIVERY", label: "Out for delivery" },
    { status: "DELIVERED", label: "Mark delivered (pickup)" },
  ],
  OUT_FOR_DELIVERY: [{ status: "DELIVERED", label: "Mark delivered" }],
};

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { data: order, loading, refetch } = useApiData<AdminOrderDetail>(`/api/admin/orders/${id}`);

  if (loading) return <p className="py-10 text-center text-sm text-zinc-500">Loading order...</p>;
  if (!order) {
    return (
      <EmptyState
        title="Order not found"
        action={<Link href="/admin/orders" className={buttonClasses({ size: "sm" })}>Back to orders</Link>}
      />
    );
  }

  const st = order.status.toUpperCase();
  const isDelivery = order.fulfillmentType.toUpperCase() === "DELIVERY";
  const addr = [order.address?.line1, order.address?.city, order.address?.pincode].filter(Boolean).join(", ");
  const actions = nextStatuses[st] ?? [];

  const act = async (status: string, label: string) => {
    try {
      await apiPatch(`/api/admin/orders/${order.id}/status`, { status });
      refetch();
      toast(label, status === "CANCELLED" ? "info" : "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <Link href="/admin/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-800">
        <ArrowLeft className="h-4 w-4" /> Back to orders
      </Link>

      <PageHeader
        title={order.orderNumber}
        subtitle={`Placed ${new Date(order.placedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`}
        actions={
          <div className="flex items-center gap-2">
            <AdminStatusBadge status={st.toLowerCase()} className="px-3 py-1 text-sm" />
            <AdminStatusBadge status={(order.paymentStatus ?? "pending").toLowerCase()} className="px-3 py-1 text-sm" />
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Items</h2>
            <Table head={["Item", "Qty", "Price", "Total"]}>
              {order.items.map((item) => {
                const name = item.foodItem?.name ?? item.itemNameSnapshot ?? "Item";
                const price = Number(item.unitPrice ?? 0);
                return (
                  <tr key={item.id} className="hover:bg-muted/40">
                    <Td className="font-medium text-zinc-800">{name}</Td>
                    <Td>{item.quantity}</Td>
                    <Td>{formatINR(price)}</Td>
                    <Td className="font-medium">{formatINR(price * item.quantity)}</Td>
                  </tr>
                );
              })}
            </Table>
            <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
              <div className="flex justify-between text-zinc-500"><span>Subtotal</span><span>{formatINR(Number(order.subtotalAmount ?? 0))}</span></div>
              <div className="flex justify-between text-zinc-500"><span>Delivery fee</span><span>{Number(order.deliveryFee ?? 0) === 0 ? "Free" : formatINR(Number(order.deliveryFee))}</span></div>
              {Number(order.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-{formatINR(Number(order.discountAmount))}</span></div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-zinc-900"><span>Order total (unpaid/pending)</span><span>{formatINR(Number(order.totalAmount ?? 0))}</span></div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-2 font-semibold text-zinc-900">Payment & commission</h2>
            <p className="text-sm text-zinc-500">Payment gateway, commission calculation, and provider payouts are not configured in this phase.</p>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Customer</h2>
            {order.customer?.id ? (
              <Link href={`/admin/customers/${order.customer.id}`} className="font-medium text-brand-600 hover:underline">{order.customer.name ?? "Customer"}</Link>
            ) : (
              <p className="text-sm text-zinc-700">{order.customer?.name ?? "Customer"}</p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Provider</h2>
            {order.providerBusiness?.id ? (
              <Link href={`/admin/providers/${order.providerBusiness.id}`} className="font-medium text-brand-600 hover:underline">{order.providerBusiness.businessName ?? "Provider"}</Link>
            ) : (
              <p className="text-sm text-zinc-700">{order.providerBusiness?.businessName ?? "—"}</p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-zinc-900">
              {isDelivery ? <Bike className="h-4 w-4" /> : <Store className="h-4 w-4" />}
              {isDelivery ? "Delivery" : "Pickup"}
            </h2>
            <div className="space-y-2 text-sm">
              {isDelivery && addr ? (
                <p className="flex items-start gap-2 text-zinc-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" /> {addr}</p>
              ) : (
                <p className="text-zinc-600">Customer picks up from provider.</p>
              )}
              <div className="space-y-1 border-t border-border pt-3">
                <div className="flex justify-between"><span className="text-zinc-500">Scheduled</span><span className="font-medium text-zinc-800">{order.scheduledDate ? formatDayLabel(order.scheduledDate.slice(0, 10)) : "—"}</span></div>
              </div>
            </div>
          </Card>

          {actions.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold text-zinc-900">Actions</h2>
              <div className="space-y-2">
                {actions.map((a) => (
                  <Button
                    key={a.status}
                    size="sm"
                    variant={a.status === "CANCELLED" ? "outline" : "primary"}
                    className={cn("w-full", a.status === "CANCELLED" && "border-red-200 text-red-600 hover:bg-red-50")}
                    onClick={() => act(a.status, `Order ${a.label.toLowerCase()}`)}
                  >
                    {a.label}
                  </Button>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
