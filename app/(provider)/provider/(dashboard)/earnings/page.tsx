"use client";

import { IndianRupee, Landmark, Wallet } from "lucide-react";
import { PageHeader, StatCard } from "@/components/provider/shared";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export default function EarningsPage() {
  return (
    <div>
      <PageHeader
        title="Earnings & payouts"
        subtitle="Your revenue, commission and payout history"
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Available balance" value="Pending" sub="Payments not live" accent="emerald" />
        <StatCard icon={Landmark} label="Pending payout" value="Pending" sub="Not configured" accent="amber" />
        <StatCard icon={IndianRupee} label="Total earned" value="Pending" sub="Not configured" accent="brand" />
        <StatCard icon={IndianRupee} label="Commission paid" value="Pending" sub="Not configured" accent="violet" />
      </div>

      <Card className="p-6">
        <EmptyState
          icon={<Landmark className="h-10 w-10" />}
          title="Earnings & payouts not yet configured"
          description="Payment gateway integration, commission deductions, and automated provider payouts are scheduled for a future phase. No mock balances or transactions are displayed."
        />
      </Card>
    </div>
  );
}
