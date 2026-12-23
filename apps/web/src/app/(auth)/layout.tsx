import Link from 'next/link';
import type { ReactNode } from 'react';
import { Compass } from 'lucide-react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-brand-primary-soft/50 via-canvas to-canvas px-4 py-12">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink-primary"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary text-white">
          <Compass className="h-5 w-5" />
        </span>
        <span>
          Stay<span className="text-brand-primary">Finder</span>
        </span>
      </Link>
      <main id="main-content" className="w-full max-w-md">
        {children}
      </main>
    </div>
  );
}
