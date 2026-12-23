import Link from 'next/link';
import { Button } from '@/components/ui/primitives';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-semibold tracking-widest text-brand-primary uppercase">404</p>
      <h1 className="mt-2 text-3xl font-bold text-ink-primary">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        The stay or page you’re looking for isn’t available. Explore approved stays across
        Pakistan instead.
      </p>
      <Link href="/stays" className="mt-6">
        <Button variant="primary">Explore Stays</Button>
      </Link>
    </div>
  );
}
