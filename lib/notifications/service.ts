import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/auth/errors";
import { enumParam, parsePageParams } from "@/lib/admin/shared";
import {
  AccountStatus,
  NotificationType,
  Prisma,
  UserRoleType,
} from "@/generated/prisma/client";

const NOTIFICATION_TYPES = new Set<string>(Object.values(NotificationType));

const publicNotificationSelect = {
  id: true,
  type: true,
  title: true,
  body: true,
  link: true,
  entityType: true,
  entityId: true,
  providerBusinessId: true,
  readAt: true,
  createdAt: true,
} as const;

export type CreateNotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string | null;
  providerBusinessId?: string | null;
  campaignId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  dedupeKey?: string | null;
};

type DbClient = Prisma.TransactionClient | typeof prisma;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

function clampText(value: string, max: number): string {
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function sanitizeLink(link?: string | null): string | null {
  if (!link) return null;
  const trimmed = link.trim();
  if (!trimmed) return null;
  // Allow only relative app paths to prevent javascript: or open-redirect links.
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed.slice(0, 500);
  }
  return null;
}

export async function createNotification(
  input: CreateNotificationInput,
  db: DbClient = prisma
) {
  const data: Prisma.NotificationUncheckedCreateInput = {
    userId: input.userId,
    type: input.type,
    title: clampText(input.title, 180),
    body: clampText(input.body, 1000),
    link: sanitizeLink(input.link),
    providerBusinessId: input.providerBusinessId ?? null,
    campaignId: input.campaignId ?? null,
    entityType: input.entityType ? clampText(input.entityType, 60) : null,
    entityId: input.entityId ? clampText(input.entityId, 120) : null,
    dedupeKey: input.dedupeKey ? clampText(input.dedupeKey, 240) : null,
  };

  if (data.dedupeKey) {
    const existing = await db.notification.findUnique({
      where: { dedupeKey: data.dedupeKey },
      select: publicNotificationSelect,
    });
    if (existing) {
      return { notification: existing, duplicate: true as const };
    }
  }

  try {
    const notification = await db.notification.create({
      data,
      select: publicNotificationSelect,
    });
    return { notification, duplicate: false as const };
  } catch (error) {
    if (data.dedupeKey && isUniqueConstraintError(error)) {
      const existing = await db.notification.findUnique({
        where: { dedupeKey: data.dedupeKey },
        select: publicNotificationSelect,
      });
      return { notification: existing, duplicate: true as const };
    }
    throw error;
  }
}

export async function createNotificationSafe(input: CreateNotificationInput) {
  try {
    return await createNotification(input);
  } catch {
    // Non-atomic notifications must never break completed business operations.
    return { notification: null, duplicate: false as const, failed: true as const };
  }
}

export async function notifyAdmins(
  input: Omit<CreateNotificationInput, "userId">,
  db: DbClient = prisma
) {
  const admins = await db.user.findMany({
    where: {
      status: AccountStatus.ACTIVE,
      roles: { some: { role: UserRoleType.ADMIN } },
    },
    select: { id: true },
  });

  const results = [];
  for (const admin of admins) {
    const dedupeKey = input.dedupeKey ? `${input.dedupeKey}:admin:${admin.id}` : null;
    results.push(
      await createNotification(
        {
          ...input,
          userId: admin.id,
          dedupeKey,
        },
        db
      )
    );
  }
  return results;
}

export async function notifyAdminsSafe(input: Omit<CreateNotificationInput, "userId">) {
  try {
    return await notifyAdmins(input);
  } catch {
    return [];
  }
}

export async function listUserNotifications(userId: string, searchParams: URLSearchParams) {
  const params = parsePageParams(searchParams);
  const type = enumParam(searchParams, "type", NOTIFICATION_TYPES) as NotificationType | undefined;
  const unreadParam = searchParams.get("unread")?.toLowerCase();
  const readParam = searchParams.get("read")?.toLowerCase();

  const where: Prisma.NotificationWhereInput = { userId };
  if (type) where.type = type;

  if (unreadParam === "true" || readParam === "false") {
    where.readAt = null;
  } else if (unreadParam === "false" || readParam === "true") {
    where.readAt = { not: null };
  }

  const [total, unreadCount, items] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: params.skip,
      take: params.take,
      select: publicNotificationSelect,
    }),
  ]);

  return {
    data: items,
    unreadCount,
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function getUserNotification(userId: string, notificationId: string) {
  const notification = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
    select: publicNotificationSelect,
  });
  if (!notification) throw notFound("Notification not found");
  return notification;
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
    select: { id: true, readAt: true },
  });
  if (!existing) throw notFound("Notification not found");

  if (existing.readAt) {
    return prisma.notification.findUniqueOrThrow({
      where: { id: existing.id },
      select: publicNotificationSelect,
    });
  }

  return prisma.notification.update({
    where: { id: existing.id },
    data: { readAt: new Date() },
    select: publicNotificationSelect,
  });
}

export async function markAllNotificationsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { ok: true, updatedCount: result.count };
}

export async function deleteUserNotification(userId: string, notificationId: string) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
    select: { id: true },
  });
  if (!existing) throw notFound("Notification not found");

  await prisma.notification.delete({ where: { id: existing.id } });
  return { ok: true };
}
