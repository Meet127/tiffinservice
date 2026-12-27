import path from "path";

export type StorageProvider = "local" | "s3" | "memory";

export type StorageConfig = {
  provider: StorageProvider;
  publicBucket: string;
  privateBucket: string;
  region: string;
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  publicBaseUrl?: string;
  forcePathStyle: boolean;
  localDir: string;
  signingSecret: string;
  signedUrlTtlSeconds: number;
  maxImageBytes: number;
  maxDocumentBytes: number;
  appBaseUrl: string;
};

const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MiB
const DEFAULT_MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MiB
const DEFAULT_SIGNED_URL_TTL_SECONDS = 300; // 5 minutes
const MAX_SIGNED_URL_TTL_SECONDS = 900; // 15 minutes

function parsePositiveInt(raw: string | undefined, fallback: number, max?: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  const floored = Math.floor(parsed);
  return max ? Math.min(floored, max) : floored;
}

export function getStorageConfig(): StorageConfig {
  const rawProvider = (process.env.STORAGE_PROVIDER ?? "").trim().toLowerCase();
  let provider: StorageProvider;
  if (rawProvider === "s3" || rawProvider === "local" || rawProvider === "memory") {
    provider = rawProvider;
  } else if (process.env.NODE_ENV === "test") {
    provider = "memory";
  } else {
    provider = "local";
  }

  const localDir = path.resolve(
    process.cwd(),
    process.env.STORAGE_LOCAL_DIR?.trim() || ".storage"
  );

  return {
    provider,
    publicBucket: process.env.STORAGE_PUBLIC_BUCKET?.trim() || "",
    privateBucket: process.env.STORAGE_PRIVATE_BUCKET?.trim() || "",
    region: process.env.STORAGE_REGION?.trim() || "auto",
    endpoint: process.env.STORAGE_ENDPOINT?.trim() || undefined,
    accessKeyId: process.env.STORAGE_ACCESS_KEY_ID?.trim() || undefined,
    secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY?.trim() || undefined,
    publicBaseUrl: process.env.STORAGE_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "") || undefined,
    forcePathStyle: process.env.STORAGE_FORCE_PATH_STYLE === "true",
    localDir,
    signingSecret:
      process.env.STORAGE_SIGNING_SECRET?.trim() ||
      process.env.INTERNAL_JOB_SECRET?.trim() ||
      "",
    signedUrlTtlSeconds: parsePositiveInt(
      process.env.STORAGE_SIGNED_URL_TTL_SECONDS,
      DEFAULT_SIGNED_URL_TTL_SECONDS,
      MAX_SIGNED_URL_TTL_SECONDS
    ),
    maxImageBytes: parsePositiveInt(
      process.env.UPLOAD_MAX_IMAGE_BYTES,
      DEFAULT_MAX_IMAGE_BYTES
    ),
    maxDocumentBytes: parsePositiveInt(
      process.env.UPLOAD_MAX_DOCUMENT_BYTES,
      DEFAULT_MAX_DOCUMENT_BYTES
    ),
    appBaseUrl: (process.env.APP_BASE_URL ?? "http://localhost:3000").trim().replace(/\/+$/, ""),
  };
}

export function validateStorageConfig(
  config: StorageConfig = getStorageConfig()
): { ok: true } | { ok: false; reason: string } {
  if (config.provider === "s3") {
    if (!config.publicBucket || !config.privateBucket) {
      return { ok: false, reason: "STORAGE_PUBLIC_BUCKET and STORAGE_PRIVATE_BUCKET are required for s3 storage" };
    }
    if (!config.accessKeyId || !config.secretAccessKey) {
      return { ok: false, reason: "STORAGE_ACCESS_KEY_ID and STORAGE_SECRET_ACCESS_KEY are required for s3 storage" };
    }
    if (!config.region) {
      return { ok: false, reason: "STORAGE_REGION is required for s3 storage" };
    }
  }
  if (config.provider === "local" && process.env.NODE_ENV === "production" && !config.signingSecret) {
    return { ok: false, reason: "STORAGE_SIGNING_SECRET is required in production for signed downloads" };
  }
  return { ok: true };
}
