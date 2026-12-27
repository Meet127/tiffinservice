"use client";

import { useMemo, useState } from "react";
import { Plus, Search, Shield, Users } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, apiPost, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Avatar } from "@/components/shared/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel, cn } from "@/lib/utils";

type AdminRow = {
  id: string;
  status: string;
  user: { id: string; name: string; email: string | null; lastLoginAt?: string | null };
  role: { id: string; name: string; isSystem: boolean };
};

type RoleRow = {
  id: string;
  name: string;
  isSystem: boolean;
};

export default function AdminAdministratorsPage() {
  const { data: res, refetch } = useApiData<{ data: AdminRow[] }>("/api/admin/admins?page=1&pageSize=100");
  const { data: rolesRes } = useApiData<{ data: RoleRow[] }>("/api/admin/admins/roles");
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", adminRoleId: "" });

  const admins = useMemo(() => res?.data ?? [], [res]);
  const roles = rolesRes?.data ?? [];

  const filtered = useMemo(
    () =>
      admins.filter((a) => {
        const matchSearch =
          !search ||
          a.user.name.toLowerCase().includes(search.toLowerCase()) ||
          (a.user.email ?? "").toLowerCase().includes(search.toLowerCase());
        const matchRole = roleFilter === "all" || a.role.id === roleFilter;
        return matchSearch && matchRole;
      }),
    [admins, search, roleFilter]
  );

  const createAdmin = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.adminRoleId) {
      toast("Name, email, and role are required", "error");
      return;
    }
    setSaving(true);
    try {
      await apiPost("/api/admin/admins", {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password || "ChangeMe123!",
        adminRoleId: form.adminRoleId,
      });
      refetch();
      toast("Administrator added", "success");
      setShowForm(false);
      setForm({ name: "", email: "", password: "", adminRoleId: "" });
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (a: AdminRow) => {
    const next = a.status.toUpperCase() === "ACTIVE" ? "DEACTIVATED" : "ACTIVE";
    try {
      await apiPatch(`/api/admin/admins/${a.id}`, { status: next });
      refetch();
      toast(`${a.user.name} ${next === "ACTIVE" ? "activated" : "deactivated"}`, "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader
        title="Administrators"
        subtitle={`${admins.length} admin users`}
        actions={<Button size="sm" onClick={() => setShowForm(true)}><Plus className="h-4 w-4" /> Add admin</Button>}
      />

      {showForm && (
        <Card className="mb-5 p-5">
          <h2 className="mb-4 font-semibold text-zinc-900">Add administrator</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" /></div>
            <div><Label>Email *</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="admin@tiffinwala.in" /></div>
            <div><Label>Initial password</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Minimum 8 characters" /></div>
            <div>
              <Label>Role *</Label>
              <Select value={form.adminRoleId} onChange={(e) => setForm({ ...form, adminRoleId: e.target.value })}>
                <option value="">Select role...</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <Button onClick={createAdmin} disabled={saving}>{saving ? "Saving..." : "Add admin"}</Button>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search admins..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="sm:w-44">
          <option value="all">All roles</option>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Select>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<Users className="h-10 w-10" />} title="No admins" />
        ) : (
          <Table head={["Admin", "Role", "Status", "Last login", ""]}>
            {filtered.map((a) => {
              const active = a.status.toUpperCase() === "ACTIVE";
              return (
                <tr key={a.id} className="transition-colors hover:bg-muted/40">
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={a.user.name} className="h-8 w-8 text-xs" />
                      <div>
                        <p className="font-medium text-zinc-800">{a.user.name}</p>
                        <p className="text-xs text-zinc-400">{a.user.email}</p>
                      </div>
                    </div>
                  </Td>
                  <Td><Badge className="bg-zinc-900 text-white">{a.role.name}</Badge></Td>
                  <Td><AdminStatusBadge status={a.status.toLowerCase()} /></Td>
                  <Td className="text-xs text-zinc-500">
                    {a.user.lastLoginAt ? formatDayLabel(a.user.lastLoginAt.slice(0, 10)) : "Never"}
                  </Td>
                  <Td>
                    <Button
                      size="sm"
                      variant="ghost"
                      className={cn("h-7 px-2 text-xs", active ? "text-amber-600 hover:bg-amber-50" : "text-emerald-600 hover:bg-emerald-50")}
                      onClick={() => toggleStatus(a)}
                    >
                      {active ? "Deactivate" : "Activate"}
                    </Button>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <p className="mt-4 flex items-center gap-1.5 text-xs text-zinc-400">
        <Shield className="h-3.5 w-3.5" /> Role-based access control is enforced by the backend API.
      </p>
    </div>
  );
}
