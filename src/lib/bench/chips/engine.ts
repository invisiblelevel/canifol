import { getChipLayout } from './registry.js';
import {
  getChipProfile,
  getLogicGateType,
  isGroundPinName,
  isPowerPinName
} from './profiles.js';
import type { BenchLogEntry, ChipConfig, LogMessageKey, PsuState } from '../types.js';

export interface ChipEngineContext {
  partUid: string;
  chipId: string;
  config: ChipConfig;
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
  setNetVoltage: (key: string, voltage: number) => void;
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

function findPin(pins: PinInfo[], predicate: (p: PinInfo) => boolean): PinInfo | undefined {
  return pins.find(predicate);
}

function findAllPins(pins: PinInfo[], predicate: (p: PinInfo) => boolean): PinInfo[] {
  return pins.filter(predicate);
}

/**
 * Важно: напряжение выставляется не только на конкретный пин, но и на всю
 * электрическую цепь (все пины/узлы, соединённые проводами). Иначе вольтметр
 * и соседние детали видели 0 В на второй стороне провода.
 */
function drivePin(ctx: ChipEngineContext, pin: PinInfo | undefined, targetV: number): boolean {
  if (!pin) return false;
  const root = ctx.rootOf(pin.key);
  if (ctx.vSourceNets.has(root) || ctx.gndSourceNets.has(root)) return false;
  const clamped = Number(Math.max(-60, Math.min(60, targetV)).toFixed(2));
  ctx.setNetVoltage(pin.key, clamped);
  pin.v = clamped;
  return true;
}

function inferRegulatorOutputV(chipId: string, vccV: number): number {
  const profile = getChipProfile(chipId);
  if (profile.fixedVout !== undefined) return profile.fixedVout;
  return Math.max(0, Math.min(vccV - 1.2, 5));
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
      return 0;
  }
}

function numericPrefix(name: string): string | null {
  const m = name.match(/^(\d+)/);
  return m ? m[1] : null;
}

function isGateOutputPin(name: string): boolean {
  return /^(\d+)?Y$/.test(name) || /^OUT\d*$/.test(name);
}

function isGateInputPin(name: string): boolean {
  return /^(\d+)?[A-D]$/.test(name);
}

function driveLogicGates(ctx: ChipEngineContext, pins: PinInfo[], vcc: number, gnd: number): number {
  const gateType = getLogicGateType(ctx.chipId);
  if (!gateType) return 0;

  const outputs = findAllPins(pins, (p) => isGateOutputPin(p.upper) && !isPowerPinName(p.upper));
  const inputs = findAllPins(pins, (p) => isGateInputPin(p.upper) && !isPowerPinName(p.upper));
  if (outputs.length === 0 || inputs.length === 0) return 0;

  const usedInputs = new Set<string>();
  let current = 0;
  const highTh = Math.max(0.8, (vcc - gnd) * 0.5);

  for (let index = 0; index < outputs.length; index++) {
    const out = outputs[index];
    const prefix = numericPrefix(out.upper);
    let group: PinInfo[];
    if (prefix) {
      group = inputs.filter((p) => numericPrefix(p.upper) === prefix && !usedInputs.has(p.id));
    } else {
      const perGate = Math.max(1, Math.floor(inputs.length / outputs.length));
      group = inputs.filter((p) => !usedInputs.has(p.id)).slice(0, perGate);
    }
    if (group.length === 0) continue;
    for (const p of group) usedInputs.add(p.id);

    const bit = evalLogicGate(gateType, group.map((p) => p.v), highTh);
    drivePin(ctx, out, bit ? Math.max(gnd, vcc - 0.25) : gnd);
    current += bit ? 0.0015 : 0.0004;
  }
  return current;
}

function pwmAverage(vcc: number, gnd: number, dutyPercent: number): number {
  const duty = Math.max(0, Math.min(100, dutyPercent)) / 100;
  return gnd + (vcc - gnd) * duty;
}

export function stepChipBehavior(ctx: ChipEngineContext): ChipEngineResult {
  const layout = getChipLayout(ctx.chipId);
  if (!layout) return { addedCurrentA: 0 };

  const pins: PinInfo[] = layout.pins.map((p) => {
    const key = `pin:${ctx.partUid}:${p.id}`;
    return {
      id: p.id,
      key,
      name: p.name,
      upper: normPin(p.name),
      v: ctx.nodeVoltages.get(key) ?? 0
    };
  });

  const profile = getChipProfile(ctx.chipId);
  const powerPins = pins.filter(
    (p) =>
      isPowerPinName(p.upper) ||
      (profile.kind === 'regulator' && /^(IN|VIN|VI)$/.test(p.upper)) ||
      (profile.kind === 'driver' && /^COM$/.test(p.upper))
  );
  const groundPins = pins.filter(
    (p) =>
      (isGroundPinName(p.upper) ||
        (profile.kind === 'regulator' && /^(ADJ|GND\/ADJ|GNDADJ)$/.test(p.upper))) &&
      !(profile.kind === 'driver' && /^COM$/.test(p.upper))
  );

  // Оптопара не имеет VCC/GND: она управляется током светодиода.
  if (profile.kind === 'optocoupler') {
    const anode = findPin(pins, (p) => /^(A|ANODE|1)$/.test(p.upper));
    const collector = findPin(pins, (p) => /^(C|COL|COLLECTOR|4|5)$/.test(p.upper));
    const emitter = findPin(pins, (p) => /^(E|EM|EMITTER|3|4)$/.test(p.upper));
    if (anode && collector && emitter && anode.v >= 1.1 && collector.v > 0.2) {
      ctx.activePartUids.add(ctx.partUid);
      drivePin(ctx, emitter, Math.max(0, collector.v - 0.25));
      return { addedCurrentA: ctx.pass === 0 ? 0.01 : 0 };
    }
    return { addedCurrentA: 0 };
  }

  // Без явных выводов питания и земли поведение микросхемы не определено.
  if (powerPins.length === 0 || groundPins.length === 0) {
    return { addedCurrentA: 0 };
  }

  const poweredSupply = powerPins.find(
    (p) => ctx.vSourceNets.has(ctx.rootOf(p.key)) || p.v > 1.2
  );
  let groundedPin = groundPins.find((p) => ctx.gndSourceNets.has(ctx.rootOf(p.key)));
  if (!groundedPin && profile.kind === 'regulator') {
    // У LM317/LM337 отдельного GND нет: регулировочный вывод считаем опорой.
    groundedPin = groundPins.find((p) => /ADJ/.test(p.upper));
  }
  if (!poweredSupply || !groundedPin) {
    return { addedCurrentA: 0 };
  }

  const vcc = poweredSupply.v;
  const gnd = groundedPin.v;
  const supplyDelta = vcc - gnd;
  if (supplyDelta < 1.2) {
    return { addedCurrentA: 0 };
  }

  ctx.activePartUids.add(ctx.partUid);
  const effectiveVcc = vcc;
  const highTh = Math.max(0.8, supplyDelta * 0.5);
  const config = ctx.config ?? {};
  let current = 0.0015;

  // 1. Линейные и импульсные стабилизаторы.
  if (profile.kind === 'regulator') {
    const inputPin = findPin(pins, (p) => /^(VIN|IN|VI)$/.test(p.upper));
    const outPin = findPin(pins, (p) => /^(VOUT|OUT|VO|SW|LX)$/.test(p.upper));
    const target = config.vout ?? inferRegulatorOutputV(ctx.chipId, effectiveVcc);
    const isNegative = /^(lm79|lm337)/.test(ctx.chipId.toLowerCase());
    const dropout = 1.2;

    if (outPin) {
      if (isNegative) {
        drivePin(ctx, outPin, -Math.min(Math.abs(target), Math.max(0, Math.abs(vcc) - dropout)));
      } else {
        const inputV = inputPin ? inputPin.v : effectiveVcc;
        if (inputV > 1.5) {
          drivePin(ctx, outPin, Math.max(0, Math.min(target, inputV - dropout)));
        } else {
          drivePin(ctx, outPin, 0);
        }
      }
      current += 0.008;
    }
    return { addedCurrentA: ctx.pass === 0 ? current : 0 };
  }

  // 2. Таймер 555: астабильный/моностабильный/бистабильный режим.
  if (profile.kind === 'timer555') {
    const outPin = findPin(pins, (p) => /^(OUT|Q|3)$/.test(p.upper));
    const resetPin = findPin(pins, (p) => /^(RST|RESET|4)$/.test(p.upper));
    const trigPin = findPin(pins, (p) => /^(TRIG|TR|2)$/.test(p.upper));
    const thresPin = findPin(pins, (p) => /^(THRES|THR|6)$/.test(p.upper));
    const mode = config.mode ?? 'astable';
    // Неподключённый RESET нельзя считать активным: у 555 он должен быть
    // подтянут к VCC, иначе таймер постоянно сброшен.
    const resetActive =
      Boolean(resetPin) &&
      resetPin!.v < supplyDelta * 0.25 &&
      ctx.gndSourceNets.has(ctx.rootOf(resetPin!.key));

    let target = gnd;
    if (!resetActive && outPin) {
      if (mode === 'off') {
        target = gnd;
      } else if (mode === 'monostable') {
        target = trigPin && trigPin.v < supplyDelta * 0.35 ? effectiveVcc : gnd;
      } else if (mode === 'bistable') {
        const wasHigh = outPin.v >= highTh;
        if (trigPin && trigPin.v < supplyDelta * 0.35) target = effectiveVcc;
        else if (thresPin && thresPin.v > supplyDelta * 0.65) target = gnd;
        else target = wasHigh ? effectiveVcc : gnd;
      } else {
        target = pwmAverage(effectiveVcc - 0.3, gnd, config.duty ?? 50);
      }
      drivePin(ctx, outPin, target);
      current += target > highTh ? 0.012 : 0.005;
    }
    return { addedCurrentA: ctx.pass === 0 ? current : 0 };
  }

  // 3. ШИМ-контроллеры (TL494, SG3525, UC384x и т.п.).
  if (profile.kind === 'pwm') {
    const duty = config.duty ?? 50;
    const mode = config.mode ?? 'pwm';
    const outPins = findAllPins(
      pins,
      (p) =>
        !isPowerPinName(p.upper) &&
        !isGroundPinName(p.upper) &&
        (/^(OUT[AB12]?|PWM\d*|GATE\d*|C[12])$/.test(p.upper))
    );
    let driven = 0;
    if (mode !== 'off') {
      for (const out of outPins) {
        drivePin(ctx, out, pwmAverage(effectiveVcc, gnd, duty));
        driven++;
      }
    }
    current += 0.008 + driven * 0.003;
    return { addedCurrentA: ctx.pass === 0 ? current : 0 };
  }

  // 4. Микроконтроллер: один настраиваемый вывод (GPIO/ШИМ).
  if (profile.kind === 'mcu') {
    const pinId = config.pinId;
    const selected = pinId ? pins.find((p) => p.id === pinId) : undefined;
    if (selected && !isPowerPinName(selected.upper) && !isGroundPinName(selected.upper)) {
      const mode = config.pinMode ?? 'input';
      if (mode === 'high') drivePin(ctx, selected, Math.max(gnd, effectiveVcc - 0.2));
      else if (mode === 'low') drivePin(ctx, selected, gnd);
      else if (mode === 'pwm') {
        drivePin(ctx, selected, pwmAverage(effectiveVcc - 0.2, gnd, config.duty ?? 50));
      }
      current += 0.004;
    }
    return { addedCurrentA: ctx.pass === 0 ? current : 0 };
  }

  // 5. Логические элементы.
  if (profile.kind === 'logic' && getLogicGateType(ctx.chipId)) {
    current += driveLogicGates(ctx, pins, effectiveVcc, gnd);
    return { addedCurrentA: ctx.pass === 0 ? current : 0 };
  }

  // 6. Драйверы ключей / моторов (ULN2003, ULN2803, L293D, L298N).
  if (profile.kind === 'driver') {
    let driven = 0;
    const inputs = findAllPins(pins, (p) => /^(\d+)?[AB]$/.test(p.upper));
    const outputs = findAllPins(pins, (p) => /^(\d+)?[CY]$/.test(p.upper));
    for (let i = 0; i < Math.min(inputs.length, outputs.length); i++) {
      const input = inputs[i];
      const out = outputs[i];
      if (input.v >= highTh) {
        drivePin(ctx, out, Math.max(gnd, effectiveVcc - 0.8));
        driven++;
      } else {
        drivePin(ctx, out, gnd);
      }
    }
    current += driven * 0.02;
    return { addedCurrentA: ctx.pass === 0 ? current : 0 };
  }

  // 7. Операционные усилители и компараторы.
  if (profile.kind === 'opamp') {
    const isComparator = /^(lm393|lm339|lm311)/.test(ctx.chipId.toLowerCase());
    const plusInputs = findAllPins(pins, (p) => /IN\+$/.test(p.upper));
    const minusInputs = findAllPins(pins, (p) => /IN-$/.test(p.upper));
    const outPins = findAllPins(pins, (p) => /OUT\d*$/.test(p.upper));
    const count = Math.min(plusInputs.length, minusInputs.length, outPins.length);
    for (let i = 0; i < count; i++) {
      const diff = plusInputs[i].v - minusInputs[i].v;
      let vOut: number;
      if (isComparator) {
        vOut = diff > 0.01 ? Math.max(gnd, effectiveVcc - 0.2) : gnd;
      } else {
        vOut = Math.max(gnd + 0.1, Math.min(effectiveVcc - 0.4, effectiveVcc / 2 + diff * 200));
      }
      drivePin(ctx, outPins[i], vOut);
      current += 0.003;
    }
    return { addedCurrentA: ctx.pass === 0 ? current : 0 };
  }

  // 8. Остальные микросхемы: если пользователь выбрал вывод, можно задать
  // высокий/низкий уровень или ШИМ — это делает «неизвестные» чипы полезными.
  const manualPin = config.pinId ? pins.find((p) => p.id === config.pinId) : undefined;
  if (manualPin && !isPowerPinName(manualPin.upper) && !isGroundPinName(manualPin.upper)) {
    const mode = config.pinMode ?? 'input';
    if (mode === 'high') drivePin(ctx, manualPin, Math.max(gnd, effectiveVcc - 0.2));
    else if (mode === 'low') drivePin(ctx, manualPin, gnd);
    else if (mode === 'pwm') {
      drivePin(ctx, manualPin, pwmAverage(effectiveVcc - 0.2, gnd, config.duty ?? 50));
    }
    current += 0.002;
  }
  return { addedCurrentA: ctx.pass === 0 ? current : 0 };
}
