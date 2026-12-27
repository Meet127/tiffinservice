"use client";

import { useMemo, useState } from "react";
import { Eye, EyeOff, Search, Star } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Avatar } from "@/components/shared/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel, cn } from "@/lib/utils";

type AdminReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  reply: string | null;
  status: string;
  createdAt: string;
  customer?: { name?: string | null } | null;
  providerBusiness?: { businessName?: string | null } | null;
  foodItem?: { name?: string | null } | null;
};

const ratingTabs = [
  { key: "all", label: "All ratings" },
  { key: "5", label: "5 stars" },
  { key: "4", label: "4 stars" },
  { key: "3", label: "3 stars" },
  { key: "2", label: "2 stars" },
  { key: "1", label: "1 star" },
] as const;

export default function AdminReviewsPage() {
  const { data: res, refetch } = useApiData<{ data: AdminReviewRow[] }>("/api/admin/reviews?page=1&pageSize=100");
  const { toast } = useToast();
  const [rating, setRating] = useState<(typeof ratingTabs)[number]["key"]>("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminReviewRow | null>(null);

  const reviews = useMemo(() => res?.data ?? [], [res]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      const matchRating = rating === "all" || r.rating === Number(rating);
      const matchStatus = status === "all" || r.status.toLowerCase() === status;
      const matchSearch =
        !q ||
        (r.customer?.name ?? "").toLowerCase().includes(q) ||
        (r.providerBusiness?.businessName ?? "").toLowerCase().includes(q) ||
        (r.foodItem?.name ?? "").toLowerCase().includes(q) ||
        (r.comment ?? "").toLowerCase().includes(q);
      return matchRating && matchStatus && matchSearch;
    });
  }, [reviews, rating, status, search]);

  const stats = useMemo(() => {
    const dist = [0, 0, 0, 0, 0];
    let sum = 0;
    for (const r of reviews) {
      if (r.rating >= 1 && r.rating <= 5) dist[5 - r.rating]++;
      sum += r.rating;
    }
    return { avg: reviews.length ? sum / reviews.length : 0, dist, total: reviews.length };
  }, [reviews]);

  const toggle = async (r: AdminReviewRow) => {
    const isVisible = r.status.toUpperCase() === "VISIBLE";
    const next = isVisible ? "HIDDEN" : "VISIBLE";
    try {
      await apiPatch(`/api/admin/reviews/${r.id}`, { status: next });
      refetch();
      toast(`Review ${next === "HIDDEN" ? "hidden" : "restored"}`, "info");
      if (selected?.id === r.id) setSelected({ ...r, status: next });
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader title="Reviews" subtitle={`${stats.total} reviews · ${stats.avg.toFixed(1)} average rating`} />

      <div className="mb-5 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <p className="text-sm text-zinc-500">Average rating</p>
          <p className="mt-1 text-3xl font-bold text-zinc-900">{stats.avg.toFixed(1)}</p>
          <div className="mt-2 flex gap-0.5 text-amber-400">{"★".repeat(Math.round(stats.avg))}{"☆".repeat(5 - Math.round(stats.avg))}</div>
          <div className="mt-4 space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => (
              <div key={star} className="flex items-center gap-2 text-xs text-zinc-500">
                <span className="w-3">{star}</span>
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${stats.total ? (stats.dist[5 - star] / stats.total) * 100 : 0}%` }} />
                </div>
                <span className="w-6 text-right">{stats.dist[5 - star]}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-zinc-900">Filters</h2>
          <div className="flex flex-wrap gap-1.5">
            {ratingTabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setRating(t.key)}
                className={cn("rounded-full px-3 py-1.5 text-sm font-medium transition-colors", rating === t.key ? "bg-zinc-900 text-white" : "bg-muted text-zinc-600 hover:bg-zinc-200")}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input className="pl-9" placeholder="Search reviews..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44">
              <option value="all">All statuses</option>
              <option value="visible">Visible</option>
              <option value="hidden">Hidden</option>
            </Select>
          </div>
        </Card>
      </div>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState title="No reviews" description="Reviews matching your filters will appear here." />
        ) : (
          <Table head={["Customer", "Provider / Item", "Rating", "Review", "Date", "Status", ""]}>
            {filtered.map((r) => {
              const isHidden = r.status.toUpperCase() === "HIDDEN";
              const custName = r.customer?.name ?? "Customer";
              return (
                <tr key={r.id} className={cn("transition-colors hover:bg-muted/40", isHidden && "opacity-50")}>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={custName} className="h-8 w-8 text-xs" />
                      <span className="font-medium text-zinc-800">{custName}</span>
                    </div>
                  </Td>
                  <Td className="max-w-48">
                    <p className="truncate text-sm text-zinc-600">{r.providerBusiness?.businessName ?? "—"}</p>
                    <p className="truncate text-xs text-zinc-400">{r.foodItem?.name ?? "General"}</p>
                  </Td>
                  <Td><span className="text-amber-500">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span></Td>
                  <Td className="max-w-56">
                    <p className="truncate text-sm text-zinc-600">{r.comment ?? "—"}</p>
                    {r.reply && <p className="mt-0.5 truncate text-xs text-zinc-400">↳ {r.reply}</p>}
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-zinc-500">{formatDayLabel(r.createdAt.slice(0, 10))}</Td>
                  <Td><AdminStatusBadge status={r.status.toLowerCase()} /></Td>
                  <Td>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setSelected(r)}><Eye className="h-3 w-3" /></Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className={cn("h-7 px-2 text-xs", !isHidden ? "text-amber-600 hover:bg-amber-50" : "text-emerald-600 hover:bg-emerald-50")}
                        onClick={() => toggle(r)}
                      >
                        {!isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setSelected(null)}>
          <Card className="w-full max-w-lg p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center gap-3">
              <Avatar name={selected.customer?.name ?? "Customer"} className="h-11 w-11" />
              <div className="flex-1">
                <p className="font-medium text-zinc-900">{selected.customer?.name ?? "Customer"}</p>
                <p className="text-xs text-zinc-400">{selected.providerBusiness?.businessName ?? "—"} · {selected.foodItem?.name ?? "General"}</p>
              </div>
              <span className="text-amber-500">{"★".repeat(selected.rating)}</span>
            </div>
            <p className="rounded-lg bg-muted/50 p-4 text-sm text-zinc-700">{selected.comment ?? "No comment provided."}</p>
            {selected.reply && (
              <div className="mt-3 rounded-lg border border-border p-3">
                <p className="text-xs font-semibold text-zinc-500">Provider reply</p>
                <p className="mt-1 text-sm text-zinc-600">{selected.reply}</p>
              </div>
            )}
            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs text-zinc-400">{formatDayLabel(selected.createdAt.slice(0, 10))} · <AdminStatusBadge status={selected.status.toLowerCase()} /></p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => toggle(selected)}>
                  {selected.status.toUpperCase() === "VISIBLE" ? <><EyeOff className="h-4 w-4" /> Hide</> : <><Eye className="h-4 w-4" /> Restore</>}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>Close</Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
