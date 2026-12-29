'use client';

/**
 * Horizontal property category filter bar with hidden native scrollbar and
 * subtle left/right arrow buttons when overflowing — keeps alignment razor-sharp
 * alongside Sort and Filters controls on all platforms (including Windows).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Building2,
  Castle,
  ChevronLeft,
  ChevronRight,
  Compass,
  DoorOpen,
  Home,
  Hotel,
  Mountain,
  Trees,
} from 'lucide-react';
import {
  LISTING_TYPES,
  LISTING_TYPE_LABELS,
  type ListingType,
} from '@stayfinder/shared';
import { cn } from '@/lib/utils';

const TYPE_ICONS: Record<ListingType, typeof Home> = {
  apartment: Building2,
  house: Home,
  villa: Castle,
  guesthouse: Hotel,
  cabin: Mountain,
  studio: Compass,
  room: DoorOpen,
  farmhouse: Trees,
};

interface CategoryBarProps {
  selected?: ListingType | '';
  onSelect: (type: ListingType | '') => void;
}

export function CategoryBar({ selected = '', onSelect }: CategoryBarProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollArrows();
    window.addEventListener('resize', updateScrollArrows);
    return () => window.removeEventListener('resize', updateScrollArrows);
  }, [updateScrollArrows]);

  function scrollByAmount(delta: number) {
    scrollerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  }

  return (
    <div className="relative flex min-w-0 items-center">
      {canScrollLeft && (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-canvas via-canvas/90 to-transparent pr-5">
          <button
            type="button"
            onClick={() => scrollByAmount(-260)}
            aria-label="Scroll categories left"
            className="pointer-events-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-surface text-ink-primary shadow-sm transition-colors hover:border-brand-primary hover:text-brand-primary"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      <div
        ref={scrollerRef}
        onScroll={updateScrollArrows}
        role="tablist"
        aria-label="Property categories"
        className="sf-no-scrollbar flex w-full items-center gap-2 overflow-x-auto scroll-smooth"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!selected}
          onClick={() => onSelect('')}
          className={cn(
            'inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors',
            !selected
              ? 'border-brand-primary bg-brand-primary text-white shadow-xs'
              : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary'
          )}
        >
          All Stays
        </button>
        {LISTING_TYPES.map((type) => {
          const Icon = TYPE_ICONS[type];
          const active = selected === type;
          return (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(type)}
              className={cn(
                'inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors',
                active
                  ? 'border-brand-primary bg-brand-primary text-white shadow-xs'
                  : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {LISTING_TYPE_LABELS[type]}
            </button>
          );
        })}
      </div>

      {canScrollRight && (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-canvas via-canvas/90 to-transparent pl-5">
          <button
            type="button"
            onClick={() => scrollByAmount(260)}
            aria-label="Scroll categories right"
            className="pointer-events-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-surface text-ink-primary shadow-sm transition-colors hover:border-brand-primary hover:text-brand-primary"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
