import crypto from 'node:crypto';
import net from 'node:net';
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

// ── Transactional Email Helpers (Resend + Local Mailpit SMTP) ────────────────

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

function extractEmailAddress(header: string): string {
  const match = /<([^>]+)>/.exec(header);
  return (match?.[1] ?? header).trim();
}

/**
 * Minimal RFC 5321 plain-TCP SMTP client for local Mailpit (localhost:1025) dev testing.
 * Avoids pulling extra dependencies for unauthenticated local email capture.
 */
export async function sendEmailViaSmtp(
  input: SendEmailInput,
  options: { host: string; port: number; from: string },
): Promise<{ success: boolean; id?: string; error?: string }> {
  const mailFrom = extractEmailAddress(options.from);
  const rcptTo = extractEmailAddress(input.to);
  const messageId = `<${crypto.randomUUID()}@billionbiz.local>`;
  const boundary = `bbiz_${crypto.randomBytes(8).toString('hex')}`;

  const rawMessage = [
    `From: ${options.from}`,
    `To: ${input.to}`,
    `Subject: ${input.subject}`,
    `Message-ID: ${messageId}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    input.text,
    `--${boundary}`,
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    input.html,
    `--${boundary}--`,
    '.',
  ]
    .join('\r\n')
    .replace(/^\.\.(?!\r\n)/gm, '..');

  return new Promise((resolve) => {
    const socket = net.createConnection({ host: options.host, port: options.port });
    let settled = false;
    let stage = 0;
    let buffer = '';

    const finish = (result: { success: boolean; id?: string; error?: string }) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(5000, () => finish({ success: false, error: 'SMTP timeout' }));
    socket.on('error', (err) => finish({ success: false, error: err.message }));

    const sendLine = (line: string) => socket.write(`${line}\r\n`);

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\r\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line) continue;
        // Skip multi-line continuation responses (e.g., "250-PIPELINING")
        if (line.length >= 4 && line[3] === '-') continue;
        const code = Number(line.slice(0, 3));
        if (Number.isNaN(code) || code >= 400) {
          return finish({ success: false, error: `SMTP error: ${line}` });
        }

        if (stage === 0 && code === 220) {
          stage = 1;
          sendLine('EHLO billionbiz.local');
        } else if (stage === 1 && code === 250) {
          stage = 2;
          sendLine(`MAIL FROM:<${mailFrom}>`);
        } else if (stage === 2 && code === 250) {
          stage = 3;
          sendLine(`RCPT TO:<${rcptTo}>`);
        } else if (stage === 3 && code === 250) {
          stage = 4;
          sendLine('DATA');
        } else if (stage === 4 && code === 354) {
          stage = 5;
          socket.write(`${rawMessage}\r\n`);
        } else if (stage === 5 && code === 250) {
          stage = 6;
          sendLine('QUIT');
          return finish({ success: true, id: messageId });
        }
      }
    });
  });
}

export async function sendEmailViaResend(
  input: SendEmailInput,
  options?: { apiKey?: string; from?: string; smtpHost?: string; smtpPort?: number },
): Promise<{ success: boolean; id?: string; error?: string }> {
  const from = options?.from ?? process.env.EMAIL_FROM ?? 'BillionBiz <noreply@billionbiz.tech>';
  const smtpHost = options?.smtpHost ?? process.env.SMTP_HOST;
  const smtpPort = options?.smtpPort ?? Number(process.env.SMTP_PORT ?? 1025);

  // Route local dev emails to Mailpit whenever SMTP_HOST is configured
  if (smtpHost) {
    return sendEmailViaSmtp(input, { host: smtpHost, port: smtpPort, from });
  }

  const apiKey = options?.apiKey ?? process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(
      `[Email:dev] Skipping send (no SMTP_HOST or RESEND_API_KEY). To: ${input.to} | Subject: ${input.subject}`,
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
