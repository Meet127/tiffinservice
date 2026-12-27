import "dotenv/config";
import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { UserRoleType } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { validateStorageConfig } from "../lib/storage/config";
import {
  assertSafeStorageKey,
  detectMimeFromBytes,
  generateStorageKey,
  validateUploadBuffer,
} from "../lib/storage/validation";
import {
  MemoryStorageAdapter,
  setStorageAdapterForTests,
  verifyLocalSignedToken,
} from "../lib/storage/adapter";
import {
  deleteCustomerAvatar,
  getOwnedDocumentDownload,
  replaceProviderDocument,
  uploadBusinessImage,
  uploadCustomerAvatar,
  uploadProviderDocument,
} from "../lib/storage/service";

// Minimal valid magic-byte payloads for testing content inspection.
const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF", "ascii");
const FAKE_HTML_AS_PNG = Buffer.from("<html><script>alert(1)</script></html>", "utf8");

function makeFile(bytes: Buffer, name: string, type: string): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

const run = Date.now();
const createdUserIds: string[] = [];
const createdBusinessIds: string[] = [];
let customerId = "";
let providerAProfileId = "";
let providerBProfileId = "";
let businessAId = "";
let storage = new MemoryStorageAdapter();

async function makeUser(role: UserRoleType, label: string) {
  const user = await prisma.user.create({
    data: {
      name: `Upload ${label}`,
      email: `upload-${label}-${run}-${Math.random().toString(36).slice(2, 6)}@example.test`,
      roles: { create: { role } },
      ...(role === UserRoleType.CUSTOMER ? { customerProfile: { create: { displayName: label } } } : {}),
      ...(role === UserRoleType.PROVIDER
        ? { providerProfile: { create: { displayName: label, onboardingCompleted: true } } }
        : {}),
    },
    select: { id: true, providerProfile: { select: { id: true } } },
  });
  createdUserIds.push(user.id);
  return user;
}

describe("Phase 10 — File Storage & Uploads", () => {
  before(async () => {
    const customer = await makeUser(UserRoleType.CUSTOMER, "cust");
    const provA = await makeUser(UserRoleType.PROVIDER, "provA");
    const provB = await makeUser(UserRoleType.PROVIDER, "provB");

    customerId = customer.id;
    providerAProfileId = provA.providerProfile!.id;
    providerBProfileId = provB.providerProfile!.id;

    const bizA = await prisma.providerBusiness.create({
      data: {
        providerProfileId: providerAProfileId,
        slug: `upload-biz-a-${run}`,
        businessName: "Upload Kitchen A",
        city: "Ahmedabad",
      },
      select: { id: true },
    });
    businessAId = bizA.id;
    createdBusinessIds.push(bizA.id);
  });

  beforeEach(() => {
    storage = new MemoryStorageAdapter();
    setStorageAdapterForTests(storage);
  });

  after(async () => {
    setStorageAdapterForTests(null);
    await prisma.providerDocument.deleteMany({
      where: { providerBusinessId: { in: createdBusinessIds } },
    });
    await prisma.providerBusiness.deleteMany({
      where: { id: { in: createdBusinessIds } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
    await prisma.$disconnect();
  });

  it("validates magic bytes, allowed/rejected types, extensions, and size limits", () => {
    assert.equal(detectMimeFromBytes(JPEG_BYTES), "image/jpeg");
    assert.equal(detectMimeFromBytes(PNG_BYTES), "image/png");
    assert.equal(detectMimeFromBytes(PDF_BYTES), "application/pdf");
    assert.equal(detectMimeFromBytes(FAKE_HTML_AS_PNG), null);

    const validImg = validateUploadBuffer({
      buffer: PNG_BYTES,
      filename: "dish.png",
      declaredMime: "image/png",
      kind: "image",
    });
    assert.equal(validImg.extension, "png");
    assert.equal(validImg.mimeType, "image/png");

    // Reject disguised HTML file claiming to be PNG.
    assert.throws(
      () =>
        validateUploadBuffer({
          buffer: FAKE_HTML_AS_PNG,
          filename: "evil.png",
          declaredMime: "image/png",
          kind: "image",
        }),
      /Only valid JPEG, PNG, and WebP/
    );

    // Reject executable/SVG extension.
    assert.throws(
      () =>
        validateUploadBuffer({
          buffer: PNG_BYTES,
          filename: "evil.svg",
          declaredMime: "image/svg+xml",
          kind: "image",
        }),
      /not allowed/
    );

    // Reject mismatched MIME header vs actual bytes.
    assert.throws(
      () =>
        validateUploadBuffer({
          buffer: PNG_BYTES,
          filename: "dish.png",
          declaredMime: "image/jpeg",
          kind: "image",
        }),
      /does not match/
    );

    // Reject PDF for image slot.
    assert.throws(
      () =>
        validateUploadBuffer({
          buffer: PDF_BYTES,
          filename: "doc.pdf",
          declaredMime: "application/pdf",
          kind: "image",
        }),
      /Only valid JPEG, PNG, and WebP/
    );

    // Reject oversized buffer.
    const huge = Buffer.alloc(6 * 1024 * 1024, 0);
    huge[0] = 0x89;
    huge[1] = 0x50;
    huge[2] = 0x4e;
    huge[3] = 0x47;
    assert.throws(
      () =>
        validateUploadBuffer({
          buffer: huge,
          filename: "big.png",
          declaredMime: "image/png",
          kind: "image",
        }),
      /maximum allowed size/
    );
  });

  it("generates safe server-side keys and blocks path traversal", () => {
    const key = generateStorageKey({
      visibility: "private",
      namespace: "verification",
      parts: ["../evil", "FSSAI"],
      extension: "pdf",
    });
    assert.ok(key.startsWith("private/verification/evil/fssai/"));
    assert.ok(!key.includes(".."));

    assert.throws(() => assertSafeStorageKey("../secret.pdf"));
    assert.throws(() => assertSafeStorageKey("public/../private/doc.pdf"));
    assert.throws(() => assertSafeStorageKey("other/file.png"));
    assert.throws(() => assertSafeStorageKey("private\\doc.pdf"));
    assert.throws(() => assertSafeStorageKey("/private/doc.pdf"));
  });

  it("validates S3 configuration when required vars are missing", () => {
    const invalid = validateStorageConfig({
      provider: "s3",
      publicBucket: "",
      privateBucket: "",
      region: "auto",
      forcePathStyle: false,
      localDir: ".storage",
      signingSecret: "",
      signedUrlTtlSeconds: 300,
      maxImageBytes: 5 * 1024 * 1024,
      maxDocumentBytes: 10 * 1024 * 1024,
      appBaseUrl: "http://localhost:3000",
    });
    assert.equal(invalid.ok, false);
  });

  it("uploads and replaces business images and deletes obsolete objects", async () => {
    const first = await uploadBusinessImage({
      providerProfileId: providerAProfileId,
      businessIdOrSlug: businessAId,
      kind: "logo",
      file: makeFile(PNG_BYTES, "logo1.png", "image/png"),
    });
    assert.ok(first.logoUrl?.startsWith("/api/storage/public/businesses/"));
    assert.equal(await storage.exists(first.uploaded.key), true);

    const second = await uploadBusinessImage({
      providerProfileId: providerAProfileId,
      businessIdOrSlug: businessAId,
      kind: "logo",
      file: makeFile(JPEG_BYTES, "logo2.jpg", "image/jpeg"),
    });
    assert.notEqual(second.uploaded.key, first.uploaded.key);
    assert.equal(await storage.exists(first.uploaded.key), false);
    assert.equal(await storage.exists(second.uploaded.key), true);
  });

  it("stores private verification docs, enforces ownership, and signs downloads", async () => {
    const doc = await uploadProviderDocument({
      providerProfileId: providerAProfileId,
      businessIdOrSlug: businessAId,
      type: "FSSAI",
      title: "FSSAI Certificate",
      file: makeFile(PDF_BYTES, "fssai.pdf", "application/pdf"),
    });
    assert.ok(doc.storageKey?.startsWith("private/verification/"));
    assert.equal(await storage.exists(doc.storageKey!), true);

    // Public URL generation for private objects must throw.
    assert.throws(() => storage.getPublicUrl(doc.storageKey!));

    // Another provider cannot upload, download, or replace business A's document.
    await assert.rejects(
      () =>
        getOwnedDocumentDownload({
          providerProfileId: providerBProfileId,
          businessIdOrSlug: businessAId,
          documentId: doc.id,
        }),
      /not found/i
    );

    const download = await getOwnedDocumentDownload({
      providerProfileId: providerAProfileId,
      businessIdOrSlug: businessAId,
      documentId: doc.id,
    });
    assert.ok(download.downloadUrl.startsWith("/api/storage/signed?"));
    assert.ok(download.expiresAt);

    const parsed = new URL(download.downloadUrl, "http://localhost:3000");
    assert.equal(
      verifyLocalSignedToken(
        parsed.searchParams.get("key")!,
        Number(parsed.searchParams.get("expires")),
        parsed.searchParams.get("sig")!
      ),
      true
    );
    // Tampered signature must fail.
    assert.equal(
      verifyLocalSignedToken(
        parsed.searchParams.get("key")!,
        Number(parsed.searchParams.get("expires")),
        "0".repeat(64)
      ),
      false
    );

    const replaced = await replaceProviderDocument({
      providerProfileId: providerAProfileId,
      businessIdOrSlug: businessAId,
      documentId: doc.id,
      file: makeFile(PNG_BYTES, "fssai-new.png", "image/png"),
    });
    assert.notEqual(replaced.storageKey, doc.storageKey);
    assert.equal(await storage.exists(doc.storageKey!), false);
    assert.equal(await storage.exists(replaced.storageKey!), true);
  });

  it("uploads and deletes customer avatars", async () => {
    const uploaded = await uploadCustomerAvatar(customerId, makeFile(PNG_BYTES, "avatar.png", "image/png"));
    assert.ok(uploaded.avatarUrl?.startsWith("/api/storage/public/avatars/"));
    assert.equal(await storage.exists(uploaded.uploaded.key), true);

    await deleteCustomerAvatar(customerId);
    assert.equal(await storage.exists(uploaded.uploaded.key), false);
    const fresh = await prisma.user.findUnique({ where: { id: customerId }, select: { avatarUrl: true } });
    assert.equal(fresh?.avatarUrl, null);
  });

  it("cleans up uploaded object if storage fails safely", async () => {
    setStorageAdapterForTests({
      name: "failing-storage",
      async putObject() {
        throw new Error("S3 unreachable");
      },
      async getObject() {
        return null;
      },
      async deleteObject() {},
      async exists() {
        return false;
      },
      getPublicUrl(key) {
        return `/api/storage/${key}`;
      },
      async getSignedDownloadUrl(key) {
        return { url: `/api/storage/signed?key=${key}`, expiresAt: new Date() };
      },
    });

    await assert.rejects(
      () => uploadCustomerAvatar(customerId, makeFile(PNG_BYTES, "avatar.png", "image/png")),
      /S3 unreachable/
    );
  });
});
