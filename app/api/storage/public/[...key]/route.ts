import { NextResponse, type NextRequest } from "next/server";
import { getStorageAdapter } from "@/lib/storage/adapter";
import { assertSafeStorageKey } from "@/lib/storage/validation";
import { jsonError } from "@/lib/auth/http";

type Ctx = RouteContext<"/api/storage/public/[...key]">;

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { key: segments } = await ctx.params;
  if (!segments?.length) return jsonError(400, "Invalid storage key");

  let safeKey: string;
  try {
    safeKey = assertSafeStorageKey(`public/${segments.join("/")}`);
  } catch {
    return jsonError(400, "Invalid storage key");
  }

  const object = await getStorageAdapter().getObject(safeKey);
  if (!object) return jsonError(404, "File not found");

  return new NextResponse(new Uint8Array(object.body), {
    status: 200,
    headers: {
      "Content-Type": object.contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
