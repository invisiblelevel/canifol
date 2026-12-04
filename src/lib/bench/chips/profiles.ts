import type { ChipConfig, ChipMode } from '../types.js';
import type { ChipLayout } from './types.js';

export type ChipProfileKind =
  | 'regulator'
  | 'timer555'
  | 'pwm'
  | 'mcu'
  | 'logic'
  | 'driver'
  | 'opamp'
  | 'optocoupler'
  | 'generic';

export interface ChipProfile {
  kind: ChipProfileKind;
  /** Значение по умолчанию для параметра «выход» регулятора. */
  fixedVout?: number;
  /** Выходные пины, которые имеет смысл настраивать в инспекторе. */
  outputPins?: string[];
}

const REGULATOR_RE = /^(lm78|lm79|lm317|lm337|ams1117|ncp1117|lm2596|lm2576|lm34063|mc34063|kr142en|k142en)/;
const TIMER_RE = /^(ne555|tlc555|lm555|kr1006vi1)/;
const PWM_RE = /^(tl494|ka7500|sg3524|sg3525|ka3525|uc3842|uc3843|uc3844|ob2263|tny267|lm3409|hv9910)/;
const MCU_RE = /^(atmega|attiny|stm32|esp|raspberry|pico|kr580vm80a|kr580vv55a)/;
const LOGIC_RE =
  /^(74hc|74hct|74ls|cd40|k155|k555|k561|kr1533|k176|k134)/;
const DRIVER_RE = /^(uln2003|uln2803|l293|l298)/;
const OPAMP_RE =
  /^(lm358|lm324|lm393|lm339|lm311|tl072|tl082|ne5532|lm833|ne5534|lm4562|lm386|tda2030|tda2050|tda2822)/;
const OPTO_RE = /^(pc817|4n35)/;

const LOGIC_GATE_TYPES: Record<string, string> = {
  '00': 'nand',
  '02': 'nor',
  '04': 'not',
  '08': 'and',
  '14': 'schmitt_inv',
  '32': 'or',
  '86': 'xor',
  cd4001: 'nor',
  k155la3: 'nand',
  k155le1: 'nor',
  k155la1: 'nand',
  k155ln1: 'not',
  k555li1: 'and',
  k555lp5: 'xor',
  k561la7: 'nor'
};

export function isPowerPinName(name: string): boolean {
  return /^(VCC|VDD|V\+|VIN|VBAT|AVCC|PVCC|VS|VDDIO|VCCIO|VPP|VREF|3V3|5V|12V|\+5V|\+12V|\+3V3|VDD5|VCC5)\d*$/i.test(
    name.trim()
  );
}

export function isGroundPinName(name: string): boolean {
  return /^(GND|VSS|V-|AGND|PGND|COM|0V|GROUND|GNDA|GNDD)\d*$/i.test(name.trim());
}

export function isPassivePinName(name: string): boolean {
  const u = name.trim().toUpperCase();
  return /^(NC|N\/C|N\.C\.|X1|X2|XTAL|XTAL1|XTAL2|OSC|OSC1|OSC2|RES|RESET|RST)$/.test(u);
}

export function getChipProfile(chipId: string): ChipProfile {
  const id = chipId.toLowerCase();
  if (REGULATOR_RE.test(id)) {
    let fixedVout: number | undefined;
    if (/7805|1117-5|2596-5/.test(id)) fixedVout = 5;
    else if (/7812|2596-12/.test(id)) fixedVout = 12;
    else if (/7905/.test(id)) fixedVout = -5;
    else if (/kr142en5/.test(id)) fixedVout = 5;
    else if (/kr142en8/.test(id)) fixedVout = 9;
    else if (/kr142en12/.test(id)) fixedVout = 12;
    else if (/1117|ncp1117/.test(id)) fixedVout = 3.3;
    else if (/lm317|lm337|lm2596|lm2576/.test(id)) fixedVout = 5;
    return { kind: 'regulator', fixedVout };
  }
  if (TIMER_RE.test(id)) return { kind: 'timer555' };
  if (PWM_RE.test(id)) return { kind: 'pwm' };
  if (MCU_RE.test(id)) return { kind: 'mcu' };
  if (LOGIC_RE.test(id)) return { kind: 'logic' };
  if (DRIVER_RE.test(id)) return { kind: 'driver' };
  if (OPAMP_RE.test(id)) return { kind: 'opamp' };
  if (OPTO_RE.test(id)) return { kind: 'optocoupler' };
  return { kind: 'generic' };
}

export function getLogicGateType(chipId: string): string | null {
  const id = chipId.toLowerCase();
  if (LOGIC_GATE_TYPES[id]) return LOGIC_GATE_TYPES[id];
  const m = id.match(/^(?:74hc|74hct|74ls)(00|02|04|08|14|32|86)$/);
  return m ? LOGIC_GATE_TYPES[m[1]] ?? null : null;
}

export function defaultChipConfig(chipId: string, layout: ChipLayout | null): ChipConfig {
  const profile = getChipProfile(chipId);
  const signalPins = (layout?.pins ?? []).filter(
    (p) => !isPowerPinName(p.name) && !isGroundPinName(p.name)
  );
  switch (profile.kind) {
    case 'regulator':
      return { vout: profile.fixedVout ?? 5 };
    case 'timer555':
      return { mode: 'astable', duty: 50, freq: 1000 };
    case 'pwm':
      return { mode: 'pwm', duty: 50, freq: 50000 };
    case 'mcu':
      return { pinMode: 'input', pinId: signalPins[0]?.id };
    case 'logic':
      return {};
    default:
      return { pinMode: 'input', pinId: signalPins[0]?.id };
  }
}

export function chipConfigModeLabelKey(mode: ChipMode | undefined): string {
  switch (mode) {
    case 'off':
      return 'bench.chipModes.off';
    case 'monostable':
      return 'bench.chipModes.monostable';
    case 'bistable':
      return 'bench.chipModes.bistable';
    case 'pwm':
      return 'bench.chipModes.pwm';
    default:
      return 'bench.chipModes.astable';
  }
}
