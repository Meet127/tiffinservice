import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { mkdir, readFile, rm, stat, writeFile } from "fs/promises";
import path from "path";
import { getStorageConfig, validateStorageConfig, type StorageConfig } from "@/lib/storage/config";
import { assertSafeStorageKey, type UploadVisibility } from "@/lib/storage/validation";

export type PutObjectInput = {
  key: string;
  body: Buffer;
  contentType: string;
  visibility: UploadVisibility;
};

export type StoredObject = {
  body: Buffer;
  contentType: string;
};

export interface StorageAdapter {
  readonly name: string;
  putObject(input: PutObjectInput): Promise<{ key: string }>;
  getObject(key: string): Promise<StoredObject | null>;
  deleteObject(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  getPublicUrl(key: string): string;
  getSignedDownloadUrl(key: string, ttlSeconds?: number): Promise<{ url: string; expiresAt: Date }>;
}

const EPHEMERAL_DEV_SIGNING_SECRET = randomBytes(32).toString("hex");

function getSigningSecret(config: StorageConfig): string {
  if (config.signingSecret) return config.signingSecret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("STORAGE_SIGNING_SECRET is required in production");
  }
  return EPHEMERAL_DEV_SIGNING_SECRET;
}

export function createLocalSignedToken(key: string, expiresAtEpochSeconds: number): string {
  const safeKey = assertSafeStorageKey(key);
  const config = getStorageConfig();
  const payload = `${safeKey}:${expiresAtEpochSeconds}`;
  return createHmac("sha256", getSigningSecret(config)).update(payload).digest("hex");
}

export function verifyLocalSignedToken(
  key: string,
  expiresAtEpochSeconds: number,
  signature: string
): boolean {
  if (!Number.isFinite(expiresAtEpochSeconds)) return false;
  if (Math.floor(Date.now() / 1000) > expiresAtEpochSeconds) return false;
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  try {
    const expected = createLocalSignedToken(key, expiresAtEpochSeconds);
    return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

export class MemoryStorageAdapter implements StorageAdapter {
  readonly name = "memory";
  private objects = new Map<string, StoredObject>();

  async putObject(input: PutObjectInput): Promise<{ key: string }> {
    const safeKey = assertSafeStorageKey(input.key);
    this.objects.set(safeKey, {
      body: Buffer.from(input.body),
      contentType: input.contentType,
    });
    return { key: safeKey };
  }

  async getObject(key: string): Promise<StoredObject | null> {
    const safeKey = assertSafeStorageKey(key);
    const entry = this.objects.get(safeKey);
    if (!entry) return null;
    return { body: Buffer.from(entry.body), contentType: entry.contentType };
  }

  async deleteObject(key: string): Promise<void> {
    const safeKey = assertSafeStorageKey(key);
    this.objects.delete(safeKey);
  }

  async exists(key: string): Promise<boolean> {
    const safeKey = assertSafeStorageKey(key);
    return this.objects.has(safeKey);
  }

  getPublicUrl(key: string): string {
    const safeKey = assertSafeStorageKey(key);
    if (!safeKey.startsWith("public/")) {
      throw new Error("Cannot generate public URL for private object");
    }
    return `/api/storage/${safeKey}`;
  }

  async getSignedDownloadUrl(key: string, ttlSeconds?: number) {
    const safeKey = assertSafeStorageKey(key);
    const config = getStorageConfig();
    const ttl = Math.min(ttlSeconds ?? config.signedUrlTtlSeconds, 900);
    const expires = Math.floor(Date.now() / 1000) + ttl;
    const sig = createLocalSignedToken(safeKey, expires);
    const params = new URLSearchParams({ key: safeKey, expires: String(expires), sig });
    return {
      url: `/api/storage/signed?${params.toString()}`,
      expiresAt: new Date(expires * 1000),
    };
  }

  clear() {
    this.objects.clear();
  }

  keys() {
    return [...this.objects.keys()];
  }
}

class LocalDiskStorageAdapter implements StorageAdapter {
  readonly name = "local";

  constructor(private readonly config: StorageConfig) {}

  private resolvePath(key: string): string {
    const safeKey = assertSafeStorageKey(key);
    const baseDir = path.resolve(this.config.localDir);
    const target = path.resolve(baseDir, ...safeKey.split("/"));
    if (!target.startsWith(baseDir + path.sep)) {
      throw new Error("Resolved storage path escapes base directory");
    }
    return target;
  }

  async putObject(input: PutObjectInput): Promise<{ key: string }> {
    const safeKey = assertSafeStorageKey(input.key);
    const target = this.resolvePath(safeKey);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, input.body);
    await writeFile(`${target}.meta.json`, JSON.stringify({ contentType: input.contentType }));
    return { key: safeKey };
  }

  async getObject(key: string): Promise<StoredObject | null> {
    const target = this.resolvePath(key);
    try {
      const [body, metaRaw] = await Promise.all([
        readFile(target),
        readFile(`${target}.meta.json`, "utf8").catch(() => "{}"),
      ]);
      const meta = JSON.parse(metaRaw) as { contentType?: string };
      return {
        body,
        contentType: meta.contentType || "application/octet-stream",
      };
    } catch {
      return null;
    }
  }

  async deleteObject(key: string): Promise<void> {
    const target = this.resolvePath(key);
    await rm(target, { force: true });
    await rm(`${target}.meta.json`, { force: true });
  }

  async exists(key: string): Promise<boolean> {
    const target = this.resolvePath(key);
    try {
      await stat(target);
      return true;
    } catch {
      return false;
    }
  }

  getPublicUrl(key: string): string {
    const safeKey = assertSafeStorageKey(key);
    if (!safeKey.startsWith("public/")) {
      throw new Error("Cannot generate public URL for private object");
    }
    if (this.config.publicBaseUrl) {
      return `${this.config.publicBaseUrl}/${safeKey}`;
    }
    return `/api/storage/${safeKey}`;
  }

  async getSignedDownloadUrl(key: string, ttlSeconds?: number) {
    const safeKey = assertSafeStorageKey(key);
    const ttl = Math.min(ttlSeconds ?? this.config.signedUrlTtlSeconds, 900);
    const expires = Math.floor(Date.now() / 1000) + ttl;
    const sig = createLocalSignedToken(safeKey, expires);
    const params = new URLSearchParams({ key: safeKey, expires: String(expires), sig });
    return {
      url: `/api/storage/signed?${params.toString()}`,
      expiresAt: new Date(expires * 1000),
    };
  }
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

function encodeS3Path(key: string): string {
  return key.split("/").map(encodeURIComponent).join("/");
}

/**
 * Dependency-free S3-compatible adapter (works with AWS S3, Cloudflare R2,
 * MinIO, DigitalOcean Spaces, Backblaze B2) using AWS Signature V4.
 */
class S3CompatibleStorageAdapter implements StorageAdapter {
  readonly name = "s3";

  constructor(private readonly config: StorageConfig) {
    const validation = validateStorageConfig(config);
    if (!validation.ok) {
      throw new Error(validation.reason);
    }
  }

  private bucketFor(key: string): string {
    return key.startsWith("private/") ? this.config.privateBucket : this.config.publicBucket;
  }

  private buildUrl(bucket: string, key: string): URL {
    const encodedKey = encodeS3Path(key);
    if (this.config.endpoint) {
      const base = new URL(this.config.endpoint);
      if (this.config.forcePathStyle) {
        return new URL(`/${bucket}/${encodedKey}`, base.origin);
      }
      return new URL(`${base.protocol}//${bucket}.${base.host}/${encodedKey}`);
    }
    if (this.config.forcePathStyle) {
      return new URL(`https://s3.${this.config.region}.amazonaws.com/${bucket}/${encodedKey}`);
    }
    return new URL(`https://${bucket}.s3.${this.config.region}.amazonaws.com/${encodedKey}`);
  }

  private signingKey(dateStamp: string): Buffer {
    const kDate = hmac(`AWS4${this.config.secretAccessKey!}`, dateStamp);
    const kRegion = hmac(kDate, this.config.region);
    const kService = hmac(kRegion, "s3");
    return hmac(kService, "aws4_request");
  }

  private signHeaders(method: string, url: URL, bodyHash: string, contentType?: string) {
    const { amzDate, dateStamp } = formatAmzDate(new Date());
    const headers: Record<string, string> = {
      host: url.host,
      "x-amz-content-sha256": bodyHash,
      "x-amz-date": amzDate,
    };
    if (contentType) headers["content-type"] = contentType;

    const sortedKeys = Object.keys(headers).sort();
    const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k]}\n`).join("");
    const signedHeaders = sortedKeys.join(";");
    const canonicalRequest = [
      method,
      url.pathname,
      "",
      canonicalHeaders,
      signedHeaders,
      bodyHash,
    ].join("\n");

    const scope = `${dateStamp}/${this.config.region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      scope,
      sha256Hex(canonicalRequest),
    ].join("\n");

    const signature = createHmac("sha256", this.signingKey(dateStamp))
      .update(stringToSign)
      .digest("hex");

    headers.authorization = `AWS4-HMAC-SHA256 Credential=${this.config.accessKeyId!}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    return headers;
  }

  async putObject(input: PutObjectInput): Promise<{ key: string }> {
    const safeKey = assertSafeStorageKey(input.key);
    const bucket = this.bucketFor(safeKey);
    const url = this.buildUrl(bucket, safeKey);
    const headers = this.signHeaders("PUT", url, sha256Hex(input.body), input.contentType);
    const res = await fetch(url, {
      method: "PUT",
      headers,
      body: new Uint8Array(input.body),
    });
    if (!res.ok) {
      throw new Error(`Storage PUT failed with status ${res.status}`);
    }
    return { key: safeKey };
  }

  async getObject(key: string): Promise<StoredObject | null> {
    const safeKey = assertSafeStorageKey(key);
    const bucket = this.bucketFor(safeKey);
    const url = this.buildUrl(bucket, safeKey);
    const headers = this.signHeaders("GET", url, sha256Hex(""));
    const res = await fetch(url, { method: "GET", headers });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Storage GET failed with status ${res.status}`);
    return {
      body: Buffer.from(await res.arrayBuffer()),
      contentType: res.headers.get("content-type") || "application/octet-stream",
    };
  }

  async deleteObject(key: string): Promise<void> {
    const safeKey = assertSafeStorageKey(key);
    const bucket = this.bucketFor(safeKey);
    const url = this.buildUrl(bucket, safeKey);
    const headers = this.signHeaders("DELETE", url, sha256Hex(""));
    const res = await fetch(url, { method: "DELETE", headers });
    if (!res.ok && res.status !== 404) {
      throw new Error(`Storage DELETE failed with status ${res.status}`);
    }
  }

  async exists(key: string): Promise<boolean> {
    const safeKey = assertSafeStorageKey(key);
    const bucket = this.bucketFor(safeKey);
    const url = this.buildUrl(bucket, safeKey);
    const headers = this.signHeaders("HEAD", url, sha256Hex(""));
    const res = await fetch(url, { method: "HEAD", headers });
    return res.ok;
  }

  getPublicUrl(key: string): string {
    const safeKey = assertSafeStorageKey(key);
    if (!safeKey.startsWith("public/")) {
      throw new Error("Cannot generate public URL for private object");
    }
    if (this.config.publicBaseUrl) {
      return `${this.config.publicBaseUrl}/${safeKey}`;
    }
    return this.buildUrl(this.config.publicBucket, safeKey).toString();
  }

  async getSignedDownloadUrl(key: string, ttlSeconds?: number) {
    const safeKey = assertSafeStorageKey(key);
    const bucket = this.bucketFor(safeKey);
    const url = this.buildUrl(bucket, safeKey);
    const ttl = Math.min(ttlSeconds ?? this.config.signedUrlTtlSeconds, 900);
    const now = new Date();
    const { amzDate, dateStamp } = formatAmzDate(now);
    const scope = `${dateStamp}/${this.config.region}/s3/aws4_request`;

    const queryEntries: Array<[string, string]> = [
      ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
      ["X-Amz-Credential", `${this.config.accessKeyId!}/${scope}`],
      ["X-Amz-Date", amzDate],
      ["X-Amz-Expires", String(ttl)],
      ["X-Amz-SignedHeaders", "host"],
    ];
    queryEntries.sort(([a], [b]) => a.localeCompare(b));
    const canonicalQuery = queryEntries
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");

    const canonicalRequest = [
      "GET",
      url.pathname,
      canonicalQuery,
      `host:${url.host}\n`,
      "host",
      "UNSIGNED-PAYLOAD",
    ].join("\n");

    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      scope,
      sha256Hex(canonicalRequest),
    ].join("\n");

    const signature = createHmac("sha256", this.signingKey(dateStamp))
      .update(stringToSign)
      .digest("hex");

    const signedUrl = `${url.origin}${url.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
    return {
      url: signedUrl,
      expiresAt: new Date(now.getTime() + ttl * 1000),
    };
  }
}

const DEFAULT_MEMORY_ADAPTER = new MemoryStorageAdapter();
let activeAdapterOverride: StorageAdapter | null = null;

export function setStorageAdapterForTests(adapter: StorageAdapter | null) {
  activeAdapterOverride = adapter;
}

export function getMemoryStorageAdapterForTests(): MemoryStorageAdapter {
  return DEFAULT_MEMORY_ADAPTER;
}

export function getStorageAdapter(): StorageAdapter {
  if (activeAdapterOverride) return activeAdapterOverride;

  const config = getStorageConfig();
  if (config.provider === "memory") return DEFAULT_MEMORY_ADAPTER;
  if (config.provider === "s3") return new S3CompatibleStorageAdapter(config);
  return new LocalDiskStorageAdapter(config);
}
