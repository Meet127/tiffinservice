import "dotenv/config";
import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  NotificationType,
  OrderStatus,
  UserRoleType,
} from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import {
  createNotification,
  createNotificationSafe,
  deleteUserNotification,
  getUserNotification,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyAdmins,
} from "../lib/notifications/service";
import {
  notifyOrderStatusChanged,
  notifyProviderVerificationSubmitted,
  notifySubscriptionMealEvent,
} from "../lib/notifications/events";
import {
  MemoryEmailAdapter,
  resetEmailDedupeKeysForTests,
  sendEmail,
  setEmailAdapterForTests,
} from "../lib/email/service";
import { validateEmailConfig } from "../lib/email/config";
import {
  orderUpdateEmail,
  providerVerificationEmail,
  subscriptionUpdateEmail,
  welcomeRegistrationEmail,
} from "../lib/email/templates";

const run = Date.now();
const createdUserIds: string[] = [];
const createdBusinessIds: string[] = [];
let customerAId = "";
let customerBId = "";
let providerUserId = "";
let adminUserId = "";
let providerBusinessId = "";
let emailAdapter = new MemoryEmailAdapter();

async function makeUser(role: UserRoleType, label: string) {
  const email = `notif-${label}-${run}-${Math.random().toString(36).slice(2, 6)}@example.test`;
  const user = await prisma.user.create({
    data: {
      name: `Test ${label}`,
      email,
      roles: { create: { role } },
      ...(role === UserRoleType.CUSTOMER ? { customerProfile: { create: { displayName: label } } } : {}),
      ...(role === UserRoleType.PROVIDER
        ? { providerProfile: { create: { displayName: label, onboardingCompleted: true } } }
        : {}),
    },
    select: { id: true, email: true, providerProfile: { select: { id: true } } },
  });
  createdUserIds.push(user.id);
  return user;
}

describe("Phase 10 — Notifications & Email", () => {
  before(async () => {
    const customerA = await makeUser(UserRoleType.CUSTOMER, "custA");
    const customerB = await makeUser(UserRoleType.CUSTOMER, "custB");
    const provider = await makeUser(UserRoleType.PROVIDER, "prov");
    const admin = await makeUser(UserRoleType.ADMIN, "admin");

    customerAId = customerA.id;
    customerBId = customerB.id;
    providerUserId = provider.id;
    adminUserId = admin.id;

    const biz = await prisma.providerBusiness.create({
      data: {
        providerProfileId: provider.providerProfile!.id,
        slug: `notif-biz-${run}`,
        businessName: "Notif Kitchen",
        city: "Ahmedabad",
      },
      select: { id: true },
    });
    providerBusinessId = biz.id;
    createdBusinessIds.push(biz.id);
  });

  beforeEach(() => {
    emailAdapter = new MemoryEmailAdapter();
    setEmailAdapterForTests(emailAdapter);
    resetEmailDedupeKeysForTests();
  });

  after(async () => {
    setEmailAdapterForTests(null);
    await prisma.notification.deleteMany({
      where: { userId: { in: createdUserIds } },
    });
    await prisma.order.deleteMany({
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

  it("creates notifications and prevents duplicates via dedupeKey", async () => {
    const key = `test:dedupe:${run}:1`;
    const first = await createNotification({
      userId: customerAId,
      type: NotificationType.ORDER,
      title: "Order placed",
      body: "Your order has been placed.",
      link: "/orders/TW-1",
      entityType: "ORDER",
      entityId: "ord-1",
      dedupeKey: key,
    });
    assert.equal(first.duplicate, false);
    assert.ok(first.notification?.id);

    const second = await createNotification({
      userId: customerAId,
      type: NotificationType.ORDER,
      title: "Order placed",
      body: "Duplicate attempt.",
      dedupeKey: key,
    });
    assert.equal(second.duplicate, true);
    assert.equal(second.notification?.id, first.notification?.id);
  });

  it("sanitizes unsafe links and prevents cross-user access", async () => {
    const created = await createNotification({
      userId: customerAId,
      type: NotificationType.SYSTEM,
      title: "Unsafe link check",
      body: "Checking sanitization.",
      link: "javascript:alert(1)",
      dedupeKey: `test:link:${run}`,
    });
    assert.equal(created.notification?.link, null);

    await assert.rejects(
      () => getUserNotification(customerBId, created.notification!.id),
      /Notification not found/
    );
    await assert.rejects(
      () => markNotificationRead(customerBId, created.notification!.id),
      /Notification not found/
    );
    await assert.rejects(
      () => deleteUserNotification(customerBId, created.notification!.id),
      /Notification not found/
    );
  });

  it("supports pagination, type filter, unread filter, read, read-all, and delete", async () => {
    const notifOrder = await createNotification({
      userId: customerBId,
      type: NotificationType.ORDER,
      title: "Order update",
      body: "Order is preparing.",
      dedupeKey: `test:filter:order:${run}`,
    });
    await createNotification({
      userId: customerBId,
      type: NotificationType.SUBSCRIPTION,
      title: "Sub update",
      body: "Subscription active.",
      dedupeKey: `test:filter:sub:${run}`,
    });

    const unreadList = await listUserNotifications(
      customerBId,
      new URLSearchParams({ unread: "true", page: "1", pageSize: "10" })
    );
    assert.ok(unreadList.unreadCount >= 2);

    const orderOnly = await listUserNotifications(
      customerBId,
      new URLSearchParams({ type: "ORDER", page: "1", pageSize: "10" })
    );
    assert.equal(orderOnly.data.every((n) => n.type === NotificationType.ORDER), true);

    const marked = await markNotificationRead(customerBId, notifOrder.notification!.id);
    assert.ok(marked.readAt);

    // Re-marking read is idempotent and preserves the timestamp.
    const markedAgain = await markNotificationRead(customerBId, notifOrder.notification!.id);
    assert.equal(markedAgain.readAt?.toISOString(), marked.readAt?.toISOString());

    const readAll = await markAllNotificationsRead(customerBId);
    assert.ok(readAll.updatedCount >= 1);

    const afterReadAll = await listUserNotifications(
      customerBId,
      new URLSearchParams({ unread: "true" })
    );
    assert.equal(afterReadAll.unreadCount, 0);

    const deleted = await deleteUserNotification(customerBId, notifOrder.notification!.id);
    assert.equal(deleted.ok, true);
  });

  it("notifyAdmins creates scoped notifications for active admins", async () => {
    const results = await notifyAdmins({
      type: NotificationType.SYSTEM,
      title: "Admin alert",
      body: "Needs review",
      dedupeKey: `test:admin-alert:${run}`,
    });
    assert.ok(results.length >= 1);
    const adminList = await listUserNotifications(adminUserId, new URLSearchParams());
    assert.ok(adminList.data.some((n) => n.title === "Admin alert"));
  });

  it("createNotificationSafe swallows errors instead of failing business ops", async () => {
    const res = await createNotificationSafe({
      userId: "non-existent-user-id",
      type: NotificationType.SYSTEM,
      title: "Should fail safely",
      body: "No crash.",
    });
    assert.equal(res.notification, null);
    assert.equal("failed" in res && res.failed, true);
  });

  it("integrates order, subscription meal, and verification events without duplicates", async () => {
    const order = await prisma.order.create({
      data: {
        orderNumber: `TW-NOTIF-${run}`,
        customerId: customerAId,
        providerBusinessId,
        fulfillment: "DELIVERY",
        status: OrderStatus.CONFIRMED,
        serviceDate: new Date("2026-12-28T00:00:00.000Z"),
        subtotal: 200,
        total: 200,
      },
      select: { id: true },
    });

    await notifyOrderStatusChanged({
      orderId: order.id,
      status: OrderStatus.CONFIRMED,
      actorRole: "PROVIDER",
    });
    await notifyOrderStatusChanged({
      orderId: order.id,
      status: OrderStatus.CONFIRMED,
      actorRole: "PROVIDER",
    });

    const matches = await prisma.notification.count({
      where: { userId: customerAId, entityType: "ORDER", entityId: order.id },
    });
    assert.equal(matches, 1);

    await notifySubscriptionMealEvent({
      subscriptionId: `sub-${run}`,
      mealId: `meal-${run}`,
      customerId: customerAId,
      providerBusinessId,
      mealType: "LUNCH",
      serviceDate: new Date("2026-12-29T00:00:00.000Z"),
      event: "SKIPPED",
    });
    const mealNotif = await prisma.notification.findFirst({
      where: { userId: customerAId, entityType: "SUBSCRIPTION_MEAL", entityId: `meal-${run}` },
    });
    assert.ok(mealNotif);

    await notifyProviderVerificationSubmitted(providerBusinessId, "Notif Kitchen");
    const adminVerify = await prisma.notification.findFirst({
      where: {
        userId: adminUserId,
        entityType: "PROVIDER_VERIFICATION",
        entityId: providerBusinessId,
      },
    });
    assert.ok(adminVerify);

    // Ensure provider was not notified for verification submission.
    const provVerify = await prisma.notification.findFirst({
      where: {
        userId: providerUserId,
        entityType: "PROVIDER_VERIFICATION",
        entityId: providerBusinessId,
      },
    });
    assert.equal(provVerify, null);
  });

  it("renders email templates safely, deduplicates sends, and handles adapter failures", async () => {
    const welcome = welcomeRegistrationEmail({ name: "<script>alert(1)</script>", role: "CUSTOMER" });
    assert.ok(!welcome.html.includes("<script>"));
    assert.ok(orderUpdateEmail({ name: "A", orderNumber: "TW-1", statusLabel: "Accepted", businessName: "K" }).subject.includes("TW-1"));
    assert.ok(subscriptionUpdateEmail({ name: "A", planName: "Weekly", statusLabel: "Activated", businessName: "K" }).subject.includes("Weekly"));
    assert.ok(providerVerificationEmail({ name: "A", businessName: "K", outcome: "VERIFIED" }).subject.includes("approved"));

    const send1 = await sendEmail(
      { to: "a@example.test", ...welcome },
      { dedupeKey: `email:test:${run}` }
    );
    assert.equal(send1.ok, true);
    assert.equal(emailAdapter.getSentMessages().length, 1);

    const send2 = await sendEmail(
      { to: "a@example.test", ...welcome },
      { dedupeKey: `email:test:${run}` }
    );
    assert.equal(send2.ok, false);
    assert.equal("duplicate" in send2 && send2.duplicate, true);
    assert.equal(emailAdapter.getSentMessages().length, 1);

    setEmailAdapterForTests({
      name: "failing",
      async send() {
        throw new Error("SMTP timeout");
      },
    });
    const failed = await sendEmail({ to: "a@example.test", ...welcome });
    assert.equal(failed.ok, false);
    assert.equal(failed.provider, "failing");

    const invalidProd = validateEmailConfig({
      provider: "api",
      from: "noreply@tiffinwala.local",
      appBaseUrl: "http://localhost:3000",
    });
    assert.equal(invalidProd.ok, false);
  });
});
