import { useQuery } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@/lib/supabase';
import type { TitleCard } from '@/types/catalog';
import { AppText } from './ui';

// The catalog stores names in Turkish; other app languages are fetched from TMDB on demand.
const TMDB_LANGUAGE: Record<string, string> = { en: 'en-US' };
const MAX_BATCH = 50; // keep in step with MAX_LOCALIZE in the catalog-search function
const WEEK = 7 * 24 * 3600 * 1000;

const waiting = new Map<string, Map<string, ((name: string | null) => void)[]>>();
let timer: ReturnType<typeof setTimeout> | undefined;

async function flush() {
  timer = undefined;
  const batches = [...waiting];
  waiting.clear();
  for (const [language, byId] of batches) {
    const ids = [...byId.keys()];
    for (let i = 0; i < ids.length; i += MAX_BATCH) {
      const chunk = ids.slice(i, i + MAX_BATCH);
      let names: Record<string, string> = {};
      try {
        names = (await invoke<{ titles: Record<string, string> }>('catalog-search', { action: 'localize', ids: chunk, language })).titles;
      } catch {
        // fall through: titles keep their stored name
      }
      for (const id of chunk) byId.get(id)?.forEach((resolve) => resolve(names[id] ?? null));
    }
  }
}

/** Collects every name requested in the same moment into one request. */
function loadName(id: string, language: string): Promise<string | null> {
  return new Promise((resolve) => {
    const byId = waiting.get(language) ?? new Map();
    byId.set(id, [...(byId.get(id) ?? []), resolve]);
    waiting.set(language, byId);
    timer ??= setTimeout(flush, 30);
  });
}

/** The title's name in the app language (the stored name until the translation arrives). */
export function useTitleName(item: Pick<TitleCard, 'id' | 'source' | 'title'>): string {
  const language = TMDB_LANGUAGE[useTranslation().i18n.language];
  const { data } = useQuery({
    queryKey: ['titleName', language, item.id],
    queryFn: () => loadName(item.id, language),
    enabled: Boolean(language) && item.source === 'tmdb',
    staleTime: WEEK,
    gcTime: WEEK,
  });
  return data ?? item.title;
}

export function TitleName({ item, ...rest }: ComponentProps<typeof AppText> & { item: Pick<TitleCard, 'id' | 'source' | 'title'> }) {
  return <AppText {...rest}>{useTitleName(item)}</AppText>;
}
