import { storeDomains } from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { eq } from 'drizzle-orm';
import { blueprintDb } from '../db.js';
import { env } from '../env.js';
import { valkeyCache } from '../valkey.js';

export interface GranularInvalidationOptions {
  tenantId: string;
  tags?: string[];
  invalidateHosts?: boolean;
  extraHosts?: string[];
}

/**
 * Purges Valkey host-resolve cache keys AND triggers signed granular Next.js `revalidateTag`
 * calls on `apps/storefront` (`/api/revalidate`). Editing one product invalidates only that
 * product + its collections instead of nuking the entire store cache.
 */
export async function invalidateStoreCache(opts: GranularInvalidationOptions): Promise<void> {
  const tags = new Set<string>(opts.tags ?? []);
  const hosts = new Set<string>(
    (opts.extraHosts ?? []).map((h) => h.toLowerCase().split(':')[0] ?? h),
  );

  if (opts.invalidateHosts) {
    try {
      const domains = await withTenantContext(blueprintDb, opts.tenantId, async (tx) => {
        return tx
          .select({ hostname: storeDomains.hostname })
          .from(storeDomains)
          .where(eq(storeDomains.tenantId, opts.tenantId));
      });
      for (const d of domains) {
        hosts.add(d.hostname.toLowerCase().split(':')[0] ?? d.hostname.toLowerCase());
      }
    } catch {
      // Non-fatal
    }
  }

  if (hosts.size > 0) {
    await Promise.allSettled(
      Array.from(hosts).map((host) => valkeyCache.del(`sf:resolve:${host}`)),
    );
  }

  const revalidateUrl =
    env.STOREFRONT_REVALIDATE_URL || `${env.STOREFRONT_URL.replace(/\/$/, '')}/api/revalidate`;
  const secret = env.REVALIDATE_SECRET;
  if (!revalidateUrl || !secret) return;

  try {
    await fetch(revalidateUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-revalidate-secret': secret,
      },
      body: JSON.stringify({
        tenantId: opts.tenantId,
        hosts: Array.from(hosts),
        tags: Array.from(tags),
      }),
    });
  } catch {
    // Non-fatal cache refresh
  }
}
