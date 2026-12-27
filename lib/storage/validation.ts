import { randomUUID } from "crypto";
import path from "path";
import { badRequest } from "@/lib/auth/errors";
import { getStorageConfig } from "@/lib/storage/config";

export type UploadVisibility = "public" | "private";

export type AllowedMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

const IMAGE_MIMES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const DOCUMENT_MIMES = new Map<string, string>([
  ["application/pdf", "pdf"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const EXTENSION_TO_MIME = new Map<string, AllowedMime>([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".pdf", "application/pdf"],
]);

const FORBIDDEN_EXTENSIONS = new Set([
  ".svg",
  ".html",
  ".htm",
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".php",
  ".exe",
  ".dll",
  ".sh",
  ".bat",
  ".cmd",
  ".ps1",
  ".zip",
  ".tar",
  ".gz",
]);

export function detectMimeFromBytes(buffer: Buffer): AllowedMime | null {
  if (buffer.length < 4) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF"...."WEBP"
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  // PDF: "%PDF-"
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }

  return null;
}

export function sanitizeSegment(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!cleaned) throw badRequest("Invalid storage path segment");
  return cleaned.slice(0, 80);
}

export function assertSafeStorageKey(key: string): string {
  if (!key || typeof key !== "string") throw badRequest("Invalid storage key");
  if (key.includes("\0")) throw badRequest("Invalid storage key");
  if (key.startsWith("/") || key.startsWith("\\")) throw badRequest("Invalid storage key");
  if (key.includes("\\")) throw badRequest("Invalid storage key");

  const segments = key.split("/");
  if (segments.length < 2) throw badRequest("Invalid storage key");
  for (const segment of segments) {
    if (!segment || segment === "." || segment === "..") {
      throw badRequest("Invalid storage key");
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(segment)) {
      throw badRequest("Invalid storage key");
    }
  }
  if (segments[0] !== "public" && segments[0] !== "private") {
    throw badRequest("Storage key must start with public/ or private/");
  }
  return key;
}

export function isManagedStorageKey(key: string | null | undefined): key is string {
  if (!key) return false;
  try {
    assertSafeStorageKey(key);
    return true;
  } catch {
    return false;
  }
}

export type ValidatedUpload = {
  buffer: Buffer;
  mimeType: AllowedMime;
  extension: string;
  size: number;
  originalName: string;
};

export function validateUploadBuffer(params: {
  buffer: Buffer;
  filename: string;
  declaredMime?: string | null;
  kind: "image" | "document";
}): ValidatedUpload {
  const config = getStorageConfig();
  const maxBytes = params.kind === "image" ? config.maxImageBytes : config.maxDocumentBytes;
  const allowlist = params.kind === "image" ? IMAGE_MIMES : DOCUMENT_MIMES;

  if (!params.buffer || params.buffer.length === 0) {
    throw badRequest("Uploaded file is empty");
  }
  if (params.buffer.length > maxBytes) {
    const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw badRequest(`File exceeds the maximum allowed size of ${mb} MB`);
  }

  const baseName = path.basename(params.filename || "file");
  const ext = path.extname(baseName).toLowerCase();
  if (FORBIDDEN_EXTENSIONS.has(ext)) {
    throw badRequest(`File extension "${ext}" is not allowed`);
  }

  const detectedMime = detectMimeFromBytes(params.buffer);
  if (!detectedMime || !allowlist.has(detectedMime)) {
    throw badRequest(
      params.kind === "image"
        ? "Only valid JPEG, PNG, and WebP images are allowed"
        : "Only valid PDF, JPEG, PNG, and WebP documents are allowed"
    );
  }

  const declared = params.declaredMime?.split(";")[0]?.trim().toLowerCase();
  if (declared && declared !== "application/octet-stream") {
    const normalizedDeclared = declared === "image/jpg" ? "image/jpeg" : declared;
    if (!allowlist.has(normalizedDeclared)) {
      throw badRequest(`MIME type "${declared}" is not allowed`);
    }
    if (normalizedDeclared !== detectedMime) {
      throw badRequest("File content does not match declared MIME type");
    }
  }

  if (ext) {
    const expectedFromExt = EXTENSION_TO_MIME.get(ext);
    if (!expectedFromExt || expectedFromExt !== detectedMime) {
      throw badRequest("File extension does not match actual file content");
    }
  }

  const extension = allowlist.get(detectedMime)!;
  return {
    buffer: params.buffer,
    mimeType: detectedMime,
    extension,
    size: params.buffer.length,
    originalName: baseName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120),
  };
}

export async function validateUploadFile(
  file: File,
  kind: "image" | "document"
): Promise<ValidatedUpload> {
  const config = getStorageConfig();
  const maxBytes = kind === "image" ? config.maxImageBytes : config.maxDocumentBytes;
  // Pre-check declared size before buffering to protect memory.
  if (file.size > maxBytes) {
    const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw badRequest(`File exceeds the maximum allowed size of ${mb} MB`);
  }
  const arrayBuffer = await file.arrayBuffer();
  return validateUploadBuffer({
    buffer: Buffer.from(arrayBuffer),
    filename: file.name || "upload",
    declaredMime: file.type,
    kind,
  });
}

export function generateStorageKey(params: {
  visibility: UploadVisibility;
  namespace: string;
  parts: string[];
  extension: string;
}): string {
  const safeNamespace = sanitizeSegment(params.namespace);
  const safeParts = params.parts.map(sanitizeSegment);
  const safeExt = params.extension.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (!safeExt) throw badRequest("Invalid file extension");
  const filename = `${randomUUID()}.${safeExt}`;
  const key = [params.visibility, safeNamespace, ...safeParts, filename].join("/");
  return assertSafeStorageKey(key);
}
