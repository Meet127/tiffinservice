"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiDelete, apiPatch, apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";

type AdminCategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  status: string;
  _count?: { foodItems?: number };
};

const categoryImages = [
  "photo-1567188040759-fb8a883dc6d8",
  "photo-1585937421612-70a008356fbe",
  "photo-1630384060421-cb4d845609af",
  "photo-1565557623262-b51c2513a641",
  "photo-1512058564366-18510be2db19",
  "photo-1546069901-ba9599a7e63c",
  "photo-1601050690597-df0568f70950",
  "photo-1623065422900-c649d2aadd2f",
];

export default function AdminCategoriesPage() {
  const { data: res, refetch } = useApiData<{ data: AdminCategoryRow[] }>("/api/admin/categories?page=1&pageSize=100");
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<AdminCategoryRow | null>(null);
  const [form, setForm] = useState({ name: "", description: "", imageIdx: 0, status: "ACTIVE" });

  const categories = useMemo(() => res?.data ?? [], [res]);

  const filtered = useMemo(
    () =>
      categories.filter((c) => {
        const matchSearch =
          !search ||
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          (c.description ?? "").toLowerCase().includes(search.toLowerCase());
        const matchStatus = status === "all" || c.status.toLowerCase() === status;
        return matchSearch && matchStatus;
      }),
    [categories, search, status]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", description: "", imageIdx: 0, status: "ACTIVE" });
    setShowForm(true);
  };

  const openEdit = (c: AdminCategoryRow) => {
    setEditing(c);
    const idx = categoryImages.findIndex((id) => (c.imageUrl ?? "").includes(id));
    setForm({
      name: c.name,
      description: c.description ?? "",
      imageIdx: idx >= 0 ? idx : 0,
      status: c.status.toUpperCase(),
    });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.name.trim()) {
      toast("Category name is required", "error");
      return;
    }
    setSaving(true);
    const imageUrl = `https://images.unsplash.com/${categoryImages[form.imageIdx]}?auto=format&fit=crop&w=400&q=80`;
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        imageUrl,
        status: form.status,
      };
      if (editing) {
        await apiPatch(`/api/admin/categories/${editing.id}`, payload);
        toast("Category updated", "success");
      } else {
        await apiPost("/api/admin/categories", payload);
        toast("Category created", "success");
      }
      refetch();
      setShowForm(false);
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: AdminCategoryRow) => {
    try {
      await apiDelete(`/api/admin/categories/${c.id}`);
      refetch();
      toast(`"${c.name}" deleted`, "info");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader
        title="Categories"
        subtitle="Food categories shown to customers"
        actions={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add category</Button>}
      />

      {showForm && (
        <Card className="mb-5 p-5">
          <h2 className="mb-4 font-semibold text-zinc-900">{editing ? "Edit category" : "New category"}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Gujarati Thali" /></div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </Select>
            </div>
            <div className="sm:col-span-2"><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What kind of food fits this category..." /></div>
            <div className="sm:col-span-2">
              <Label>Category image</Label>
              <div className="mt-1 flex flex-wrap gap-2">
                {categoryImages.map((id, i) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setForm({ ...form, imageIdx: i })}
                    className={cn(
                      "h-14 w-14 overflow-hidden rounded-lg border-2 transition-all",
                      form.imageIdx === i ? "border-zinc-900" : "border-transparent opacity-60 hover:opacity-100"
                    )}
                  >
                    <FoodImage src={`https://images.unsplash.com/${id}?auto=format&fit=crop&w=200&q=80`} alt="" width={56} height={56} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Create category"}</Button>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search categories..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<Tag className="h-10 w-10" />} title="No categories" description="Create your first food category." />
        ) : (
          <Table head={["Category", "Description", "Items", "Status", ""]}>
            {filtered.map((c) => (
              <tr key={c.id} className="transition-colors hover:bg-muted/40">
                <Td>
                  <div className="flex items-center gap-3">
                    <FoodImage src={c.imageUrl ?? ""} alt={c.name} width={40} height={40} className="h-10 w-10 rounded-lg" />
                    <span className="font-medium text-zinc-900">{c.name}</span>
                  </div>
                </Td>
                <Td className="max-w-64 truncate text-zinc-500">{c.description ?? "—"}</Td>
                <Td><Badge className="bg-muted text-zinc-600">{c._count?.foodItems ?? 0} items</Badge></Td>
                <Td><AdminStatusBadge status={c.status.toLowerCase()} /></Td>
                <Td>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => openEdit(c)}><Pencil className="h-3 w-3" /> Edit</Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-red-500 hover:bg-red-50"
                      onClick={() => handleDelete(c)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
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
