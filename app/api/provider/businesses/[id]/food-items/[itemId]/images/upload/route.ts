import { NextResponse, type NextRequest } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireProviderBusinessAccess, requireRole } from "@/lib/auth/guards";
import { handleAuthError, jsonError } from "@/lib/auth/http";
import { getClientIp, rateLimit } from "@/lib/auth/rate-limit";
import { uploadFoodItemImage } from "@/lib/storage/service";

type Ctx = RouteContext<"/api/provider/businesses/[id]/food-items/[itemId]/images/upload">;

export async function POST(request: NextRequest, ctx: Ctx) {
  try {
    const { id, itemId } = await ctx.params;
    const user = await requireRole(UserRoleType.PROVIDER);
    await requireProviderBusinessAccess(id);
    const profileId = user.providerProfile?.id;
    if (!profileId) return jsonError(403, "Provider profile not found");

    const limit = rateLimit(`upload:food-image:${user.id}:${getClientIp(request)}`, 30, 10 * 60 * 1000);
    if (!limit.ok) return jsonError(429, "Too many uploads", { retryAfter: limit.retryAfter });

    const formData = await request.formData().catch(() => null);
    if (!formData) return jsonError(400, "Expected multipart/form-data");
    const file = formData.get("file");
    if (!(file instanceof File)) return jsonError(400, "file is required");

    const altText = formData.get("altText");
    const isPrimary = String(formData.get("isPrimary") ?? "").toLowerCase() === "true";
    const sortOrderRaw = formData.get("sortOrder");
    const sortOrder = sortOrderRaw !== null ? Number(sortOrderRaw) : 0;

    const image = await uploadFoodItemImage({
      providerProfileId: profileId,
      businessIdOrSlug: id,
      itemIdOrSlug: itemId,
      file,
      altText: typeof altText === "string" ? altText : null,
      isPrimary,
      sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
    });
    return NextResponse.json(image, { status: 201 });
  } catch (error) {
    return handleAuthError(error);
  }
}
