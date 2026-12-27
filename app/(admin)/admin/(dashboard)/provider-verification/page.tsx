"use client";

import { useState } from "react";
import { Check, Eye, FileText, RotateCcw, X } from "lucide-react";
import { apiGet, apiPost, getErrorMessage } from "@/lib/api/client";
import { useApiData } from "@/lib/api/hooks";
import type { PaginatedResponse } from "@/lib/api/types";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge } from "@/components/admin/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { Textarea } from "@/components/ui/input";
import { formatDayLabel, cn } from "@/lib/utils";

type ApiVerificationQueueItem = {
  id: string;
  status: string;
  submittedAt: string | null;
  rejectionReason: string | null;
  providerBusiness: {
    id: string;
    businessName: string;
    businessType: string;
    city: string | null;
    state: string | null;
    pincode: string | null;
    coverImageUrl?: string | null;
    providerProfile: { user: { name: string; phone: string | null } };
    _count: { documents: number };
  };
};

type ApiVerificationDetail = {
  id: string;
  businessName: string;
  documents: Array<{ id: string; type: string; title: string | null; status: string }>;
};

export default function ProviderVerificationPage() {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, refetch } = useApiData<PaginatedResponse<ApiVerificationQueueItem>>(
    "/api/admin/verification",
    { status: "PENDING", page: 1, pageSize: 50 }
  );

  const queue = data?.data ?? [];
  const selected = queue.find((p) => p.providerBusiness.id === selectedId) ?? queue[0];

  const { data: detail } = useApiData<ApiVerificationDetail>(
    selected ? `/api/admin/verification/${encodeURIComponent(selected.providerBusiness.id)}` : null
  );

  const openDocument = async (businessId: string, docId: string) => {
    try {
      const res = await apiGet<{ downloadUrl?: string; fileUrl?: string }>(
        `/api/admin/verification/${encodeURIComponent(businessId)}/documents/${encodeURIComponent(docId)}/file`
      );
      const url = res.downloadUrl ?? res.fileUrl;
      if (url) window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast(getErrorMessage(err, "Failed to open document"), "error");
    }
  };

  const approve = async (businessId: string, name: string) => {
    setBusy(true);
    try {
      await apiPost(`/api/admin/verification/${encodeURIComponent(businessId)}/approve`, {});
      toast(`${name} verification approved`, "success");
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Approval failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const reject = async (businessId: string, name: string) => {
    if (!rejectReason.trim()) return;
    setBusy(true);
    try {
      await apiPost(`/api/admin/verification/${encodeURIComponent(businessId)}/reject`, {
        reason: rejectReason.trim(),
      });
      toast(`${name} verification rejected`, "info");
      setShowReject(null);
      setRejectReason("");
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Rejection failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const requestInfo = async (businessId: string, name: string) => {
    if (!rejectReason.trim()) return;
    setBusy(true);
    try {
      await apiPost(`/api/admin/verification/${encodeURIComponent(businessId)}/request-info`, {
        notes: rejectReason.trim(),
      });
      toast(`Requested more info from ${name}`, "info");
      setShowReject(null);
      setRejectReason("");
      refetch();
    } catch (err) {
      toast(getErrorMessage(err, "Failed to request info"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Provider verification" subtitle="Review submitted documents and identity proofs" />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Queue */}
        <Card className="h-fit p-3 lg:col-span-1">
          <p className="px-2 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Verification queue ({queue.length})
          </p>
          <div className="space-y-1">
            {loading ? (
              <p className="px-3 py-6 text-sm text-zinc-400">Loading queue...</p>
            ) : queue.length === 0 ? (
              <p className="px-3 py-6 text-sm text-zinc-400">No providers pending verification.</p>
            ) : (
              queue.map((item) => {
                const p = item.providerBusiness;
                const isSelected = selected?.providerBusiness.id === p.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setSelectedId(p.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                      isSelected ? "bg-zinc-900 text-white" : "hover:bg-muted"
                    )}
                  >
                    <FoodImage src={p.coverImageUrl || ""} alt={p.businessName} width={36} height={36} className="h-9 w-9 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className={cn("truncate text-sm font-medium", isSelected ? "text-white" : "text-zinc-800")}>{p.businessName}</p>
                      <p className={cn("text-xs", isSelected ? "text-white/60" : "text-zinc-400")}>
                        {item.submittedAt ? formatDayLabel(item.submittedAt.slice(0, 10)) : "Pending"}
                      </p>
                    </div>
                    <AdminStatusBadge status={item.status.toLowerCase()} className={isSelected ? "bg-white/15 text-white" : ""} />
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Detail */}
        <div className="space-y-5 lg:col-span-2">
          {!selected ? (
            <EmptyState icon={<FileText className="h-10 w-10" />} title="Select a provider" description="Choose a provider from the queue to review their documents." />
          ) : (
            <>
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <FoodImage src={selected.providerBusiness.coverImageUrl || ""} alt={selected.providerBusiness.businessName} width={64} height={64} className="h-16 w-16 rounded-xl" />
                    <div>
                      <h2 className="text-lg font-bold text-zinc-900">{selected.providerBusiness.businessName}</h2>
                      <p className="text-sm text-zinc-500">
                        {selected.providerBusiness.providerProfile.user.name} · {selected.providerBusiness.providerProfile.user.phone ?? "No phone"}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {selected.providerBusiness.city ?? ""}{selected.providerBusiness.state ? `, ${selected.providerBusiness.state}` : ""} {selected.providerBusiness.pincode ?? ""}
                      </p>
                    </div>
                  </div>
                  <AdminStatusBadge status={selected.status.toLowerCase()} className="px-3 py-1 text-sm" />
                </div>
                <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xs text-zinc-500">Business type</p>
                    <p className="font-medium capitalize text-zinc-800">{selected.providerBusiness.businessType.replaceAll("_", " ").toLowerCase()}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xs text-zinc-500">Documents</p>
                    <p className="font-medium text-zinc-800">{selected.providerBusiness._count.documents}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xs text-zinc-500">Status</p>
                    <p className="font-medium text-zinc-800">{selected.status}</p>
                  </div>
                </div>
                {selected.rejectionReason && (
                  <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    Previous rejection: {selected.rejectionReason}
                  </p>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="mb-4 font-semibold text-zinc-900">Submitted documents</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(detail?.documents ?? []).length === 0 ? (
                    <p className="text-sm text-zinc-400">No documents submitted.</p>
                  ) : (
                    (detail?.documents ?? []).map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => openDocument(selected.providerBusiness.id, doc.id)}
                        className="flex items-center gap-3 rounded-xl border border-border p-4 text-left hover:bg-muted/40"
                      >
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-zinc-500">
                          <Eye className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-zinc-800">{doc.title || doc.type}</p>
                          <p className="text-xs text-zinc-400">{doc.type}</p>
                        </div>
                        <AdminStatusBadge status={doc.status.toLowerCase()} />
                      </button>
                    ))
                  )}
                </div>
              </Card>

              <Card className="p-5">
                <h2 className="mb-4 font-semibold text-zinc-900">Decision</h2>
                {showReject === selected.providerBusiness.id ? (
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-zinc-700">Rejection / resubmission reason</label>
                    <Textarea
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="e.g. Address proof is unclear, please upload a clearer document..."
                      className="min-h-24"
                    />
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy || !rejectReason.trim()}
                        onClick={() => reject(selected.providerBusiness.id, selected.providerBusiness.businessName)}
                      >
                        <X className="h-4 w-4" /> Reject verification
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy || !rejectReason.trim()}
                        onClick={() => requestInfo(selected.providerBusiness.id, selected.providerBusiness.businessName)}
                      >
                        <RotateCcw className="h-4 w-4" /> Request resubmission
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setShowReject(null); setRejectReason(""); }}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={busy} onClick={() => approve(selected.providerBusiness.id, selected.providerBusiness.businessName)}>
                      <Check className="h-4 w-4" /> Approve verification
                    </Button>
                    <Button variant="outline" className="border-amber-200 text-amber-700 hover:bg-amber-50" onClick={() => setShowReject(selected.providerBusiness.id)}>
                      <RotateCcw className="h-4 w-4" /> Request resubmission
                    </Button>
                    <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => setShowReject(selected.providerBusiness.id)}>
                      <X className="h-4 w-4" /> Reject
                    </Button>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
