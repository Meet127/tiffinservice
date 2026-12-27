"use client";

import { useState } from "react";
import { Bike, MapPin, Pencil, Plus, Store, Trash2 } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiPut, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, Table, Td, StatusBadge } from "@/components/provider/shared";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

type ServiceAreaRow = {
  id: string;
  deliveryAvailable: boolean;
  deliveryFee: string | number;
  minOrderAmount: string | number;
  isActive: boolean;
  location: { id: string; name: string; type: string; pincode: string | null };
};

export default function ServiceAreasPage() {
  const { business } = useActiveProviderBusiness();
  const { data: res, refetch } = useApiData<{ data: ServiceAreaRow[] }>(
    business ? `/api/provider/businesses/${business.id}/service-areas` : null
  );
  const { toast } = useToast();
  const [editing, setEditing] = useState<ServiceAreaRow | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ locationId: "", deliveryAvailable: true, deliveryFee: 20, minOrderAmount: 99 });

  const serviceAreas = res?.data ?? [];
  const deliveryAreas = serviceAreas.filter((a) => a.deliveryAvailable);

  const startNew = () => {
    setIsNew(true);
    setEditing(null);
    setForm({ locationId: "", deliveryAvailable: true, deliveryFee: 20, minOrderAmount: 99 });
  };

  const startEdit = (a: ServiceAreaRow) => {
    setIsNew(false);
    setEditing(a);
    setForm({
      locationId: a.location.id,
      deliveryAvailable: a.deliveryAvailable,
      deliveryFee: Number(a.deliveryFee ?? 0),
      minOrderAmount: Number(a.minOrderAmount ?? 0),
    });
  };

  const persist = async (next: Array<{ locationId: string; deliveryAvailable: boolean; deliveryFee: number; minOrderAmount: number; isActive: boolean }>) => {
    if (!business) return;
    setSaving(true);
    try {
      await apiPut(`/api/provider/businesses/${business.id}/service-areas`, { serviceAreas: next });
      refetch();
      return true;
    } catch (err) {
      toast(getErrorMessage(err), "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!form.locationId.trim()) {
      toast("Location ID is required", "error");
      return;
    }
    const existingPayload = serviceAreas.map((a) => ({
      locationId: a.location.id,
      deliveryAvailable: a.deliveryAvailable,
      deliveryFee: Number(a.deliveryFee ?? 0),
      minOrderAmount: Number(a.minOrderAmount ?? 0),
      isActive: a.isActive,
    }));

    const next = isNew
      ? [...existingPayload, { ...form, isActive: true }]
      : existingPayload.map((a) => (a.locationId === editing?.location.id ? { ...form, isActive: true } : a));

    const ok = await persist(next);
    if (ok) {
      toast(isNew ? "Service area added" : "Service area updated");
      setIsNew(false);
      setEditing(null);
    }
  };

  const remove = async (area: ServiceAreaRow) => {
    const next = serviceAreas
      .filter((x) => x.id !== area.id)
      .map((a) => ({
        locationId: a.location.id,
        deliveryAvailable: a.deliveryAvailable,
        deliveryFee: Number(a.deliveryFee ?? 0),
        minOrderAmount: Number(a.minOrderAmount ?? 0),
        isActive: a.isActive,
      }));
    const ok = await persist(next);
    if (ok) toast(`${area.location.name} removed`, "info");
  };

  const minCharge =
    serviceAreas.length > 0
      ? Math.min(...serviceAreas.map((a) => Number(a.deliveryFee ?? 0)))
      : null;

  return (
    <div>
      <PageHeader
        title="Service areas"
        subtitle="Areas where customers can order from you"
        actions={<Button size="sm" onClick={startNew} disabled={!business}><Plus className="h-4 w-4" /> Add area</Button>}
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-zinc-900">{serviceAreas.length}</p>
          <p className="text-xs text-zinc-500">Total areas</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600">{deliveryAreas.length}</p>
          <p className="text-xs text-zinc-500">Delivery enabled</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-zinc-900">{minCharge !== null ? `₹${minCharge}` : "—"}</p>
          <p className="text-xs text-zinc-500">Min delivery charge</p>
        </Card>
      </div>

      {(isNew || editing) && (
        <Card className="mb-5 border-brand-200 bg-brand-50/30 p-5">
          <h3 className="mb-4 font-semibold text-zinc-900">{isNew ? "Add service area" : `Edit ${editing?.location.name}`}</h3>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <Label>Location ID (from admin locations)</Label>
              <Input value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })} placeholder="Paste active location ID" disabled={!isNew} />
            </div>
            <div>
              <Label>Delivery charge (₹)</Label>
              <Input type="number" min={0} value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Min order (₹)</Label>
              <Input type="number" min={0} value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })} />
            </div>
          </div>
          <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={form.deliveryAvailable}
              onChange={(e) => setForm({ ...form, deliveryAvailable: e.target.checked })}
              className="h-4 w-4 accent-brand-500"
            />
            Home delivery available in this area
          </label>
          <div className="mt-4 flex gap-2">
            <Button size="sm" onClick={save} disabled={saving}>{saving ? "Saving..." : isNew ? "Add area" : "Save changes"}</Button>
            <Button size="sm" variant="ghost" onClick={() => { setIsNew(false); setEditing(null); }}>Cancel</Button>
          </div>
        </Card>
      )}

      <Card>
        {serviceAreas.length === 0 ? (
          <EmptyState
            icon={<MapPin className="h-12 w-12" />}
            title="No service areas"
            description="Add areas where you deliver tiffin to start receiving orders."
            action={<Button size="sm" onClick={startNew} disabled={!business}><Plus className="h-4 w-4" /> Add area</Button>}
          />
        ) : (
          <Table head={["Area", "Delivery", "Charge", "Min order", "Status", "Actions"]}>
            {serviceAreas.map((a) => (
              <tr key={a.id} className="hover:bg-muted/30">
                <Td className="font-medium text-zinc-900">
                  <span className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brand-500" />{a.location.name}</span>
                </Td>
                <Td>
                  {a.deliveryAvailable ? (
                    <span className="flex items-center gap-1 text-emerald-700"><Bike className="h-3.5 w-3.5" /> Yes</span>
                  ) : (
                    <span className="flex items-center gap-1 text-zinc-400"><Store className="h-3.5 w-3.5" /> Pickup only</span>
                  )}
                </Td>
                <Td>{a.deliveryAvailable ? `₹${Number(a.deliveryFee ?? 0)}` : "—"}</Td>
                <Td>₹{Number(a.minOrderAmount ?? 0)}</Td>
                <Td><StatusBadge status={a.isActive ? "active" : "paused"} /></Td>
                <Td>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => startEdit(a)} aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="ghost" className="h-8 px-2 text-red-500 hover:bg-red-50" onClick={() => remove(a)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
