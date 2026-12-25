import crypto from 'node:crypto';
import { Resend } from 'resend';

// ── HMAC-SHA256 OTP Helpers ──────────────────────────────────────────────────

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100_000, 1_000_000));
}

export function hashOtpCode(code: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(code).digest('hex');
}

export function verifyOtpHash(suppliedCode: string, expectedHash: string, secret: string): boolean {
  const actual = Buffer.from(hashOtpCode(suppliedCode, secret), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// ── Resend Transactional Email Helper ────────────────────────────────────────

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

export async function sendEmailViaResend(
  input: SendEmailInput,
  options?: { apiKey?: string; from?: string },
): Promise<{ success: boolean; id?: string; error?: string }> {
  const apiKey = options?.apiKey ?? process.env.RESEND_API_KEY;
  const from = options?.from ?? process.env.EMAIL_FROM ?? 'BillionBiz <noreply@billionbiz.com>';

  if (!apiKey) {
    console.warn(
      `[Resend:dev] Skipping send (no RESEND_API_KEY). To: ${input.to} | Subject: ${input.subject}`,
    );
    return { success: true, id: `dev-${crypto.randomUUID()}` };
  }

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
    headers: input.idempotencyKey ? { 'Idempotency-Key': input.idempotencyKey } : undefined,
  });

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, id: data?.id };
}
