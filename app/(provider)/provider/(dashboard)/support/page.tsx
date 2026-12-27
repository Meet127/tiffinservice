"use client";

import { useState } from "react";
import { ChevronDown, LifeBuoy } from "lucide-react";
import { PageHeader } from "@/components/provider/shared";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";

const faqs = [
  {
    q: "How do I pause my service temporarily?",
    a: "Use the Availability page to pause orders, set unavailable dates, or toggle lunch/dinner service independently.",
  },
  {
    q: "Can I edit my menu anytime?",
    a: "Yes — menu changes take effect immediately for new orders. Use Daily Menu and Weekly Menu to publish offerings.",
  },
  {
    q: "When will payments and payouts go live?",
    a: "Payment gateway integration, commission deductions, and automated payouts are scheduled for a future phase.",
  },
];

export default function SupportPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div>
      <PageHeader title="Help & support" subtitle="FAQs and support ticket status" />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 font-semibold text-zinc-900">Frequently asked questions</h2>
          <div className="divide-y divide-border">
            {faqs.map((faq, i) => (
              <div key={faq.q} className="py-3">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between text-left text-sm font-medium text-zinc-900"
                >
                  {faq.q}
                  <ChevronDown className={cn("h-4 w-4 text-zinc-400 transition-transform", openFaq === i && "rotate-180")} />
                </button>
                {openFaq === i && <p className="mt-2 text-sm text-zinc-500">{faq.a}</p>}
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <EmptyState
            icon={<LifeBuoy className="h-10 w-10" />}
            title="Support tickets not yet configured"
            description="Provider support ticket submission endpoints are not yet available in this phase. No mock tickets are displayed."
          />
        </Card>
      </div>
    </div>
  );
}
