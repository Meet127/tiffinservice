"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  Store,
  User,
  UtensilsCrossed,
} from "lucide-react";
import { useSessionUser } from "@/lib/api/hooks";
import { apiPost, getErrorMessage } from "@/lib/api/client";
import { AuthShell } from "@/components/provider/auth-shell";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/store";
import { cn } from "@/lib/utils";

const steps = [
  { key: "business", label: "Business Info", icon: Store },
  { key: "owner", label: "Owner", icon: User },
  { key: "address", label: "Address", icon: MapPin },
  { key: "cuisine", label: "Cuisine", icon: UtensilsCrossed },
  { key: "service", label: "Service & Hours", icon: Clock },
  { key: "fulfillment", label: "Pickup/Delivery", icon: Bike },
  { key: "images", label: "Images", icon: ImagePlus },
  { key: "review", label: "Review", icon: CheckCircle2 },
];

const businessTypeMap: Record<string, string> = {
  home_kitchen: "HOME_KITCHEN",
  cloud_kitchen: "CLOUD_KITCHEN",
  restaurant: "RESTAURANT",
  caterer: "CATERER",
};

const cuisineOptions = ["Gujarati", "Rajasthani", "Punjabi", "South Indian", "North Indian", "Mughlai", "Jain", "Street Food", "Healthy", "Desserts"];
const areaOptions = ["Satellite", "Vastrapur", "Thaltej", "Jodhpur", "Bopal", "Maninagar", "Naranpura", "Navrangpura"];

export default function ProviderOnboardingPage() {
  const router = useRouter();
  const { user } = useSessionUser();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    businessName: "",
    businessType: "home_kitchen",
    description: "",
    ownerName: user?.name ?? "",
    phone: user?.phone ?? "",
    address: "",
    city: "Ahmedabad",
    state: "Gujarat",
    pincode: "",
    categories: ["Gujarati"] as string[],
    serviceAreas: [] as string[],
    openTime: "11:30",
    closeTime: "21:30",
    prepTime: "30",
    deliveryAvailable: true,
    pickupAvailable: true,
    deliveryRadius: "5",
    images: [] as string[],
  });

  const set = <K extends keyof typeof data>(k: K, v: (typeof data)[K]) =>
    setData((d) => ({ ...d, [k]: v }));

  const toggleIn = (key: "categories" | "serviceAreas", value: string) => {
    set(key, (data[key].includes(value) ? data[key].filter((x) => x !== value) : [...data[key], value]) as never);
  };

  const canNext = () => {
    switch (steps[step].key) {
      case "business": return data.businessName.trim().length > 1;
      case "owner": return (data.ownerName || user?.name || "").trim().length > 1 && (data.phone || user?.phone || "").length >= 10;
      case "address": return data.address.trim().length > 3 && data.pincode.length === 6;
      case "cuisine": return data.categories.length > 0;
      default: return true;
    }
  };

  const finish = async () => {
    setLoading(true);
    try {
      const deliveryMode =
        data.deliveryAvailable && data.pickupAvailable
          ? "BOTH"
          : data.deliveryAvailable
            ? "DELIVERY"
            : "PICKUP";

      await apiPost("/api/provider/businesses", {
        businessName: data.businessName.trim(),
        businessType: businessTypeMap[data.businessType] ?? "HOME_KITCHEN",
        description: data.description.trim() || null,
        addressLine1: data.address.trim(),
        city: data.city.trim(),
        state: data.state.trim() || null,
        pincode: data.pincode.trim(),
        phone: (data.phone || user?.phone || "").trim() || null,
        prepTimeMinutes: Number(data.prepTime) || 30,
        deliveryMode,
      });

      toast("Business profile created! Upload verification documents next.");
      router.push("/provider/verification");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setLoading(false);
    }
  };

  const s = steps[step];

  return (
    <AuthShell
      wide
      title="Set up your business"
      subtitle={`Step ${step + 1} of ${steps.length} — ${s.label}`}
    >
      <div className="mb-6">
        <div className="flex justify-between">
          {steps.map((st, i) => (
            <button
              key={st.key}
              onClick={() => i < step && setStep(i)}
              className={cn("flex flex-col items-center gap-1", i <= step ? "text-brand-600" : "text-zinc-300")}
              aria-label={st.label}
            >
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold",
                  i < step && "border-brand-500 bg-brand-500 text-white",
                  i === step && "border-brand-500 bg-white text-brand-600",
                  i > step && "border-zinc-200 bg-white text-zinc-300"
                )}
              >
                {i < step ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
              </span>
              <span className="hidden text-[10px] font-medium sm:block">{st.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-200">
          <div className="h-full rounded-full bg-brand-500 transition-all duration-300" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      <div className="min-h-[280px]">
        {s.key === "business" && (
          <div className="space-y-4">
            <div>
              <Label>Business name</Label>
              <Input value={data.businessName} onChange={(e) => set("businessName", e.target.value)} placeholder="e.g. Aarti's Kitchen" />
            </div>
            <div>
              <Label>Business type</Label>
              <Select value={data.businessType} onChange={(e) => set("businessType", e.target.value)}>
                <option value="home_kitchen">Home Kitchen</option>
                <option value="cloud_kitchen">Cloud Kitchen</option>
                <option value="restaurant">Restaurant</option>
                <option value="caterer">Caterer</option>
              </Select>
            </div>
            <div>
              <Label>Short description</Label>
              <Textarea value={data.description} onChange={(e) => set("description", e.target.value)} placeholder="Tell customers what makes your food special..." />
            </div>
          </div>
        )}

        {s.key === "owner" && (
          <div className="space-y-4">
            <div>
              <Label>Owner name</Label>
              <Input value={data.ownerName || user?.name || ""} onChange={(e) => set("ownerName", e.target.value)} />
            </div>
            <div>
              <Label>Phone number</Label>
              <Input value={data.phone || user?.phone || ""} onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" />
            </div>
          </div>
        )}

        {s.key === "address" && (
          <div className="space-y-4">
            <div>
              <Label>Business address</Label>
              <Input value={data.address} onChange={(e) => set("address", e.target.value)} placeholder="Flat, street, landmark" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><Label>City</Label><Input value={data.city} onChange={(e) => set("city", e.target.value)} /></div>
              <div><Label>State</Label><Input value={data.state} onChange={(e) => set("state", e.target.value)} /></div>
              <div><Label>Pincode</Label><Input value={data.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" /></div>
            </div>
          </div>
        )}

        {s.key === "cuisine" && (
          <div>
            <p className="mb-3 text-sm text-zinc-600">What food categories do you serve?</p>
            <div className="flex flex-wrap gap-2">
              {cuisineOptions.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleIn("categories", c)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                    data.categories.includes(c) ? "border-brand-500 bg-brand-50 text-brand-700" : "border-border bg-white text-zinc-600 hover:border-zinc-300"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {s.key === "service" && (
          <div className="space-y-5">
            <div>
              <Label>Service areas (can also configure later in dashboard)</Label>
              <div className="mt-1 flex flex-wrap gap-2">
                {areaOptions.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleIn("serviceAreas", a)}
                    className={cn(
                      "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                      data.serviceAreas.includes(a) ? "border-brand-500 bg-brand-50 text-brand-700" : "border-border bg-white text-zinc-600 hover:border-zinc-300"
                    )}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><Label>Opens at</Label><Input type="time" value={data.openTime} onChange={(e) => set("openTime", e.target.value)} /></div>
              <div><Label>Closes at</Label><Input type="time" value={data.closeTime} onChange={(e) => set("closeTime", e.target.value)} /></div>
              <div><Label>Prep time (min)</Label><Input type="number" value={data.prepTime} onChange={(e) => set("prepTime", e.target.value)} /></div>
            </div>
          </div>
        )}

        {s.key === "fulfillment" && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                { key: "pickupAvailable", label: "Pickup", desc: "Customers collect from your kitchen" },
                { key: "deliveryAvailable", label: "Home delivery", desc: "You or our partners deliver" },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => set(opt.key, !data[opt.key])}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors",
                    data[opt.key] ? "border-brand-500 bg-brand-50" : "border-border hover:border-zinc-300"
                  )}
                >
                  <p className="text-sm font-semibold text-zinc-900">{opt.label}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">{opt.desc}</p>
                </button>
              ))}
            </div>
            {data.deliveryAvailable && (
              <div>
                <Label>Delivery radius (km)</Label>
                <Input type="number" value={data.deliveryRadius} onChange={(e) => set("deliveryRadius", e.target.value)} className="sm:w-40" />
              </div>
            )}
          </div>
        )}

        {s.key === "images" && (
          <div>
            <p className="mb-3 text-sm text-zinc-600">You can upload your logo and cover photo right after creating your business in Business Profile.</p>
          </div>
        )}

        {s.key === "review" && (
          <div className="space-y-3">
            {[
              ["Business", data.businessName],
              ["Owner", `${data.ownerName || user?.name || ""} · ${data.phone || user?.phone || ""}`],
              ["Address", `${data.address}, ${data.city} ${data.pincode}`],
              ["Categories", data.categories.join(", ")],
              ["Hours", `${data.openTime} – ${data.closeTime}`],
              ["Fulfillment", [data.pickupAvailable && "Pickup", data.deliveryAvailable && "Delivery"].filter(Boolean).join(" + ")],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-border py-2 text-sm last:border-0">
                <span className="text-zinc-500">{k}</span>
                <span className="text-right font-medium text-zinc-900">{v}</span>
              </div>
            ))}
            <Card className="mt-2 bg-amber-50/60 p-3 text-xs text-amber-800">
              Next step: upload verification documents (FSSAI license, ID proof) to get your business verified.
            </Card>
          </div>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          onClick={() => setStep(Math.max(0, step - 1))}
          disabled={step === 0}
          className={cn(buttonClasses({ variant: "outline" }), step === 0 && "invisible")}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        {step < steps.length - 1 ? (
          <Button onClick={() => canNext() && setStep(step + 1)} disabled={!canNext()}>
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={finish} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit for verification
          </Button>
        )}
      </div>
    </AuthShell>
  );
}
