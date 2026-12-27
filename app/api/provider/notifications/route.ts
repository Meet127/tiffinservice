import { NextResponse, type NextRequest } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/guards";
import { handleAuthError } from "@/lib/auth/http";
import { listUserNotifications } from "@/lib/notifications/service";

export async function GET(request: NextRequest) {
  try {
    const user = await requireRole(UserRoleType.PROVIDER);
    return NextResponse.json(await listUserNotifications(user.id, request.nextUrl.searchParams));
  } catch (error) {
    return handleAuthError(error);
  }
}
