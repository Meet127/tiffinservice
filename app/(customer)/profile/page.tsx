"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Camera, CreditCard, HelpCircle, Home, LogOut, Mail, MapPin, Phone, Plus, Shield, Store, Trash2, User } from "lucide-react";
import { apiDelete, apiGet, apiPatch, apiPost, apiUpload, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import type { Address } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

type ProfileApiResponse = {
  account: { id: string; name: string; email: string | null; phone: string | null; avatarUrl: string | null };
};

const labelIcon = { Home, Store, MapPin } as const;

export default function ProfilePage() {
  const router = useRouter();
  const { toast } = useToast();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addingAddress, setAddingAddress] = useState(false);
  const [newAddr, setNewAddr] = useState({ label: "Home", line1: "", line2: "", city: "Ahmedabad", state: "Gujarat", pincode: "", phone: "" });
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifSms, setNotifSms] = useState(true);
  const [notifPush, setNotifPush] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [pRes, aRes] = await Promise.all([
          apiGet<ProfileApiResponse>("/api/customer/profile"),
          apiGet<{ data: Address[] }>("/api/customer/addresses"),
        ]);
        if (!active) return;
        setName(pRes.account.name ?? "");
        setEmail(pRes.account.email ?? "");
        setPhone(pRes.account.phone ?? "");
        setAvatarUrl(pRes.account.avatarUrl ?? null);
        setAddresses(aRes.data ?? []);
        setNewAddr((prev) => ({ ...prev, phone: pRes.account.phone ?? "" }));
      } catch (err) {
        if (active) toast(getErrorMessage(err, "Failed to load profile"), "error");
      }
    }
    load();
    return () => { active = false; };
  }, [toast]);

  const saveProfile = async () => {
    try {
      const updated = await apiPatch<ProfileApiResponse>("/api/customer/profile", {
        name: name.trim(),
        phone: phone.trim() || null,
      });
      setName(updated.account.name);
      setPhone(updated.account.phone ?? "");
      toast("Profile updated");
    } catch (err) {
      toast(getErrorMessage(err, "Failed to update profile"), "error");
    }
  };

  const uploadAvatar = async (file: File) => {
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiUpload<{ avatarUrl: string | null }>("/api/customer/profile/avatar", fd);
      setAvatarUrl(res.avatarUrl);
      toast("Profile photo updated");
    } catch (err) {
      toast(getErrorMessage(err, "Failed to upload photo"), "error");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const addAddress = async () => {
    if (!newAddr.line1.trim() || !newAddr.pincode.trim()) {
      toast("Please enter a street address and pincode", "error");
      return;
    }
    try {
      const created = await apiPost<Address>("/api/customer/addresses", newAddr);
      setAddresses((a) => [...a, created]);
      setAddingAddress(false);
      setNewAddr({ label: "Home", line1: "", line2: "", city: "Ahmedabad", state: "Gujarat", pincode: "", phone });
      toast("Address added");
    } catch (err) {
      toast(getErrorMessage(err, "Failed to add address"), "error");
    }
  };

  const removeAddress = async (id: string) => {
    try {
      await apiDelete(`/api/customer/addresses/${id}`);
      setAddresses((a) => a.filter((x) => x.id !== id));
      toast("Address removed", "info");
    } catch (err) {
      toast(getErrorMessage(err, "Failed to remove address"), "error");
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Profile</h1>

      <div className="mt-6 space-y-6">
        {/* Personal info */}
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <User className="h-4 w-4 text-brand-500" /> Personal information
          </h2>
          <div className="mt-4 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-border bg-brand-50 text-brand-600">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <User className="h-5 w-5" />
              )}
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadAvatar(f);
                e.target.value = "";
              }}
            />
            <Button size="sm" variant="outline" disabled={uploadingAvatar} onClick={() => avatarInputRef.current?.click()}>
              <Camera className="h-4 w-4" /> {uploadingAvatar ? "Uploading..." : "Change photo"}
            </Button>
          </div>
          <div className="mt-4 space-y-4">
            <div>
              <Label>Full name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <Input value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9" />
                </div>
              </div>
              <div>
                <Label>Phone</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="pl-9" />
                </div>
              </div>
            </div>
            <Button onClick={saveProfile}>Save changes</Button>
          </div>
        </Card>

        {/* Addresses */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
              <MapPin className="h-4 w-4 text-brand-500" /> Saved addresses
            </h2>
            <Button size="sm" variant="outline" onClick={() => setAddingAddress(!addingAddress)}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
          <div className="mt-4 space-y-3">
            {addresses.map((a) => {
              const Icon = labelIcon[a.label as keyof typeof labelIcon] ?? Home;
              return (
                <div key={a.id} className="flex items-start gap-3 rounded-xl border border-border p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-zinc-900">{a.label}</p>
                    <p className="text-sm text-zinc-600">
                      {a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.city} {a.pincode}
                    </p>
                    <p className="text-xs text-zinc-400">{a.phone}</p>
                  </div>
                  <button
                    onClick={() => removeAddress(a.id)}
                    className="text-zinc-400 hover:text-red-500"
                    aria-label={`Delete ${a.label} address`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {addingAddress && (
            <div className="mt-4 space-y-3 rounded-xl border border-dashed border-zinc-300 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input placeholder="Label (Home / Office)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} />
                <Input placeholder="Phone" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} />
              </div>
              <Input placeholder="Flat / building / street" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} />
              <Input placeholder="Area / landmark (optional)" value={newAddr.line2} onChange={(e) => setNewAddr({ ...newAddr, line2: e.target.value })} />
              <div className="grid gap-3 sm:grid-cols-3">
                <Input placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} />
                <Input placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} />
                <Input placeholder="Pincode" value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={addAddress}>Save address</Button>
                <Button size="sm" variant="ghost" onClick={() => setAddingAddress(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </Card>

        {/* Settings */}
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <Bell className="h-4 w-4 text-brand-500" /> Notification preferences
          </h2>
          <div className="mt-4 space-y-3">
            {(
              [
                { key: "email", label: "Email notifications", desc: "Order confirmations & receipts", value: notifEmail, set: setNotifEmail },
                { key: "sms", label: "SMS notifications", desc: "Delivery updates on WhatsApp/SMS", value: notifSms, set: setNotifSms },
                { key: "push", label: "Push notifications", desc: "Real-time alerts in the app", value: notifPush, set: setNotifPush },
              ] as const
            ).map((n) => (
              <label key={n.key} className="flex cursor-pointer items-center justify-between rounded-lg border border-border px-4 py-3">
                <span>
                  <span className="block text-sm font-medium text-zinc-800">{n.label}</span>
                  <span className="block text-xs text-zinc-500">{n.desc}</span>
                </span>
                <input
                  type="checkbox"
                  checked={n.value}
                  onChange={(e) => n.set(e.target.checked)}
                  className="h-4 w-4 accent-brand-500"
                />
              </label>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <CreditCard className="h-4 w-4 text-brand-500" /> Payment methods
          </h2>
          <p className="mt-2 text-sm text-zinc-500">
            UPI, cards and cash on delivery are supported at checkout. Saved cards coming soon.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <Shield className="h-4 w-4 text-brand-500" /> Help & support
          </h2>
          <div className="mt-3 space-y-2 text-sm">
            <p className="flex items-center gap-2 text-zinc-600"><HelpCircle className="h-4 w-4 text-zinc-400" /> Help centre & FAQs</p>
            <p className="flex items-center gap-2 text-zinc-600"><Phone className="h-4 w-4 text-zinc-400" /> +91 98765 43210 (9 AM – 9 PM)</p>
          </div>
        </Card>

        <Button
          variant="outline"
          className="w-full border-red-200 text-red-600 hover:bg-red-50"
          onClick={async () => {
            try {
              await apiPost("/api/auth/customer/logout");
              toast("Logged out", "info");
              router.push("/login");
              router.refresh();
            } catch (err) {
              toast(getErrorMessage(err, "Logout failed"), "error");
            }
          }}
        >
          <LogOut className="h-4 w-4" /> Log out
        </Button>
      </div>
    </div>
  );
}
