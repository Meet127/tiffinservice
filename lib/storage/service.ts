import { prisma } from "@/lib/prisma";
import { badRequest, forbidden, notFound } from "@/lib/auth/errors";
import { getOwnedBusiness } from "@/lib/provider/business";
import { getStorageAdapter } from "@/lib/storage/adapter";
import {
  generateStorageKey,
  isManagedStorageKey,
  validateUploadFile,
} from "@/lib/storage/validation";
import {
  DocumentType,
  ProviderDocumentStatus,
  ProviderVerificationStatus,
} from "@/generated/prisma/client";

const DOCUMENT_TYPES = new Set<string>(Object.values(DocumentType));

function extractKeyFromPublicUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = "/api/storage/";
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const key = url.slice(idx + marker.length).split("?")[0];
  return isManagedStorageKey(key) && key.startsWith("public/") ? key : null;
}

async function safeDeleteObject(key: string | null | undefined) {
  if (!isManagedStorageKey(key)) return;
  try {
    await getStorageAdapter().deleteObject(key);
  } catch {
    // Do not fail the caller if obsolete object cleanup fails.
  }
}

export async function uploadBusinessImage(params: {
  providerProfileId: string;
  businessIdOrSlug: string;
  kind: "logo" | "cover";
  file: File;
}) {
  const business = await getOwnedBusiness(params.providerProfileId, params.businessIdOrSlug);
  const validated = await validateUploadFile(params.file, "image");
  const key = generateStorageKey({
    visibility: "public",
    namespace: "businesses",
    parts: [business.id, params.kind],
    extension: validated.extension,
  });

  const existing = await prisma.providerBusiness.findUniqueOrThrow({
    where: { id: business.id },
    select: { logoUrl: true, coverImageUrl: true },
  });
  const previousUrl = params.kind === "logo" ? existing.logoUrl : existing.coverImageUrl;

  const storage = getStorageAdapter();
  await storage.putObject({
    key,
    body: validated.buffer,
    contentType: validated.mimeType,
    visibility: "public",
  });

  const publicUrl = storage.getPublicUrl(key);
  try {
    const updated = await prisma.providerBusiness.update({
      where: { id: business.id },
      data: params.kind === "logo" ? { logoUrl: publicUrl } : { coverImageUrl: publicUrl },
      select: { id: true, slug: true, logoUrl: true, coverImageUrl: true },
    });
    await safeDeleteObject(extractKeyFromPublicUrl(previousUrl));
    return {
      ...updated,
      uploaded: { key, url: publicUrl, mimeType: validated.mimeType, size: validated.size },
    };
  } catch (error) {
    await safeDeleteObject(key);
    throw error;
  }
}

export async function deleteBusinessImage(params: {
  providerProfileId: string;
  businessIdOrSlug: string;
  kind: "logo" | "cover";
}) {
  const business = await getOwnedBusiness(params.providerProfileId, params.businessIdOrSlug);
  const existing = await prisma.providerBusiness.findUniqueOrThrow({
    where: { id: business.id },
    select: { logoUrl: true, coverImageUrl: true },
  });
  const previousUrl = params.kind === "logo" ? existing.logoUrl : existing.coverImageUrl;

  await prisma.providerBusiness.update({
    where: { id: business.id },
    data: params.kind === "logo" ? { logoUrl: null } : { coverImageUrl: null },
  });
  await safeDeleteObject(extractKeyFromPublicUrl(previousUrl));
  return { ok: true };
}

export async function uploadFoodItemImage(params: {
  providerProfileId: string;
  businessIdOrSlug: string;
  itemIdOrSlug: string;
  file: File;
  altText?: string | null;
  isPrimary?: boolean;
  sortOrder?: number;
}) {
  const business = await getOwnedBusiness(params.providerProfileId, params.businessIdOrSlug);
  const item = await prisma.foodItem.findFirst({
    where: {
      providerBusinessId: business.id,
      deletedAt: null,
      OR: [{ id: params.itemIdOrSlug }, { slug: params.itemIdOrSlug }],
    },
    select: { id: true },
  });
  if (!item) throw notFound("Food item not found");

  const validated = await validateUploadFile(params.file, "image");
  const key = generateStorageKey({
    visibility: "public",
    namespace: "food-items",
    parts: [business.id, item.id],
    extension: validated.extension,
  });

  const storage = getStorageAdapter();
  await storage.putObject({
    key,
    body: validated.buffer,
    contentType: validated.mimeType,
    visibility: "public",
  });

  const publicUrl = storage.getPublicUrl(key);
  try {
    return await prisma.$transaction(async (tx) => {
      if (params.isPrimary) {
        await tx.foodImage.updateMany({ where: { foodItemId: item.id }, data: { isPrimary: false } });
      }
      return tx.foodImage.create({
        data: {
          foodItemId: item.id,
          url: publicUrl,
          storageKey: key,
          altText: params.altText ? params.altText.trim().slice(0, 200) : null,
          isPrimary: Boolean(params.isPrimary),
          sortOrder: Number.isFinite(params.sortOrder) ? Math.max(0, Math.floor(params.sortOrder!)) : 0,
        },
        select: { id: true, url: true, storageKey: true, altText: true, isPrimary: true, sortOrder: true },
      });
    });
  } catch (error) {
    await safeDeleteObject(key);
    throw error;
  }
}

export async function uploadProviderDocument(params: {
  providerProfileId: string;
  businessIdOrSlug: string;
  type: string;
  title?: string | null;
  file: File;
}) {
  const business = await getOwnedBusiness(params.providerProfileId, params.businessIdOrSlug);
  const verification = await prisma.providerVerification.findUnique({
    where: { providerBusinessId: business.id },
    select: { status: true },
  });
  if (verification?.status === ProviderVerificationStatus.VERIFIED) {
    throw forbidden("Documents cannot be uploaded after verification is approved");
  }

  const normalizedType = params.type.trim().toUpperCase();
  if (!DOCUMENT_TYPES.has(normalizedType)) {
    throw badRequest("Invalid document type");
  }

  const validated = await validateUploadFile(params.file, "document");
  const key = generateStorageKey({
    visibility: "private",
    namespace: "verification",
    parts: [business.id, normalizedType.toLowerCase()],
    extension: validated.extension,
  });

  const storage = getStorageAdapter();
  await storage.putObject({
    key,
    body: validated.buffer,
    contentType: validated.mimeType,
    visibility: "private",
  });

  try {
    const document = await prisma.providerDocument.create({
      data: {
        providerBusinessId: business.id,
        type: normalizedType as DocumentType,
        title: params.title ? params.title.trim().slice(0, 160) : validated.originalName,
        // Never store a permanent public URL for private verification documents.
        fileUrl: `private://${key}`,
        storageKey: key,
        mimeType: validated.mimeType,
        fileSize: validated.size,
      },
      select: {
        id: true,
        type: true,
        title: true,
        storageKey: true,
        mimeType: true,
        fileSize: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return document;
  } catch (error) {
    await safeDeleteObject(key);
    throw error;
  }
}

export async function replaceProviderDocument(params: {
  providerProfileId: string;
  businessIdOrSlug: string;
  documentId: string;
  title?: string | null;
  file: File;
}) {
  const business = await getOwnedBusiness(params.providerProfileId, params.businessIdOrSlug);
  const existing = await prisma.providerDocument.findFirst({
    where: { id: params.documentId, providerBusinessId: business.id },
    select: { id: true, type: true, status: true, storageKey: true },
  });
  if (!existing) throw notFound("Document not found");
  if (
    existing.status === ProviderDocumentStatus.APPROVED ||
    existing.status === ProviderDocumentStatus.UNDER_REVIEW
  ) {
    throw forbidden("Document cannot be replaced while under review or after approval");
  }

  const validated = await validateUploadFile(params.file, "document");
  const key = generateStorageKey({
    visibility: "private",
    namespace: "verification",
    parts: [business.id, existing.type.toLowerCase()],
    extension: validated.extension,
  });

  const storage = getStorageAdapter();
  await storage.putObject({
    key,
    body: validated.buffer,
    contentType: validated.mimeType,
    visibility: "private",
  });

  try {
    const updated = await prisma.providerDocument.update({
      where: { id: existing.id },
      data: {
        title: params.title ? params.title.trim().slice(0, 160) : undefined,
        fileUrl: `private://${key}`,
        storageKey: key,
        mimeType: validated.mimeType,
        fileSize: validated.size,
        status: ProviderDocumentStatus.UPLOADED,
        rejectionReason: null,
      },
      select: {
        id: true,
        type: true,
        title: true,
        storageKey: true,
        mimeType: true,
        fileSize: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    await safeDeleteObject(existing.storageKey);
    return updated;
  } catch (error) {
    await safeDeleteObject(key);
    throw error;
  }
}

export async function getOwnedDocumentDownload(params: {
  providerProfileId: string;
  businessIdOrSlug: string;
  documentId: string;
}) {
  const business = await getOwnedBusiness(params.providerProfileId, params.businessIdOrSlug);
  const document = await prisma.providerDocument.findFirst({
    where: { id: params.documentId, providerBusinessId: business.id },
    select: { id: true, type: true, title: true, storageKey: true, fileUrl: true, mimeType: true, fileSize: true, status: true },
  });
  if (!document) throw notFound("Document not found");

  if (isManagedStorageKey(document.storageKey)) {
    const signed = await getStorageAdapter().getSignedDownloadUrl(document.storageKey);
    return {
      id: document.id,
      type: document.type,
      title: document.title,
      mimeType: document.mimeType,
      fileSize: document.fileSize,
      status: document.status,
      downloadUrl: signed.url,
      expiresAt: signed.expiresAt.toISOString(),
    };
  }

  return {
    id: document.id,
    type: document.type,
    title: document.title,
    mimeType: document.mimeType,
    fileSize: document.fileSize,
    status: document.status,
    downloadUrl: document.fileUrl,
    expiresAt: null,
  };
}

export async function uploadCustomerAvatar(userId: string, file: File) {
  const validated = await validateUploadFile(file, "image");
  const key = generateStorageKey({
    visibility: "public",
    namespace: "avatars",
    parts: [userId],
    extension: validated.extension,
  });

  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, avatarUrl: true },
  });
  if (!existing) throw notFound("Customer not found");

  const storage = getStorageAdapter();
  await storage.putObject({
    key,
    body: validated.buffer,
    contentType: validated.mimeType,
    visibility: "public",
  });

  const publicUrl = storage.getPublicUrl(key);
  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: publicUrl },
      select: { id: true, avatarUrl: true },
    });
    await safeDeleteObject(extractKeyFromPublicUrl(existing.avatarUrl));
    return {
      ...updated,
      uploaded: { key, url: publicUrl, mimeType: validated.mimeType, size: validated.size },
    };
  } catch (error) {
    await safeDeleteObject(key);
    throw error;
  }
}

export async function deleteCustomerAvatar(userId: string) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, avatarUrl: true },
  });
  if (!existing) throw notFound("Customer not found");

  await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl: null },
  });
  await safeDeleteObject(extractKeyFromPublicUrl(existing.avatarUrl));
  return { ok: true };
}
