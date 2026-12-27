import { NextResponse, type NextRequest } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireProviderBusinessAccess, requireRole } from "@/lib/auth/guards";
import { handleAuthError, jsonError } from "@/lib/auth/http";
import { getClientIp, rateLimit } from "@/lib/auth/rate-limit";
import { deleteBusinessImage, uploadBusinessImage } from "@/lib/storage/service";

type Ctx = RouteContext<"/api/provider/businesses/[id]/images">;

function parseKind(raw: string | null): "logo" | "cover" | null {
  const value = raw?.trim().toLowerCase();
  if (value === "logo" || value === "cover") return value;
  return null;
}

export async function POST(request: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const user = await requireRole(UserRoleType.PROVIDER);
    await requireProviderBusinessAccess(id);
    const profileId = user.providerProfile?.id;
    if (!profileId) return jsonError(403, "Provider profile not found");

    const limit = rateLimit(`upload:business-image:${user.id}:${getClientIp(request)}`, 20, 10 * 60 * 1000);
    if (!limit.ok) return jsonError(429, "Too many uploads", { retryAfter: limit.retryAfter });

    const formData = await request.formData().catch(() => null);
    if (!formData) return jsonError(400, "Expected multipart/form-data");
    const kind = parseKind(String(formData.get("kind") ?? ""));
    if (!kind) return jsonError(400, "kind must be 'logo' or 'cover'");
    const file = formData.get("file");
    if (!(file instanceof File)) return jsonError(400, "file is required");

    const result = await uploadBusinessImage({
      providerProfileId: profileId,
      businessIdOrSlug: id,
      kind,
      file,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleAuthError(error);
  }
}

export async function DELETE(request: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const user = await requireRole(UserRoleType.PROVIDER);
    await requireProviderBusinessAccess(id);
    const profileId = user.providerProfile?.id;
    if (!profileId) return jsonError(403, "Provider profile not found");

    const kind = parseKind(request.nextUrl.searchParams.get("kind"));
    if (!kind) return jsonError(400, "Query param kind must be 'logo' or 'cover'");

    return NextResponse.json(
      await deleteBusinessImage({
        providerProfileId: profileId,
        businessIdOrSlug: id,
        kind,
      })
    );
  } catch (error) {
    return handleAuthError(error);
  }
}
