'use client';

import { REGISTER_URL } from '@/lib/links';
import { Button } from '@billionbiz/ui';
import { ArrowRight } from 'lucide-react';
import { type FormEvent, useState } from 'react';

export function QuickStartEmailForm() {
  const [email, setEmail] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    const target = clean ? `${REGISTER_URL}?email=${encodeURIComponent(clean)}` : REGISTER_URL;
    window.location.href = target;
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-md flex-col gap-2.5 sm:flex-row"
    >
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Enter your work email"
        aria-label="Work email"
        className="h-11 flex-1 rounded-[10px] border border-slate-300 bg-white px-4 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
      />
      <Button type="submit" size="lg" className="h-11 shrink-0 whitespace-nowrap">
        Start Free <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
