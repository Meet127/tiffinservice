import { NextResponse, type NextRequest } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/guards";
import { handleAuthError } from "@/lib/auth/http";
import { getUserNotification } from "@/lib/notifications/service";

type Ctx = RouteContext<"/api/admin/notifications/[id]">;

export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const user = await requireRole(UserRoleType.ADMIN);
    return NextResponse.json(await getUserNotification(user.id, id));
  } catch (error) {
    return handleAuthError(error);
  }
}
