'use client';

/**
 * StayFinder Frequently Asked Questions (FAQ) Page.
 * Interactive search + category filtering + accessible accordions grounded strictly
 * in StayFinder's actual policies and functionality.
 */
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ChevronDown,
  HelpCircle,
  MessageSquare,
  Search,
  Sparkles,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

type FaqCategory =
  | 'all'
  | 'discover'
  | 'booking'
  | 'pricing'
  | 'hosting'
  | 'account';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  question: string;
  answer: string;
}

const CATEGORIES: Array<{ id: FaqCategory; label: string }> = [
  { id: 'all', label: 'All Questions' },
  { id: 'discover', label: 'Discovering Stays' },
  { id: 'booking', label: 'Bookings & Cancellations' },
  { id: 'pricing', label: 'Pricing & Fees (PKR)' },
  { id: 'hosting', label: 'Hosting & Listings' },
  { id: 'account', label: 'Account & AI Concierge' },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'where-pakistan',
    category: 'discover',
    question: 'Which cities and regions in Pakistan does StayFinder cover?',
    answer:
      'StayFinder covers stays anywhere across Pakistan — including Lahore, Islamabad, Karachi, Hunza, Murree, Skardu, Swat, Multan, Rawalpindi, and Nathia Gali, plus any new city published by hosts and approved by administrators. You can filter by city, map bounds, property type, amenities, guest count, and PKR budget on the Stays page.',
  },
  {
    id: 'how-to-book',
    category: 'booking',
    question: 'How do I book a property on StayFinder?',
    answer:
      'Open any approved stay detail page, choose your check-in and check-out dates (1 to 90 nights) and guest count, optionally include a note for the host, and click "Request Booking" while signed in. Your booking starts in "requested" status until the property host confirms it.',
  },
  {
    id: 'date-blocking',
    category: 'booking',
    question: 'Do pending booking requests block dates on the calendar?',
    answer:
      'No. Only confirmed bookings block dates on a listing calendar. When a host confirms a request, StayFinder locks those dates atomically inside a MongoDB ACID transaction and automatically declines competing overlapping requests for the same dates.',
  },
  {
    id: 'when-confirmed',
    category: 'booking',
    question: 'When will my booking be confirmed?',
    answer:
      'Confirmation happens when the property host reviews and approves your request from their Host Dashboard. StayFinder does not enforce an automatic confirmation timer, and you can track live status updates anytime under Dashboard -> Bookings & Requests.',
  },
  {
    id: 'cancel-booking',
    category: 'booking',
    question: 'How can I cancel my booking?',
    answer:
      'Go to Dashboard -> Bookings & Requests and click Cancel on any booking in "requested" or "confirmed" status before the check-in date. Cancelling a confirmed stay immediately releases those dates back to the listing calendar.',
  },
  {
    id: 'modify-booking',
    category: 'booking',
    question: 'Can I modify my reservation dates or guest count?',
    answer:
      'StayFinder does not currently support in-place edits to an existing reservation. To update dates or guest count before check-in, cancel your existing request or booking from Dashboard -> Bookings & Requests and submit a new booking request.',
  },
  {
    id: 'host-declines',
    category: 'booking',
    question: 'What happens if a host declines my request?',
    answer:
      'If a host declines your request, the booking moves to "declined" status (with an optional host note explaining why). Declined requests never block dates and never charge you, so you can immediately request another available property.',
  },
  {
    id: 'payments-refunds',
    category: 'pricing',
    question: 'Does StayFinder collect online payments or credit card details?',
    answer:
      'No. StayFinder operates strictly as a request-to-book marketplace with prices displayed transparently in whole Pakistani Rupees (PKR). We do not collect credit cards, security deposits, or online payments, so no online refund process is required when cancelling.',
  },
  {
    id: 'cleaning-fees',
    category: 'pricing',
    question: 'Are cleaning fees or extra platform service fees added?',
    answer:
      'StayFinder displays the nightly rate in PKR and multiplies it by your number of nights without adding hidden platform service fees or separate online cleaning fees. If a host notes optional housekeeping arrangements in their description, confirm directly via your booking note.',
  },
  {
    id: 'checkin-pets-parking',
    category: 'discover',
    question: 'How do I check amenities like parking, Wi-Fi, pets, or check-in times?',
    answer:
      'Every property detail page lists its verified amenities (such as High-speed Wi-Fi, Free Parking, Mountain View, Air Conditioning, and Pet Friendly status). Standard check-in and check-out times vary by host — check the property description or include a note in your booking request.',
  },
  {
    id: 'become-host',
    category: 'hosting',
    question: 'How can I become a host and list my property?',
    answer:
      'Every registered StayFinder user can immediately host — no separate host application is required. Sign in, open Dashboard -> My Listings -> List a Stay, enter your property facts (or generate a grounded draft with our AI Listing Writer), drop your map pin, and submit for admin review.',
  },
  {
    id: 'listing-approval',
    category: 'hosting',
    question: 'Why does my new listing show "pending" status?',
    answer:
      'All newly created listings enter "pending" status so a StayFinder administrator can verify pricing, capacity, and accuracy before publishing them to public search. If a listing is rejected with a reason, editing it automatically returns it to "pending" for re-review.',
  },
  {
    id: 'reviews-eligibility',
    category: 'account',
    question: 'Who can leave a review for a property?',
    answer:
      'Only guests with a completed stay (or a confirmed booking whose check-out date has passed) may submit a 1-to-5-star review — at most one review per user per listing. Hosts cannot review their own properties.',
  },
  {
    id: 'favorites',
    category: 'account',
    question: 'How do I save stays to my Favorites wishlist?',
    answer:
      'Sign in to your account and click the heart icon on any listing card or property detail page. All saved stays appear under Dashboard -> Favorites.',
  },
  {
    id: 'ai-concierge',
    category: 'account',
    question: 'How does the StayFinder AI Concierge work?',
    answer:
      'Click the floating "StayFinder AI Concierge" button on any page to search real approved Pakistan stays in natural language, ask about StayFinder policies with verifiable source citations (powered by Google Gemini + MongoDB Atlas Vector Search), or — when signed in — check your own bookings and favorites.',
  },
  {
    id: 'contact-support',
    category: 'account',
    question: 'How can I contact StayFinder support?',
    answer:
      'You can submit an inquiry anytime on our Contact Us page (/contact) to receive a confirmation reference code, read policy guides in the Help Center (/help), or chat with the floating StayFinder AI Concierge.',
  },
];

export default function FaqPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FaqCategory>('all');
  const [openId, setOpenId] = useState<string | null>('where-pakistan');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
      <div className="mx-auto max-w-3xl text-center">
        <Badge tone="primary" className="mb-4">
          <HelpCircle className="h-3.5 w-3.5" />
          Frequently Asked Questions
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary sm:text-5xl">
          Clear answers for{' '}
          <span className="text-brand-primary">guests &amp; hosts</span>
        </h1>
        <p className="mt-4 text-base text-ink-secondary">
          Everything you need to know about discovering stays anywhere in
          Pakistan, request-to-book reservations, PKR pricing, hosting, and our
          AI Concierge.
        </p>

        {/* Search Input */}
        <div className="relative mx-auto mt-8 max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions (e.g. cancel, PKR, host, parking, AI)..."
            aria-label="Search FAQ"
            className="h-12 w-full rounded-full border border-border bg-surface pr-4 pl-11 text-sm text-ink-primary shadow-[var(--shadow-card)] placeholder:text-ink-muted focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15 focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-semibold transition-colors',
              category === c.id
                ? 'bg-brand-primary text-white shadow-xs'
                : 'border border-border bg-surface text-ink-secondary hover:border-brand-primary/50 hover:text-ink-primary'
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Accordion List */}
      <div className="mx-auto mt-8 max-w-3xl space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
            <p className="text-sm font-semibold text-ink-primary">
              No matching FAQ items found
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Try a different keyword or ask the floating StayFinder AI
              Concierge directly.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-card)] transition-colors hover:border-brand-primary/40"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="text-sm font-bold text-ink-primary sm:text-base">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-brand-primary transition-transform duration-200',
                      isOpen && 'rotate-180'
                    )}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-border/70 bg-canvas/60 px-5 py-4 text-sm leading-relaxed text-ink-secondary">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Still Have Questions CTA */}
      <div className="mx-auto mt-12 flex max-w-3xl flex-col items-center justify-between gap-4 rounded-3xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)] sm:flex-row sm:text-left">
        <div>
          <h2 className="flex items-center justify-center gap-2 text-base font-bold text-ink-primary sm:justify-start">
            <Sparkles className="h-4 w-4 text-brand-primary" />
            Still have a question?
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Send us a message on the Contact page or click the floating AI
            Concierge button for instant cited answers.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href="/contact">
            <Button variant="primary" size="sm">
              <MessageSquare className="h-4 w-4" />
              Contact Us
            </Button>
          </Link>
          <Link href="/help">
            <Button variant="secondary" size="sm">
              Help Center
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
