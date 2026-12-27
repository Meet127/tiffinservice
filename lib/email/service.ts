import { getEmailConfig, validateEmailConfig } from "@/lib/email/config";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  from?: string;
};

export type EmailSendResult =
  | { ok: true; messageId: string; provider: string }
  | { ok: false; skipped?: boolean; duplicate?: boolean; error: string; provider: string };

export interface EmailAdapter {
  readonly name: string;
  send(message: EmailMessage): Promise<EmailSendResult>;
}

export class MemoryEmailAdapter implements EmailAdapter {
  readonly name = "memory";
  private sent: Array<EmailMessage & { messageId: string; sentAt: Date }> = [];

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const messageId = `mem-${this.sent.length + 1}-${Date.now()}`;
    this.sent.push({ ...message, messageId, sentAt: new Date() });
    return { ok: true, messageId, provider: this.name };
  }

  getSentMessages() {
    return [...this.sent];
  }

  clear() {
    this.sent = [];
  }
}

class ConsoleDevEmailAdapter implements EmailAdapter {
  readonly name = "dev";

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const messageId = `dev-${Date.now()}`;
    // Log only safe metadata — never credentials, tokens, or full body contents.
    console.info(`[email:dev] queued messageId=${messageId} subject="${message.subject}"`);
    return { ok: true, messageId, provider: this.name };
  }
}

class UnconfiguredEmailAdapter implements EmailAdapter {
  constructor(
    readonly name: string,
    private readonly reason: string
  ) {}

  async send(): Promise<EmailSendResult> {
    return {
      ok: false,
      skipped: true,
      error: this.reason,
      provider: this.name,
    };
  }
}

const DEFAULT_MEMORY_ADAPTER = new MemoryEmailAdapter();
const SENT_DEDUPE_KEYS = new Set<string>();
const MAX_DEDUPE_KEYS = 10_000;

let activeAdapterOverride: EmailAdapter | null = null;

export function setEmailAdapterForTests(adapter: EmailAdapter | null) {
  activeAdapterOverride = adapter;
}

export function getMemoryEmailAdapterForTests() {
  return DEFAULT_MEMORY_ADAPTER;
}

export function resetEmailDedupeKeysForTests() {
  SENT_DEDUPE_KEYS.clear();
}

export function getEmailAdapter(): EmailAdapter {
  if (activeAdapterOverride) return activeAdapterOverride;

  const config = getEmailConfig();
  if (config.provider === "memory") return DEFAULT_MEMORY_ADAPTER;
  if (config.provider === "dev") return new ConsoleDevEmailAdapter();

  const validation = validateEmailConfig(config);
  if (!validation.ok) {
    return new UnconfiguredEmailAdapter(config.provider, validation.reason);
  }

  // SMTP / HTTP API transport adapters are intentionally left unconfigured until
  // real provider credentials and a concrete vendor package (e.g. Resend/SES/SMTP) are chosen.
  return new UnconfiguredEmailAdapter(
    config.provider,
    `Email transport "${config.provider}" requires a configured vendor adapter in production`
  );
}

function recordDedupeKey(key: string) {
  if (SENT_DEDUPE_KEYS.size >= MAX_DEDUPE_KEYS) {
    const first = SENT_DEDUPE_KEYS.values().next().value;
    if (first) SENT_DEDUPE_KEYS.delete(first);
  }
  SENT_DEDUPE_KEYS.add(key);
}

export async function sendEmail(
  message: EmailMessage,
  options?: { dedupeKey?: string }
): Promise<EmailSendResult> {
  const dedupeKey = options?.dedupeKey?.trim();
  if (dedupeKey && SENT_DEDUPE_KEYS.has(dedupeKey)) {
    return {
      ok: false,
      skipped: true,
      duplicate: true,
      error: "Duplicate email suppressed",
      provider: getEmailAdapter().name,
    };
  }

  const config = getEmailConfig();
  const adapter = getEmailAdapter();
  const normalized: EmailMessage = {
    ...message,
    from: message.from ?? config.from,
  };

  try {
    const result = await adapter.send(normalized);
    if (result.ok && dedupeKey) {
      recordDedupeKey(dedupeKey);
    }
    return result;
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Email delivery failed",
      provider: adapter.name,
    };
  }
}

export async function sendEmailSafe(
  message: EmailMessage,
  options?: { dedupeKey?: string }
): Promise<EmailSendResult> {
  try {
    return await sendEmail(message, options);
  } catch {
    return { ok: false, error: "Email delivery failed", provider: "unknown" };
  }
}
