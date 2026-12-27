"use client";

import { CreditCard, IndianRupee, Percent } from "lucide-react";
import { PageHeader, StatCard } from "@/components/admin/shared";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export default function AdminCommissionsPage() {
  return (
    <div>
      <PageHeader title="Commissions" subtitle="Platform commission rates and ledger" />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={Percent} label="Default commission" value="Pending" sub="Not configured" accent="amber" />
        <StatCard icon={IndianRupee} label="Total earned" value="Pending" sub="Payments not live" accent="emerald" />
        <StatCard icon={CreditCard} label="Pending settlement" value="Pending" sub="Not configured" accent="blue" />
      </div>

      <Card className="p-6">
        <EmptyState
          icon={<Percent className="h-10 w-10" />}
          title="Commission system not yet configured"
          description="Payment gateway integration, commission rules, and automated settlement ledgers are scheduled for a future phase. No mock commission data is displayed."
        />
      </Card>
    </div>
  );
}
