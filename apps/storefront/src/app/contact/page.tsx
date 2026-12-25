'use client';

import { StoreButton, StoreHeading } from '@/lib/legacy-theme-blocks';
import { CheckCircle2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useStorefront } from '../../components/StorefrontProvider';

export default function ContactPage() {
  const { data } = useStorefront();
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
      <StoreHeading level="h1">Contact {data.store.name}</StoreHeading>
      <p className="mt-2 text-sm text-slate-600">
        Questions about an order or product? Send us a message below.
      </p>

      {sent ? (
        <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center text-emerald-900">
          <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
          <p className="text-sm font-semibold">Message received! We&apos;ll reply shortly.</p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <input
            required
            placeholder="Your name"
            className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Your email"
            className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm"
          />
          <textarea
            required
            rows={4}
            placeholder="How can we help?"
            className="w-full rounded-xl border border-slate-200 p-4 text-sm"
          />
          <StoreButton type="submit" fullWidth>
            Send Message
          </StoreButton>
        </form>
      )}
    </div>
  );
}
