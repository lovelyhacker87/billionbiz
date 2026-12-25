import { decryptCredentials } from '@billionbiz/core';
import { notificationChannels } from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { eq } from 'drizzle-orm';
import { blueprintDb } from '../db.js';

export type NotificationEvent = 'order.confirmed' | 'order.shipped' | 'checkout.abandoned';

/**
 * Pluggable merchant notification channel dispatcher (WhatsApp Cloud API + custom webhook templates).
 * Credentials live encrypted per-tenant in `notification_channels` (never in .env).
 */
export async function dispatchNotificationChannels(
  tenantId: string,
  event: NotificationEvent,
  payload: {
    toPhone?: string;
    toEmail?: string;
    message: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  try {
    const channels = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx.select().from(notificationChannels).where(eq(notificationChannels.enabled, true));
    });

    const active = channels.filter(
      (c) => Array.isArray(c.eventsJson) && c.eventsJson.includes(event),
    );
    if (active.length === 0) return;

    await Promise.allSettled(
      active.map(async (ch) => {
        const cfg = decryptCredentials(
          {
            ciphertext: ch.configCiphertext,
            iv: ch.configIv,
            tag: ch.configTag,
            keyVersion: 'v1',
          },
          {
            organizationId: tenantId,
            storeId: tenantId,
            providerKey: `notif_${ch.channel}`,
            environment: 'LIVE',
          },
        );

        if (ch.channel === 'whatsapp_cloud' && payload.toPhone) {
          const phoneNumberId = String(cfg.phoneNumberId ?? '');
          const accessToken = String(cfg.accessToken ?? '');
          if (!phoneNumberId || !accessToken) return;
          const cleanTo = payload.toPhone.replace(/\D/g, '');
          await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: cleanTo,
              type: 'text',
              text: { body: payload.message },
            }),
          });
        } else if (ch.channel === 'custom_webhook') {
          const webhookUrl = String(cfg.webhookUrl ?? '');
          if (!webhookUrl) return;
          await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event,
              tenantId,
              toPhone: payload.toPhone,
              toEmail: payload.toEmail,
              message: payload.message,
              metadata: payload.metadata ?? {},
            }),
          });
        }
      }),
    );
  } catch {
    // Non-fatal
  }
}
