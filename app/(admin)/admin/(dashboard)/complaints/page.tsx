"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Eye, MessageSquare, Search } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Avatar } from "@/components/shared/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel, cn } from "@/lib/utils";

type ComplaintRow = {
  id: string;
  ticketNumber?: string;
  category?: string;
  priority?: string;
  status: string;
  subject?: string | null;
  description: string;
  createdAt: string;
  customer?: { name?: string | null } | null;
  providerBusiness?: { businessName?: string | null } | null;
  notes?: Array<{ id: string; note: string; createdAt: string }>;
};

const statusTabs = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In progress" },
  { key: "resolved", label: "Resolved" },
  { key: "rejected", label: "Rejected" },
] as const;

const priorityStyles: Record<string, string> = {
  low: "bg-zinc-100 text-zinc-500",
  medium: "bg-blue-50 text-blue-700",
  high: "bg-red-50 text-red-600",
};

export default function AdminComplaintsPage() {
  const { data: res, refetch } = useApiData<{ data: ComplaintRow[] }>("/api/admin/complaints?page=1&pageSize=100");
  const { toast } = useToast();
  const [tab, setTab] = useState<(typeof statusTabs)[number]["key"]>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ComplaintRow | null>(null);
  const [note, setNote] = useState("");

  const complaints = useMemo(() => res?.data ?? [], [res]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      const st = c.status.toLowerCase();
      const matchTab = tab === "all" || st === tab;
      const matchSearch =
        !q ||
        c.id.toLowerCase().includes(q) ||
        (c.customer?.name ?? "").toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q);
      return matchTab && matchSearch;
    });
  }, [complaints, tab, search]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: complaints.length };
    for (const x of complaints) {
      const k = x.status.toLowerCase();
      c[k] = (c[k] ?? 0) + 1;
    }
    return c;
  }, [complaints]);

  const act = async (c: ComplaintRow, status: string) => {
    try {
      await apiPatch(`/api/admin/complaints/${c.id}`, { status });
      refetch();
      toast(`Complaint ${status.toLowerCase().replace("_", " ")}`, "success");
      setSelected({ ...c, status });
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const addNote = async () => {
    if (!note.trim() || !selected) return;
    try {
      const created = await apiPost<{ id: string; note: string; createdAt: string }>(
        `/api/admin/complaints/${selected.id}/notes`,
        { note: note.trim() }
      );
      refetch();
      toast("Note added", "success");
      setNote("");
      setSelected({ ...selected, notes: [...(selected.notes ?? []), created] });
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader title="Complaints" subtitle="Customer and provider issue tracking" />

      <Card className="mb-4 p-3">
        <div className="flex gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {statusTabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                tab === t.key ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-muted"
              )}
            >
              {t.label}
              <span className={cn("rounded-full px-1.5 text-[10px]", tab === t.key ? "bg-white/20" : "bg-muted")}>{counts[t.key] ?? 0}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search complaints..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<AlertTriangle className="h-10 w-10" />} title="No complaints" description="Complaints matching your filters will appear here." />
        ) : (
          <Table head={["Complaint", "From", "Provider", "Category", "Priority", "Date", "Status", ""]}>
            {filtered.map((c) => {
              const prio = (c.priority ?? "medium").toLowerCase();
              const custName = c.customer?.name ?? "Customer";
              return (
                <tr key={c.id} className="transition-colors hover:bg-muted/40">
                  <Td>
                    <p className="font-mono text-xs text-zinc-500">{c.ticketNumber ?? c.id.slice(0, 8).toUpperCase()}</p>
                    <p className="max-w-56 truncate text-sm font-medium text-zinc-800">{c.subject ?? c.description}</p>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <Avatar name={custName} className="h-7 w-7 text-[10px]" />
                      <p className="text-sm text-zinc-700">{custName}</p>
                    </div>
                  </Td>
                  <Td className="max-w-36 truncate text-zinc-500">{c.providerBusiness?.businessName ?? "—"}</Td>
                  <Td><Badge className="bg-muted text-zinc-600">{(c.category ?? "other").replace("_", " ")}</Badge></Td>
                  <Td><Badge className={priorityStyles[prio] ?? priorityStyles.medium}>{prio}</Badge></Td>
                  <Td className="whitespace-nowrap text-xs text-zinc-500">{formatDayLabel(c.createdAt.slice(0, 10))}</Td>
                  <Td><AdminStatusBadge status={c.status.toLowerCase()} /></Td>
                  <Td><Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setSelected(c)}><Eye className="h-3.5 w-3.5" /></Button></Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setSelected(null)}>
          <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between">
              <div>
                <p className="font-mono text-xs text-zinc-400">{selected.ticketNumber ?? selected.id.slice(0, 8).toUpperCase()}</p>
                <h2 className="text-lg font-bold text-zinc-900">{selected.subject ?? "Complaint"}</h2>
              </div>
              <AdminStatusBadge status={selected.status.toLowerCase()} />
            </div>

            <div className="mt-2 rounded-lg border border-border p-4">
              <p className="text-sm leading-relaxed text-zinc-700">{selected.description}</p>
              <p className="mt-2 text-xs text-zinc-400">Filed {formatDayLabel(selected.createdAt.slice(0, 10))}</p>
            </div>

            {(selected.notes?.length ?? 0) > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-sm font-semibold text-zinc-700">Internal notes</p>
                <div className="space-y-2">
                  {selected.notes!.map((n) => (
                    <div key={n.id} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{n.note}</div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <Label>Add internal note</Label>
              <div className="mt-1 flex gap-2">
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note..." onKeyDown={(e) => e.key === "Enter" && addNote()} />
                <Button size="sm" variant="outline" onClick={addNote} disabled={!note.trim()}><MessageSquare className="h-4 w-4" /></Button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
              {selected.status.toUpperCase() === "OPEN" && (
                <Button size="sm" onClick={() => act(selected, "IN_PROGRESS")}><Clock className="h-4 w-4" /> Start investigation</Button>
              )}
              {["OPEN", "IN_PROGRESS"].includes(selected.status.toUpperCase()) && (
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => act(selected, "RESOLVED")}><CheckCircle2 className="h-4 w-4" /> Resolve</Button>
              )}
              {selected.status.toUpperCase() === "RESOLVED" && (
                <Button size="sm" variant="outline" onClick={() => act(selected, "REJECTED")}>Mark rejected</Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>Close</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
