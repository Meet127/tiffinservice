"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { AuthShell } from "@/components/provider/auth-shell";
import { apiDelete, apiGet, apiPost, apiUpload, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { formatDate, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type VStatus = "VERIFIED" | "PENDING" | "REJECTED" | "UNSUBMITTED" | "INFO_REQUESTED";

type VerificationDoc = {
  id: string;
  type: string;
  title: string | null;
  status: string;
  rejectionReason: string | null;
};

type VerificationResponse = {
  businessId: string;
  businessName: string;
  verification: {
    status: VStatus;
    submittedAt: string | null;
    reviewedAt: string | null;
    rejectionReason: string | null;
    infoRequestedNotes: string | null;
  };
  documents: VerificationDoc[];
};

const statusConfig: Record<VStatus, { label: string; icon: typeof CheckCircle2; color: string; bg: string }> = {
  VERIFIED: { label: "Verified", icon: BadgeCheck, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" },
  PENDING: { label: "Under review", icon: Clock, color: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
  REJECTED: { label: "Rejected", icon: XCircle, color: "text-red-600", bg: "bg-red-50 border-red-200" },
  INFO_REQUESTED: { label: "Info requested", icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
  UNSUBMITTED: { label: "Not submitted", icon: FileText, color: "text-zinc-500", bg: "bg-zinc-50 border-zinc-200" },
};

const DOC_SLOTS = [
  { type: "FSSAI", name: "FSSAI License", description: "Valid food safety certificate", required: true },
  { type: "PAN", name: "PAN Card", description: "Business or owner PAN card", required: true },
  { type: "ADDRESS_PROOF", name: "Address Proof", description: "Utility bill or rent agreement", required: true },
  { type: "GST", name: "GST Certificate", description: "Optional if registered", required: false },
];

export default function VerificationPage() {
  const { toast } = useToast();
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [data, setData] = useState<VerificationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reload = async (id: string) => {
    const res = await apiGet<VerificationResponse>(`/api/provider/businesses/${encodeURIComponent(id)}/verification`);
    setData(res);
  };

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const list = await apiGet<{ data: Array<{ id: string }> }>("/api/provider/businesses");
        if (!active || !list.data.length) return;
        const id = list.data[0].id;
        setBusinessId(id);
        const res = await apiGet<VerificationResponse>(`/api/provider/businesses/${encodeURIComponent(id)}/verification`);
        if (active) setData(res);
      } catch (err) {
        if (active) toast(getErrorMessage(err, "Failed to load verification"), "error");
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => { active = false; };
  }, [toast]);

  const uploadDoc = async (type: string, name: string, file: File) => {
    if (!businessId) return;
    setUploading(type);
    try {
      const fd = new FormData();
      fd.append("type", type);
      fd.append("title", name);
      fd.append("file", file);
      await apiUpload(`/api/provider/businesses/${encodeURIComponent(businessId)}/documents/upload`, fd);
      toast("Document uploaded");
      await reload(businessId);
    } catch (err) {
      toast(getErrorMessage(err, "Failed to upload document"), "error");
    } finally {
      setUploading(null);
    }
  };

  const openDoc = async (docId: string) => {
    if (!businessId) return;
    try {
      const res = await apiGet<{ downloadUrl: string }>(`/api/provider/businesses/${encodeURIComponent(businessId)}/documents/${docId}/download`);
      window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast(getErrorMessage(err, "Failed to open document"), "error");
    }
  };

  const removeDoc = async (docId: string) => {
    if (!businessId) return;
    try {
      await apiDelete(`/api/provider/businesses/${encodeURIComponent(businessId)}/documents/${docId}`);
      toast("Document removed", "info");
      await reload(businessId);
    } catch (err) {
      toast(getErrorMessage(err, "Failed to remove document"), "error");
    }
  };

  const submit = async () => {
    if (!businessId) return;
    setSubmitting(true);
    try {
      await apiPost(`/api/provider/businesses/${encodeURIComponent(businessId)}/verification`);
      toast("Documents submitted for review!");
      await reload(businessId);
    } catch (err) {
      toast(getErrorMessage(err, "Failed to submit verification"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const status: VStatus = data?.verification.status ?? "UNSUBMITTED";
  const cfg = statusConfig[status] ?? statusConfig.UNSUBMITTED;
  const Icon = cfg.icon;
  const docs = data?.documents ?? [];

  return (
    <AuthShell
      wide
      title="Business verification"
      subtitle="Verify your business to start receiving orders"
      footer={
        <Link href="/provider/dashboard" className={buttonClasses({ variant: "outline" })}>
          Go to dashboard
        </Link>
      }
    >
      {loading ? (
        <Card className="h-40 animate-pulse bg-muted/40 p-4" />
      ) : (
        <>
          <Card className={cn("flex items-start gap-4 border p-4", cfg.bg)}>
            <Icon className={cn("mt-0.5 h-8 w-8 shrink-0", cfg.color)} />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className={cn("font-bold", cfg.color)}>{cfg.label}</p>
                {data && <Badge className="bg-white/70 text-zinc-600">{data.businessName}</Badge>}
              </div>
              {status === "VERIFIED" && (
                <p className="mt-1 text-sm text-emerald-700">
                  Verified on {data?.verification.reviewedAt ? formatDate(data.verification.reviewedAt) : "—"}. Your business is live on TiffinWala.
                </p>
              )}
              {status === "PENDING" && (
                <p className="mt-1 text-sm text-amber-700">
                  Submitted {data?.verification.submittedAt ? formatDate(data.verification.submittedAt) : "—"}. Our team typically reviews within 24–48 hours.
                </p>
              )}
              {status === "REJECTED" && data?.verification.rejectionReason && (
                <div className="mt-2 rounded-lg bg-red-100/60 p-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-red-700">
                    <AlertTriangle className="h-4 w-4" /> Rejection reason
                  </p>
                  <p className="mt-1 text-sm text-red-600">{data.verification.rejectionReason}</p>
                </div>
              )}
              {status === "INFO_REQUESTED" && data?.verification.infoRequestedNotes && (
                <p className="mt-1 text-sm text-amber-700">{data.verification.infoRequestedNotes}</p>
              )}
              {status === "UNSUBMITTED" && (
                <p className="mt-1 text-sm text-zinc-600">Upload the documents below and submit for review.</p>
              )}
            </div>
          </Card>

          <h2 className="mb-3 mt-6 text-sm font-semibold uppercase tracking-wide text-zinc-500">Required documents</h2>
          <div className="space-y-3">
            {DOC_SLOTS.map((slot) => {
              const existing = docs.find((d) => d.type === slot.type);
              return (
                <Card key={slot.type} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", existing ? "bg-emerald-50 text-emerald-600" : "bg-zinc-100 text-zinc-400")}>
                    {existing ? <CheckCircle2 className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-zinc-900">
                      {slot.name}
                      {slot.required ? <span className="ml-1.5 text-xs font-medium text-red-500">Required</span> : <span className="ml-1.5 text-xs text-zinc-400">Optional</span>}
                    </p>
                    <p className="text-xs text-zinc-500">{slot.description}</p>
                    {existing && <p className="mt-0.5 truncate text-xs text-emerald-600">{existing.title || existing.type} · {existing.status}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {existing && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => openDoc(existing.id)}>
                          <Download className="h-3.5 w-3.5" /> Open
                        </Button>
                        {status !== "VERIFIED" && status !== "PENDING" && (
                          <Button size="sm" variant="ghost" className="text-red-500 hover:bg-red-50" onClick={() => removeDoc(existing.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </>
                    )}
                    {status !== "VERIFIED" && status !== "PENDING" && (
                      <label className={cn(buttonClasses({ size: "sm", variant: "outline" }), "cursor-pointer")}>
                        {uploading === slot.type ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                        {existing ? "Replace" : "Upload"}
                        <input
                          type="file"
                          accept="application/pdf,image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploading !== null}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadDoc(slot.type, slot.name, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-400">{docs.length} document{docs.length === 1 ? "" : "s"} uploaded</p>
            {status !== "VERIFIED" && status !== "PENDING" && (
              <Button onClick={submit} disabled={docs.length === 0 || submitting}>
                {submitting ? "Submitting..." : status === "REJECTED" ? "Resubmit for review" : "Submit for verification"}
              </Button>
            )}
          </div>
        </>
      )}
    </AuthShell>
  );
}
