'use client';

import { StoreHeading } from '@/lib/legacy-theme-blocks';
import { useParams } from 'next/navigation';
import { useStorefront } from '../../../components/StorefrontProvider';

const POLICY_COPY: Record<string, { title: string; body: string }> = {
  privacy: {
    title: 'Privacy Policy',
    body: 'We collect only the contact and shipping details needed to process and deliver your orders securely. Your payment details are handled directly by verified payment providers.',
  },
  terms: {
    title: 'Terms of Service',
    body: 'All orders are subject to stock availability and server-verified pricing. Prices and shipping rates are displayed before you confirm payment.',
  },
  refund: {
    title: 'Refund & Shipping Policy',
    body: 'Eligible returns can be requested through our contact page within the store return window. Approved refunds are processed back to the original payment method.',
  },
  shipping: {
    title: 'Shipping Policy',
    body: 'Orders are dispatched via verified shipping partners with live tracking updates sent to your checkout email.',
  },
};

export default function PolicyPage() {
  const { type } = useParams<{ type: string }>();
  const { data } = useStorefront();
  const policy = POLICY_COPY[type ?? 'privacy'] ?? POLICY_COPY.privacy!;

  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <StoreHeading level="h1">{policy.title}</StoreHeading>
      <p className="mt-1 text-xs text-slate-400">{data.store.name}</p>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600">
        <p>{policy.body}</p>
        <p>Merchants can edit these policies anytime from Admin → Settings → Policies.</p>
      </div>
    </article>
  );
}
