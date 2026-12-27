"use client";

import { useRouter } from "next/navigation";
import { LogOut, Shield, User } from "lucide-react";
import { useSessionUser } from "@/lib/api/hooks";
import { useToast } from "@/lib/store";
import { PageHeader } from "@/components/admin/shared";
import { Avatar } from "@/components/shared/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export default function AdminProfilePage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, logout } = useSessionUser();

  const name = user?.name ?? "Admin";
  const email = user?.email ?? "";
  const phone = user?.phone ?? "";
  const roleLabel = user?.adminProfile?.role?.name ?? "Admin";

  const handleLogout = async () => {
    await logout("admin");
    toast("Logged out", "info");
    router.push("/admin/login");
  };

  return (
    <div>
      <PageHeader title="Admin profile" subtitle="Your administrator account details" />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Card className="p-5 text-center">
            <div className="mx-auto w-fit">
              <Avatar name={name} className="h-20 w-20 text-2xl" />
            </div>
            <h2 className="mt-3 font-bold text-zinc-900">{name}</h2>
            <p className="text-sm text-zinc-500">{email}</p>
            <Badge className="mt-2 bg-brand-50 text-brand-700">{roleLabel}</Badge>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Account</h2>
            <Button variant="outline" className="w-full justify-start text-red-600 hover:bg-red-50" onClick={handleLogout}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-zinc-900">
              <User className="h-4 w-4" /> Profile information
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label>Full name</Label><Input value={name} disabled className="bg-muted" /></div>
              <div><Label>Email</Label><Input type="email" value={email} disabled className="bg-muted" /></div>
              <div><Label>Phone</Label><Input value={phone || "—"} disabled className="bg-muted" /></div>
              <div><Label>Role</Label><Input value={roleLabel} disabled className="bg-muted" /></div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-zinc-900">
              <Shield className="h-4 w-4" /> Security
            </h2>
            <p className="text-sm text-zinc-500">
              Account status: <Badge className="bg-emerald-50 text-emerald-700">{user?.status ?? "ACTIVE"}</Badge>
            </p>
            <p className="mt-2 text-xs text-zinc-400">Password change and 2FA settings are managed at the authentication provider level and are not yet exposed in this UI.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
