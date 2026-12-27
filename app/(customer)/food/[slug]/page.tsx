import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFoodItem } from "@/lib/discovery/food";
import { mapApiFoodToUi, type ApiFoodItem } from "@/lib/api/mappers";
import { FoodDetail } from "@/components/food/food-detail";

export async function generateMetadata({
  params,
}: PageProps<"/food/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const food = await getFoodItem(slug);
    return { title: food.name, description: food.description ?? undefined };
  } catch {
    return { title: "Food not found" };
  }
}

export default async function FoodPage({ params }: PageProps<"/food/[slug]">) {
  const { slug } = await params;
  try {
    const food = await getFoodItem(slug);
    return <FoodDetail food={mapApiFoodToUi(food as unknown as ApiFoodItem)} />;
  } catch {
    notFound();
  }
}
