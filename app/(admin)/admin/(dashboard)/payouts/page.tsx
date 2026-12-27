"use client";

import { Landmark, Wallet } from "lucide-react";
import { PageHeader, StatCard } from "@/components/admin/shared";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export default function AdminPayoutsPage() {
  return (
    <div>
      <PageHeader title="Payouts" subtitle="Provider settlement and payout requests" />

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <StatCard icon={Wallet} label="Pending payouts" value="Pending" sub="Not configured" accent="amber" />
        <StatCard icon={Landmark} label="Total disbursed" value="Pending" sub="Payments not live" accent="emerald" />
      </div>

      <Card className="p-6">
        <EmptyState
          icon={<Landmark className="h-10 w-10" />}
          title="Payouts not yet configured"
          description="Provider payout processing and bank settlement APIs are scheduled for a future phase. No mock payout requests or disbursements are displayed."
        />
      </Card>
    </div>
  );
}
