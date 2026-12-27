"use client";

import { useState } from "react";
import { CalendarX, Users } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiDelete, apiPost, apiPut, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, Toggle } from "@/components/provider/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { cn, toISODate, formatDayLabel } from "@/lib/utils";

type AvailabilityApi = {
  isOpen: boolean;
  ordersPaused: boolean;
  breakfastAvailable: boolean;
  lunchAvailable: boolean;
  snackAvailable: boolean;
  dinnerAvailable: boolean;
  maxOrdersPerDay: number | null;
  maxOrdersPerSlot: number | null;
  prepBufferMinutes: number;
};

type UnavailableDateApi = {
  id: string;
  date: string;
  reason: string | null;
};

export default function AvailabilityPage() {
  const { business } = useActiveProviderBusiness();
  const { data: availData, refetch: refetchAvail } = useApiData<AvailabilityApi | null>(
    business ? `/api/provider/businesses/${business.id}/availability` : null
  );
  const { data: datesRes, refetch: refetchDates } = useApiData<{ data: UnavailableDateApi[] }>(
    business ? `/api/provider/businesses/${business.id}/unavailable-dates` : null
  );
  const { toast } = useToast();

  const [saving, setSaving] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [draftOverride, setDraftOverride] = useState<AvailabilityApi | null>(null);

  const baseDraft: AvailabilityApi = {
    isOpen: availData?.isOpen ?? true,
    ordersPaused: availData?.ordersPaused ?? false,
    breakfastAvailable: availData?.breakfastAvailable ?? false,
    lunchAvailable: availData?.lunchAvailable ?? true,
    snackAvailable: availData?.snackAvailable ?? false,
    dinnerAvailable: availData?.dinnerAvailable ?? true,
    maxOrdersPerDay: availData?.maxOrdersPerDay ?? 50,
    maxOrdersPerSlot: availData?.maxOrdersPerSlot ?? 20,
    prepBufferMinutes: availData?.prepBufferMinutes ?? 15,
  };
  const draft = draftOverride ?? baseDraft;

  const unavailableEntries = datesRes?.data ?? [];
  const unavailableSet = new Set(unavailableEntries.map((d) => d.date.slice(0, 10)));

  const toggle = (patch: Partial<AvailabilityApi>) =>
    setDraftOverride((prev) => ({ ...(prev ?? baseDraft), ...patch }));

  const save = async () => {
    if (!business) return;
    setSaving(true);
    try {
      await apiPut(`/api/provider/businesses/${business.id}/availability`, {
        isOpen: draft.isOpen,
        ordersPaused: draft.ordersPaused,
        breakfastAvailable: draft.breakfastAvailable,
        lunchAvailable: draft.lunchAvailable,
        snackAvailable: draft.snackAvailable,
        dinnerAvailable: draft.dinnerAvailable,
        maxOrdersPerDay: draft.maxOrdersPerDay,
        maxOrdersPerSlot: draft.maxOrdersPerSlot,
        prepBufferMinutes: draft.prepBufferMinutes,
      });
      refetchAvail();
      toast("Availability settings saved");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleDate = async (isoDate: string) => {
    if (!business) return;
    try {
      const existing = unavailableEntries.find((d) => d.date.slice(0, 10) === isoDate);
      if (existing) {
        await apiDelete(`/api/provider/businesses/${business.id}/unavailable-dates/${existing.id}`);
      } else {
        await apiPost(`/api/provider/businesses/${business.id}/unavailable-dates`, { date: isoDate });
      }
      refetchDates();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const upcoming = Array.from({ length: 10 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return toISODate(d);
  });

  const statusText = draft.isOpen && !draft.ordersPaused
    ? "Open — accepting orders"
    : !draft.isOpen
      ? "Closed — not accepting orders"
      : "Paused — temporarily not accepting orders";

  return (
    <div>
      <PageHeader
        title="Availability"
        subtitle="Control when and how customers can order from you"
        actions={<Button onClick={save} disabled={saving || !business}>{saving ? "Saving..." : "Save settings"}</Button>}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-zinc-900">Store status</h2>
            <p
              className={cn(
                "mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                draft.isOpen && !draft.ordersPaused ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", draft.isOpen && !draft.ordersPaused ? "bg-emerald-500" : "bg-amber-500")} />
              {statusText}
            </p>
            <div className="space-y-2">
              <Toggle
                checked={draft.isOpen}
                onChange={(v) => toggle({ isOpen: v, ordersPaused: v ? draft.ordersPaused : false })}
                label="Business open"
                description="Master switch — closed means no new orders at all"
              />
              <Toggle
                checked={draft.ordersPaused}
                onChange={(v) => toggle({ ordersPaused: v })}
                disabled={!draft.isOpen}
                label="Pause orders temporarily"
                description="Keep store 'open' but stop accepting new orders (e.g. kitchen busy)"
              />
              <Toggle
                checked={draft.lunchAvailable}
                onChange={(v) => toggle({ lunchAvailable: v })}
                label="Lunch service"
                description="Offer lunch meals"
              />
              <Toggle
                checked={draft.dinnerAvailable}
                onChange={(v) => toggle({ dinnerAvailable: v })}
                label="Dinner service"
                description="Offer dinner meals"
              />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-zinc-900">
              <Users className="h-4 w-4 text-brand-500" /> Order capacity
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Max orders per day</Label>
                <Input type="number" min={1} value={draft.maxOrdersPerDay ?? 0} onChange={(e) => toggle({ maxOrdersPerDay: Number(e.target.value) })} />
              </div>
              <div>
                <Label>Max orders per time slot</Label>
                <Input type="number" min={1} value={draft.maxOrdersPerSlot ?? 0} onChange={(e) => toggle({ maxOrdersPerSlot: Number(e.target.value) })} />
              </div>
            </div>
            <p className="mt-3 text-xs text-zinc-400">
              Once limits are reached, the “Sold out” state shows on your provider page.
            </p>
          </Card>
        </div>

        <Card className="p-5">
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-zinc-900">
            <CalendarX className="h-4 w-4 text-brand-500" /> Unavailable dates
          </h2>
          <p className="mb-4 text-xs text-zinc-500">No orders will be accepted on these dates.</p>

          <div className="mb-4 flex flex-wrap gap-1.5">
            {upcoming.map((d) => {
              const unavailable = unavailableSet.has(d);
              return (
                <button
                  key={d}
                  onClick={() => toggleDate(d)}
                  className={cn(
                    "rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors",
                    unavailable
                      ? "border-red-300 bg-red-50 text-red-600 line-through"
                      : "border-border text-zinc-600 hover:border-brand-300"
                  )}
                  title={unavailable ? "Click to make available" : "Click to mark unavailable"}
                >
                  {formatDayLabel(d)}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newDate || unavailableSet.has(newDate)) return;
              await toggleDate(newDate);
              setNewDate("");
            }}
            className="flex items-end gap-2"
          >
            <div>
              <Label>Add a date</Label>
              <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="w-44" />
            </div>
            <Button size="sm" variant="outline" type="submit" disabled={!business}>Add</Button>
          </form>

          {unavailableEntries.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <p className="mb-2 text-xs font-medium text-zinc-500">Marked unavailable:</p>
              <div className="flex flex-wrap gap-1.5">
                {unavailableEntries.map((entry) => {
                  const d = entry.date.slice(0, 10);
                  return (
                    <span key={entry.id} className="flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600">
                      {new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                      <button onClick={() => toggleDate(d)} aria-label="Remove">×</button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
