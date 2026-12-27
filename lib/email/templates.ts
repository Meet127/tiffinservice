export type EmailTemplateResult = {
  subject: string;
  text: string;
  html: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrapHtml(title: string, bodyParagraphs: string[]): string {
  const safeTitle = escapeHtml(title);
  const content = bodyParagraphs
    .map((p) => `<p style="margin:0 0 12px;color:#374151;line-height:1.5;">${escapeHtml(p)}</p>`)
    .join("");
  return [
    "<!doctype html>",
    '<html lang="en"><body style="font-family:system-ui,-apple-system,sans-serif;background:#f9fafb;padding:24px;">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:24px;">',
    `<h1 style="margin:0 0 16px;font-size:20px;color:#111827;">${safeTitle}</h1>`,
    content,
    '<p style="margin:24px 0 0;font-size:12px;color:#6b7280;">TiffinWala</p>',
    "</div></body></html>",
  ].join("");
}

export function welcomeRegistrationEmail(params: {
  name: string;
  role: "CUSTOMER" | "PROVIDER";
}): EmailTemplateResult {
  const subject =
    params.role === "PROVIDER"
      ? "Welcome to TiffinWala Partner"
      : "Welcome to TiffinWala";
  const paragraphs =
    params.role === "PROVIDER"
      ? [
          `Hi ${params.name},`,
          "Thank you for registering as a provider on TiffinWala.",
          "Complete your business profile and submit verification documents to start receiving orders.",
        ]
      : [
          `Hi ${params.name},`,
          "Welcome to TiffinWala! Your account has been created successfully.",
          "Explore home-style meals and tiffin subscriptions near you.",
        ];
  return {
    subject,
    text: paragraphs.join("\n\n"),
    html: wrapHtml(subject, paragraphs),
  };
}

export function orderUpdateEmail(params: {
  name: string;
  orderNumber: string;
  statusLabel: string;
  businessName: string;
  note?: string;
}): EmailTemplateResult {
  const subject = `${params.statusLabel}: ${params.orderNumber}`;
  const paragraphs = [
    `Hi ${params.name},`,
    `Your order ${params.orderNumber} with ${params.businessName} has been updated: ${params.statusLabel}.`,
  ];
  if (params.note) paragraphs.push(`Note: ${params.note}`);
  return {
    subject,
    text: paragraphs.join("\n\n"),
    html: wrapHtml(subject, paragraphs),
  };
}

export function subscriptionUpdateEmail(params: {
  name: string;
  planName: string;
  statusLabel: string;
  businessName: string;
}): EmailTemplateResult {
  const subject = `${params.statusLabel}: ${params.planName}`;
  const paragraphs = [
    `Hi ${params.name},`,
    `Your subscription "${params.planName}" with ${params.businessName} has been updated: ${params.statusLabel}.`,
  ];
  return {
    subject,
    text: paragraphs.join("\n\n"),
    html: wrapHtml(subject, paragraphs),
  };
}

export function providerVerificationEmail(params: {
  name: string;
  businessName: string;
  outcome: "VERIFIED" | "REJECTED" | "INFO_REQUESTED";
  note?: string;
}): EmailTemplateResult {
  const labelMap = {
    VERIFIED: "Verification approved",
    REJECTED: "Verification rejected",
    INFO_REQUESTED: "Additional information requested",
  };
  const label = labelMap[params.outcome];
  const subject = `${label}: ${params.businessName}`;
  const paragraphs = [
    `Hi ${params.name},`,
    `There is an update regarding verification for "${params.businessName}": ${label}.`,
  ];
  if (params.note) paragraphs.push(`Details: ${params.note}`);
  return {
    subject,
    text: paragraphs.join("\n\n"),
    html: wrapHtml(subject, paragraphs),
  };
}
