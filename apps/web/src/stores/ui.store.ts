/**
 * Zustand v5 store strictly for ephemeral client UI state.
 * Server entities live in TanStack Query; shareable search filters live in URL searchParams.
 */
import { create } from 'zustand';

interface DiscoveryUiState {
  hoveredListingId: string | null;
  selectedPinId: string | null;
  mobileView: 'list' | 'map';
  filterDrawerOpen: boolean;
  conciergeOpen: boolean;
  setHoveredListingId: (id: string | null) => void;
  setSelectedPinId: (id: string | null) => void;
  setMobileView: (view: 'list' | 'map') => void;
  setFilterDrawerOpen: (open: boolean) => void;
  setConciergeOpen: (open: boolean) => void;
}

export const useUiStore = create<DiscoveryUiState>((set) => ({
  hoveredListingId: null,
  selectedPinId: null,
  mobileView: 'list',
  filterDrawerOpen: false,
  conciergeOpen: false,
  setHoveredListingId: (hoveredListingId) => set({ hoveredListingId }),
  setSelectedPinId: (selectedPinId) => set({ selectedPinId }),
  setMobileView: (mobileView) => set({ mobileView }),
  setFilterDrawerOpen: (filterDrawerOpen) => set({ filterDrawerOpen }),
  setConciergeOpen: (conciergeOpen) => set({ conciergeOpen }),
}));
