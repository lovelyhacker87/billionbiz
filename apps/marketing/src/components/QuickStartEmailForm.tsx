'use client';

import { REGISTER_URL } from '@/lib/links';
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
        className="h-11 flex-1 rounded-[8px] border border-[#8f9189] bg-white px-4 text-[14px] text-[#1b1d1a] placeholder:text-[#9b9d96] focus:border-[#064652] focus:outline-none focus:ring-2 focus:ring-[#064652]/20"
      />
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] bg-[#ffbc11] px-6 text-[14px] font-semibold text-[#3a2a00] transition-colors hover:bg-[#e6a800] active:scale-[0.99]"
      >
        Start free <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
