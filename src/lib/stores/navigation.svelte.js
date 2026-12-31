import { Zap, Battery, Cable, FileText, CircuitBoard, Cpu, Network, ScanLine, Layers, Star, Database, BookOpen, Pencil, Activity } from '@lucide/svelte';
import { localeStore } from './locale.svelte.js';

// Только id + иконка. Локализация — в Tabs.svelte (strings.sections.*).
export const SECTIONS = [
  { id: 'favorites',   icon: Star },
  { id: 'sketch',      icon: Pencil },
  { id: 'transistors', icon: Cpu },
  { id: 'resistors',   icon: Zap },
  { id: 'capacitors',  icon: Battery },
  { id: 'inductors',   icon: Cable },
  { id: 'bms',         icon: CircuitBoard },
  { id: 'datasheets',  icon: FileText },
  { id: 'pinouts',     icon: Network },
  { id: 'smd',         icon: ScanLine },
  { id: 'boardview',   icon: Layers },
  { id: 'postcodes',   icon: Activity },
  { id: 'database',    icon: Database },
  { id: 'guides',      icon: BookOpen }
];

let current = $state('transistors');
let payload = $state(null);
let pinoutKey = $state(0);
let benchMode = $state(false);
let firmwareMode = $state(false);

export const navStore = {
  get current() { return current; },
  set current(value) {
    if (SECTIONS.some((s) => s.id === value)) {
      current = value;
      benchMode = false;
      firmwareMode = false;
    }
  },
  get benchMode() { return benchMode; },
  set benchMode(value) { benchMode = Boolean(value); if (benchMode) firmwareMode = false; },
  get firmwareMode() { return firmwareMode; },
  set firmwareMode(value) { firmwareMode = Boolean(value); if (firmwareMode) benchMode = false; },
  enterBench() { benchMode = true; firmwareMode = false; },
  exitBench() { benchMode = false; },
  enterFirmware() { firmwareMode = true; benchMode = false; },
  exitFirmware() { firmwareMode = false; },

  get payload() { return payload; },
  setPayload(value) {
    payload = value;
  },
  clearPayload() {
    payload = null;
  },

  get pinoutKey() { return pinoutKey; },
  forcePinoutReload() { pinoutKey++; },

  setSettings() {
    current = 'settings';
    benchMode = false;
    firmwareMode = false;
  },

  // Возвращает секции, доступные для текущей локали
  get visibleSections() {
    return SECTIONS.filter(s => !s.locales || s.locales.includes(localeStore.current));
  },

  sections: SECTIONS
};