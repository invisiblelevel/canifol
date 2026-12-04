import type { PartKind, PartSpec } from './types.js';

export const BENCH_CATALOG: Record<PartKind, PartSpec> = {
  resistor: {
    kind: 'resistor',
    nameKey: 'bench.parts.resistor.name',
    badgeText: 'R',
    spanCols: 3,
    spanRows: 1,
    maxCurrentA: 0.25,
    pins: [
      { id: '1', labelKey: 'bench.parts.resistor.pin1', dCol: 0, dRow: 0 },
      { id: '2', labelKey: 'bench.parts.resistor.pin2', dCol: 3, dRow: 0 }
    ],
    params: [
      { key: 'ohms', labelKey: 'bench.parts.resistor.paramOhms', min: 1, max: 1000000, step: 10, unit: 'Ω' }
    ],
    defaultParams: { ohms: 330 }
  },
  led: {
    kind: 'led',
    nameKey: 'bench.parts.led.name',
    badgeText: 'LED',
    spanCols: 2,
    spanRows: 1,
    maxCurrentA: 0.03,
    pins: [
      { id: 'A', labelKey: 'bench.parts.led.pinA', dCol: 0, dRow: 0 },
      { id: 'K', labelKey: 'bench.parts.led.pinK', dCol: 2, dRow: 0 }
    ],
    params: [
      { key: 'vf', labelKey: 'bench.parts.led.paramVf', min: 1.4, max: 4.5, step: 0.1, unit: 'V' }
    ],
    defaultParams: { vf: 2.0 }
  },
  capacitor: {
    kind: 'capacitor',
    nameKey: 'bench.parts.capacitor.name',
    badgeText: 'CAP',
    spanCols: 2,
    spanRows: 1,
    maxCurrentA: 2.0,
    pins: [
      { id: 'plus', labelKey: 'bench.parts.capacitor.pinPlus', dCol: 0, dRow: 0 },
      { id: 'minus', labelKey: 'bench.parts.capacitor.pinMinus', dCol: 2, dRow: 0 }
    ],
    params: [
      { key: 'uf', labelKey: 'bench.parts.capacitor.paramUf', min: 0.1, max: 10000, step: 1, unit: 'µF' }
    ],
    defaultParams: { uf: 100 }
  },
  diode: {
    kind: 'diode',
    nameKey: 'bench.parts.diode.name',
    badgeText: 'DIODE',
    spanCols: 2,
    spanRows: 1,
    maxCurrentA: 1.0,
    pins: [
      { id: 'A', labelKey: 'bench.parts.diode.pinA', dCol: 0, dRow: 0 },
      { id: 'K', labelKey: 'bench.parts.diode.pinK', dCol: 2, dRow: 0 }
    ],
    params: [
      { key: 'vf', labelKey: 'bench.parts.diode.paramVf', min: 0.1, max: 2.5, step: 0.05, unit: 'V' }
    ],
    defaultParams: { vf: 0.7 }
  },
  zener: {
    kind: 'zener',
    nameKey: 'bench.parts.zener.name',
    badgeText: 'ZENER',
    spanCols: 2,
    spanRows: 1,
    maxCurrentA: 0.5,
    pins: [
      { id: 'A', labelKey: 'bench.parts.zener.pinA', dCol: 0, dRow: 0 },
      { id: 'K', labelKey: 'bench.parts.zener.pinK', dCol: 2, dRow: 0 }
    ],
    params: [
      { key: 'vz', labelKey: 'bench.parts.zener.paramVz', min: 1.8, max: 24, step: 0.1, unit: 'V' }
    ],
    defaultParams: { vz: 5.1 }
  },
  npn: {
    kind: 'npn',
    nameKey: 'bench.parts.npn.name',
    badgeText: 'NPN',
    spanCols: 3,
    spanRows: 2,
    maxCurrentA: 0.8,
    pins: [
      { id: 'B', labelKey: 'bench.parts.npn.pinB', dCol: 0, dRow: 1 },
      { id: 'C', labelKey: 'bench.parts.npn.pinC', dCol: 2, dRow: 0 },
      { id: 'E', labelKey: 'bench.parts.npn.pinE', dCol: 2, dRow: 2 }
    ],
    params: [
      { key: 'vbe', labelKey: 'bench.parts.npn.paramVbe', min: 0.3, max: 1.2, step: 0.05, unit: 'V' },
      { key: 'hfe', labelKey: 'bench.parts.npn.paramHfe', min: 10, max: 1000, step: 10 },
      { key: 'vceSat', labelKey: 'bench.parts.npn.paramVceSat', min: 0.05, max: 1.0, step: 0.05, unit: 'V' }
    ],
    defaultParams: { vbe: 0.65, hfe: 150, vceSat: 0.2 }
  },
  pnp: {
    kind: 'pnp',
    nameKey: 'bench.parts.pnp.name',
    badgeText: 'PNP',
    spanCols: 3,
    spanRows: 2,
    maxCurrentA: 0.8,
    pins: [
      { id: 'B', labelKey: 'bench.parts.pnp.pinB', dCol: 0, dRow: 1 },
      { id: 'C', labelKey: 'bench.parts.pnp.pinC', dCol: 2, dRow: 2 },
      { id: 'E', labelKey: 'bench.parts.pnp.pinE', dCol: 2, dRow: 0 }
    ],
    params: [
      { key: 'vbe', labelKey: 'bench.parts.pnp.paramVbe', min: 0.3, max: 1.2, step: 0.05, unit: 'V' },
      { key: 'hfe', labelKey: 'bench.parts.pnp.paramHfe', min: 10, max: 1000, step: 10 },
      { key: 'vceSat', labelKey: 'bench.parts.pnp.paramVceSat', min: 0.05, max: 1.0, step: 0.05, unit: 'V' }
    ],
    defaultParams: { vbe: 0.65, hfe: 150, vceSat: 0.2 }
  },
  mosfet_n: {
    kind: 'mosfet_n',
    nameKey: 'bench.parts.mosfet_n.name',
    badgeText: 'N-FET',
    spanCols: 3,
    spanRows: 2,
    maxCurrentA: 4.0,
    pins: [
      { id: 'G', labelKey: 'bench.parts.mosfet_n.pinG', dCol: 0, dRow: 1 },
      { id: 'D', labelKey: 'bench.parts.mosfet_n.pinD', dCol: 2, dRow: 0 },
      { id: 'S', labelKey: 'bench.parts.mosfet_n.pinS', dCol: 2, dRow: 2 }
    ],
    params: [
      { key: 'vth', labelKey: 'bench.parts.mosfet_n.paramVth', min: 0.5, max: 6.0, step: 0.1, unit: 'V' },
      { key: 'rdsOn', labelKey: 'bench.parts.mosfet_n.paramRdsOn', min: 0.01, max: 10.0, step: 0.01, unit: 'Ω' }
    ],
    defaultParams: { vth: 2.5, rdsOn: 0.15 }
  },
  mosfet_p: {
    kind: 'mosfet_p',
    nameKey: 'bench.parts.mosfet_p.name',
    badgeText: 'P-FET',
    spanCols: 3,
    spanRows: 2,
    maxCurrentA: 4.0,
    pins: [
      { id: 'G', labelKey: 'bench.parts.mosfet_p.pinG', dCol: 0, dRow: 1 },
      { id: 'D', labelKey: 'bench.parts.mosfet_p.pinD', dCol: 2, dRow: 2 },
      { id: 'S', labelKey: 'bench.parts.mosfet_p.pinS', dCol: 2, dRow: 0 }
    ],
    params: [
      { key: 'vth', labelKey: 'bench.parts.mosfet_p.paramVth', min: 0.5, max: 6.0, step: 0.1, unit: 'V' },
      { key: 'rdsOn', labelKey: 'bench.parts.mosfet_p.paramRdsOn', min: 0.01, max: 10.0, step: 0.01, unit: 'Ω' }
    ],
    defaultParams: { vth: 2.5, rdsOn: 0.15 }
  },
  inductor: {
    kind: 'inductor',
    nameKey: 'bench.parts.inductor.name',
    badgeText: 'L',
    spanCols: 3,
    spanRows: 1,
    maxCurrentA: 3.0,
    pins: [
      { id: '1', labelKey: 'bench.parts.inductor.pin1', dCol: 0, dRow: 0 },
      { id: '2', labelKey: 'bench.parts.inductor.pin2', dCol: 3, dRow: 0 }
    ],
    params: [
      { key: 'mh', labelKey: 'bench.parts.inductor.paramMh', min: 0.001, max: 100000, step: 0.1, unit: 'mH' }
    ],
    defaultParams: { mh: 10 }
  },
  fuse: {
    kind: 'fuse',
    nameKey: 'bench.parts.fuse.name',
    badgeText: 'FUSE',
    spanCols: 2,
    spanRows: 1,
    maxCurrentA: 20,
    pins: [
      { id: '1', labelKey: 'bench.parts.fuse.pin1', dCol: 0, dRow: 0 },
      { id: '2', labelKey: 'bench.parts.fuse.pin2', dCol: 2, dRow: 0 }
    ],
    params: [
      { key: 'ratingA', labelKey: 'bench.parts.fuse.paramRating', min: 0.05, max: 20, step: 0.05, unit: 'A' }
    ],
    defaultParams: { ratingA: 1 }
  },
  potentiometer: {
    kind: 'potentiometer',
    nameKey: 'bench.parts.potentiometer.name',
    badgeText: 'POT',
    spanCols: 4,
    spanRows: 2,
    maxCurrentA: 0.25,
    pins: [
      { id: 'A', labelKey: 'bench.parts.potentiometer.pinA', dCol: 0, dRow: 0 },
      { id: 'W', labelKey: 'bench.parts.potentiometer.pinW', dCol: 2, dRow: 1 },
      { id: 'B', labelKey: 'bench.parts.potentiometer.pinB', dCol: 4, dRow: 0 }
    ],
    params: [
      { key: 'ohms', labelKey: 'bench.parts.potentiometer.paramOhms', min: 10, max: 1000000, step: 10, unit: 'Ω' },
      { key: 'wiper', labelKey: 'bench.parts.potentiometer.paramWiper', min: 0, max: 100, step: 1, unit: '%' }
    ],
    defaultParams: { ohms: 10000, wiper: 50 }
  },
  switch: {
    kind: 'switch',
    nameKey: 'bench.parts.switch.name',
    badgeText: 'SW',
    spanCols: 2,
    spanRows: 1,
    maxCurrentA: 5,
    pins: [
      { id: '1', labelKey: 'bench.parts.switch.pin1', dCol: 0, dRow: 0 },
      { id: '2', labelKey: 'bench.parts.switch.pin2', dCol: 2, dRow: 0 }
    ],
    params: [],
    defaultParams: {}
  },
  relay: {
    kind: 'relay',
    nameKey: 'bench.parts.relay.name',
    badgeText: 'K',
    spanCols: 4,
    spanRows: 3,
    maxCurrentA: 5,
    pins: [
      { id: 'A1', labelKey: 'bench.parts.relay.pinA1', dCol: 0, dRow: 0 },
      { id: 'A2', labelKey: 'bench.parts.relay.pinA2', dCol: 0, dRow: 2 },
      { id: 'COM', labelKey: 'bench.parts.relay.pinCOM', dCol: 4, dRow: 0 },
      { id: 'NO', labelKey: 'bench.parts.relay.pinNO', dCol: 4, dRow: 1 },
      { id: 'NC', labelKey: 'bench.parts.relay.pinNC', dCol: 4, dRow: 2 }
    ],
    params: [
      { key: 'coilOhms', labelKey: 'bench.parts.relay.paramCoilOhms', min: 50, max: 2000, step: 10, unit: 'Ω' },
      { key: 'pullInV', labelKey: 'bench.parts.relay.paramPullIn', min: 1, max: 24, step: 0.5, unit: 'V' }
    ],
    defaultParams: { coilOhms: 400, pullInV: 5 }
  },
  transformer: {
    kind: 'transformer',
    nameKey: 'bench.parts.transformer.name',
    badgeText: 'TR',
    spanCols: 4,
    spanRows: 3,
    maxCurrentA: 5,
    pins: [
      { id: 'P1', labelKey: 'bench.parts.transformer.pinP1', dCol: 0, dRow: 0 },
      { id: 'P2', labelKey: 'bench.parts.transformer.pinP2', dCol: 0, dRow: 2 },
      { id: 'S1', labelKey: 'bench.parts.transformer.pinS1', dCol: 4, dRow: 0 },
      { id: 'S2', labelKey: 'bench.parts.transformer.pinS2', dCol: 4, dRow: 2 }
    ],
    params: [
      { key: 'ratio', labelKey: 'bench.parts.transformer.paramRatio', min: 0.01, max: 10, step: 0.01, unit: ':1' },
      { key: 'powerW', labelKey: 'bench.parts.transformer.paramPower', min: 1, max: 1000, step: 1, unit: 'W' }
    ],
    defaultParams: { ratio: 0.1, powerW: 50 }
  },
  triac: {
    kind: 'triac',
    nameKey: 'bench.parts.triac.name',
    badgeText: 'TRIAC',
    spanCols: 3,
    spanRows: 2,
    maxCurrentA: 8,
    pins: [
      { id: 'MT1', labelKey: 'bench.parts.triac.pinMT1', dCol: 0, dRow: 0 },
      { id: 'MT2', labelKey: 'bench.parts.triac.pinMT2', dCol: 3, dRow: 0 },
      { id: 'G', labelKey: 'bench.parts.triac.pinG', dCol: 1, dRow: 2 }
    ],
    params: [
      { key: 'vgt', labelKey: 'bench.parts.triac.paramVgt', min: 0.5, max: 3, step: 0.1, unit: 'V' },
      { key: 'ih', labelKey: 'bench.parts.triac.paramIh', min: 0.001, max: 0.5, step: 0.001, unit: 'A' }
    ],
    defaultParams: { vgt: 1.5, ih: 0.02 }
  }
};

export const PART_KINDS: PartKind[] = [
  'resistor',
  'capacitor',
  'inductor',
  'potentiometer',
  'led',
  'diode',
  'zener',
  'fuse',
  'switch',
  'relay',
  'transformer',
  'npn',
  'pnp',
  'mosfet_n',
  'mosfet_p',
  'triac'
];

export const LINE_COLORS = {
  plus: '#ef4444',
  minus: '#18181b',
  logic: '#facc15',
  signal: '#38bdf8'
} as const;

export function inferWireColor(fromKey: string, toKey: string): string {
  const pair = `${fromKey} ${toKey}`;
  if (
    fromKey.startsWith('vbus:') ||
    fromKey.startsWith('bus:v_') ||
    toKey.startsWith('vbus:') ||
    toKey.startsWith('bus:v_')
  ) {
    return LINE_COLORS.plus;
  }
  if (
    fromKey.startsWith('gnd:') ||
    fromKey.startsWith('bus:gnd_') ||
    toKey.startsWith('gnd:') ||
    toKey.startsWith('bus:gnd_') ||
    pair.includes(':minus') ||
    pair.endsWith(':K')
  ) {
    return LINE_COLORS.minus;
  }
  if (pair.endsWith(':B') || pair.endsWith(':G')) {
    return LINE_COLORS.logic;
  }
  return LINE_COLORS.signal;
}

const COLOR_BANDS = [
  '#1f1f1f',
  '#7c3f1d',
  '#d93829',
  '#e67e22',
  '#f1c40f',
  '#2ecc71',
  '#3498db',
  '#9b59b6',
  '#7f8c8d',
  '#ecf0f1'
];

export function getResistorBands(ohms: number): string[] {
  const safe = Math.max(1, Math.min(999_000_000, Math.round(ohms)));
  const str = String(safe);
  const d1 = Number(str[0] ?? 3);
  const d2 = Number(str[1] ?? '0');
  const mult = Math.max(0, Math.min(9, str.length - 2));
  return [COLOR_BANDS[d1], COLOR_BANDS[d2], COLOR_BANDS[mult]];
}