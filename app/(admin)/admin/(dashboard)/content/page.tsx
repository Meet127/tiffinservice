"use client";

import { FileText } from "lucide-react";
import { PageHeader } from "@/components/admin/shared";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export default function AdminContentPage() {
  return (
    <div>
      <PageHeader title="Content management" subtitle="Homepage banners, FAQs and static sections" />

      <Card className="p-6">
        <EmptyState
          icon={<FileText className="h-10 w-10" />}
          title="CMS API not yet configured"
          description="Backend endpoints for editing homepage banners, testimonials, and content sections are not yet implemented. No mock editor state is displayed."
        />
      </Card>
    </div>
  );
}
