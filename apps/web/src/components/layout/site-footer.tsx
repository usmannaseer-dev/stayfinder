import Link from 'next/link';
import { Compass } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-muted/60">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-2 text-base font-bold text-ink-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-primary text-white">
                <Compass className="h-4 w-4" />
              </span>
              <span>StayFinder</span>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-ink-secondary">
              An original non-commercial portfolio marketplace for discovering and requesting
              stays across Pakistan in PKR — engineered with Next.js 16, Express 5, MongoDB
              Atlas Vector Search, MapLibre + OpenFreeMap, and bounded LangGraph.js AI agents.
            </p>
            <p className="text-xs text-ink-muted">
              Demo notice: Seed stays are clearly marked demo listings. Booking requests do not
              process payments or collect card details.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-ink-primary uppercase">
              Destinations
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
              {['Lahore', 'Islamabad', 'Karachi', 'Hunza', 'Murree', 'Skardu'].map((city) => (
                <li key={city}>
                  <Link
                    href={`/stays?city=${encodeURIComponent(city)}`}
                    className="hover:text-brand-primary"
                  >
                    Stays in {city}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-ink-primary uppercase">
              Platform &amp; Company
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
              <li>
                <Link href="/stays" className="hover:text-brand-primary">
                  Explore All Stays
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-brand-primary">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-brand-primary">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-brand-primary">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/ai-lab" className="hover:text-brand-primary">
                  AI Lab &amp; Agents
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-brand-primary">
                  Help &amp; Policies (RAG)
                </Link>
              </li>
              <li>
                <Link href="/dashboard/listings/new" className="hover:text-brand-primary">
                  List Your Property
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} StayFinder Portfolio Project. Built with original identity.</p>
          <p>Map tiles © OpenFreeMap · Map data © OpenStreetMap contributors</p>
        </div>
      </div>
    </footer>
  );
}
