'use client';

/**
 * StayFinder Premium Segmented Search Bar.
 * - Clean single-icon date pickers (no duplicate browser calendar icons)
 * - Interactive destination dropdown spanning all Pakistani cities & regions ("Anywhere in Pakistan")
 * - Tactile guest count stepper (- / +) instead of raw browser number spinners
 * - Smooth desktop pill segments with subtle hairline dividers & responsive mobile card layout
 */
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Compass,
  MapPin,
  Minus,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { PAKISTAN_CITIES, PAKISTAN_CITY_NAMES } from '@stayfinder/shared';
import { Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

interface SearchPillProps {
  initialCity?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
}

function formatShortDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-PK', {
    month: 'short',
    day: 'numeric',
  });
}

export function SearchPill({
  initialCity = '',
  initialCheckIn = '',
  initialCheckOut = '',
  initialGuests = 2,
}: SearchPillProps) {
  const router = useRouter();
  const [city, setCity] = useState(initialCity);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(
    Math.min(20, Math.max(1, Number(initialGuests) || 2))
  );
  const [showCityMenu, setShowCityMenu] = useState(false);

  const formRef = useRef<HTMLFormElement | null>(null);
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (formRef.current && !formRef.current.contains(e.target as Node)) {
        setShowCityMenu(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredCities = useMemo(() => {
    const q = city.trim().toLowerCase();
    if (!q) return PAKISTAN_CITIES;
    return PAKISTAN_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.province.toLowerCase().includes(q)
    );
  }, [city]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setShowCityMenu(false);
    const params = new URLSearchParams();
    if (city.trim()) {
      const exactCity = PAKISTAN_CITY_NAMES.find(
        (c) => c.toLowerCase() === city.trim().toLowerCase()
      );
      if (exactCity) params.set('city', exactCity);
      else params.set('q', city.trim());
    }
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (guests > 1) params.set('guests', String(guests));
    router.push(`/stays?${params.toString()}`);
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      aria-label="Search stays across Pakistan"
      className="relative mx-auto w-full max-w-5xl rounded-3xl border border-border-strong/70 bg-surface p-2.5 shadow-[0_14px_40px_-10px_rgba(15,110,110,0.14),0_2px_8px_rgba(28,25,23,0.05)] transition-shadow focus-within:border-brand-primary/50 focus-within:shadow-[0_18px_48px_-12px_rgba(15,110,110,0.22)] lg:rounded-full lg:p-2"
    >
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-[1.45fr_0.95fr_0.95fr_1.15fr_auto] lg:items-center lg:gap-0 lg:divide-x lg:divide-border/80">
        {/* 1. WHERE */}
        <div className="relative">
          <div className="flex items-center gap-3 rounded-2xl px-4 py-2.5 transition-colors hover:bg-muted/60 focus-within:bg-muted/60 lg:rounded-full lg:py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
              <MapPin className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="hero-where-input"
                className="block text-[10.5px] font-bold tracking-wider text-ink-muted uppercase"
              >
                Where
              </label>
              <input
                id="hero-where-input"
                type="text"
                autoComplete="off"
                value={city}
                onFocus={() => setShowCityMenu(true)}
                onChange={(e) => {
                  setCity(e.target.value);
                  setShowCityMenu(true);
                }}
                placeholder="Anywhere in Pakistan"
                className="w-full truncate bg-transparent text-sm font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-muted focus:outline-none"
              />
            </div>
            {city && (
              <button
                type="button"
                onClick={() => setCity('')}
                aria-label="Clear destination"
                className="rounded-full p-1 text-ink-muted hover:bg-border/60 hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Interactive All-Pakistan Destination Dropdown */}
          {showCityMenu && (
            <div className="absolute top-full left-0 z-30 mt-2.5 w-full min-w-[280px] overflow-hidden rounded-2xl border border-border bg-surface p-2 shadow-[var(--shadow-modal)] sm:w-80">
              <button
                type="button"
                onClick={() => {
                  setCity('');
                  setShowCityMenu(false);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-brand-primary-soft/60"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-primary text-white">
                  <Compass className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink-primary">
                    Anywhere in Pakistan
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Explore every city, hill station &amp; valley
                  </p>
                </div>
              </button>

              <div className="my-1.5 border-t border-border/70" />
              <p className="px-3 py-1 text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                Destinations across Pakistan
              </p>
              <div className="max-h-56 overflow-y-auto">
                {filteredCities.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-ink-muted">
                    Press Search to find stays matching “{city}”
                  </p>
                ) : (
                  filteredCities.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        setCity(c.name);
                        setShowCityMenu(false);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                    >
                      <span className="flex items-center gap-2 font-medium text-ink-primary">
                        <MapPin className="h-3.5 w-3.5 text-brand-primary" />
                        {c.name}
                      </span>
                      <span className="text-[11px] text-ink-muted">
                        {c.province}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2. CHECK-IN (Clean single icon, no duplicate browser calendar icon) */}
        <div className="px-0 lg:px-1.5">
          <div className="relative flex items-center gap-2.5 rounded-2xl px-4 py-2.5 transition-colors hover:bg-muted/60 focus-within:bg-muted/60 lg:rounded-full lg:py-2">
            <Calendar className="h-4 w-4 shrink-0 text-brand-primary" />
            <div className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-bold tracking-wider text-ink-muted uppercase">
                Check-in
              </span>
              <span
                className={cn(
                  'block truncate text-sm',
                  checkIn
                    ? 'font-medium text-ink-primary'
                    : 'font-normal text-ink-muted'
                )}
              >
                {checkIn ? formatShortDate(checkIn) : 'Add date'}
              </span>
            </div>
            <input
              type="date"
              aria-label="Check-in date"
              min={todayIso}
              value={checkIn}
              onChange={(e) => {
                const next = e.target.value;
                setCheckIn(next);
                if (checkOut && next && checkOut <= next) {
                  setCheckOut('');
                }
              }}
              className="sf-date-input absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </div>

        {/* 3. CHECK-OUT (Clean single icon, no duplicate browser calendar icon) */}
        <div className="px-0 lg:px-1.5">
          <div className="relative flex items-center gap-2.5 rounded-2xl px-4 py-2.5 transition-colors hover:bg-muted/60 focus-within:bg-muted/60 lg:rounded-full lg:py-2">
            <Calendar className="h-4 w-4 shrink-0 text-brand-accent" />
            <div className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-bold tracking-wider text-ink-muted uppercase">
                Check-out
              </span>
              <span
                className={cn(
                  'block truncate text-sm',
                  checkOut
                    ? 'font-medium text-ink-primary'
                    : 'font-normal text-ink-muted'
                )}
              >
                {checkOut ? formatShortDate(checkOut) : 'Add date'}
              </span>
            </div>
            <input
              type="date"
              aria-label="Check-out date"
              min={checkIn || todayIso}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="sf-date-input absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </div>

        {/* 4. GUESTS STEPPER */}
        <div className="px-0 lg:px-1.5">
          <div className="flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 transition-colors hover:bg-muted/60 lg:rounded-full lg:py-2">
            <div className="flex items-center gap-2.5">
              <Users className="h-4 w-4 shrink-0 text-brand-primary" />
              <div>
                <span className="block text-[10.5px] font-bold tracking-wider text-ink-muted uppercase">
                  Guests
                </span>
                <span className="block whitespace-nowrap text-sm font-medium text-ink-primary tabular-nums">
                  {guests} {guests === 1 ? 'guest' : 'guests'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Decrease guests"
                disabled={guests <= 1}
                onClick={() => setGuests((g) => Math.max(1, g - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Increase guests"
                disabled={guests >= 20}
                onClick={() => setGuests((g) => Math.min(20, g + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 5. SEARCH SUBMIT */}
        <div className="pt-1 sm:col-span-2 lg:col-span-1 lg:pt-0 lg:pl-2">
          <Button
            type="submit"
            variant="primary"
            className="h-12 w-full rounded-2xl px-7 text-sm font-semibold shadow-sm lg:h-[52px] lg:w-auto lg:rounded-full"
          >
            <Search className="h-4 w-4" />
            Search
          </Button>
        </div>
      </div>
    </form>
  );
}
