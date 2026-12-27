import { NextResponse, type NextRequest } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/guards";
import { handleAuthError } from "@/lib/auth/http";
import { markNotificationRead } from "@/lib/notifications/service";

type Ctx = RouteContext<"/api/customer/notifications/[id]/read">;

export async function PATCH(_request: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const user = await requireRole(UserRoleType.CUSTOMER);
    return NextResponse.json(await markNotificationRead(user.id, id));
  } catch (error) {
    return handleAuthError(error);
  }
}
