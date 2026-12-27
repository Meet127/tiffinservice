"use client";

import { useMemo, useState } from "react";
import { MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { cn } from "@/lib/utils";

type AdminLocationRow = {
  id: string;
  name: string;
  type: "STATE" | "CITY" | "AREA" | "PINCODE";
  pincode: string | null;
  status: string;
  parent?: { id: string; name: string } | null;
};

const typeLabels: Record<string, string> = {
  STATE: "State",
  CITY: "City",
  AREA: "Area / Locality",
  PINCODE: "Pincode",
};

export default function AdminLocationsPage() {
  const { data: res, refetch } = useApiData<{ data: AdminLocationRow[] }>("/api/admin/locations?page=1&pageSize=100");
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<AdminLocationRow | null>(null);
  const [form, setForm] = useState({ name: "", type: "AREA", parentId: "", pincode: "", status: "ACTIVE" });

  const locations = useMemo(() => res?.data ?? [], [res]);
  const parents = useMemo(() => locations.filter((l) => l.type === "STATE" || l.type === "CITY" || l.type === "AREA"), [locations]);

  const filtered = useMemo(
    () =>
      locations.filter((l) => {
        const matchSearch = !search || l.name.toLowerCase().includes(search.toLowerCase());
        const matchType = type === "all" || l.type === type;
        return matchSearch && matchType;
      }),
    [locations, search, type]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", type: "AREA", parentId: "", pincode: "", status: "ACTIVE" });
    setShowForm(true);
  };

  const openEdit = (l: AdminLocationRow) => {
    setEditing(l);
    setForm({
      name: l.name,
      type: l.type,
      parentId: l.parent?.id ?? "",
      pincode: l.pincode ?? "",
      status: l.status.toUpperCase(),
    });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.name.trim()) {
      toast("Name is required", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        parentId: form.parentId || null,
        pincode: form.pincode.trim() || null,
        status: form.status,
      };
      if (editing) {
        await apiPatch(`/api/admin/locations/${editing.id}`, payload);
        toast("Location updated", "success");
      } else {
        await apiPost("/api/admin/locations", payload);
        toast("Location added", "success");
      }
      refetch();
      setShowForm(false);
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (l: AdminLocationRow) => {
    const next = l.status.toUpperCase() === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await apiPatch(`/api/admin/locations/${l.id}`, { status: next });
      refetch();
      toast(`${l.name} ${next === "ACTIVE" ? "activated" : "deactivated"}`, "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const handleDelete = async (l: AdminLocationRow) => {
    try {
      await apiDelete(`/api/admin/locations/${l.id}`);
      refetch();
      toast("Location deleted", "info");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader
        title="Locations"
        subtitle="Serviceable cities, areas and pincodes"
        actions={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add location</Button>}
      />

      {showForm && (
        <Card className="mb-5 p-5">
          <h2 className="mb-4 font-semibold text-zinc-900">{editing ? "Edit location" : "Add location"}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>Type *</Label>
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {Object.entries(typeLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </div>
            <div>
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={form.type === "PINCODE" ? "380015" : "e.g. Satellite"} />
            </div>
            <div>
              <Label>Parent {form.type !== "STATE" && "(optional)"}</Label>
              <Select value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })} disabled={form.type === "STATE"}>
                <option value="">None</option>
                {parents.filter((p) => p.id !== editing?.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Pincode (optional)</Label>
              <Input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} placeholder="380015" />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </Select>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Add location"}</Button>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search locations..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={type} onChange={(e) => setType(e.target.value)} className="sm:w-44">
          <option value="all">All types</option>
          {Object.entries(typeLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<MapPin className="h-10 w-10" />} title="No locations" description="Add serviceable areas to expand coverage." />
        ) : (
          <Table head={["Name", "Type", "Parent", "Status", ""]}>
            {filtered.map((l) => {
              const active = l.status.toUpperCase() === "ACTIVE";
              return (
                <tr key={l.id} className="transition-colors hover:bg-muted/40">
                  <Td className="font-medium text-zinc-900">{l.name}</Td>
                  <Td><Badge className="bg-muted text-zinc-600">{typeLabels[l.type] ?? l.type}</Badge></Td>
                  <Td className="text-zinc-500">{l.parent?.name ?? "—"}</Td>
                  <Td><AdminStatusBadge status={l.status.toLowerCase()} /></Td>
                  <Td>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" className={cn("h-7 px-2 text-xs", !active && "border-emerald-200 text-emerald-600 hover:bg-emerald-50")} onClick={() => toggleStatus(l)}>
                        {active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => openEdit(l)}><Pencil className="h-3 w-3" /></Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-red-500 hover:bg-red-50" onClick={() => handleDelete(l)}>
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
