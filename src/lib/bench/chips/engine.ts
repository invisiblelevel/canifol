import { getChipLayout } from './registry.js';
import type { BenchLogEntry, LogMessageKey, PsuState } from '../types.js';

export interface ChipEngineContext {
  partUid: string;
  chipId: string;
  psu: PsuState;
  pass: number;
  nodeVoltages: Map<string, number>;
  poweredKeys: Set<string>;
  activePartUids: Set<string>;
  faultPartUids: Set<string>;
  events: Array<{
    level: BenchLogEntry['level'];
    key: LogMessageKey;
    params?: Record<string, string | number>;
  }>;
  vSourceNets: Set<string>;
  gndSourceNets: Set<string>;
  rootOf: (key: string) => string;
}

export interface ChipEngineResult {
  addedCurrentA: number;
}

interface PinInfo {
  id: string;
  key: string;
  name: string;
  upper: string;
  v: number;
}

function normPin(name: string): string {
  return name.trim().toUpperCase();
}

function isPowerPin(u: string): boolean {
  return /^(VCC|VDD|V\+|VIN|VBAT|AVCC|PVCC|VS|5V|3V3|\+5V|\+12V)$/.test(u);
}

function isGroundPin(u: string): boolean {
  return /^(GND|VSS|V-|AGND|PGND|COM)$/.test(u);
}

function findPin(pins: PinInfo[], predicate: (p: PinInfo) => boolean): PinInfo | undefined {
  return pins.find(predicate);
}

function findAllPins(pins: PinInfo[], predicate: (p: PinInfo) => boolean): PinInfo[] {
  return pins.filter(predicate);
}

function drivePinVoltage(
  ctx: ChipEngineContext,
  pin: PinInfo,
  targetV: number,
  minDelta = 0.02
): void {
  const r = ctx.rootOf(pin.key);
  if (ctx.vSourceNets.has(r) || ctx.gndSourceNets.has(r)) return;
  const cur = ctx.nodeVoltages.get(pin.key) ?? 0;
  const clamped = Number(Math.max(0, Math.min(30, targetV)).toFixed(2));
  if (Math.abs(clamped - cur) >= minDelta || (clamped > 0.05 && !ctx.poweredKeys.has(pin.key))) {
    ctx.nodeVoltages.set(pin.key, clamped);
    pin.v = clamped;
    if (clamped > 0.05) {
      ctx.poweredKeys.add(pin.key);
    } else {
      ctx.poweredKeys.delete(pin.key);
    }
  }
}

function inferRegulatorOutputV(chipId: string, vccV: number): number {
  const id = chipId.toLowerCase();
  if (id.includes('7805') || id.includes('1117-5') || id.includes('2596-5')) return Math.min(vccV, 5.0);
  if (id.includes('7812') || id.includes('2596-12')) return Math.min(vccV, 12.0);
  if (id.includes('1117-33') || id.includes('1117') || id.includes('ams1117') || id.includes('ncp1117')) {
    return Math.min(vccV, 3.3);
  }
  if (id.includes('lm317') || id.includes('lm2596')) {
    return Math.max(1.25, Math.min(vccV - 1.5, 5.0));
  }
  return Math.max(0, Math.min(vccV - 1.2, 5.0));
}

function evalLogicGate(gateType: string, inputs: number[], highTh: number): number {
  const bits = inputs.map((v) => (v >= highTh ? 1 : 0));
  if (bits.length === 0) return 0;

  switch (gateType) {
    case 'not':
    case 'inv':
    case 'schmitt_inv':
      return bits[0] === 0 ? 1 : 0;
    case 'and':
      return bits.every((b) => b === 1) ? 1 : 0;
    case 'nand':
      return bits.every((b) => b === 1) ? 0 : 1;
    case 'or':
      return bits.some((b) => b === 1) ? 1 : 0;
    case 'nor':
      return bits.some((b) => b === 1) ? 0 : 1;
    case 'xor':
      return bits.reduce((acc, b) => acc ^ b, 0);
    case 'xnor':
      return bits.reduce((acc, b) => acc ^ b, 0) === 0 ? 1 : 0;
    default:
      return bits.every((b) => b === 1) ? 1 : 0;
  }
}

export function stepChipBehavior(ctx: ChipEngineContext): ChipEngineResult {
  const layout = getChipLayout(ctx.chipId);
  if (!layout) return { addedCurrentA: 0 };

  const pins: PinInfo[] = layout.pins.map((p) => {
    const key = `pin:${ctx.partUid}:${p.id}`;
    const upper = normPin(p.name);
    return {
      id: p.id,
      key,
      name: p.name,
      upper,
      v: ctx.nodeVoltages.get(key) ?? 0
    };
  });

  const vccPin = findPin(pins, (p) => isPowerPin(p.upper));
  const gndPin = findPin(pins, (p) => isGroundPin(p.upper));

  const vccV = vccPin ? vccPin.v : ctx.psu.voltageV;
  const gndV = gndPin ? gndPin.v : 0;
  const supplyDelta = vccV - gndV;

  // Если у чипа есть явные пины питания/земли и на них нет разницы потенциалов — чип обесточен
  const hasExplicitPower = Boolean(vccPin || gndPin);
  if (hasExplicitPower && supplyDelta < 1.5) {
    return { addedCurrentA: 0 };
  }

  const effectiveVcc = supplyDelta >= 1.5 ? vccV : ctx.psu.voltageV;
  if (effectiveVcc <= 0.2) {
    return { addedCurrentA: 0 };
  }

  ctx.activePartUids.add(ctx.partUid);
  let addedCurrentA = 0.004;

  const id = ctx.chipId.toLowerCase();
  const highTh = effectiveVcc * 0.55;

  // 1. Линейные и импульсные стабилизаторы
  if (/^(lm78|lm79|lm317|lm337|ams1117|ncp1117|lm2596|lm2576)/.test(id)) {
    const outPin = findPin(pins, (p) => /^(VOUT|OUT|SW|LX|ADJ)$/.test(p.upper));
    const targetOut = inferRegulatorOutputV(id, effectiveVcc);
    if (outPin && !/^ADJ$/i.test(outPin.upper)) {
      drivePinVoltage(ctx, outPin, targetOut);
      addedCurrentA += 0.015;
    }
    return { addedCurrentA: ctx.pass === 0 ? addedCurrentA : 0 };
  }

  // 2. Таймер 555 (NE555 / TLC555)
  if (/^(ne555|tlc555|lm555)/.test(id)) {
    const trigPin = findPin(pins, (p) => /TRIG/.test(p.upper));
    const thresPin = findPin(pins, (p) => /THRES|THR/.test(p.upper));
    const outPin = findPin(pins, (p) => /^OUT$|^Q$/.test(p.upper));
    const rstPin = findPin(pins, (p) => /RST|RESET/.test(p.upper));

    const resetActive = rstPin ? rstPin.v < 0.8 : false;
    const trigLow = trigPin ? trigPin.v < effectiveVcc / 3 : false;
    const thresHigh = thresPin ? thresPin.v >= (effectiveVcc * 2) / 3 : false;

    let outHigh = false;
    if (!resetActive) {
      if (trigLow) outHigh = true;
      else if (thresHigh) outHigh = false;
      else outHigh = (outPin?.v ?? 0) >= highTh;
    }

    if (outPin) {
      drivePinVoltage(ctx, outPin, outHigh ? Math.max(0, effectiveVcc - 0.3) : gndV);
      addedCurrentA += outHigh ? 0.012 : 0.005;
    }
    return { addedCurrentA: ctx.pass === 0 ? addedCurrentA : 0 };
  }

  // 3. Компараторы (LM393, LM339) и ОУ (LM358, LM324, TL072, NE5532 и др.)
  const isComparator = /^(lm393|lm339|lm311)/.test(id);
  const isOpAmp =
    isComparator ||
    /^(lm358|lm324|tl072|tl082|ne5532|lm833|ne5534|lm4562|lm386|tda2030|tda2050|tda2822)/.test(id);

  if (isOpAmp) {
    const plusInputs = findAllPins(pins, (p) => /(\+|IN\+|NON|PLUS)/.test(p.upper));
    const minusInputs = findAllPins(pins, (p) => /(-|IN-|INV|MINUS)/.test(p.upper));
    const outPins = findAllPins(pins, (p) => /^(OUT|VO|OP)/.test(p.upper));

    const count = Math.min(plusInputs.length, minusInputs.length, outPins.length);
    for (let i = 0; i < count; i++) {
      const vp = plusInputs[i].v;
      const vm = minusInputs[i].v;
      const diff = vp - vm;

      let vOut: number;
      if (isComparator) {
        // Открытый коллектор / компаратор: высокий уровень при V+ > V-, низкий при V+ < V-
        vOut = diff > 0.02 ? Math.max(0, effectiveVcc - 0.2) : gndV;
      } else {
        // Усилитель с ограничением по шинам питания и плавным переходом в линейной зоне
        const gain = 20;
        const raw = effectiveVcc / 2 + diff * gain;
        vOut = Math.max(gndV + 0.1, Math.min(effectiveVcc - 0.4, raw));
      }

      drivePinVoltage(ctx, outPins[i], vOut);
      addedCurrentA += 0.003;
    }
    return { addedCurrentA: ctx.pass === 0 ? addedCurrentA : 0 };
  }

  // 4. Логические элементы (74HC00, 74HC02, 74HC04, 74HC08, 74HC14, 74HC32, 74HC86, CD4001 и т.д.)
  const gateMatch = id.match(/^(?:74hc|74ls|cd40)(00|02|04|08|14|32|86|01)$/);
  if (gateMatch) {
    const code = gateMatch[1];
    const gateType =
      code === '00'
        ? 'nand'
        : code === '02' || code === '01'
          ? 'nor'
          : code === '04'
            ? 'not'
            : code === '08'
              ? 'and'
              : code === '14'
                ? 'schmitt_inv'
                : code === '32'
                  ? 'or'
                  : 'xor';

    const outPins = findAllPins(pins, (p) => /^(Y|Q|OUT)/.test(p.upper));
    const inPins = findAllPins(
      pins,
      (p) => !isPowerPin(p.upper) && !isGroundPin(p.upper) && !/^(Y|Q|OUT)/.test(p.upper)
    );

    if (outPins.length > 0 && inPins.length > 0) {
      const inputsPerGate = Math.max(1, Math.floor(inPins.length / outPins.length));
      for (let g = 0; g < outPins.length; g++) {
        const slice = inPins.slice(g * inputsPerGate, (g + 1) * inputsPerGate).map((p) => p.v);
        const bit = evalLogicGate(gateType, slice, highTh);
        drivePinVoltage(ctx, outPins[g], bit ? effectiveVcc : gndV);
        addedCurrentA += bit ? 0.002 : 0.0005;
      }
    }
    return { addedCurrentA: ctx.pass === 0 ? addedCurrentA : 0 };
  }

  // 5. Драйверы ключей / моторов (ULN2003, ULN2803, L293D, L298N)
  if (/^(uln2003|uln2803|l293d|l298n)/.test(id)) {
    const inPins = findAllPins(pins, (p) => /^(IN|I|A)/.test(p.upper) && !isPowerPin(p.upper));
    const outPins = findAllPins(pins, (p) => /^(OUT|O|Y)/.test(p.upper));
    const pairCount = Math.min(inPins.length, outPins.length);
    for (let i = 0; i < pairCount; i++) {
      if (inPins[i].v >= highTh) {
        drivePinVoltage(ctx, outPins[i], Math.max(0, effectiveVcc - 0.8));
        addedCurrentA += 0.025;
      }
    }
    return { addedCurrentA: ctx.pass === 0 ? addedCurrentA : 0 };
  }

  // 6. Оптопары (PC817, 4N35)
  if (/^(pc817|4n35)/.test(id)) {
    const anode = findPin(pins, (p) => /^(A|ANODE|LED\+|1)$/.test(p.upper));
    const collector = findPin(pins, (p) => /^(C|COL|COLLECTOR)$/.test(p.upper));
    const emitter = findPin(pins, (p) => /^(E|EM|EMITTER)$/.test(p.upper));
    if (anode && anode.v >= 1.2 && collector && emitter) {
      const cV = collector.v;
      if (cV > 0.2) {
        drivePinVoltage(ctx, emitter, Math.max(0, cV - 0.25));
        addedCurrentA += 0.01;
      }
    }
    return { addedCurrentA: ctx.pass === 0 ? addedCurrentA : 0 };
  }

  // 7. Универсальный фолбэк по именам выводов для остальных чипов/модулей
  const enablePin = findPin(pins, (p) => /^(EN|CE|CS|SS|OE|ENABLE)$/.test(p.upper));
  const enabled = enablePin ? enablePin.v >= highTh * 0.8 : true;

  if (enabled) {
    for (const p of pins) {
      if (isPowerPin(p.upper) || isGroundPin(p.upper)) continue;
      if (/^(OUT|Q|Y|TX|SDA|SCL|MISO|DO|DATA_OUT)$/.test(p.upper)) {
        // Если выход ещё не задан внешним источником, держим логический высокий или активный уровень
        if (p.v < 0.05) {
          drivePinVoltage(ctx, p, Math.min(effectiveVcc, 3.3));
        }
      }
    }
  }

  return { addedCurrentA: ctx.pass === 0 ? addedCurrentA : 0 };
}