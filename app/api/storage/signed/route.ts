import { NextResponse, type NextRequest } from "next/server";
import { getStorageAdapter, verifyLocalSignedToken } from "@/lib/storage/adapter";
import { assertSafeStorageKey } from "@/lib/storage/validation";
import { jsonError } from "@/lib/auth/http";

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key") ?? "";
  const expiresRaw = request.nextUrl.searchParams.get("expires") ?? "";
  const sig = request.nextUrl.searchParams.get("sig") ?? "";

  let safeKey: string;
  try {
    safeKey = assertSafeStorageKey(key);
  } catch {
    return jsonError(400, "Invalid storage key");
  }

  const expires = Number(expiresRaw);
  if (!verifyLocalSignedToken(safeKey, expires, sig)) {
    return jsonError(403, "Invalid or expired download link");
  }

  const object = await getStorageAdapter().getObject(safeKey);
  if (!object) return jsonError(404, "File not found");

  return new NextResponse(new Uint8Array(object.body), {
    status: 200,
    headers: {
      "Content-Type": object.contentType,
      "Content-Disposition": "attachment",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
