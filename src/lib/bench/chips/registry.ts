import { getStrings } from '../../strings.svelte.js';
import type { ChipLayout, RawChipData } from './types.js';
import { computeChipLayout } from './layout.js';
import { getActiveLocale, translateChipDesc, translateChipName, translatePinDesc } from './locales.js';

const layoutCache = new Map<string, ChipLayout>();

function getRawDatabase(): Record<string, RawChipData> {
  const strings = getStrings();
  const ics = strings?.pinoutsIcsData;
  const soviet = strings?.pinoutsSovietData;
  return {
    ...(soviet && typeof soviet === 'object' ? (soviet as Record<string, RawChipData>) : {}),
    ...(ics && typeof ics === 'object' ? (ics as Record<string, RawChipData>) : {})
  };
}

export function getChipLayout(chipId: string): ChipLayout | null {
  const locale = getActiveLocale();
  const cacheKey = `${locale}:${chipId}`;
  const cached = layoutCache.get(cacheKey);
  if (cached) return cached;

  const raw = getRawDatabase()[chipId];
  if (!raw) return null;

  const base = computeChipLayout(chipId, raw);
  const localized: ChipLayout = {
    ...base,
    name: translateChipName(chipId, base.name, locale),
    desc: translateChipDesc(chipId, base.desc, locale),
    pins: base.pins.map((pin) => ({
      ...pin,
      desc: translatePinDesc(pin.desc, locale)
    }))
  };

  layoutCache.set(cacheKey, localized);
  return localized;
}

export function listAllChips(): ChipLayout[] {
  const db = getRawDatabase();
  return Object.keys(db)
    .map((id) => getChipLayout(id))
    .filter((item): item is ChipLayout => Boolean(item))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function chipExists(chipId: string): boolean {
  return Boolean(getRawDatabase()[chipId]);
}

export function resetChipCache(): void {
  layoutCache.clear();
}