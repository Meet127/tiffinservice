"use client";

import { useState } from "react";
import { Clock, Plus, Trash2 } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { useActiveProviderBusiness } from "@/lib/provider/use-business";
import { apiDelete, apiPatch, apiPost, apiPut, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader } from "@/components/provider/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const DAYS = [
  { key: "MONDAY", label: "Monday" },
  { key: "TUESDAY", label: "Tuesday" },
  { key: "WEDNESDAY", label: "Wednesday" },
  { key: "THURSDAY", label: "Thursday" },
  { key: "FRIDAY", label: "Friday" },
  { key: "SATURDAY", label: "Saturday" },
  { key: "SUNDAY", label: "Sunday" },
] as const;

type DayRow = {
  dayOfWeek: string;
  day: string;
  open: boolean;
  lunchStart: string;
  lunchEnd: string;
  dinnerStart: string;
  dinnerEnd: string;
};

type HoursApiRow = {
  dayOfWeek: string;
  isOpen: boolean;
  lunchStart: string | null;
  lunchEnd: string | null;
  dinnerStart: string | null;
  dinnerEnd: string | null;
};

type UnavailableDateApi = {
  id: string;
  date: string;
};

const defaultWeekly: DayRow[] = DAYS.map((d) => ({
  dayOfWeek: d.key,
  day: d.label,
  open: true,
  lunchStart: "11:30",
  lunchEnd: "14:30",
  dinnerStart: "18:30",
  dinnerEnd: "21:30",
}));

export default function TimingsPage() {
  const { business } = useActiveProviderBusiness();
  const { data: hoursRes, refetch: refetchHours } = useApiData<{ data: HoursApiRow[] }>(
    business ? `/api/provider/businesses/${business.id}/hours` : null
  );
  const { data: holidaysRes, refetch: refetchHolidays } = useApiData<{ data: UnavailableDateApi[] }>(
    business ? `/api/provider/businesses/${business.id}/unavailable-dates` : null
  );
  const { toast } = useToast();

  const [weeklyOverride, setWeeklyOverride] = useState<DayRow[] | null>(null);
  const [prepTimeOverride, setPrepTimeOverride] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const byDay = new Map((hoursRes?.data ?? []).map((h) => [h.dayOfWeek, h]));
  const baseWeekly: DayRow[] = hoursRes?.data?.length
    ? DAYS.map((d) => {
        const row = byDay.get(d.key);
        return {
          dayOfWeek: d.key,
          day: d.label,
          open: row?.isOpen ?? true,
          lunchStart: row?.lunchStart ?? "11:30",
          lunchEnd: row?.lunchEnd ?? "14:30",
          dinnerStart: row?.dinnerStart ?? "18:30",
          dinnerEnd: row?.dinnerEnd ?? "21:30",
        };
      })
    : defaultWeekly;
  const weekly = weeklyOverride ?? baseWeekly;
  const prepTimeMinutes = prepTimeOverride ?? business?.prepTimeMinutes ?? 30;
  const setPrepTimeMinutes = (next: number) => setPrepTimeOverride(next);

  const holidays = holidaysRes?.data ?? [];

  const updateDay = (dayKey: string, patch: Partial<DayRow>) => {
    setWeeklyOverride((prev) => (prev ?? baseWeekly).map((w) => (w.dayOfWeek === dayKey ? { ...w, ...patch } : w)));
  };

  const save = async () => {
    if (!business) return;
    setSaving(true);
    try {
      await Promise.all([
        apiPut(`/api/provider/businesses/${business.id}/hours`, {
          hours: weekly.map((w) => ({
            dayOfWeek: w.dayOfWeek,
            isOpen: w.open,
            lunchStart: w.open ? w.lunchStart : null,
            lunchEnd: w.open ? w.lunchEnd : null,
            dinnerStart: w.open ? w.dinnerStart : null,
            dinnerEnd: w.open ? w.dinnerEnd : null,
          })),
        }),
        apiPatch(`/api/provider/businesses/${business.id}`, { prepTimeMinutes }),
      ]);
      refetchHours();
      toast("Timings saved");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const addHoliday = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!business) return;
    const input = e.currentTarget.elements.namedItem("holiday") as HTMLInputElement;
    if (!input.value) return;
    try {
      await apiPost(`/api/provider/businesses/${business.id}/unavailable-dates`, { date: input.value });
      input.value = "";
      refetchHolidays();
      toast("Holiday added");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const removeHoliday = async (id: string) => {
    if (!business) return;
    try {
      await apiDelete(`/api/provider/businesses/${business.id}/unavailable-dates/${id}`);
      refetchHolidays();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  const copyToAll = () => {
    const monday = weekly[0];
    setWeeklyOverride((prev) => (prev ?? baseWeekly).map((w) => ({ ...monday, dayOfWeek: w.dayOfWeek, day: w.day })));
    toast("Monday schedule copied to all days");
  };

  return (
    <div>
      <PageHeader
        title="Business timings"
        subtitle="Set your weekly schedule and holiday closures"
        actions={<Button onClick={save} disabled={saving || !business}>{saving ? "Saving..." : "Save changes"}</Button>}
      />

      <div className="space-y-6">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
              <Clock className="h-4 w-4 text-brand-500" /> Weekly schedule
            </h2>
            <Button size="sm" variant="outline" onClick={copyToAll}>Copy Monday to all</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  <th className="py-2 pr-3">Day</th>
                  <th className="py-2 pr-3">Open</th>
                  <th className="py-2 pr-3">Lunch</th>
                  <th className="py-2 pr-3">Dinner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {weekly.map((day) => (
                  <tr key={day.dayOfWeek} className={cn(!day.open && "opacity-50")}>
                    <td className="py-3 pr-3 font-medium text-zinc-900">{day.day}</td>
                    <td className="py-3 pr-3">
                      <input
                        type="checkbox"
                        checked={day.open}
                        onChange={(e) => updateDay(day.dayOfWeek, { open: e.target.checked })}
                        className="h-4 w-4 accent-brand-500"
                      />
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-1.5">
                        <Input type="time" value={day.lunchStart} disabled={!day.open} onChange={(e) => updateDay(day.dayOfWeek, { lunchStart: e.target.value })} className="h-8 w-[110px] text-xs" />
                        <span className="text-zinc-400">–</span>
                        <Input type="time" value={day.lunchEnd} disabled={!day.open} onChange={(e) => updateDay(day.dayOfWeek, { lunchEnd: e.target.value })} className="h-8 w-[110px] text-xs" />
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-1.5">
                        <Input type="time" value={day.dinnerStart} disabled={!day.open} onChange={(e) => updateDay(day.dayOfWeek, { dinnerStart: e.target.value })} className="h-8 w-[110px] text-xs" />
                        <span className="text-zinc-400">–</span>
                        <Input type="time" value={day.dinnerEnd} disabled={!day.open} onChange={(e) => updateDay(day.dayOfWeek, { dinnerEnd: e.target.value })} className="h-8 w-[110px] text-xs" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Preparation time</h2>
            <div className="flex items-center gap-3">
              <Input
                type="number"
                min={5}
                max={120}
                value={prepTimeMinutes}
                onChange={(e) => setPrepTimeMinutes(Number(e.target.value))}
                className="w-28"
              />
              <span className="text-sm text-zinc-500">minutes per order (shown to customers)</span>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Holidays & closures</h2>
            <div className="flex flex-wrap gap-2">
              {holidays.map((h) => {
                const d = h.date.slice(0, 10);
                return (
                  <span key={h.id} className="flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
                    {new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    <button onClick={() => removeHoliday(h.id)} aria-label="Remove holiday">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
              {holidays.length === 0 && <p className="text-sm text-zinc-400">No holidays marked</p>}
            </div>
            <form onSubmit={addHoliday} className="mt-3 flex gap-2">
              <Input name="holiday" type="date" className="w-44" />
              <Button size="sm" variant="outline" type="submit" disabled={!business}><Plus className="h-4 w-4" /> Add</Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
