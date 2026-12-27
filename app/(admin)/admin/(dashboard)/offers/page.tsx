"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Ticket, Trash2 } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiDelete, apiPatch, apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel, formatINR, cn } from "@/lib/utils";

type CouponRow = {
  id: string;
  code: string;
  title?: string | null;
  discountType: string;
  discountValue: string | number;
  minOrderAmount: string | number;
  maxDiscount: string | number | null;
  usageLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
};

const emptyForm = {
  title: "",
  code: "",
  discountType: "PERCENT",
  discountValue: 10,
  minOrderAmount: 0,
  maxDiscount: 0,
  startsAt: new Date().toISOString().slice(0, 10),
  endsAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  usageLimit: 100,
  isActive: true,
};

export default function AdminOffersPage() {
  const { data: res, refetch } = useApiData<{ data: CouponRow[] }>("/api/admin/coupons?page=1&pageSize=100");
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<CouponRow | null>(null);
  const [form, setForm] = useState(emptyForm);

  const offers = useMemo(() => res?.data ?? [], [res]);

  const filtered = useMemo(
    () =>
      offers.filter((o) => {
        const matchSearch =
          !search ||
          (o.title ?? "").toLowerCase().includes(search.toLowerCase()) ||
          o.code.toLowerCase().includes(search.toLowerCase());
        const st = o.isActive ? "active" : "paused";
        const matchStatus = status === "all" || st === status;
        return matchSearch && matchStatus;
      }),
    [offers, search, status]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (o: CouponRow) => {
    setEditing(o);
    setForm({
      title: o.title ?? o.code,
      code: o.code,
      discountType: o.discountType.toUpperCase(),
      discountValue: Number(o.discountValue ?? 0),
      minOrderAmount: Number(o.minOrderAmount ?? 0),
      maxDiscount: Number(o.maxDiscount ?? 0),
      startsAt: o.startsAt ? o.startsAt.slice(0, 10) : emptyForm.startsAt,
      endsAt: o.endsAt ? o.endsAt.slice(0, 10) : emptyForm.endsAt,
      usageLimit: o.usageLimit ?? 0,
      isActive: o.isActive,
    });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.code.trim()) {
      toast("Coupon code is required", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        title: form.title.trim() || form.code.trim().toUpperCase(),
        discountType: form.discountType,
        discountValue: form.discountValue,
        minOrderAmount: form.minOrderAmount,
        maxDiscount: form.maxDiscount > 0 ? form.maxDiscount : null,
        usageLimit: form.usageLimit > 0 ? form.usageLimit : null,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        isActive: form.isActive,
      };
      if (editing) {
        await apiPatch(`/api/admin/coupons/${editing.id}`, payload);
        toast("Offer updated", "success");
      } else {
        await apiPost("/api/admin/coupons", payload);
        toast("Offer created", "success");
      }
      refetch();
      setShowForm(false);
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (o: CouponRow) => {
    try {
      await apiPatch(`/api/admin/coupons/${o.id}`, { isActive: !o.isActive });
      refetch();
      toast(`Offer ${!o.isActive ? "activated" : "paused"}`, "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const handleDelete = async (o: CouponRow) => {
    try {
      await apiDelete(`/api/admin/coupons/${o.id}`);
      refetch();
      toast("Offer deleted", "info");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader
        title="Coupons & offers"
        subtitle={`${offers.length} platform offers`}
        actions={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Create offer</Button>}
      />

      {showForm && (
        <Card className="mb-5 p-5">
          <h2 className="mb-4 font-semibold text-zinc-900">{editing ? "Edit offer" : "New offer"}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><Label>Offer title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Weekend Special" /></div>
            <div><Label>Coupon code *</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="TIFFIN20" /></div>
            <div>
              <Label>Status</Label>
              <Select value={form.isActive ? "active" : "paused"} onChange={(e) => setForm({ ...form, isActive: e.target.value === "active" })}>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
              </Select>
            </div>
            <div>
              <Label>Discount type</Label>
              <Select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
                <option value="PERCENT">Percentage (%)</option>
                <option value="FLAT">Flat amount (₹)</option>
              </Select>
            </div>
            <div><Label>Discount value *</Label><Input type="number" min={0} value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} /></div>
            <div><Label>Max discount (₹, 0 = none)</Label><Input type="number" min={0} value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: Number(e.target.value) })} /></div>
            <div><Label>Min order amount (₹)</Label><Input type="number" min={0} value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })} /></div>
            <div><Label>Usage limit (0 = unlimited)</Label><Input type="number" min={0} value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Start date</Label><Input type="date" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></div>
              <div><Label>End date</Label><Input type="date" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></div>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Create offer"}</Button>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search offers or codes..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
        </Select>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<Ticket className="h-10 w-10" />} title="No offers" description="Create your first coupon or offer." />
        ) : (
          <Table head={["Offer", "Code", "Discount", "Min order", "Validity", "Usage", "Status", ""]}>
            {filtered.map((o) => {
              const isPercent = o.discountType.toUpperCase().includes("PERCENT");
              return (
                <tr key={o.id} className="transition-colors hover:bg-muted/40">
                  <Td className="font-medium text-zinc-800">{o.title ?? o.code}</Td>
                  <Td><Badge className="bg-zinc-900 font-mono text-white">{o.code}</Badge></Td>
                  <Td className="font-medium">
                    {isPercent ? `${Number(o.discountValue)}%` : formatINR(Number(o.discountValue))}
                    {isPercent && Number(o.maxDiscount ?? 0) > 0 ? <span className="block text-[10px] text-zinc-400">max {formatINR(Number(o.maxDiscount))}</span> : null}
                  </Td>
                  <Td className="text-xs text-zinc-500">{Number(o.minOrderAmount ?? 0) > 0 ? formatINR(Number(o.minOrderAmount)) : "None"}</Td>
                  <Td className="whitespace-nowrap text-xs text-zinc-500">
                    {o.startsAt ? formatDayLabel(o.startsAt.slice(0, 10)) : "—"} → {o.endsAt ? formatDayLabel(o.endsAt.slice(0, 10)) : "—"}
                  </Td>
                  <Td>
                    {o.usageLimit ? (
                      <>
                        <div className="text-sm">{o.usedCount}/{o.usageLimit}</div>
                        <div className="h-1 w-16 overflow-hidden rounded-full bg-muted">
                          <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (o.usedCount / o.usageLimit) * 100)}%` }} />
                        </div>
                      </>
                    ) : (
                      <span className="text-sm text-zinc-500">{o.usedCount} used</span>
                    )}
                  </Td>
                  <Td><AdminStatusBadge status={o.isActive ? "active" : "paused"} /></Td>
                  <Td>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" className={cn("h-7 px-2 text-xs", !o.isActive && "border-emerald-200 text-emerald-600 hover:bg-emerald-50")} onClick={() => toggleStatus(o)}>
                        {o.isActive ? "Pause" : "Activate"}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => openEdit(o)}><Pencil className="h-3 w-3" /></Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-red-500 hover:bg-red-50" onClick={() => handleDelete(o)}>
                        <Trash2 className="h-3.5 w-3.5" />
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
