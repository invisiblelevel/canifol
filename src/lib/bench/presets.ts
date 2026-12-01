import type { BenchCircuit } from './types.js';

export const BENCH_PRESETS: BenchCircuit[] = [
  {
    id: 'phone_psu_5v_1a',
    nameKey: 'bench.presets.phonePsu5v1a',
    psu: {
      enabled: false,
      voltageV: 5.0,
      currentLimitA: 1.5
    },
    parts: [
      {
        uid: 'R1',
        kind: 'resistor',
        col: 3,
        row: 3,
        params: { ohms: 470 }
      },
      {
        uid: 'Q1',
        kind: 'npn',
        col: 8,
        row: 4,
        params: { vbe: 0.65 }
      },
      {
        uid: 'D1',
        kind: 'diode',
        col: 13,
        row: 4,
        params: { vf: 0.2 }
      },
      {
        uid: 'C1',
        kind: 'capacitor',
        col: 17,
        row: 5,
        params: { uf: 470 }
      },
      {
        uid: 'R2',
        kind: 'resistor',
        col: 21,
        row: 4,
        params: { ohms: 10 }
      }
    ],
    wires: [
      // Питание +5V идет на R1 и коллектор Q1
      { id: 'w1', fromKey: 'bus:v_top:3', toKey: 'pin:R1:1', color: '#ef4444' },
      { id: 'w2', fromKey: 'pin:R1:2', toKey: 'pin:Q1:B', color: '#f5b83d' },
      { id: 'w3', fromKey: 'bus:v_top:8', toKey: 'pin:Q1:C', color: '#ef4444' },
      // Эмиттер Q1 передает питание через диод D1 на выходную линию
      { id: 'w4', fromKey: 'pin:Q1:E', toKey: 'pin:D1:A', color: '#38bdf8' },
      // Выход диода D1 -> сглаживающий конденсатор C1 и нагрузка R2 -> GND
      { id: 'w5', fromKey: 'pin:D1:K', toKey: 'pin:C1:plus', color: '#38bdf8' },
      { id: 'w6', fromKey: 'pin:D1:K', toKey: 'pin:R2:1', color: '#38bdf8' },
      { id: 'w7', fromKey: 'pin:C1:minus', toKey: 'bus:gnd_top:17', color: '#18181b' },
      { id: 'w8', fromKey: 'pin:R2:2', toKey: 'bus:gnd_top:21', color: '#18181b' }
    ]
  },
  {
    id: 'divider_zener',
    nameKey: 'bench.presets.dividerZener',
    psu: {
      enabled: false,
      voltageV: 12.0,
      currentLimitA: 1.0
    },
    parts: [
      {
        uid: 'R1',
        kind: 'resistor',
        col: 4,
        row: 4,
        params: { ohms: 470 }
      },
      {
        uid: 'DZ1',
        kind: 'zener',
        col: 9,
        row: 4,
        params: { vz: 5.1 }
      },
      {
        uid: 'C1',
        kind: 'capacitor',
        col: 14,
        row: 5,
        params: { uf: 100 }
      }
    ],
    wires: [
      { id: 'w1', fromKey: 'bus:v_top:4', toKey: 'pin:R1:1', color: '#ef4444' },
      { id: 'w2', fromKey: 'pin:R1:2', toKey: 'pin:DZ1:K', color: '#38bdf8' },
      { id: 'w3', fromKey: 'pin:DZ1:A', toKey: 'bus:gnd_top:9', color: '#18181b' },
      { id: 'w4', fromKey: 'pin:DZ1:K', toKey: 'pin:C1:plus', color: '#38bdf8' },
      { id: 'w5', fromKey: 'pin:C1:minus', toKey: 'bus:gnd_top:15', color: '#18181b' }
    ]
  },
  {
    id: 'mosfet_switch',
    nameKey: 'bench.presets.mosfetSwitch',
    psu: {
      enabled: false,
      voltageV: 5.0,
      currentLimitA: 2.0
    },
    parts: [
      {
        uid: 'R1',
        kind: 'resistor',
        col: 4,
        row: 4,
        params: { ohms: 220 }
      },
      {
        uid: 'M1',
        kind: 'mosfet_n',
        col: 10,
        row: 4,
        params: { vth: 2.5 }
      }
    ],
    wires: [
      { id: 'w10', fromKey: 'bus:v_top:4', toKey: 'pin:R1:1', color: '#ef4444' },
      { id: 'w11', fromKey: 'pin:R1:2', toKey: 'pin:M1:G', color: '#f5b83d' },
      { id: 'w12', fromKey: 'bus:v_top:10', toKey: 'pin:M1:D', color: '#ef4444' },
      { id: 'w13', fromKey: 'pin:M1:S', toKey: 'bus:gnd_top:11', color: '#18181b' }
    ]
  }
];