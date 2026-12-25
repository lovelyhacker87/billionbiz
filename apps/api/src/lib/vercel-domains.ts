import dns from 'node:dns/promises';

export interface DnsInstruction {
  type: 'A' | 'CNAME' | 'TXT';
  name: string;
  value: string;
}

export type DomainSslStatus = 'PENDING_DNS' | 'PROVISIONING_SSL' | 'ACTIVE' | 'ERROR';

export interface VercelDomainResult {
  vercelConfigured: boolean;
  vercelDomainId: string | null;
  verified: boolean;
  sslStatus: DomainSslStatus;
  dnsRecords: DnsInstruction[];
  error: string | null;
}

function getVercelConfig() {
  const token = (process.env.VERCEL_API_TOKEN ?? '').trim();
  const projectId = (process.env.VERCEL_PROJECT_ID ?? '').trim();
  const teamId = (process.env.VERCEL_TEAM_ID ?? '').trim();
  if (!token || !projectId) return null;
  return { token, projectId, teamId };
}

function buildQuery(teamId: string): string {
  return teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
}

function isApexDomain(hostname: string): boolean {
  return hostname.split('.').filter(Boolean).length === 2;
}

export function buildDefaultDnsRecords(hostname: string, storefrontRoot: string): DnsInstruction[] {
  if (isApexDomain(hostname)) {
    return [{ type: 'A', name: '@', value: '76.76.21.21' }];
  }
  const sub = hostname.split('.')[0] ?? hostname;
  return [{ type: 'CNAME', name: sub, value: `cname.${storefrontRoot}` }];
}

/**
 * Registers a merchant custom domain on the Vercel `apps/storefront` project.
 * Falls back cleanly to manual DNS instructions when `VERCEL_API_TOKEN` / `VERCEL_PROJECT_ID` are absent.
 */
export async function registerVercelDomain(
  hostname: string,
  storefrontRoot: string,
): Promise<VercelDomainResult> {
  const cfg = getVercelConfig();
  const defaultRecords = buildDefaultDnsRecords(hostname, storefrontRoot);

  if (!cfg) {
    return {
      vercelConfigured: false,
      vercelDomainId: null,
      verified: false,
      sslStatus: 'PENDING_DNS',
      dnsRecords: defaultRecords,
      error: null,
    };
  }

  try {
    const res = await fetch(
      `https://api.vercel.com/v10/projects/${encodeURIComponent(cfg.projectId)}/domains${buildQuery(cfg.teamId)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: hostname }),
      },
    );
    const data = (await res.json()) as {
      name?: string;
      verified?: boolean;
      verification?: Array<{ type: string; domain: string; value: string }>;
      error?: { code?: string; message?: string };
    };

    if (!res.ok && res.status !== 409) {
      return {
        vercelConfigured: true,
        vercelDomainId: null,
        verified: false,
        sslStatus: 'ERROR',
        dnsRecords: defaultRecords,
        error: data.error?.message ?? `Vercel API HTTP ${res.status}`,
      };
    }

    const dnsRecords: DnsInstruction[] = [...defaultRecords];
    if (Array.isArray(data.verification)) {
      for (const v of data.verification) {
        dnsRecords.push({
          type: v.type === 'A' ? 'A' : v.type === 'CNAME' ? 'CNAME' : 'TXT',
          name: v.domain,
          value: v.value,
        });
      }
    }

    return {
      vercelConfigured: true,
      vercelDomainId: data.name ?? hostname,
      verified: Boolean(data.verified),
      sslStatus: data.verified ? 'PROVISIONING_SSL' : 'PENDING_DNS',
      dnsRecords,
      error: null,
    };
  } catch (err) {
    return {
      vercelConfigured: true,
      vercelDomainId: null,
      verified: false,
      sslStatus: 'ERROR',
      dnsRecords: defaultRecords,
      error: err instanceof Error ? err.message : 'Network error calling Vercel API',
    };
  }
}

/**
 * Verifies DNS propagation + polls real SSL configuration from Vercel Domains API.
 */
export async function checkDomainVerificationAndSsl(
  hostname: string,
  storefrontRoot: string,
  platformRoot: string,
): Promise<VercelDomainResult & { foundCnames: string[]; foundAs: string[] }> {
  const acceptedCnames = new Set([
    `cname.${storefrontRoot}`.toLowerCase(),
    `cname.${platformRoot}`.toLowerCase(),
    'cname.vercel-dns.com',
  ]);
  const apex = isApexDomain(hostname);

  let foundCnames: string[] = [];
  let foundAs: string[] = [];
  try {
    foundCnames = await dns.resolveCname(hostname);
  } catch {
    foundCnames = [];
  }
  try {
    foundAs = await dns.resolve4(hostname);
  } catch {
    foundAs = [];
  }

  const dnsMatched = apex
    ? foundAs.includes('76.76.21.21')
    : foundCnames.some((c) => acceptedCnames.has(c.toLowerCase().replace(/\.$/, '')));

  const cfg = getVercelConfig();
  const defaultRecords = buildDefaultDnsRecords(hostname, storefrontRoot);

  if (!cfg) {
    return {
      vercelConfigured: false,
      vercelDomainId: null,
      verified: dnsMatched,
      sslStatus: dnsMatched ? 'ACTIVE' : 'PENDING_DNS',
      dnsRecords: defaultRecords,
      error: dnsMatched ? null : 'DNS record not detected yet.',
      foundCnames,
      foundAs,
    };
  }

  try {
    const [verifyRes, cfgRes] = await Promise.all([
      fetch(
        `https://api.vercel.com/v9/projects/${encodeURIComponent(cfg.projectId)}/domains/${encodeURIComponent(hostname)}/verify${buildQuery(cfg.teamId)}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.token}` },
        },
      ),
      fetch(
        `https://api.vercel.com/v6/domains/${encodeURIComponent(hostname)}/config${buildQuery(cfg.teamId)}`,
        {
          headers: { Authorization: `Bearer ${cfg.token}` },
        },
      ),
    ]);

    const verifyJson = (await verifyRes.json()) as {
      verified?: boolean;
      name?: string;
      error?: { message?: string };
    };
    const cfgJson = (await cfgRes.json()) as {
      misconfigured?: boolean;
      configuredBy?: string | null;
    };

    const isVerified = Boolean(verifyJson.verified);
    const isConfigured = cfgJson.misconfigured === false && Boolean(cfgJson.configuredBy);

    let sslStatus: DomainSslStatus = 'PENDING_DNS';
    if (isVerified && (isConfigured || dnsMatched)) {
      sslStatus = 'ACTIVE';
    } else if (isVerified || dnsMatched) {
      sslStatus = 'PROVISIONING_SSL';
    }

    return {
      vercelConfigured: true,
      vercelDomainId: verifyJson.name ?? hostname,
      verified: isVerified && !cfgJson.misconfigured,
      sslStatus,
      dnsRecords: defaultRecords,
      error: verifyJson.error?.message ?? null,
      foundCnames,
      foundAs,
    };
  } catch (err) {
    return {
      vercelConfigured: true,
      vercelDomainId: null,
      verified: dnsMatched,
      sslStatus: 'ERROR',
      dnsRecords: defaultRecords,
      error: err instanceof Error ? err.message : 'Unable to verify domain with Vercel',
      foundCnames,
      foundAs,
    };
  }
}

/** Removes a deleted custom domain from the Vercel `apps/storefront` project. */
export async function removeVercelDomain(hostname: string): Promise<boolean> {
  const cfg = getVercelConfig();
  if (!cfg) return false;
  try {
    const res = await fetch(
      `https://api.vercel.com/v9/projects/${encodeURIComponent(cfg.projectId)}/domains/${encodeURIComponent(hostname)}${buildQuery(cfg.teamId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${cfg.token}` },
      },
    );
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}
