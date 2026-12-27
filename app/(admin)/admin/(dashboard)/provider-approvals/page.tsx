"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, MessageSquareWarning, X } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge } from "@/components/admin/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel, cn } from "@/lib/utils";

type VerificationRow = {
  id: string;
  status: string;
  submittedAt: string | null;
  infoRequestedNotes?: string | null;
  rejectionReason?: string | null;
  providerBusiness?: {
    id: string;
    businessName: string;
    businessType?: string;
    city?: string | null;
    pincode?: string | null;
    phone?: string | null;
    addressLine1?: string | null;
    coverImageUrl?: string | null;
    providerProfile?: { displayName?: string | null; user?: { email?: string | null; phone?: string | null } | null } | null;
  } | null;
  documents?: Array<{ id: string; documentType: string; status: string }>;
};

export default function ProviderApprovalsPage() {
  const { data: res, refetch } = useApiData<{ data: VerificationRow[] }>("/api/admin/verification?page=1&pageSize=100");
  const { toast } = useToast();
  const [tab, setTab] = useState<"pending" | "all">("pending");
  const [expanded, setExpanded] = useState<string | null>(null);

  const applications = res?.data ?? [];
  const filtered = applications.filter(
    (a) =>
      tab === "all" ||
      ["PENDING", "SUBMITTED", "UNDER_REVIEW", "INFO_REQUESTED"].includes(a.status.toUpperCase())
  );

  const act = async (appId: string, action: "approve" | "reject" | "request-info", name: string) => {
    try {
      if (action === "approve") {
        await apiPost(`/api/admin/verification/${appId}/approve`);
      } else if (action === "reject") {
        const reason = prompt("Reason for rejection:");
        if (!reason) return;
        await apiPost(`/api/admin/verification/${appId}/reject`, { reason });
      } else {
        const notes = prompt("What additional information do you need?");
        if (!notes) return;
        await apiPost(`/api/admin/verification/${appId}/request-info`, { notes });
      }
      refetch();
      toast(`Application ${action.replace("-", " ")} — ${name}`, action === "approve" ? "success" : "info");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader
        title="Provider approvals"
        subtitle="Review and approve new provider applications"
        actions={
          <Link href="/admin/provider-verification" className={buttonClasses({ size: "sm", variant: "outline" })}>
            Full verification queue
          </Link>
        }
      />

      <Card className="mb-4 p-3">
        <div className="flex gap-1.5">
          {(["pending", "all"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium capitalize transition-colors",
                tab === t ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-muted"
              )}
            >
              {t === "pending" ? "Needs review" : "All applications"}
            </button>
          ))}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No applications" description="New provider applications will appear here for review." />
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => {
            const b = app.providerBusiness;
            const name = b?.businessName ?? app.id;
            const isOpen = expanded === app.id;
            const st = app.status.toUpperCase();
            return (
              <Card key={app.id} className="overflow-hidden">
                <button className="flex w-full flex-wrap items-center gap-3 p-4 text-left sm:px-5" onClick={() => setExpanded(isOpen ? null : app.id)}>
                  <FoodImage src={b?.coverImageUrl ?? ""} alt={name} width={44} height={44} className="h-11 w-11 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-zinc-900">{name}</span>
                      <AdminStatusBadge status={st.toLowerCase()} />
                    </div>
                    <p className="mt-0.5 text-sm text-zinc-500">
                      {b?.providerProfile?.displayName ?? "Owner"} · {b?.phone ?? b?.providerProfile?.user?.phone ?? "—"} · {b?.city ?? "—"}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {app.submittedAt ? `Submitted ${formatDayLabel(app.submittedAt.slice(0, 10))}` : "Draft"}
                    </p>
                  </div>
                  <ChevronDown className={cn("h-5 w-5 text-zinc-400 transition-transform", isOpen && "rotate-180")} />
                </button>

                {isOpen && (
                  <div className="border-t border-border bg-muted/30 px-4 py-4 sm:px-5">
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div>
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Business info</h4>
                        <dl className="space-y-1.5 text-sm">
                          <div className="flex justify-between"><dt className="text-zinc-500">Type</dt><dd className="capitalize text-zinc-800">{(b?.businessType ?? "—").replace("_", " ").toLowerCase()}</dd></div>
                          <div className="flex justify-between"><dt className="text-zinc-500">Email</dt><dd className="text-zinc-800">{b?.providerProfile?.user?.email ?? "—"}</dd></div>
                          <div className="flex justify-between"><dt className="text-zinc-500">Address</dt><dd className="text-right text-zinc-800">{b?.addressLine1 ?? "—"}</dd></div>
                          <div className="flex justify-between"><dt className="text-zinc-500">Pincode</dt><dd className="text-zinc-800">{b?.pincode ?? "—"}</dd></div>
                        </dl>
                      </div>
                      <div>
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Documents</h4>
                        <div className="space-y-1.5">
                          {(app.documents ?? []).length === 0 ? (
                            <p className="text-sm text-zinc-400">No documents listed yet.</p>
                          ) : (
                            app.documents!.map((d) => (
                              <div key={d.id} className="flex items-center justify-between rounded-lg border border-border bg-white px-3 py-2 text-sm">
                                <span className="text-zinc-700">{d.documentType}</span>
                                <AdminStatusBadge status={d.status.toLowerCase()} />
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {["PENDING", "SUBMITTED", "UNDER_REVIEW", "INFO_REQUESTED"].includes(st) && (
                      <div className="mt-4 border-t border-border pt-4">
                        {st === "INFO_REQUESTED" && app.infoRequestedNotes && (
                          <div className="mb-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-700">
                            <MessageSquareWarning className="mr-1 inline h-4 w-4" />
                            {app.infoRequestedNotes}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <Button size="sm" onClick={() => act(app.id, "approve", name)}>
                            <Check className="h-3.5 w-3.5" /> Approve provider
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => act(app.id, "request-info", name)}>
                            Request info
                          </Button>
                          <Button size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => act(app.id, "reject", name)}>
                            <X className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
