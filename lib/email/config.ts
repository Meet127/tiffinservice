export type EmailProvider = "dev" | "memory" | "unconfigured" | "smtp" | "api";

export type EmailConfig = {
  provider: EmailProvider;
  from: string;
  apiKey?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  appBaseUrl: string;
};

export function getEmailConfig(): EmailConfig {
  const rawProvider = (process.env.EMAIL_PROVIDER ?? "").trim().toLowerCase();
  const from = (process.env.EMAIL_FROM ?? "noreply@tiffinwala.local").trim();
  const appBaseUrl = (process.env.APP_BASE_URL ?? "http://localhost:3000").trim();
  const apiKey = process.env.EMAIL_API_KEY?.trim() || undefined;
  const smtpHost = process.env.EMAIL_SMTP_HOST?.trim() || undefined;
  const smtpPort = process.env.EMAIL_SMTP_PORT ? Number(process.env.EMAIL_SMTP_PORT) : undefined;
  const smtpUser = process.env.EMAIL_SMTP_USER?.trim() || undefined;
  const smtpPass = process.env.EMAIL_SMTP_PASS?.trim() || undefined;

  let provider: EmailProvider;
  if (rawProvider === "memory" || rawProvider === "dev" || rawProvider === "smtp" || rawProvider === "api") {
    provider = rawProvider;
  } else if (process.env.NODE_ENV === "test") {
    provider = "memory";
  } else if (process.env.NODE_ENV === "production") {
    provider = "unconfigured";
  } else {
    provider = "dev";
  }

  return {
    provider,
    from,
    apiKey,
    smtpHost,
    smtpPort: Number.isFinite(smtpPort) ? smtpPort : undefined,
    smtpUser,
    smtpPass,
    appBaseUrl,
  };
}

export function validateEmailConfig(config: EmailConfig = getEmailConfig()): { ok: true } | { ok: false; reason: string } {
  if (!config.from || !config.from.includes("@")) {
    return { ok: false, reason: "EMAIL_FROM must be a valid email address" };
  }
  if (config.provider === "api" && !config.apiKey) {
    return { ok: false, reason: "EMAIL_API_KEY is required when EMAIL_PROVIDER=api" };
  }
  if (config.provider === "smtp" && (!config.smtpHost || !config.smtpPort)) {
    return { ok: false, reason: "EMAIL_SMTP_HOST and EMAIL_SMTP_PORT are required when EMAIL_PROVIDER=smtp" };
  }
  if (config.provider === "unconfigured") {
    return { ok: false, reason: "No production email provider is configured" };
  }
  return { ok: true };
}
