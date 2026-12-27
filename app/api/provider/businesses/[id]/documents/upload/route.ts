import { NextResponse, type NextRequest } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireProviderBusinessAccess, requireRole } from "@/lib/auth/guards";
import { handleAuthError, jsonError } from "@/lib/auth/http";
import { getClientIp, rateLimit } from "@/lib/auth/rate-limit";
import { uploadProviderDocument } from "@/lib/storage/service";

type Ctx = RouteContext<"/api/provider/businesses/[id]/documents/upload">;

export async function POST(request: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const user = await requireRole(UserRoleType.PROVIDER);
    await requireProviderBusinessAccess(id);
    const profileId = user.providerProfile?.id;
    if (!profileId) return jsonError(403, "Provider profile not found");

    const limit = rateLimit(`upload:provider-doc:${user.id}:${getClientIp(request)}`, 20, 10 * 60 * 1000);
    if (!limit.ok) return jsonError(429, "Too many uploads", { retryAfter: limit.retryAfter });

    const formData = await request.formData().catch(() => null);
    if (!formData) return jsonError(400, "Expected multipart/form-data");
    const type = formData.get("type");
    if (typeof type !== "string" || !type.trim()) return jsonError(400, "type is required");
    const file = formData.get("file");
    if (!(file instanceof File)) return jsonError(400, "file is required");
    const title = formData.get("title");

    const document = await uploadProviderDocument({
      providerProfileId: profileId,
      businessIdOrSlug: id,
      type,
      title: typeof title === "string" ? title : null,
      file,
    });
    return NextResponse.json(document, { status: 201 });
  } catch (error) {
    return handleAuthError(error);
  }
}
