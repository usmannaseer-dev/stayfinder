'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Calendar, MapPin, Search, Users } from 'lucide-react';
import { PAKISTAN_CITY_NAMES } from '@stayfinder/shared';
import { Button } from '@/components/ui/primitives';

interface SearchPillProps {
  initialCity?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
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
  const [guests, setGuests] = useState(String(initialGuests));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
    if (Number(guests) > 1) params.set('guests', guests);
    router.push(`/stays?${params.toString()}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-2 rounded-2xl border border-border bg-surface p-2 shadow-[var(--shadow-pill)] sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_0.7fr_auto] lg:rounded-full"
    >
      <label className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 hover:bg-muted/70 lg:rounded-full">
        <MapPin className="h-4 w-4 shrink-0 text-brand-primary" />
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
            Where
          </span>
          <input
            type="text"
            list="pk-cities"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Lahore, Islamabad, Hunza…"
            className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
          <datalist id="pk-cities">
            {PAKISTAN_CITY_NAMES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </label>

      <label className="flex items-center gap-2 rounded-xl px-3.5 py-2 hover:bg-muted/70 lg:rounded-full">
        <Calendar className="h-4 w-4 shrink-0 text-brand-primary" />
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
            Check-in
          </span>
          <input
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="w-full bg-transparent text-sm text-ink-primary focus:outline-none"
          />
        </div>
      </label>

      <label className="flex items-center gap-2 rounded-xl px-3.5 py-2 hover:bg-muted/70 lg:rounded-full">
        <Calendar className="h-4 w-4 shrink-0 text-brand-primary" />
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
            Check-out
          </span>
          <input
            type="date"
            value={checkOut}
            min={checkIn || undefined}
            onChange={(e) => setCheckOut(e.target.value)}
            className="w-full bg-transparent text-sm text-ink-primary focus:outline-none"
          />
        </div>
      </label>

      <label className="flex items-center gap-2 rounded-xl px-3.5 py-2 hover:bg-muted/70 lg:rounded-full">
        <Users className="h-4 w-4 shrink-0 text-brand-primary" />
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
            Guests
          </span>
          <input
            type="number"
            min={1}
            max={20}
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className="w-full bg-transparent text-sm text-ink-primary tabular-nums focus:outline-none"
          />
        </div>
      </label>

      <Button
        type="submit"
        variant="primary"
        className="h-12 w-full rounded-xl px-6 lg:w-auto lg:rounded-full"
      >
        <Search className="h-4 w-4" />
        Search
      </Button>
    </form>
  );
}
