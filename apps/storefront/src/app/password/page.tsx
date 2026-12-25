'use client';

import { StoreButton, StoreHeading } from '@/lib/legacy-theme-blocks';
import { Lock } from 'lucide-react';
import { useState } from 'react';
import { useStorefront } from '../../components/StorefrontProvider';

export default function PasswordGatePage() {
  const { data } = useStorefront();
  const [password, setPassword] = useState('');

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
        <Lock className="h-5 w-5" />
      </span>
      <StoreHeading level="h1" className="text-2xl">
        {data.store.name} is opening soon
      </StoreHeading>
      <p className="mt-2 text-sm text-slate-600">
        Enter the store password to preview early access.
      </p>
      <div className="mt-6 flex w-full gap-2">
        <input
          type="password"
          placeholder="Store password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm"
        />
        <StoreButton variant="primary">Enter</StoreButton>
      </div>
    </div>
  );
}
