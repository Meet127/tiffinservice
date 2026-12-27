"use client";

import { useRef, useState } from "react";
import { BadgeCheck, Camera, Store } from "lucide-react";
import { useApiData, useSessionUser } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiPatch, apiUpload, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader } from "@/components/provider/shared";
import { FoodImage } from "@/components/shared/food-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type BusinessDetailApi = {
  id: string;
  businessName: string;
  tagline: string | null;
  description: string | null;
  businessType: string;
  phone: string | null;
  whatsapp: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  providerProfile?: { displayName: string | null; phone: string | null };
  verification?: { status: string } | null;
};

const businessTypes: Record<string, string> = {
  HOME_KITCHEN: "Home Kitchen",
  CLOUD_KITCHEN: "Cloud Kitchen",
  RESTAURANT: "Restaurant",
  CATERER: "Caterer",
  TIFFIN_SERVICE: "Tiffin Service",
};

export default function ProviderProfilePage() {
  const { user } = useSessionUser();
  const { business } = useActiveProviderBusiness();
  const { data: detail, refetch } = useApiData<BusinessDetailApi>(
    business ? `/api/provider/businesses/${business.id}` : null
  );
  const { toast } = useToast();
  const coverInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"logo" | "cover" | null>(null);
  const [formOverride, setFormOverride] = useState<{
    businessName: string;
    ownerName: string;
    email: string;
    phone: string;
    businessType: string;
    tagline: string;
    whatsapp: string;
    description: string;
  } | null>(null);

  const form = formOverride ?? {
    businessName: detail?.businessName ?? "",
    ownerName: detail?.providerProfile?.displayName ?? user?.name ?? "",
    email: user?.email ?? "",
    phone: detail?.phone ?? detail?.providerProfile?.phone ?? "",
    businessType: detail?.businessType ?? "HOME_KITCHEN",
    tagline: detail?.tagline ?? "",
    whatsapp: detail?.whatsapp ?? "",
    description: detail?.description ?? "",
  };
  const setForm = (next: typeof form) => setFormOverride(next);

  const save = async () => {
    if (!business) return;
    setSaving(true);
    try {
      await apiPatch(`/api/provider/businesses/${business.id}`, {
        businessName: form.businessName,
        businessType: form.businessType,
        tagline: form.tagline || null,
        phone: form.phone || null,
        whatsapp: form.whatsapp || null,
        description: form.description || null,
      });
      refetch();
      toast("Profile updated");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (kind: "logo" | "cover", file: File | undefined) => {
    if (!business || !file) return;
    setUploading(kind);
    try {
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("file", file);
      await apiUpload(`/api/provider/businesses/${business.id}/images`, fd);
      refetch();
      toast(kind === "logo" ? "Logo uploaded" : "Cover photo uploaded");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setUploading(null);
    }
  };

  const isVerified = detail?.verification?.status === "APPROVED";

  return (
    <div>
      <PageHeader
        title="Business profile"
        subtitle="This information is shown to customers on your provider page"
        actions={
          isVerified ? (
            <Badge className="bg-emerald-50 px-3 py-1 text-emerald-700">
              <BadgeCheck className="mr-1 h-3.5 w-3.5" /> Verified
            </Badge>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Business details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Business name</Label>
                <Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} />
              </div>
              <div>
                <Label>Owner name</Label>
                <Input value={form.ownerName} disabled />
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" value={form.email} disabled />
              </div>
              <div>
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <Label>Business type</Label>
                <Select value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })}>
                  {Object.entries(businessTypes).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </div>
              <div>
                <Label>Tagline</Label>
                <Input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} placeholder="Fresh homemade meals daily" />
              </div>
              <div className="sm:col-span-2">
                <Label>WhatsApp number</Label>
                <Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="+91..." />
              </div>
              <div className="sm:col-span-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={4}
                />
                <p className="mt-1 text-xs text-zinc-400">{form.description.length}/500 characters</p>
              </div>
            </div>
            <Button className="mt-5" onClick={save} disabled={saving || !business}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Logo / cover */}
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Business images</h2>
            <div className="space-y-3">
              <div>
                <p className="mb-1.5 text-xs font-medium text-zinc-500">Cover photo</p>
                <div className="relative aspect-[16/7] overflow-hidden rounded-xl border border-border bg-muted/40">
                  <FoodImage src={detail?.coverImageUrl ?? ""} alt="Cover" fill />
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleImageUpload("cover", e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    disabled={uploading === "cover" || !business}
                    className="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow hover:bg-white"
                  >
                    <Camera className="h-3.5 w-3.5" /> {uploading === "cover" ? "Uploading..." : "Change"}
                  </button>
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-zinc-500">Logo</p>
                <div className="flex items-center gap-3">
                  {detail?.logoUrl ? (
                    <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-border">
                      <FoodImage src={detail.logoUrl} alt="Logo" fill />
                    </div>
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                      <Store className="h-7 w-7" />
                    </span>
                  )}
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleImageUpload("logo", e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={uploading === "logo" || !business}
                    className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-muted"
                  >
                    <Camera className="h-3.5 w-3.5" /> {uploading === "logo" ? "Uploading..." : "Upload logo"}
                  </button>
                </div>
              </div>
            </div>
          </Card>

          {/* Stats */}
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Profile strength</h2>
            <div className="space-y-2">
              {[
                { label: "Business description", done: form.description.length > 20 },
                { label: "Cover photo", done: Boolean(detail?.coverImageUrl) },
                { label: "Logo", done: Boolean(detail?.logoUrl) },
                { label: "Phone number", done: Boolean(form.phone) },
                { label: "Verified badge", done: isVerified },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between text-sm">
                  <span className={cn(item.done ? "text-zinc-700" : "text-zinc-400")}>{item.label}</span>
                  <span className={cn("h-2 w-2 rounded-full", item.done ? "bg-emerald-500" : "bg-zinc-200")} />
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
