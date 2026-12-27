"use client";

import { CreditCard } from "lucide-react";
import { PageHeader } from "@/components/admin/shared";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export default function AdminPaymentsPage() {
  return (
    <div>
      <PageHeader title="Payments" subtitle="Marketplace payment transactions and refunds" />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <Card className="p-4"><p className="text-xs text-zinc-500">Collected</p><p className="text-lg font-bold text-zinc-900">Pending</p></Card>
        <Card className="p-4"><p className="text-xs text-zinc-500">Pending</p><p className="text-lg font-bold text-amber-600">Unpaid orders</p></Card>
        <Card className="p-4"><p className="text-xs text-zinc-500">Refunded</p><p className="text-lg font-bold text-zinc-900">—</p></Card>
      </div>

      <Card className="p-6">
        <EmptyState
          icon={<CreditCard className="h-10 w-10" />}
          title="Payment gateway not yet configured"
          description="Payment transactions, webhooks, and refunds are out of scope for Phase 11 and scheduled for a future phase. No fake payment records are displayed."
        />
      </Card>
    </div>
  );
}
