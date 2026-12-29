import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Compass,
  Globe2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';

export const metadata: Metadata = {
  title: 'About Us',
  description:
    'Learn about StayFinder — our mission to make calm, architectural stays discoverable anywhere across Pakistan in PKR with honest listings, interactive vector maps, and grounded AI.',
};

const VALUES = [
  {
    icon: Globe2,
    title: 'Every Corner of Pakistan',
    description:
      'From coastal residences in Karachi and heritage courtyards in Multan & Lahore to Margalla-view apartments in Islamabad and alpine cabins across Swat, Murree, Skardu, and Hunza.',
  },
  {
    icon: ShieldCheck,
    title: 'Honest Listings, Zero Fabrication',
    description:
      'We never fabricate reviews, star ratings, availability, or Superhost badges. Demo seed stays are transparently disclosed, and reviews are restricted strictly to completed stays.',
  },
  {
    icon: Users,
    title: 'Transparent Request-to-Book in PKR',
    description:
      'All prices are listed in whole Pakistani Rupees with zero hidden platform service fees. Confirmed stays lock dates atomically inside MongoDB ACID transactions to prevent double bookings.',
  },
  {
    icon: Sparkles,
    title: 'Grounded Live Gemini AI + RAG',
    description:
      'Our floating StayFinder AI Concierge and AI Lab are backed by real Google Gemini models and MongoDB Atlas Vector Search — answering strictly from verified listings and approved policy docs.',
  },
];

const SHOWCASE_PHOTOS = [
  {
    src: '/images/listings/hunza-cabin.jpg',
    label: 'Northern Valleys · Gilgit-Baltistan',
  },
  {
    src: '/images/listings/islamabad-modern.jpg',
    label: 'Capital Residences · Islamabad',
  },
  {
    src: '/images/listings/lahore-courtyard.jpg',
    label: 'Architectural Courtyards · Punjab',
  },
  {
    src: '/images/listings/karachi-penthouse.jpg',
    label: 'Coastal Retreats · Sindh',
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
      {/* Editorial Header */}
      <section className="mx-auto max-w-3xl text-center">
        <Badge tone="primary" className="mb-4">
          <Compass className="h-3.5 w-3.5" />
          About StayFinder
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary sm:text-5xl">
          Thoughtful stays, discoverable{' '}
          <span className="text-brand-primary">anywhere across Pakistan</span>
        </h1>
        <p className="mt-5 text-base leading-relaxed text-ink-secondary sm:text-lg">
          StayFinder is an original, full-stack property discovery and
          request-to-book marketplace designed for travelers and hosts across
          Pakistan. Built with modern hospitality ergonomics, open vector maps,
          and verifiable AI assistance — without dark patterns or fabricated
          claims.
        </p>
      </section>

      {/* Photo Mosaic */}
      <section className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SHOWCASE_PHOTOS.map((photo) => (
          <div
            key={photo.src}
            className="group relative overflow-hidden rounded-2xl border border-border bg-muted shadow-[var(--shadow-card)]"
          >
            <img
              src={photo.src}
              alt={photo.label}
              className="h-56 w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-4 py-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <MapPin className="h-3.5 w-3.5 text-amber-300" />
                {photo.label}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Mission & Values */}
      <section className="mt-16">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            How StayFinder Is Built Differently
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Every workflow — from map discovery and booking concurrency locks to
            AI Concierge citations — is engineered for reliability, privacy, and
            clarity.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {VALUES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary-soft text-brand-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-ink-primary">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Architecture & Portfolio Transparency */}
      <section className="mt-16 rounded-3xl border border-border bg-gradient-to-br from-brand-primary-soft/60 via-surface to-brand-accent-soft/40 p-8 lg:p-12">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Ready to explore or host your space?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              Browse 50 curated stays across Pakistan with interactive
              OpenFreeMap vector maps, publish your own property through our
              guided listing editor, or ask StayFinder AI Concierge any question
              about booking policies.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/stays">
                <Button variant="primary" size="lg">
                  Explore Stays
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/faq">
                <Button variant="secondary" size="lg">
                  Read FAQ
                </Button>
              </Link>
              <Link href="/contact">
                <Button variant="ghost" size="lg">
                  Contact Us
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-border bg-surface p-4 text-center">
              <p className="text-2xl font-extrabold text-brand-primary">50+</p>
              <p className="mt-1 text-xs font-medium text-ink-secondary">
                Curated Stays (PKR)
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 text-center">
              <p className="text-2xl font-extrabold text-brand-primary">10+</p>
              <p className="mt-1 text-xs font-medium text-ink-secondary">
                Cities &amp; Valleys
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 text-center">
              <p className="text-2xl font-extrabold text-brand-accent">0%</p>
              <p className="mt-1 text-xs font-medium text-ink-secondary">
                Hidden Online Fees
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 text-center">
              <p className="text-2xl font-extrabold text-brand-primary">
                24/7
              </p>
              <p className="mt-1 text-xs font-medium text-ink-secondary">
                Live AI Concierge
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
