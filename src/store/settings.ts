import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AppLanguage } from '@/i18n';
import type { SearchFilters } from '@/types/catalog';

export type ThemePreference = 'system' | 'light' | 'dark';

const MAX_RECENT_SEARCHES = 10;

interface SettingsState {
  theme: ThemePreference;
  language: AppLanguage | null; // null = follow device
  recentSearches: string[];
  filters: SearchFilters;
  setTheme: (t: ThemePreference) => void;
  setLanguage: (l: AppLanguage | null) => void;
  addRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;
  setFilters: (f: SearchFilters) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      language: null,
      recentSearches: [],
      filters: {},
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      addRecentSearch: (q) =>
        set((s) => {
          const v = q.trim();
          if (!v) return s;
          const rest = s.recentSearches.filter((x) => x.toLowerCase() !== v.toLowerCase());
          return { recentSearches: [v, ...rest].slice(0, MAX_RECENT_SEARCHES) };
        }),
      clearRecentSearches: () => set({ recentSearches: [] }),
      setFilters: (filters) => set({ filters }),
    }),
    { name: 'settings', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export function activeFilterCount(f: SearchFilters): number {
  return [
    f.kinds?.length,
    f.genreIds?.length,
    f.yearFrom || f.yearTo,
    f.language,
    f.providerIds?.length,
    f.runtimeMax,
  ].filter(Boolean).length;
}
