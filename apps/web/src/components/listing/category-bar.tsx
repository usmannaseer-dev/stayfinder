'use client';

import {
  Building2,
  Castle,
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
  return (
    <div
      role="tablist"
      aria-label="Property categories"
      className="flex items-center gap-2 overflow-x-auto pb-2"
    >
      <button
        type="button"
        role="tab"
        aria-selected={!selected}
        onClick={() => onSelect('')}
        className={cn(
          'inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors',
          !selected
            ? 'border-brand-primary bg-brand-primary text-white'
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
              'inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors',
              active
                ? 'border-brand-primary bg-brand-primary text-white'
                : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary'
            )}
          >
            <Icon className="h-4 w-4" />
            {LISTING_TYPE_LABELS[type]}
          </button>
        );
      })}
    </div>
  );
}
