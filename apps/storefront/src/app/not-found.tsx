import { StoreButton, StoreHeading } from '@/lib/legacy-theme-blocks';
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">404</p>
      <StoreHeading level="h1" className="mt-2">
        Page not found
      </StoreHeading>
      <p className="mt-2 text-sm text-slate-600">
        The page you&apos;re looking for doesn&apos;t exist or has moved.
      </p>
      <Link href="/" className="mt-6">
        <StoreButton variant="primary">Back to Home</StoreButton>
      </Link>
    </div>
  );
}
