"use client";

import { Star } from "lucide-react";
import { PageHeader } from "@/components/provider/shared";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export default function ReviewsPage() {
  return (
    <div>
      <PageHeader title="Reviews & ratings" subtitle="What customers say about your food" />

      <Card className="p-6">
        <EmptyState
          icon={<Star className="h-10 w-10" />}
          title="Provider reviews API not yet configured"
          description="Customer reviews and public provider reply endpoints are not yet exposed for the provider panel. No mock reviews are displayed."
        />
      </Card>
    </div>
  );
}
