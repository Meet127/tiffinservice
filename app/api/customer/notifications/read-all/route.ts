import { NextResponse } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/guards";
import { handleAuthError } from "@/lib/auth/http";
import { markAllNotificationsRead } from "@/lib/notifications/service";

export async function POST() {
  try {
    const user = await requireRole(UserRoleType.CUSTOMER);
    return NextResponse.json(await markAllNotificationsRead(user.id));
  } catch (error) {
    return handleAuthError(error);
  }
}
