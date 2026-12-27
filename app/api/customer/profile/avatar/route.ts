import { NextResponse, type NextRequest } from "next/server";
import { UserRoleType } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/guards";
import { handleAuthError, jsonError } from "@/lib/auth/http";
import { getClientIp, rateLimit } from "@/lib/auth/rate-limit";
import { deleteCustomerAvatar, uploadCustomerAvatar } from "@/lib/storage/service";

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole(UserRoleType.CUSTOMER);
    const limit = rateLimit(`upload:avatar:${user.id}:${getClientIp(request)}`, 15, 10 * 60 * 1000);
    if (!limit.ok) return jsonError(429, "Too many uploads", { retryAfter: limit.retryAfter });

    const formData = await request.formData().catch(() => null);
    if (!formData) return jsonError(400, "Expected multipart/form-data");
    const file = formData.get("file");
    if (!(file instanceof File)) return jsonError(400, "file is required");

    const result = await uploadCustomerAvatar(user.id, file);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleAuthError(error);
  }
}

export async function DELETE() {
  try {
    const user = await requireRole(UserRoleType.CUSTOMER);
    return NextResponse.json(await deleteCustomerAvatar(user.id));
  } catch (error) {
    return handleAuthError(error);
  }
}
