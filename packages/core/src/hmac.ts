import crypto from 'node:crypto';

export function signHmacSha256(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function verifyHmacSha256(payload: string, signatureHex: string, secret: string): boolean {
  if (!signatureHex || !/^[0-9a-fA-F]+$/.test(signatureHex)) {
    return false;
  }
  const actual = Buffer.from(signHmacSha256(payload, secret), 'hex');
  const supplied = Buffer.from(signatureHex, 'hex');
  return actual.length === supplied.length && crypto.timingSafeEqual(actual, supplied);
}

/**
 * Signs a short-lived draft preview token for the visual /editor iframe.
 * Token format: base64url(jsonPayload).hmacSha256Hex
 */
export interface PreviewTokenPayload {
  tenantId: string;
  userId: string;
  mode: 'draft';
  exp: number; // unix seconds
}

export function signPreviewToken(
  payload: Omit<PreviewTokenPayload, 'exp'>,
  secret: string,
  ttlSeconds = 900,
): string {
  const fullPayload: PreviewTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = signHmacSha256(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifyPreviewToken(
  token: string,
  secret: string,
  nowUnixSeconds = Math.floor(Date.now() / 1000),
): PreviewTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  if (!verifyHmacSha256(encoded, sig, secret)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as Partial<PreviewTokenPayload>;
    if (
      typeof parsed.tenantId !== 'string' ||
      typeof parsed.userId !== 'string' ||
      parsed.mode !== 'draft' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp < nowUnixSeconds) return null;
    return parsed as PreviewTokenPayload;
  } catch {
    return null;
  }
}
