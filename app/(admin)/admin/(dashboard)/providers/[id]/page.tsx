"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Phone, Star } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel } from "@/lib/utils";

type AdminProviderDetail = {
  id: string;
  businessName: string;
  businessType: string;
  description: string | null;
  addressLine1: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  coverImageUrl: string | null;
  status: string;
  ratingAverage: string | number | null;
  totalReviews: number;
  createdAt: string;
  providerProfile?: {
    displayName?: string | null;
    user?: { name?: string | null; email?: string | null; phone?: string | null } | null;
  } | null;
  verification?: { status: string } | null;
  serviceAreas?: Array<{ id: string; location: { name: string } }>;
  _count?: { foodItems?: number; orders?: number; subscriptions?: number; reviews?: number };
};

export default function AdminProviderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { data: provider, loading, refetch } = useApiData<AdminProviderDetail>(`/api/admin/providers/${id}`);

  if (loading) return <p className="py-10 text-center text-sm text-zinc-500">Loading provider...</p>;
  if (!provider) {
    return (
      <EmptyState
        title="Provider not found"
        action={<Link href="/admin/providers" className={buttonClasses({ size: "sm" })}>Back to providers</Link>}
      />
    );
  }

  const owner = provider.providerProfile?.displayName ?? provider.providerProfile?.user?.name ?? "Provider";
  const email = provider.providerProfile?.user?.email ?? "—";
  const phone = provider.phone ?? provider.providerProfile?.user?.phone ?? "—";
  const st = provider.status.toUpperCase();
  const isSuspended = st === "SUSPENDED";
  const statusBadge = st === "ACTIVE" ? "approved" : st.toLowerCase();
  const verBadge = (provider.verification?.status ?? "UNSUBMITTED").toLowerCase();

  const toggleStatus = async () => {
    const next = isSuspended ? "ACTIVE" : "SUSPENDED";
    try {
      await apiPatch(`/api/admin/providers/${provider.id}`, { status: next });
      refetch();
      toast(`Provider ${next === "ACTIVE" ? "activated" : "suspended"}`, "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <Link href="/admin/providers" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-800">
        <ArrowLeft className="h-4 w-4" /> Back to providers
      </Link>

      <PageHeader
        title={provider.businessName}
        subtitle={`${owner} · Registered ${formatDayLabel(provider.createdAt.slice(0, 10))}`}
        actions={
          <div className="flex items-center gap-2">
            <AdminStatusBadge status={statusBadge} className="px-3 py-1 text-sm" />
            <AdminStatusBadge status={verBadge === "approved" ? "verified" : verBadge} className="px-3 py-1 text-sm" />
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {isSuspended ? (
          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={toggleStatus}>Activate provider</Button>
        ) : (
          <Button size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={toggleStatus}>Suspend provider</Button>
        )}
        <Link href="/admin/provider-verification" className={buttonClasses({ size: "sm", variant: "outline" })}>
          Review verification
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <FoodImage src={provider.coverImageUrl ?? ""} alt={provider.businessName} width={400} height={160} className="h-36 w-full object-cover" />
            <div className="p-5">
              <div className="flex items-center gap-1 text-sm font-medium text-zinc-800">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {Number(provider.ratingAverage ?? 0).toFixed(1)} rating ({provider.totalReviews} reviews)
              </div>
              <p className="mt-2 text-sm text-zinc-600">{provider.description ?? provider.businessType.replace("_", " ")}</p>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Contact & location</h2>
            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2 text-zinc-600"><Mail className="h-4 w-4 text-zinc-400" /> {email}</p>
              <p className="flex items-center gap-2 text-zinc-600"><Phone className="h-4 w-4 text-zinc-400" /> {phone}</p>
              <p className="flex items-start gap-2 text-zinc-600">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                {[provider.addressLine1, provider.city, provider.state, provider.pincode].filter(Boolean).join(", ") || "—"}
              </p>
            </div>
            {(provider.serviceAreas?.length ?? 0) > 0 && (
              <div className="mt-3 border-t border-border pt-3">
                <p className="mb-1.5 text-xs font-semibold uppercase text-zinc-500">Service areas</p>
                <div className="flex flex-wrap gap-1.5">
                  {provider.serviceAreas!.map((a) => <Badge key={a.id} className="bg-brand-50 text-brand-700">{a.location.name}</Badge>)}
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Platform summary</h2>
            <Table head={["Metric", "Value"]}>
              <tr><Td className="text-zinc-500">Food items</Td><Td className="font-medium">{provider._count?.foodItems ?? 0}</Td></tr>
              <tr><Td className="text-zinc-500">Orders</Td><Td className="font-medium">{provider._count?.orders ?? 0}</Td></tr>
              <tr><Td className="text-zinc-500">Subscriptions</Td><Td className="font-medium">{provider._count?.subscriptions ?? 0}</Td></tr>
              <tr><Td className="text-zinc-500">Reviews</Td><Td className="font-medium">{provider._count?.reviews ?? provider.totalReviews ?? 0}</Td></tr>
              <tr><Td className="text-zinc-500">Earnings / payouts</Td><Td className="text-zinc-400">Pending (payment gateway not configured)</Td></tr>
            </Table>
          </Card>
        </div>
      </div>
    </div>
  );
}
