"use client";

import { useState } from "react";
import { Globe, Save, Settings } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPut, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader } from "@/components/admin/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SettingRow = {
  id: string;
  key: string;
  value: unknown;
  description?: string | null;
};

export default function AdminSettingsPage() {
  const { data: res, refetch } = useApiData<{ data: SettingRow[] }>("/api/admin/settings");
  const { toast } = useToast();
  const [section, setSection] = useState<"general" | "all">("general");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const settings = res?.data ?? [];

  const getDraft = (s: SettingRow) => {
    if (Object.prototype.hasOwnProperty.call(drafts, s.key)) return drafts[s.key];
    return typeof s.value === "string" ? s.value : JSON.stringify(s.value ?? "");
  };

  const saveKey = async (s: SettingRow) => {
    const key = s.key;
    const raw = getDraft(s);
    setSavingKey(key);
    try {
      let parsed: unknown = raw;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // Keep string value
      }
      await apiPut(`/api/admin/settings/${encodeURIComponent(key)}`, { value: parsed });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      refetch();
      toast(`Setting "${key}" saved`, "success");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div>
      <PageHeader title="Platform settings" subtitle="Configure the TiffinWala marketplace" />

      <div className="grid gap-5 lg:grid-cols-4">
        <Card className="h-fit p-2 lg:col-span-1">
          <nav className="space-y-1">
            {([
              { key: "general", label: "General", icon: Globe },
              { key: "all", label: "All settings", icon: Settings },
            ] as const).map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.key}
                  onClick={() => setSection(s.key)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    section === s.key ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-muted"
                  )}
                >
                  <Icon className="h-4 w-4" /> {s.label}
                </button>
              );
            })}
          </nav>
        </Card>

        <div className="space-y-4 lg:col-span-3">
          {settings.length === 0 ? (
            <Card className="p-5">
              <h2 className="mb-1 font-semibold text-zinc-900">Platform configuration</h2>
              <p className="text-sm text-zinc-500">No platform settings have been seeded in the database yet.</p>
            </Card>
          ) : (
            settings.map((s) => (
              <Card key={s.key} className="p-5">
                <Label>{s.key}</Label>
                {s.description && <p className="mb-2 text-xs text-zinc-400">{s.description}</p>}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={getDraft(s)}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [s.key]: e.target.value }))}
                    className="flex-1"
                  />
                  <Button onClick={() => saveKey(s)} disabled={savingKey === s.key}>
                    <Save className="h-4 w-4" /> {savingKey === s.key ? "Saving..." : "Save"}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
