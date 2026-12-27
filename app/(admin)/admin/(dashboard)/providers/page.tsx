"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Star, Store } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel, cn } from "@/lib/utils";

type AdminProviderRow = {
  id: string;
  businessName: string;
  city: string | null;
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
};

function statusBadge(s: string): string {
  const u = s.toUpperCase();
  if (u === "ACTIVE" || u === "APPROVED") return "approved";
  if (u === "PENDING" || u === "DRAFT") return "pending";
  if (u === "SUSPENDED" || u === "PAUSED") return "suspended";
  if (u === "REJECTED") return "rejected";
  return u.toLowerCase();
}

function verBadge(s: string): string {
  const u = s.toUpperCase();
  if (u === "APPROVED" || u === "VERIFIED") return "verified";
  if (u === "PENDING" || u === "UNDER_REVIEW" || u === "SUBMITTED") return "pending";
  if (u === "REJECTED") return "rejected";
  return "unsubmitted";
}

export default function AdminProvidersPage() {
  const { data: res, refetch } = useApiData<{ data: AdminProviderRow[] }>("/api/admin/providers?page=1&pageSize=100");
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [verification, setVerification] = useState("all");
  const [sort, setSort] = useState("newest");

  const providers = useMemo(() => res?.data ?? [], [res]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = providers.filter((p) => {
      const owner = p.providerProfile?.displayName ?? p.providerProfile?.user?.name ?? "";
      const email = p.providerProfile?.user?.email ?? "";
      const matchSearch =
        !q ||
        p.businessName.toLowerCase().includes(q) ||
        owner.toLowerCase().includes(q) ||
        (p.city ?? "").toLowerCase().includes(q) ||
        email.toLowerCase().includes(q);
      const matchStatus = status === "all" || statusBadge(p.status) === status;
      const matchVer = verification === "all" || verBadge(p.verification?.status ?? "UNSUBMITTED") === verification;
      return matchSearch && matchStatus && matchVer;
    });
    return [...list].sort((a, b) => {
      switch (sort) {
        case "oldest": return a.createdAt.localeCompare(b.createdAt);
        case "rating": return Number(b.ratingAverage ?? 0) - Number(a.ratingAverage ?? 0);
        default: return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }, [providers, search, status, verification, sort]);

  const toggleStatus = async (p: AdminProviderRow) => {
    const isSuspended = p.status.toUpperCase() === "SUSPENDED";
    const next = isSuspended ? "ACTIVE" : "SUSPENDED";
    try {
      await apiPatch(`/api/admin/providers/${p.id}`, { status: next });
      refetch();
      toast(`${p.businessName} ${next === "ACTIVE" ? "activated" : "suspended"}`, "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader title="Providers" subtitle={`${providers.length} registered providers`} />

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search providers..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
          <option value="all">All statuses</option>
          <option value="approved">Active / Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </Select>
        <Select value={verification} onChange={(e) => setVerification(e.target.value)} className="sm:w-44">
          <option value="all">All verification</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="unsubmitted">Unsubmitted</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="sm:w-44">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="rating">Highest rated</option>
        </Select>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<Store className="h-10 w-10" />} title="No providers found" description="Try adjusting your filters." />
        ) : (
          <Table head={["Provider", "Contact", "City", "Verification", "Rating", "Reviews", "Status", ""]}>
            {filtered.map((p) => {
              const owner = p.providerProfile?.displayName ?? p.providerProfile?.user?.name ?? "Provider";
              const email = p.providerProfile?.user?.email ?? "";
              const phone = p.phone ?? p.providerProfile?.user?.phone ?? "—";
              const st = statusBadge(p.status);
              return (
                <tr key={p.id} className="transition-colors hover:bg-muted/40">
                  <Td>
                    <div className="flex items-center gap-3">
                      <FoodImage src={p.coverImageUrl ?? ""} alt={p.businessName} width={40} height={40} className="h-10 w-10 rounded-lg" />
                      <div>
                        <Link href={`/admin/providers/${p.id}`} className="font-medium text-zinc-900 hover:text-brand-600">{p.businessName}</Link>
                        <p className="text-xs text-zinc-400">{owner} · {formatDayLabel(p.createdAt.slice(0, 10))}</p>
                      </div>
                    </div>
                  </Td>
                  <Td className="text-zinc-500">
                    <p>{phone}</p>
                    <p className="text-xs text-zinc-400">{email}</p>
                  </Td>
                  <Td>{p.city ?? "—"}</Td>
                  <Td><AdminStatusBadge status={verBadge(p.verification?.status ?? "UNSUBMITTED")} /></Td>
                  <Td>
                    <span className="flex items-center gap-1 font-medium">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {Number(p.ratingAverage ?? 0).toFixed(1)}
                    </span>
                  </Td>
                  <Td className="font-medium">{p.totalReviews ?? 0}</Td>
                  <Td><AdminStatusBadge status={st} /></Td>
                  <Td>
                    <div className="flex gap-1.5">
                      <Link href={`/admin/providers/${p.id}`} className="text-xs font-medium text-brand-600 hover:underline">View</Link>
                      <Button
                        size="sm"
                        variant="outline"
                        className={cn("h-7 px-2 text-xs", st === "suspended" && "border-emerald-200 text-emerald-600 hover:bg-emerald-50")}
                        onClick={() => toggleStatus(p)}
                      >
                        {st === "suspended" ? "Activate" : "Suspend"}
                      </Button>
                    </div>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}
