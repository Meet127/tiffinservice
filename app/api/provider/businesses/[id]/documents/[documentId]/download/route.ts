import { NextResponse, type NextRequest } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireProviderBusinessAccess, requireRole } from "@/lib/auth/guards";
import { handleAuthError, jsonError } from "@/lib/auth/http";
import { getOwnedDocumentDownload } from "@/lib/storage/service";

type Ctx = RouteContext<"/api/provider/businesses/[id]/documents/[documentId]/download">;

export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const { id, documentId } = await ctx.params;
    const user = await requireRole(UserRoleType.PROVIDER);
    await requireProviderBusinessAccess(id);
    const profileId = user.providerProfile?.id;
    if (!profileId) return jsonError(403, "Provider profile not found");

    return NextResponse.json(
      await getOwnedDocumentDownload({
        providerProfileId: profileId,
        businessIdOrSlug: id,
        documentId,
      })
    );
  } catch (error) {
    return handleAuthError(error);
  }
}
