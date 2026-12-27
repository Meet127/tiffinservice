"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CreditCard, KeyRound, LogOut, Save, Store, Truck, UtensilsCrossed } from "lucide-react";
import { useSessionUser } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, Toggle } from "@/components/provider/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const sections = [
  { id: "account", label: "Account", icon: Store },
  { id: "security", label: "Security", icon: KeyRound },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "orders", label: "Orders", icon: UtensilsCrossed },
  { id: "delivery", label: "Delivery", icon: Truck },
  { id: "payments", label: "Payments", icon: CreditCard },
] as const;

export default function SettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, logout } = useSessionUser();
  const { business, refetch } = useActiveProviderBusiness();
  const [section, setSection] = useState<(typeof sections)[number]["id"]>("account");
  const [saving, setSaving] = useState(false);

  const [accountOverride, setAccountOverride] = useState<{
    ownerName: string;
    businessName: string;
    email: string;
    phone: string;
  } | null>(null);
  const [orderPrefsOverride, setOrderPrefsOverride] = useState<{
    prepTimeMinutes: number;
    deliveryMode: "DELIVERY" | "PICKUP" | "BOTH";
    baseDeliveryFee: number;
    minOrderAmount: number;
  } | null>(null);
  const [prefs, setPrefs] = useState({
    newOrderAlerts: true,
    orderUpdates: true,
    subscriptionAlerts: true,
    paymentAlerts: true,
    reviewAlerts: true,
    weeklyReport: false,
  });

  const account = accountOverride ?? {
    ownerName: user?.name ?? "",
    businessName: business?.businessName ?? "",
    email: user?.email ?? "",
    phone: business?.phone ?? user?.phone ?? "",
  };
  const setAccount = (next: typeof account) => setAccountOverride(next);

  const orderPrefs = orderPrefsOverride ?? {
    prepTimeMinutes: business?.prepTimeMinutes ?? 30,
    deliveryMode: business?.deliveryMode ?? "BOTH",
    baseDeliveryFee: Number(business?.baseDeliveryFee ?? 0),
    minOrderAmount: Number(business?.minOrderAmount ?? 0),
  };
  const setOrderPrefs = (next: typeof orderPrefs) => setOrderPrefsOverride(next);

  const saveAccount = async () => {
    if (!business) return;
    setSaving(true);
    try {
      await apiPatch(`/api/provider/businesses/${business.id}`, {
        businessName: account.businessName,
        phone: account.phone || null,
      });
      refetch();
      toast("Account settings saved", "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const saveOrderSettings = async () => {
    if (!business) return;
    setSaving(true);
    try {
      await apiPatch(`/api/provider/businesses/${business.id}`, {
        prepTimeMinutes: orderPrefs.prepTimeMinutes,
        deliveryMode: orderPrefs.deliveryMode,
        baseDeliveryFee: orderPrefs.baseDeliveryFee,
        minOrderAmount: orderPrefs.minOrderAmount,
      });
      refetch();
      toast("Order settings saved", "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout("provider");
    toast("Logged out", "info");
    router.push("/provider/login");
  };

  const prefRows: { key: keyof typeof prefs; label: string; description: string }[] = [
    { key: "newOrderAlerts", label: "New order alerts", description: "Get notified immediately when an order arrives" },
    { key: "orderUpdates", label: "Order status updates", description: "Notifications when order status changes" },
    { key: "subscriptionAlerts", label: "Subscription alerts", description: "New subscribers and renewals" },
    { key: "paymentAlerts", label: "Payment alerts", description: "Payouts, refunds and payment issues" },
    { key: "reviewAlerts", label: "Review alerts", description: "When customers leave reviews" },
    { key: "weeklyReport", label: "Weekly report", description: "Summary email every Monday" },
  ];

  return (
    <div>
      <PageHeader title="Business settings" subtitle="Manage your account and preferences" />

      <div className="grid gap-5 lg:grid-cols-4">
        <Card className="h-fit p-2 lg:col-span-1">
          <nav className="space-y-0.5">
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => setSection(s.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  section === s.id ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-muted"
                )}
              >
                <s.icon className="h-4 w-4" /> {s.label}
              </button>
            ))}
          </nav>
          <div className="mt-2 border-t border-border pt-2">
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </Card>

        <div className="lg:col-span-3">
          {section === "account" && (
            <Card className="p-5">
              <h2 className="mb-4 font-semibold text-zinc-900">Account information</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><Label>Owner name</Label><Input value={account.ownerName} disabled /></div>
                <div><Label>Business name</Label><Input value={account.businessName} onChange={(e) => setAccount({ ...account, businessName: e.target.value })} /></div>
                <div><Label>Email</Label><Input type="email" value={account.email} disabled /></div>
                <div><Label>Phone</Label><Input value={account.phone} onChange={(e) => setAccount({ ...account, phone: e.target.value })} /></div>
              </div>
              <div className="mt-5 flex justify-end">
                <Button onClick={saveAccount} disabled={saving || !business}><Save className="h-4 w-4" /> Save changes</Button>
              </div>
            </Card>
          )}

          {section === "security" && (
            <Card className="p-5">
              <h2 className="mb-1 font-semibold text-zinc-900">Change password</h2>
              <p className="text-sm text-zinc-500">Password reset/change endpoint is not yet configured in this phase.</p>
            </Card>
          )}

          {section === "notifications" && (
            <Card className="p-5">
              <h2 className="mb-4 font-semibold text-zinc-900">Notification preferences</h2>
              <div className="space-y-3">
                {prefRows.map((row) => (
                  <Toggle
                    key={row.key}
                    checked={prefs[row.key]}
                    onChange={(v) => setPrefs({ ...prefs, [row.key]: v })}
                    label={row.label}
                    description={row.description}
                  />
                ))}
              </div>
              <p className="mt-4 text-xs text-zinc-400">Email delivery preferences will sync once production email is configured.</p>
            </Card>
          )}

          {section === "orders" && (
            <Card className="p-5">
              <h2 className="mb-4 font-semibold text-zinc-900">Order settings</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Minimum prep time (minutes)</Label>
                  <Select value={String(orderPrefs.prepTimeMinutes)} onChange={(e) => setOrderPrefs({ ...orderPrefs, prepTimeMinutes: Number(e.target.value) })}>
                    {[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
                  </Select>
                </div>
                <div>
                  <Label>Fulfillment mode</Label>
                  <Select value={orderPrefs.deliveryMode} onChange={(e) => setOrderPrefs({ ...orderPrefs, deliveryMode: e.target.value as "DELIVERY" | "PICKUP" | "BOTH" })}>
                    <option value="BOTH">Delivery & Pickup</option>
                    <option value="DELIVERY">Delivery only</option>
                    <option value="PICKUP">Pickup only</option>
                  </Select>
                </div>
                <div>
                  <Label>Base delivery fee (₹)</Label>
                  <Input type="number" min={0} value={orderPrefs.baseDeliveryFee} onChange={(e) => setOrderPrefs({ ...orderPrefs, baseDeliveryFee: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Minimum order amount (₹)</Label>
                  <Input type="number" min={0} value={orderPrefs.minOrderAmount} onChange={(e) => setOrderPrefs({ ...orderPrefs, minOrderAmount: Number(e.target.value) })} />
                </div>
              </div>
              <div className="mt-5 flex justify-end">
                <Button onClick={saveOrderSettings} disabled={saving || !business}><Save className="h-4 w-4" /> Save settings</Button>
              </div>
            </Card>
          )}

          {section === "delivery" && (
            <Card className="p-5">
              <h2 className="mb-4 font-semibold text-zinc-900">Delivery settings</h2>
              <div className="rounded-xl border border-border p-4">
                <Label>Delivery areas & charges</Label>
                <p className="text-sm text-zinc-500">Manage delivery areas and charges in <a href="/provider/service-areas" className="text-brand-600 hover:underline">Service areas</a>.</p>
              </div>
            </Card>
          )}

          {section === "payments" && (
            <Card className="p-5">
              <h2 className="mb-1 font-semibold text-zinc-900">Payout account</h2>
              <p className="text-sm text-zinc-500">Payout bank accounts and automated settlements are not yet configured. Payment gateway integration is scheduled for a future phase.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
