"use client";

import { Tag } from "lucide-react";
import { PageHeader } from "@/components/provider/shared";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export default function OffersPage() {
  return (
    <div>
      <PageHeader title="Offers & discounts" subtitle="Promotions and coupon codes for your kitchen" />

      <Card className="p-6">
        <EmptyState
          icon={<Tag className="h-10 w-10" />}
          title="Provider offers API not yet configured"
          description="Provider-scoped coupon and promotion management endpoints are not yet available. Platform coupons are managed by Super Admin."
        />
      </Card>
    </div>
  );
}
