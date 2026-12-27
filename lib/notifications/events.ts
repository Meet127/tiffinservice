import { prisma } from "@/lib/prisma";
import { MealType, NotificationType, OrderStatus } from "@/generated/prisma/client";
import { createNotificationSafe, notifyAdminsSafe } from "@/lib/notifications/service";
import { sendEmailSafe } from "@/lib/email/service";
import {
  orderUpdateEmail,
  providerVerificationEmail,
  subscriptionUpdateEmail,
  welcomeRegistrationEmail,
} from "@/lib/email/templates";

function formatOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case OrderStatus.PLACED:
      return "Order placed";
    case OrderStatus.CONFIRMED:
      return "Order accepted";
    case OrderStatus.PREPARING:
      return "Order is being prepared";
    case OrderStatus.READY:
      return "Order is ready";
    case OrderStatus.OUT_FOR_DELIVERY:
      return "Order is out for delivery";
    case OrderStatus.DELIVERED:
      return "Order completed";
    case OrderStatus.CANCELLED:
      return "Order cancelled";
    case OrderStatus.REFUNDED:
      return "Order updated";
  }
}

export async function notifyWelcomeRegistration(params: {
  userId: string;
  email: string | null;
  name: string;
  role: "CUSTOMER" | "PROVIDER";
}) {
  await createNotificationSafe({
    userId: params.userId,
    type: NotificationType.SYSTEM,
    title: params.role === "PROVIDER" ? "Welcome to TiffinWala Partner" : "Welcome to TiffinWala",
    body:
      params.role === "PROVIDER"
        ? "Your provider account is ready. Complete your business profile and submit verification documents to go live."
        : "Your account is ready. Explore home-style meals and tiffin subscriptions near you.",
    link: params.role === "PROVIDER" ? "/provider/onboarding" : "/explore",
    entityType: "USER",
    entityId: params.userId,
    dedupeKey: `user:${params.userId}:welcome`,
  });

  if (params.email) {
    const template = welcomeRegistrationEmail({ name: params.name, role: params.role });
    await sendEmailSafe(
      { to: params.email, ...template },
      { dedupeKey: `email:user:${params.userId}:welcome` }
    );
  }
}

export async function notifyOrderPlaced(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      customerId: true,
      providerBusinessId: true,
      customer: { select: { email: true, name: true } },
      providerBusiness: {
        select: {
          id: true,
          businessName: true,
          providerProfile: { select: { userId: true } },
        },
      },
    },
  });
  if (!order) return;

  await createNotificationSafe({
    userId: order.customerId,
    providerBusinessId: order.providerBusinessId,
    type: NotificationType.ORDER,
    title: "Order placed",
    body: `Your order ${order.orderNumber} with ${order.providerBusiness.businessName} has been placed.`,
    link: `/orders/${order.orderNumber}`,
    entityType: "ORDER",
    entityId: order.id,
    dedupeKey: `order:${order.id}:placed:customer:${order.customerId}`,
  });

  const providerUserId = order.providerBusiness.providerProfile.userId;
  await createNotificationSafe({
    userId: providerUserId,
    providerBusinessId: order.providerBusinessId,
    type: NotificationType.ORDER,
    title: "New order received",
    body: `You received a new order (${order.orderNumber}).`,
    link: `/provider/orders/${order.orderNumber}`,
    entityType: "ORDER",
    entityId: order.id,
    dedupeKey: `order:${order.id}:placed:provider:${providerUserId}`,
  });

  if (order.customer.email) {
    const template = orderUpdateEmail({
      name: order.customer.name,
      orderNumber: order.orderNumber,
      statusLabel: "Order placed",
      businessName: order.providerBusiness.businessName,
    });
    await sendEmailSafe(
      { to: order.customer.email, ...template },
      { dedupeKey: `email:order:${order.id}:placed` }
    );
  }
}

export async function notifyOrderStatusChanged(params: {
  orderId: string;
  status: OrderStatus;
  actorRole: "CUSTOMER" | "PROVIDER" | "ADMIN";
  note?: string | null;
}) {
  // Never emit payment/refund notifications in Phase 10.
  if (params.status === OrderStatus.REFUNDED) return;

  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    select: {
      id: true,
      orderNumber: true,
      customerId: true,
      providerBusinessId: true,
      customer: { select: { email: true, name: true } },
      providerBusiness: {
        select: {
          businessName: true,
          providerProfile: { select: { userId: true } },
        },
      },
    },
  });
  if (!order) return;

  const label = formatOrderStatusLabel(params.status);
  const title =
    params.status === OrderStatus.CANCELLED && params.actorRole === "PROVIDER"
      ? "Order rejected"
      : label;

  const customerBody =
    params.status === OrderStatus.CANCELLED
      ? `Your order ${order.orderNumber} was ${params.actorRole === "PROVIDER" ? "rejected by the provider" : "cancelled"}.`
      : `Your order ${order.orderNumber} status updated to: ${label}.`;

  await createNotificationSafe({
    userId: order.customerId,
    providerBusinessId: order.providerBusinessId,
    type: NotificationType.ORDER,
    title,
    body: customerBody,
    link: `/orders/${order.orderNumber}`,
    entityType: "ORDER",
    entityId: order.id,
    dedupeKey: `order:${order.id}:status:${params.status}:customer:${order.customerId}`,
  });

  if (params.status === OrderStatus.CANCELLED && params.actorRole === "CUSTOMER") {
    const providerUserId = order.providerBusiness.providerProfile.userId;
    await createNotificationSafe({
      userId: providerUserId,
      providerBusinessId: order.providerBusinessId,
      type: NotificationType.ORDER,
      title: "Order cancelled by customer",
      body: `Order ${order.orderNumber} was cancelled by the customer.`,
      link: `/provider/orders/${order.orderNumber}`,
      entityType: "ORDER",
      entityId: order.id,
      dedupeKey: `order:${order.id}:cancelled:provider:${providerUserId}`,
    });
  }

  if (order.customer.email) {
    const template = orderUpdateEmail({
      name: order.customer.name,
      orderNumber: order.orderNumber,
      statusLabel: title,
      businessName: order.providerBusiness.businessName,
      note: params.note ?? undefined,
    });
    await sendEmailSafe(
      { to: order.customer.email, ...template },
      { dedupeKey: `email:order:${order.id}:status:${params.status}` }
    );
  }
}

export async function notifySubscriptionPurchased(subscriptionId: string) {
  const sub = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: {
      id: true,
      planName: true,
      customerId: true,
      providerBusinessId: true,
      customer: { select: { email: true, name: true } },
      providerBusiness: {
        select: {
          businessName: true,
          providerProfile: { select: { userId: true } },
        },
      },
    },
  });
  if (!sub) return;

  await createNotificationSafe({
    userId: sub.customerId,
    providerBusinessId: sub.providerBusinessId,
    type: NotificationType.SUBSCRIPTION,
    title: "Subscription purchased",
    body: `Your subscription "${sub.planName}" with ${sub.providerBusiness.businessName} has been created.`,
    link: `/subscriptions`,
    entityType: "SUBSCRIPTION",
    entityId: sub.id,
    dedupeKey: `subscription:${sub.id}:purchased:customer:${sub.customerId}`,
  });

  const providerUserId = sub.providerBusiness.providerProfile.userId;
  await createNotificationSafe({
    userId: providerUserId,
    providerBusinessId: sub.providerBusinessId,
    type: NotificationType.SUBSCRIPTION,
    title: "New subscription",
    body: `A customer subscribed to "${sub.planName}".`,
    link: `/provider/subscriptions/${sub.id}`,
    entityType: "SUBSCRIPTION",
    entityId: sub.id,
    dedupeKey: `subscription:${sub.id}:purchased:provider:${providerUserId}`,
  });

  if (sub.customer.email) {
    const template = subscriptionUpdateEmail({
      name: sub.customer.name,
      planName: sub.planName,
      statusLabel: "Subscription purchased",
      businessName: sub.providerBusiness.businessName,
    });
    await sendEmailSafe(
      { to: sub.customer.email, ...template },
      { dedupeKey: `email:subscription:${sub.id}:purchased` }
    );
  }
}

export async function notifySubscriptionEvent(params: {
  subscriptionId: string;
  event: "ACTIVATED" | "PAUSED" | "RESUMED" | "CANCELLED" | "EXPIRING" | "EXPIRED";
  dedupeSuffix?: string;
  actorRole?: "CUSTOMER" | "PROVIDER" | "ADMIN" | "SYSTEM";
}) {
  const sub = await prisma.subscription.findUnique({
    where: { id: params.subscriptionId },
    select: {
      id: true,
      planName: true,
      customerId: true,
      providerBusinessId: true,
      customer: { select: { email: true, name: true } },
      providerBusiness: {
        select: {
          businessName: true,
          providerProfile: { select: { userId: true } },
        },
      },
    },
  });
  if (!sub) return;

  const labels: Record<typeof params.event, { title: string; body: string }> = {
    ACTIVATED: {
      title: "Subscription activated",
      body: `Your subscription "${sub.planName}" is now active.`,
    },
    PAUSED: {
      title: "Subscription paused",
      body: `Your subscription "${sub.planName}" has been paused.`,
    },
    RESUMED: {
      title: "Subscription resumed",
      body: `Your subscription "${sub.planName}" has been resumed.`,
    },
    CANCELLED: {
      title: "Subscription cancelled",
      body: `Your subscription "${sub.planName}" has been cancelled.`,
    },
    EXPIRING: {
      title: "Subscription expiring soon",
      body: `Your subscription "${sub.planName}" is expiring soon.`,
    },
    EXPIRED: {
      title: "Subscription expired",
      body: `Your subscription "${sub.planName}" has expired.`,
    },
  };

  const suffix = params.dedupeSuffix ? `:${params.dedupeSuffix}` : "";
  const message = labels[params.event];

  await createNotificationSafe({
    userId: sub.customerId,
    providerBusinessId: sub.providerBusinessId,
    type: NotificationType.SUBSCRIPTION,
    title: message.title,
    body: message.body,
    link: `/subscriptions`,
    entityType: "SUBSCRIPTION",
    entityId: sub.id,
    dedupeKey: `subscription:${sub.id}:${params.event}${suffix}:customer:${sub.customerId}`,
  });

  if (params.event === "CANCELLED") {
    const providerUserId = sub.providerBusiness.providerProfile.userId;
    await createNotificationSafe({
      userId: providerUserId,
      providerBusinessId: sub.providerBusinessId,
      type: NotificationType.SUBSCRIPTION,
      title: "Subscription cancelled",
      body: `A subscription for "${sub.planName}" was cancelled.`,
      link: `/provider/subscriptions/${sub.id}`,
      entityType: "SUBSCRIPTION",
      entityId: sub.id,
      dedupeKey: `subscription:${sub.id}:CANCELLED${suffix}:provider:${providerUserId}`,
    });
  }

  if (sub.customer.email && (params.event === "ACTIVATED" || params.event === "CANCELLED" || params.event === "EXPIRING" || params.event === "EXPIRED")) {
    const template = subscriptionUpdateEmail({
      name: sub.customer.name,
      planName: sub.planName,
      statusLabel: message.title,
      businessName: sub.providerBusiness.businessName,
    });
    await sendEmailSafe(
      { to: sub.customer.email, ...template },
      { dedupeKey: `email:subscription:${sub.id}:${params.event}${suffix}` }
    );
  }
}

export async function notifySubscriptionMealEvent(params: {
  subscriptionId: string;
  mealId: string;
  customerId: string;
  providerBusinessId: string;
  mealType: MealType;
  serviceDate: Date;
  event: "SCHEDULED" | "SKIPPED";
}) {
  const dateLabel = params.serviceDate.toISOString().slice(0, 10);
  const mealLabel = params.mealType.charAt(0) + params.mealType.slice(1).toLowerCase();

  await createNotificationSafe({
    userId: params.customerId,
    providerBusinessId: params.providerBusinessId,
    type: NotificationType.SUBSCRIPTION,
    title: params.event === "SKIPPED" ? "Subscription meal skipped" : "Subscription meal scheduled",
    body:
      params.event === "SKIPPED"
        ? `Your ${mealLabel} meal for ${dateLabel} has been skipped.`
        : `Your ${mealLabel} meal for ${dateLabel} has been scheduled.`,
    link: `/subscriptions`,
    entityType: "SUBSCRIPTION_MEAL",
    entityId: params.mealId,
    dedupeKey: `subscription-meal:${params.mealId}:${params.event}:customer:${params.customerId}`,
  });
}

export async function notifyNewReview(reviewId: string) {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: {
      id: true,
      rating: true,
      providerBusinessId: true,
      providerBusiness: {
        select: {
          businessName: true,
          providerProfile: { select: { userId: true } },
        },
      },
    },
  });
  if (!review) return;

  const providerUserId = review.providerBusiness.providerProfile.userId;
  await createNotificationSafe({
    userId: providerUserId,
    providerBusinessId: review.providerBusinessId,
    type: NotificationType.REVIEW,
    title: "New customer review",
    body: `You received a new ${review.rating}-star review for ${review.providerBusiness.businessName}.`,
    link: `/provider/reviews`,
    entityType: "REVIEW",
    entityId: review.id,
    dedupeKey: `review:${review.id}:created:provider:${providerUserId}`,
  });
}

export async function notifyProviderVerificationSubmitted(businessId: string, businessName: string) {
  await notifyAdminsSafe({
    type: NotificationType.SYSTEM,
    title: "New provider verification request",
    body: `"${businessName}" submitted verification documents for review.`,
    link: `/admin/provider-verification`,
    providerBusinessId: businessId,
    entityType: "PROVIDER_VERIFICATION",
    entityId: businessId,
    dedupeKey: `verification:${businessId}:submitted`,
  });
}

export async function notifyProviderVerificationOutcome(params: {
  businessId: string;
  businessName: string;
  outcome: "VERIFIED" | "REJECTED" | "INFO_REQUESTED";
  note?: string | null;
}) {
  const business = await prisma.providerBusiness.findUnique({
    where: { id: params.businessId },
    select: {
      id: true,
      providerProfile: {
        select: {
          userId: true,
          user: { select: { email: true, name: true } },
        },
      },
    },
  });
  if (!business) return;

  const titleMap = {
    VERIFIED: "Verification approved",
    REJECTED: "Verification rejected",
    INFO_REQUESTED: "More information requested",
  };
  const bodyMap = {
    VERIFIED: `Your business "${params.businessName}" is now verified and approved.`,
    REJECTED: `Verification for "${params.businessName}" was rejected. Please review the feedback.`,
    INFO_REQUESTED: `Additional information was requested for "${params.businessName}".`,
  };

  await createNotificationSafe({
    userId: business.providerProfile.userId,
    providerBusinessId: business.id,
    type: NotificationType.SYSTEM,
    title: titleMap[params.outcome],
    body: bodyMap[params.outcome],
    link: `/provider/verification`,
    entityType: "PROVIDER_VERIFICATION",
    entityId: business.id,
    dedupeKey: `verification:${business.id}:${params.outcome}`,
  });

  if (business.providerProfile.user.email) {
    const template = providerVerificationEmail({
      name: business.providerProfile.user.name,
      businessName: params.businessName,
      outcome: params.outcome,
      note: params.note ?? undefined,
    });
    await sendEmailSafe(
      { to: business.providerProfile.user.email, ...template },
      { dedupeKey: `email:verification:${business.id}:${params.outcome}` }
    );
  }
}

export async function notifyNewComplaint(complaintId: string, complaintNumber: string) {
  await notifyAdminsSafe({
    type: NotificationType.SYSTEM,
    title: "New complaint submitted",
    body: `Complaint ${complaintNumber} requires review.`,
    link: `/admin/complaints`,
    entityType: "COMPLAINT",
    entityId: complaintId,
    dedupeKey: `complaint:${complaintId}:created`,
  });
}
