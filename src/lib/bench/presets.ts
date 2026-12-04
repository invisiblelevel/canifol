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
  },
  {
    id: 'ne555_pwm_led',
    nameKey: 'bench.presets.ne555PwmLed',
    psu: { enabled: false, voltageV: 5.0, currentLimitA: 0.5 },
    parts: [
      {
        uid: 'U1',
        kind: 'chip',
        chipId: 'ne555',
        col: 4,
        row: 3,
        params: {},
        chipConfig: { mode: 'astable', duty: 50, freq: 1000 }
      },
      { uid: 'R1', kind: 'resistor', col: 9, row: 4, params: { ohms: 330 } },
      { uid: 'LED1', kind: 'led', col: 13, row: 4, params: { vf: 2.0 } }
    ],
    wires: [
      { id: 'n1', fromKey: 'vbus:0:4', toKey: 'pin:U1:8', color: '#ef4444' },
      { id: 'n2', fromKey: 'gnd:0:4', toKey: 'pin:U1:1', color: '#18181b' },
      { id: 'n3', fromKey: 'pin:U1:3', toKey: 'pin:R1:1', color: '#f5b83d' },
      { id: 'n4', fromKey: 'pin:R1:2', toKey: 'pin:LED1:A', color: '#38bdf8' },
      { id: 'n5', fromKey: 'pin:LED1:K', toKey: 'gnd:0:15', color: '#18181b' }
    ]
  },
  {
    id: 'lm7805_regulated_led',
    nameKey: 'bench.presets.lm7805RegulatedLed',
    psu: { enabled: false, voltageV: 9.0, currentLimitA: 0.5 },
    parts: [
      {
        uid: 'U1',
        kind: 'chip',
        chipId: 'lm7805',
        col: 5,
        row: 3,
        params: {},
        chipConfig: { vout: 5 }
      },
      { uid: 'R1', kind: 'resistor', col: 9, row: 4, params: { ohms: 330 } },
      { uid: 'LED1', kind: 'led', col: 13, row: 4, params: { vf: 2.0 } }
    ],
    wires: [
      { id: 'r1', fromKey: 'vbus:0:5', toKey: 'pin:U1:1', color: '#ef4444' },
      { id: 'r2', fromKey: 'gnd:0:5', toKey: 'pin:U1:2', color: '#18181b' },
      { id: 'r3', fromKey: 'pin:U1:3', toKey: 'pin:R1:1', color: '#38bdf8' },
      { id: 'r4', fromKey: 'pin:R1:2', toKey: 'pin:LED1:A', color: '#38bdf8' },
      { id: 'r5', fromKey: 'pin:LED1:K', toKey: 'gnd:0:15', color: '#18181b' }
    ]
  },
  {
    id: 'tl494_pwm_led',
    nameKey: 'bench.presets.tl494PwmLed',
    psu: { enabled: false, voltageV: 12.0, currentLimitA: 0.5 },
    parts: [
      {
        uid: 'U1',
        kind: 'chip',
        chipId: 'tl494',
        col: 4,
        row: 2,
        params: {},
        chipConfig: { mode: 'pwm', duty: 35, freq: 50000 }
      },
      { uid: 'R1', kind: 'resistor', col: 11, row: 4, params: { ohms: 330 } },
      { uid: 'LED1', kind: 'led', col: 15, row: 4, params: { vf: 2.0 } }
    ],
    wires: [
      { id: 't1', fromKey: 'vbus:0:4', toKey: 'pin:U1:12', color: '#ef4444' },
      { id: 't2', fromKey: 'gnd:0:4', toKey: 'pin:U1:7', color: '#18181b' },
      { id: 't3', fromKey: 'gnd:0:10', toKey: 'pin:U1:9', color: '#18181b' },
      { id: 't4', fromKey: 'pin:U1:8', toKey: 'pin:R1:1', color: '#f5b83d' },
      { id: 't5', fromKey: 'pin:R1:2', toKey: 'pin:LED1:A', color: '#38bdf8' },
      { id: 't6', fromKey: 'pin:LED1:K', toKey: 'gnd:0:17', color: '#18181b' }
    ]
  },
  {
    id: 'logic_nand_led',
    nameKey: 'bench.presets.logicNandLed',
    psu: { enabled: false, voltageV: 5.0, currentLimitA: 0.5 },
    parts: [
      { uid: 'U1', kind: 'chip', chipId: '74hc00', col: 4, row: 3, params: {} },
      { uid: 'R1', kind: 'resistor', col: 9, row: 7, params: { ohms: 330 } },
      { uid: 'LED1', kind: 'led', col: 13, row: 7, params: { vf: 2.0 } }
    ],
    wires: [
      { id: 'l1', fromKey: 'vbus:0:4', toKey: 'pin:U1:14', color: '#ef4444' },
      { id: 'l2', fromKey: 'gnd:0:4', toKey: 'pin:U1:7', color: '#18181b' },
      { id: 'l3', fromKey: 'vbus:0:4', toKey: 'pin:U1:1', color: '#f5b83d' },
      { id: 'l4', fromKey: 'gnd:0:4', toKey: 'pin:U1:2', color: '#18181b' },
      { id: 'l5', fromKey: 'pin:U1:3', toKey: 'pin:R1:1', color: '#f5b83d' },
      { id: 'l6', fromKey: 'pin:R1:2', toKey: 'pin:LED1:A', color: '#38bdf8' },
      { id: 'l7', fromKey: 'pin:LED1:K', toKey: 'gnd:0:15', color: '#18181b' }
    ]
  },
  {
    id: 'mcu_pwm_led',
    nameKey: 'bench.presets.mcuPwmLed',
    psu: { enabled: false, voltageV: 5.0, currentLimitA: 0.5 },
    parts: [
      {
        uid: 'U1',
        kind: 'chip',
        chipId: 'atmega328p',
        col: 3,
        row: 2,
        params: {},
        chipConfig: { pinId: '12', pinMode: 'pwm', duty: 50 }
      },
      { uid: 'R1', kind: 'resistor', col: 10, row: 5, params: { ohms: 330 } },
      { uid: 'LED1', kind: 'led', col: 14, row: 5, params: { vf: 2.0 } }
    ],
    wires: [
      { id: 'm1', fromKey: 'vbus:0:3', toKey: 'pin:U1:7', color: '#ef4444' },
      { id: 'm2', fromKey: 'vbus:0:20', toKey: 'pin:U1:20', color: '#ef4444' },
      { id: 'm3', fromKey: 'gnd:0:3', toKey: 'pin:U1:8', color: '#18181b' },
      { id: 'm4', fromKey: 'gnd:0:22', toKey: 'pin:U1:22', color: '#18181b' },
      { id: 'm5', fromKey: 'pin:U1:12', toKey: 'pin:R1:1', color: '#f5b83d' },
      { id: 'm6', fromKey: 'pin:R1:2', toKey: 'pin:LED1:A', color: '#38bdf8' },
      { id: 'm7', fromKey: 'pin:LED1:K', toKey: 'gnd:0:17', color: '#18181b' }
    ]
  },
  {
    id: 'component_showcase',
    nameKey: 'bench.presets.componentShowcase',
    psu: { enabled: false, voltageV: 5.0, currentLimitA: 1.0 },
    parts: [
      { uid: 'R1', kind: 'resistor', col: 2, row: 3, params: { ohms: 330 } },
      { uid: 'C1', kind: 'capacitor', col: 7, row: 3, params: { uf: 100 } },
      { uid: 'L1', kind: 'inductor', col: 12, row: 3, params: { mh: 10 } },
      { uid: 'LED1', kind: 'led', col: 2, row: 7, params: { vf: 2 } },
      { uid: 'D1', kind: 'diode', col: 7, row: 7, params: { vf: 0.7 } },
      { uid: 'DZ1', kind: 'zener', col: 12, row: 7, params: { vz: 5.1 } },
      { uid: 'Q1', kind: 'npn', col: 2, row: 11, params: { vbe: 0.65, hfe: 150, vceSat: 0.2 } },
      { uid: 'M1', kind: 'mosfet_n', col: 7, row: 11, params: { vth: 2.5, rdsOn: 0.15 } },
      { uid: 'F1', kind: 'fuse', col: 12, row: 11, params: { ratingA: 1 } },
      { uid: 'SW1', kind: 'switch', col: 2, row: 15, params: {} },
      { uid: 'K1', kind: 'relay', col: 7, row: 15, params: { coilOhms: 400, pullInV: 5 } },
      { uid: 'T1', kind: 'transformer', col: 12, row: 15, params: { ratio: 0.1, powerW: 50 } },
      { uid: 'RP1', kind: 'potentiometer', col: 2, row: 19, params: { ohms: 10000, wiper: 50 } },
      { uid: 'VS1', kind: 'triac', col: 7, row: 19, params: { vgt: 1.5, ih: 0.02 } }
    ],
    wires: []
  },
  {
    id: 'fuse_protection',
    nameKey: 'bench.presets.fuseProtection',
    psu: { enabled: false, voltageV: 5.0, currentLimitA: 1.0 },
    parts: [
      { uid: 'F1', kind: 'fuse', col: 4, row: 3, params: { ratingA: 0.02 } },
      { uid: 'R1', kind: 'resistor', col: 8, row: 3, params: { ohms: 100 } }
    ],
    wires: [
      { id: 'f1', fromKey: 'vbus:0:4', toKey: 'pin:F1:1', color: '#ef4444' },
      { id: 'f2', fromKey: 'pin:F1:2', toKey: 'pin:R1:1', color: '#38bdf8' },
      { id: 'f3', fromKey: 'pin:R1:2', toKey: 'gnd:0:8', color: '#18181b' }
    ]
  },
  {
    id: 'relay_switch_led',
    nameKey: 'bench.presets.relaySwitchLed',
    psu: { enabled: false, voltageV: 5.0, currentLimitA: 1.0 },
    parts: [
      { uid: 'K1', kind: 'relay', col: 4, row: 3, params: { coilOhms: 400, pullInV: 4 } },
      { uid: 'R1', kind: 'resistor', col: 11, row: 4, params: { ohms: 330 } },
      { uid: 'LED1', kind: 'led', col: 15, row: 4, params: { vf: 2.0 } }
    ],
    wires: [
      { id: 'k1', fromKey: 'vbus:0:4', toKey: 'pin:K1:A1', color: '#ef4444' },
      { id: 'k2', fromKey: 'gnd:0:4', toKey: 'pin:K1:A2', color: '#18181b' },
      { id: 'k3', fromKey: 'vbus:0:8', toKey: 'pin:K1:COM', color: '#ef4444' },
      { id: 'k4', fromKey: 'pin:K1:NO', toKey: 'pin:R1:1', color: '#38bdf8' },
      { id: 'k5', fromKey: 'pin:R1:2', toKey: 'pin:LED1:A', color: '#38bdf8' },
      { id: 'k6', fromKey: 'pin:LED1:K', toKey: 'gnd:0:15', color: '#18181b' }
    ]
  },
  {
    id: 'transformer_led',
    nameKey: 'bench.presets.transformerLed',
    psu: { enabled: false, voltageV: 10.0, currentLimitA: 1.0 },
    parts: [
      { uid: 'T1', kind: 'transformer', col: 4, row: 3, params: { ratio: 0.5, powerW: 50 } },
      { uid: 'R1', kind: 'resistor', col: 11, row: 4, params: { ohms: 330 } },
      { uid: 'LED1', kind: 'led', col: 15, row: 4, params: { vf: 2.0 } }
    ],
    wires: [
      { id: 't1', fromKey: 'vbus:0:4', toKey: 'pin:T1:P1', color: '#ef4444' },
      { id: 't2', fromKey: 'gnd:0:4', toKey: 'pin:T1:P2', color: '#18181b' },
      { id: 't3', fromKey: 'gnd:0:8', toKey: 'pin:T1:S2', color: '#18181b' },
      { id: 't4', fromKey: 'pin:T1:S1', toKey: 'pin:R1:1', color: '#38bdf8' },
      { id: 't5', fromKey: 'pin:R1:2', toKey: 'pin:LED1:A', color: '#38bdf8' },
      { id: 't6', fromKey: 'pin:LED1:K', toKey: 'gnd:0:15', color: '#18181b' }
    ]
  },
  {
    id: 'triac_load',
    nameKey: 'bench.presets.triacLoad',
    psu: { enabled: false, voltageV: 5.0, currentLimitA: 1.0 },
    parts: [
      { uid: 'VS1', kind: 'triac', col: 4, row: 3, params: { vgt: 1.5, ih: 0.02 } },
      { uid: 'R1', kind: 'resistor', col: 10, row: 3, params: { ohms: 100 } },
      { uid: 'R2', kind: 'resistor', col: 4, row: 7, params: { ohms: 1000 } }
    ],
    wires: [
      { id: 'v1', fromKey: 'vbus:0:4', toKey: 'pin:VS1:MT2', color: '#ef4444' },
      { id: 'v2', fromKey: 'pin:VS1:MT1', toKey: 'pin:R1:1', color: '#38bdf8' },
      { id: 'v3', fromKey: 'pin:R1:2', toKey: 'gnd:0:10', color: '#18181b' },
      { id: 'v4', fromKey: 'vbus:0:4', toKey: 'pin:R2:1', color: '#ef4444' },
      { id: 'v5', fromKey: 'pin:R2:2', toKey: 'pin:VS1:G', color: '#f5b83d' }
    ]
  }
];