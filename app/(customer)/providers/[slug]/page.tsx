import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProvider } from "@/lib/discovery/providers";
import { getProviderMenu } from "@/lib/discovery/food";
import { listPublicSubscriptionPlans } from "@/lib/subscriptions/plans";
import { mapApiProviderToUi, type ApiFoodItem, type ApiProviderSummary } from "@/lib/api/mappers";
import { ProviderDetail } from "@/components/providers/provider-detail";

export async function generateMetadata({
  params,
}: PageProps<"/providers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const provider = await getProvider(slug);
    return { title: provider.businessName, description: provider.tagline ?? undefined };
  } catch {
    return { title: "Provider not found" };
  }
}

export default async function ProviderPage({ params }: PageProps<"/providers/[slug]">) {
  const { slug } = await params;
  try {
    const [provider, menu, plans] = await Promise.all([
      getProvider(slug),
      getProviderMenu(slug).catch(() => ({ foodItems: [] })),
      listPublicSubscriptionPlans(slug).catch(() => []),
    ]);
    const planRows = Array.isArray(plans) ? plans : ((plans as { data?: unknown[] }).data ?? []);
    const mappedPlans = (
      planRows as Array<{
        id: string;
        name: string;
        description: string | null;
        mealsPerDay: number;
        durationDays: number;
        price: unknown;
        totalMeals: number;
        includedServices?: string[];
      }>
    ).map((pl) => ({
      id: pl.id,
      name: pl.name,
      description: pl.description ?? "",
      mealsPerDay: pl.mealsPerDay,
      daysPerWeek: Math.min(7, pl.durationDays),
      pricePerMeal: pl.totalMeals > 0 ? Math.round(Number(pl.price) / pl.totalMeals) : Number(pl.price),
      features: pl.includedServices ?? [],
    }));
    const uiProvider = mapApiProviderToUi(
      provider as unknown as ApiProviderSummary,
      ((menu as { foodItems?: ApiFoodItem[] }).foodItems ?? []),
      mappedPlans
    );
    return <ProviderDetail provider={uiProvider} />;
  } catch {
    notFound();
  }
}
