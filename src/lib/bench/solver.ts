import { BENCH_CATALOG } from './catalog.js';
import { stepChipBehavior } from './chips/engine.js';
import { getChipLayout } from './chips/registry.js';
import type {
  BenchCircuit,
  BenchLogEntry,
  DmmMode,
  LogMessageKey,
  PlacedPart,
  PsuTelemetry,
  PartStateUpdate,
  Wire
} from './types.js';

export interface SimulationResult {
  psu: PsuTelemetry;
  nodeVoltages: Map<string, number>;
  activePartUids: Set<string>;
  faultPartUids: Set<string>;
  poweredKeys: Set<string>;
  stateUpdates: PartStateUpdate[];
  events: Array<{
    level: BenchLogEntry['level'];
    key: LogMessageKey;
    params?: Record<string, string | number>;
  }>;
}

const STANDARD_BUS_KEYS = [
  'vbus:0:0',
  'gnd:0:0',
  'bus:v_top:0',
  'bus:gnd_top:0',
  'bus:v_bot:0',
  'bus:gnd_bot:0'
];

function isVBusKey(key: string): boolean {
  return key.startsWith('vbus:') || key.startsWith('bus:v_');
}

function isGndBusKey(key: string): boolean {
  return key.startsWith('gnd:') || key.startsWith('bus:gnd_');
}

function buildUnionFind(keys: Iterable<string>, wires: Wire[]): Map<string, string> {
  const parent = new Map<string, string>();
  const ensure = (k: string) => {
    if (!parent.has(k)) parent.set(k, k);
  };
  const find = (k: string): string => {
    ensure(k);
    let cur = k;
    while (parent.get(cur) !== cur) {
      const next = parent.get(cur)!;
      parent.set(cur, parent.get(next) ?? next);
      cur = next;
    }
    return cur;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  for (const k of keys) ensure(k);
  for (const w of wires) union(w.fromKey, w.toKey);

  return parent;
}

export function simulateCircuit(circuit: BenchCircuit): SimulationResult {
  const events: SimulationResult['events'] = [];
  const activePartUids = new Set<string>();
  const faultPartUids = new Set<string>();
  const poweredKeys = new Set<string>();
  const nodeVoltages = new Map<string, number>();
  const stateUpdates: PartStateUpdate[] = [];

  if (!circuit.psu.enabled) {
    return {
      psu: {
        ...circuit.psu,
        measuredVoltageV: 0,
        measuredCurrentA: 0,
        mode: 'off',
        shortCircuit: false,
        overCurrent: false,
        hasReturnPath: false
      },
      nodeVoltages,
      activePartUids,
      faultPartUids,
      poweredKeys,
      stateUpdates,
      events
    };
  }

  const allKeys = new Set<string>(STANDARD_BUS_KEYS);
  for (const w of circuit.wires) {
    allKeys.add(w.fromKey);
    allKeys.add(w.toKey);
  }
  for (const part of circuit.parts) {
    if (part.kind === 'chip') {
      if (!part.chipId) continue;
      const layout = getChipLayout(part.chipId);
      if (!layout) continue;
      for (const pin of layout.pins) {
        allKeys.add(`pin:${part.uid}:${pin.id}`);
      }
      continue;
    }
    const spec = BENCH_CATALOG[part.kind];
    for (const pin of spec.pins) {
      allKeys.add(`pin:${part.uid}:${pin.id}`);
    }
  }

  const parent = buildUnionFind(allKeys, circuit.wires);
  const rootOf = (key: string): string => {
    if (!parent.has(key)) parent.set(key, key);
    let cur = key;
    while (parent.get(cur) !== cur) {
      cur = parent.get(cur)!;
    }
    return cur;
  };

  const netMembers = new Map<string, string[]>();
  for (const key of allKeys) {
    const r = rootOf(key);
    const list = netMembers.get(r);
    if (list) list.push(key);
    else netMembers.set(r, [key]);
  }

  // Выставляем напряжение на всей цепи, а не на один пин. Иначе вольтметр,
  // соседние детали и подсветка провода на другой стороне провода видели 0.
  const setNetVoltage = (key: string, voltage: number) => {
    const root = rootOf(key);
    const members = netMembers.get(root) ?? [key];
    for (const member of members) {
      nodeVoltages.set(member, voltage);
      if (Math.abs(voltage) > 0.05) poweredKeys.add(member);
      else poweredKeys.delete(member);
    }
  };

  const vSourceNets = new Set<string>();
  const gndSourceNets = new Set<string>();

  for (const [netRoot, members] of netMembers.entries()) {
    if (members.some(isVBusKey)) vSourceNets.add(netRoot);
    if (members.some(isGndBusKey)) gndSourceNets.add(netRoot);
  }

  let shortCircuit = false;
  for (const vNet of vSourceNets) {
    if (gndSourceNets.has(vNet)) {
      shortCircuit = true;
      break;
    }
  }

  if (shortCircuit) {
    events.push({ level: 'error', key: 'shortCircuit' });
    for (const key of allKeys) {
      poweredKeys.add(key);
      nodeVoltages.set(key, circuit.psu.voltageV);
    }
    return {
      psu: {
        ...circuit.psu,
        measuredVoltageV: 0,
        measuredCurrentA: Number(circuit.psu.currentLimitA.toFixed(3)),
        mode: 'cc',
        shortCircuit: true,
        overCurrent: true,
        hasReturnPath: true
      },
      nodeVoltages,
      activePartUids,
      faultPartUids,
      poweredKeys,
      stateUpdates,
      events
    };
  }

  for (const [netRoot, members] of netMembers.entries()) {
    const v = gndSourceNets.has(netRoot)
      ? 0
      : vSourceNets.has(netRoot)
        ? circuit.psu.voltageV
        : 0;
    for (const m of members) {
      nodeVoltages.set(m, v);
      if (v > 0.05) poweredKeys.add(m);
    }
  }

  let totalCurrentA = 0;

  for (let pass = 0; pass < 10; pass++) {
    for (const part of circuit.parts) {
      if (part.kind === 'chip') {
        if (!part.chipId) continue;
        const chipRes = stepChipBehavior({
          partUid: part.uid,
          chipId: part.chipId,
          config: part.chipConfig ?? {},
          psu: circuit.psu,
          pass,
          nodeVoltages,
          poweredKeys,
          activePartUids,
          faultPartUids,
          events,
          vSourceNets,
          gndSourceNets,
          rootOf,
          setNetVoltage
        });
        if (pass === 0) totalCurrentA += chipRes.addedCurrentA;
        continue;
      }

      const spec = BENCH_CATALOG[part.kind];
      const pKey = (pinId: string) => `pin:${part.uid}:${pinId}`;

      if (part.kind === 'resistor') {
        const k1 = pKey('1');
        const k2 = pKey('2');
        const v1 = nodeVoltages.get(k1) ?? 0;
        const v2 = nodeVoltages.get(k2) ?? 0;
        const ohms = Math.max(0.5, part.params.ohms ?? 330);
        const currentA = Math.abs(v1 - v2) / ohms;

        if (currentA > 0.0002) activePartUids.add(part.uid);
        if (currentA > spec.maxCurrentA) {
          faultPartUids.add(part.uid);
          if (pass === 0) {
            events.push({
              level: 'warn',
              key: 'partOverload',
              params: {
                uid: part.uid,
                actual: currentA.toFixed(3),
                max: spec.maxCurrentA
              }
            });
          }
        }

        const r1 = rootOf(k1);
        const r2 = rootOf(k2);
        if (!vSourceNets.has(r1) && !gndSourceNets.has(r1) && v2 > 0.05) {
          setNetVoltage(k1, v2);
        }
        if (!vSourceNets.has(r2) && !gndSourceNets.has(r2) && v1 > 0.05) {
          setNetVoltage(k2, v1);
        }

        if (pass === 0) totalCurrentA += currentA;
      }

      if (part.kind === 'led') {
        const ka = pKey('A');
        const kk = pKey('K');
        const va = nodeVoltages.get(ka) ?? 0;
        const vk = nodeVoltages.get(kk) ?? 0;
        const vf = part.params.vf ?? 2.0;

        if (va - vk >= vf) {
          const anodeRoot = rootOf(ka);
          const cathodeRoot = rootOf(kk);
          const directRail =
            (vSourceNets.has(anodeRoot) || gndSourceNets.has(anodeRoot)) &&
            (vSourceNets.has(cathodeRoot) || gndSourceNets.has(cathodeRoot));
          // Если светодиод воткнут напрямую между шинами — ток почти не ограничен.
          // Если в цепи есть резистор, оцениваем его типичным номиналом 330 Ом,
          // иначе любой LED с резистором ложно уходил бы в перегрузку.
          const seriesR = directRail ? 22 : 330;
          const estCurrentA = Math.max(0, (va - vk - vf) / seriesR);
          if (estCurrentA > 0.0002) activePartUids.add(part.uid);

          const rk = rootOf(kk);
          if (!vSourceNets.has(rk) && !gndSourceNets.has(rk)) {
            const outV = Number(Math.max(0, va - vf).toFixed(2));
            setNetVoltage(kk, outV);
          }
          if (estCurrentA > spec.maxCurrentA) {
            faultPartUids.add(part.uid);
            if (pass === 0) {
              events.push({
                level: 'warn',
                key: 'partOverload',
                params: {
                  uid: part.uid,
                  actual: estCurrentA.toFixed(3),
                  max: spec.maxCurrentA
                }
              });
            }
          }
          if (pass === 0) totalCurrentA += Math.min(estCurrentA, 0.05);
        }
      }

      if (part.kind === 'capacitor') {
        const kp = pKey('plus');
        const km = pKey('minus');
        const vp = nodeVoltages.get(kp) ?? 0;
        const vm = nodeVoltages.get(km) ?? 0;
        if (Math.abs(vp - vm) > 0.05) {
          activePartUids.add(part.uid);
        }
        if (vm > vp + 0.25) {
          faultPartUids.add(part.uid);
        }
      }

      if (part.kind === 'diode') {
        const ka = pKey('A');
        const kk = pKey('K');
        const va = nodeVoltages.get(ka) ?? 0;
        const vk = nodeVoltages.get(kk) ?? 0;
        const vf = part.params.vf ?? 0.7;
        if (va - vk >= vf) {
          activePartUids.add(part.uid);
          const rk = rootOf(kk);
          if (!vSourceNets.has(rk) && !gndSourceNets.has(rk)) {
            const outV = Number(Math.max(0, va - vf).toFixed(2));
            setNetVoltage(kk, outV);
          }
          if (pass === 0) totalCurrentA += 0.01;
        }
      }

      if (part.kind === 'zener') {
        const ka = pKey('A');
        const kk = pKey('K');
        const va = nodeVoltages.get(ka) ?? 0;
        const vk = nodeVoltages.get(kk) ?? 0;
        const vz = part.params.vz ?? 5.1;
        if (vk - va >= vz) {
          activePartUids.add(part.uid);
          const rk = rootOf(kk);
          if (!vSourceNets.has(rk) && !gndSourceNets.has(rk)) {
            const outV = Number((va + vz).toFixed(2));
            setNetVoltage(kk, outV);
          }
          if (pass === 0) totalCurrentA += 0.015;
        }
      }

      if (part.kind === 'npn') {
        const kb = pKey('B');
        const kc = pKey('C');
        const ke = pKey('E');
        const vb = nodeVoltages.get(kb) ?? 0;
        const vc = nodeVoltages.get(kc) ?? 0;
        const ve = nodeVoltages.get(ke) ?? 0;
        const vbe = part.params.vbe ?? 0.65;
        const hfe = Math.max(1, part.params.hfe ?? 150);
        const vceSat = Math.max(0.02, part.params.vceSat ?? 0.2);

        if (vb - ve >= vbe) {
          activePartUids.add(part.uid);
          const vDrive = vb - ve - vbe;
          const ibEst = Math.max(0.00005, vDrive / 1000);
          const icEst = ibEst * hfe;

          if (icEst > spec.maxCurrentA) {
            faultPartUids.add(part.uid);
            if (pass === 0) {
              events.push({
                level: 'warn',
                key: 'partOverload',
                params: {
                  uid: part.uid,
                  actual: icEst.toFixed(3),
                  max: spec.maxCurrentA
                }
              });
            }
          }

          if (pass === 0) {
            totalCurrentA += Math.min(icEst + ibEst, circuit.psu.currentLimitA * 2);
          }

          const re = rootOf(ke);
          if (!vSourceNets.has(re) && !gndSourceNets.has(re) && vc > ve) {
            const outV = Number(Math.max(ve, vc - vceSat).toFixed(2));
            setNetVoltage(ke, outV);
          }
        }
      }

      if (part.kind === 'pnp') {
        const kb = pKey('B');
        const kc = pKey('C');
        const ke = pKey('E');
        const vb = nodeVoltages.get(kb) ?? 0;
        const vc = nodeVoltages.get(kc) ?? 0;
        const ve = nodeVoltages.get(ke) ?? 0;
        const vbe = part.params.vbe ?? 0.65;
        const hfe = Math.max(1, part.params.hfe ?? 150);
        const vceSat = Math.max(0.02, part.params.vceSat ?? 0.2);

        if (ve - vb >= vbe) {
          activePartUids.add(part.uid);
          const vDrive = ve - vb - vbe;
          const ibEst = Math.max(0.00005, vDrive / 1000);
          const icEst = ibEst * hfe;

          if (icEst > spec.maxCurrentA) {
            faultPartUids.add(part.uid);
            if (pass === 0) {
              events.push({
                level: 'warn',
                key: 'partOverload',
                params: {
                  uid: part.uid,
                  actual: icEst.toFixed(3),
                  max: spec.maxCurrentA
                }
              });
            }
          }

          if (pass === 0) {
            totalCurrentA += Math.min(icEst + ibEst, circuit.psu.currentLimitA * 2);
          }

          const rc = rootOf(kc);
          if (!vSourceNets.has(rc) && !gndSourceNets.has(rc) && ve > 0.05) {
            const outV = Number(Math.max(vc, ve - vceSat).toFixed(2));
            setNetVoltage(kc, outV);
          }
        }
      }

      if (part.kind === 'mosfet_n') {
        const kg = pKey('G');
        const kd = pKey('D');
        const ks = pKey('S');
        const vg = nodeVoltages.get(kg) ?? 0;
        const vd = nodeVoltages.get(kd) ?? 0;
        const vs = nodeVoltages.get(ks) ?? 0;
        const vth = part.params.vth ?? 2.5;
        const rdsOn = Math.max(0.01, part.params.rdsOn ?? 0.15);

        if (vg - vs >= vth) {
          activePartUids.add(part.uid);
          const dv = Math.abs(vd - vs);
          const idsEst = dv / rdsOn;
          const vDrop = Math.min(dv, idsEst * rdsOn);

          if (idsEst > spec.maxCurrentA) {
            faultPartUids.add(part.uid);
            if (pass === 0) {
              events.push({
                level: 'warn',
                key: 'partOverload',
                params: {
                  uid: part.uid,
                  actual: idsEst.toFixed(3),
                  max: spec.maxCurrentA
                }
              });
            }
          }

          if (pass === 0) {
            totalCurrentA += Math.min(idsEst, circuit.psu.currentLimitA * 2);
          }

          const rs = rootOf(ks);
          if (!vSourceNets.has(rs) && !gndSourceNets.has(rs)) {
            const outV = Number(Math.max(0, vd - vDrop).toFixed(2));
            setNetVoltage(ks, outV);
          }
        }
      }

      if (part.kind === 'mosfet_p') {
        const kg = pKey('G');
        const kd = pKey('D');
        const ks = pKey('S');
        const vg = nodeVoltages.get(kg) ?? 0;
        const vd = nodeVoltages.get(kd) ?? 0;
        const vs = nodeVoltages.get(ks) ?? 0;
        const vth = part.params.vth ?? 2.5;
        const rdsOn = Math.max(0.01, part.params.rdsOn ?? 0.15);

        if (vs - vg >= vth) {
          activePartUids.add(part.uid);
          const dv = Math.abs(vs - vd);
          const idsEst = dv / rdsOn;
          const vDrop = Math.min(dv, idsEst * rdsOn);

          if (idsEst > spec.maxCurrentA) {
            faultPartUids.add(part.uid);
            if (pass === 0) {
              events.push({
                level: 'warn',
                key: 'partOverload',
                params: {
                  uid: part.uid,
                  actual: idsEst.toFixed(3),
                  max: spec.maxCurrentA
                }
              });
            }
          }

          if (pass === 0) {
            totalCurrentA += Math.min(idsEst, circuit.psu.currentLimitA * 2);
          }

          const rd = rootOf(kd);
          if (!vSourceNets.has(rd) && !gndSourceNets.has(rd) && vs > 0.05) {
            const outV = Number(Math.max(0, vs - vDrop).toFixed(2));
            setNetVoltage(kd, outV);
          }
        }
      }

      if (part.kind === 'inductor') {
        const k1 = pKey('1');
        const k2 = pKey('2');
        const v1 = nodeVoltages.get(k1) ?? 0;
        const v2 = nodeVoltages.get(k2) ?? 0;
        const dcr = 0.05;
        const currentA = Math.abs(v1 - v2) / dcr;
        if (currentA > 0.0002) activePartUids.add(part.uid);
        if (currentA > spec.maxCurrentA) {
          faultPartUids.add(part.uid);
          if (pass === 0) {
            events.push({
              level: 'warn',
              key: 'partOverload',
              params: { uid: part.uid, actual: currentA.toFixed(3), max: spec.maxCurrentA }
            });
          }
        }
        if (pass === 0) totalCurrentA += Math.min(currentA, circuit.psu.currentLimitA * 2);
        if (v1 > 0.05 && !vSourceNets.has(rootOf(k2)) && !gndSourceNets.has(rootOf(k2))) {
          setNetVoltage(k2, v1);
        } else if (v2 > 0.05 && !vSourceNets.has(rootOf(k1)) && !gndSourceNets.has(rootOf(k1))) {
          setNetVoltage(k1, v2);
        }
      }

      if (part.kind === 'fuse') {
        if (part.state?.blown) {
          // Перегоревший предохранитель разрывает цепь.
        } else {
          const k1 = pKey('1');
          const k2 = pKey('2');
          const v1 = nodeVoltages.get(k1) ?? 0;
          const v2 = nodeVoltages.get(k2) ?? 0;
          const r1 = rootOf(k1);
          const r2 = rootOf(k2);
          const acrossRails =
            (vSourceNets.has(r1) && gndSourceNets.has(r2)) ||
            (gndSourceNets.has(r1) && vSourceNets.has(r2));
          if (acrossRails) {
            // Прямое КЗ через предохранитель: он должен сгореть.
            if (pass === 0) totalCurrentA += circuit.psu.currentLimitA * 2;
            activePartUids.add(part.uid);
          } else {
            const currentA = Math.abs(v1 - v2) / 0.01;
            if (currentA > 0.0002) activePartUids.add(part.uid);
            if (pass === 0) totalCurrentA += Math.min(currentA, circuit.psu.currentLimitA * 2);
            if (v1 > 0.05 && !vSourceNets.has(r2) && !gndSourceNets.has(r2)) setNetVoltage(k2, v1);
            else if (v2 > 0.05 && !vSourceNets.has(r1) && !gndSourceNets.has(r1)) setNetVoltage(k1, v2);
          }
        }
      }

      if (part.kind === 'switch') {
        if (part.state?.closed) {
          const k1 = pKey('1');
          const k2 = pKey('2');
          const v1 = nodeVoltages.get(k1) ?? 0;
          const v2 = nodeVoltages.get(k2) ?? 0;
          const r1 = rootOf(k1);
          const r2 = rootOf(k2);
          activePartUids.add(part.uid);
          if (v1 > 0.05 && !vSourceNets.has(r2) && !gndSourceNets.has(r2)) setNetVoltage(k2, v1);
          else if (v2 > 0.05 && !vSourceNets.has(r1) && !gndSourceNets.has(r1)) setNetVoltage(k1, v2);
        }
      }

      if (part.kind === 'potentiometer') {
        const kA = pKey('A');
        const kW = pKey('W');
        const kB = pKey('B');
        const vA = nodeVoltages.get(kA) ?? 0;
        const vB = nodeVoltages.get(kB) ?? 0;
        const vW = nodeVoltages.get(kW) ?? 0;
        const totalOhms = Math.max(10, part.params.ohms ?? 10000);
        const wiper = Math.max(0, Math.min(100, part.params.wiper ?? 50)) / 100;
        const rAW = Math.max(0.5, totalOhms * wiper);
        const rWB = Math.max(0.5, totalOhms * (1 - wiper));
        const vWTarget = vA + (vB - vA) * wiper;
        if (Math.abs(vA - vB) > 0.05) {
          activePartUids.add(part.uid);
          const rw = rootOf(kW);
          if (!vSourceNets.has(rw) && !gndSourceNets.has(rw)) setNetVoltage(kW, vWTarget);
          const currentA = Math.abs(vA - vW) / rAW + Math.abs(vW - vB) / rWB;
          if (pass === 0) totalCurrentA += Math.min(currentA, circuit.psu.currentLimitA * 2);
        }
      }

      if (part.kind === 'relay') {
        const kA1 = pKey('A1');
        const kA2 = pKey('A2');
        const kCOM = pKey('COM');
        const kNO = pKey('NO');
        const kNC = pKey('NC');
        const coilV = (nodeVoltages.get(kA1) ?? 0) - (nodeVoltages.get(kA2) ?? 0);
        const pullIn = part.params.pullInV ?? 5;
        const coilOhms = Math.max(10, part.params.coilOhms ?? 400);
        if (Math.abs(coilV) >= pullIn) {
          activePartUids.add(part.uid);
          const contact = kNO;
          const vContact = nodeVoltages.get(contact) ?? 0;
          const vCom = nodeVoltages.get(kCOM) ?? 0;
          const rc = rootOf(kCOM);
          const rn = rootOf(contact);
          if (vContact > 0.05 && !vSourceNets.has(rc) && !gndSourceNets.has(rc)) setNetVoltage(kCOM, vContact);
          else if (vCom > 0.05 && !vSourceNets.has(rn) && !gndSourceNets.has(rn)) setNetVoltage(contact, vCom);
          if (pass === 0) totalCurrentA += Math.min(Math.abs(coilV) / coilOhms, circuit.psu.currentLimitA * 2);
        } else {
          const vNC = nodeVoltages.get(kNC) ?? 0;
          const vCom = nodeVoltages.get(kCOM) ?? 0;
          const rc = rootOf(kCOM);
          const rnc = rootOf(kNC);
          if (vNC > 0.05 && !vSourceNets.has(rc) && !gndSourceNets.has(rc)) setNetVoltage(kCOM, vNC);
          else if (vCom > 0.05 && !vSourceNets.has(rnc) && !gndSourceNets.has(rnc)) setNetVoltage(kNC, vCom);
        }
      }

      if (part.kind === 'transformer') {
        const kP1 = pKey('P1');
        const kP2 = pKey('P2');
        const kS1 = pKey('S1');
        const kS2 = pKey('S2');
        const vP1 = nodeVoltages.get(kP1) ?? 0;
        const vP2 = nodeVoltages.get(kP2) ?? 0;
        const vS1 = nodeVoltages.get(kS1) ?? 0;
        const vS2 = nodeVoltages.get(kS2) ?? 0;
        const primaryV = vP1 - vP2;
        const ratio = Math.max(0.01, Math.min(10, part.params.ratio ?? 0.1));
        const secondaryV = primaryV * ratio;
        if (Math.abs(primaryV) > 0.05) {
          activePartUids.add(part.uid);
          const s1Root = rootOf(kS1);
          const s2Root = rootOf(kS2);
          const s2IsRef = gndSourceNets.has(s2Root) || Math.abs(vS2) < 0.05;
          const s1IsRef = gndSourceNets.has(s1Root) || Math.abs(vS1) < 0.05;
          if (s2IsRef && !vSourceNets.has(s1Root) && !gndSourceNets.has(s1Root)) setNetVoltage(kS1, vS2 + secondaryV);
          else if (s1IsRef && !vSourceNets.has(s2Root) && !gndSourceNets.has(s2Root)) setNetVoltage(kS2, vS1 - secondaryV);
          else {
            if (!vSourceNets.has(s1Root) && !gndSourceNets.has(s1Root)) setNetVoltage(kS1, secondaryV);
            if (!vSourceNets.has(s2Root) && !gndSourceNets.has(s2Root)) setNetVoltage(kS2, 0);
          }
          if (pass === 0) totalCurrentA += 0.01;
        }
      }

      if (part.kind === 'triac') {
        const kMT1 = pKey('MT1');
        const kMT2 = pKey('MT2');
        const kG = pKey('G');
        const vMT1 = nodeVoltages.get(kMT1) ?? 0;
        const vMT2 = nodeVoltages.get(kMT2) ?? 0;
        const vG = nodeVoltages.get(kG) ?? 0;
        const gateV = vG - vMT1;
        const mainV = Math.abs(vMT2 - vMT1);
        const vgt = Math.max(0.5, part.params.vgt ?? 1.5);
        const ih = Math.max(0.001, part.params.ih ?? 0.02);
        const isOn = Boolean(part.state?.on);
        if (!isOn && gateV >= vgt && mainV > 0.7) {
          activePartUids.add(part.uid);
          if (!stateUpdates.some((u) => u.uid === part.uid && u.key === 'on')) {
            stateUpdates.push({ uid: part.uid, key: 'on', value: true });
            events.push({ level: 'info', key: 'triacOn', params: { uid: part.uid } });
          }
        } else if (isOn) {
          // Если ток нагрузки ниже тока удержания — симистор закрывается.
          if (mainV > 0.05 && mainV / 0.05 < ih) {
            if (!stateUpdates.some((u) => u.uid === part.uid && u.key === 'on')) {
              stateUpdates.push({ uid: part.uid, key: 'on', value: false });
            }
          } else {
            // В DC-модели симистор остаётся включённым до сброса/снятия питания;
            // ток нагрузки считают подключённые детали.
            activePartUids.add(part.uid);
            if (vMT2 > vMT1 && !vSourceNets.has(rootOf(kMT1)) && !gndSourceNets.has(rootOf(kMT1))) {
              setNetVoltage(kMT1, vMT2);
            } else if (vMT1 > vMT2 && !vSourceNets.has(rootOf(kMT2)) && !gndSourceNets.has(rootOf(kMT2))) {
              setNetVoltage(kMT2, vMT1);
            }
          }
        }
      }
    }
  }

  // Предохранитель перегорает, если через него/цепь пошёл ток выше номинала.
  for (const part of circuit.parts) {
    if (part.kind !== 'fuse' || part.state?.blown) continue;
    const rating = Math.max(0.05, part.params.ratingA ?? 1);
    if (totalCurrentA > rating) {
      faultPartUids.add(part.uid);
      stateUpdates.push({ uid: part.uid, key: 'blown', value: true });
      events.push({
        level: 'error',
        key: 'fuseBlown',
        params: { uid: part.uid, rating: rating.toFixed(2) }
      });
    }
  }

  const hasReturnPath = activePartUids.size > 0 || totalCurrentA > 0.0002;
  const overCurrent = totalCurrentA > circuit.psu.currentLimitA;
  const measuredCurrentA = Number(Math.min(totalCurrentA, circuit.psu.currentLimitA).toFixed(3));
  const measuredVoltageV = overCurrent
    ? Number((circuit.psu.voltageV * (circuit.psu.currentLimitA / Math.max(0.001, totalCurrentA))).toFixed(2))
    : circuit.psu.voltageV;

  if (overCurrent) {
    events.push({
      level: 'warn',
      key: 'overCurrent',
      params: {
        actual: measuredCurrentA.toFixed(3),
        limit: circuit.psu.currentLimitA.toFixed(2)
      }
    });
  } else if (hasReturnPath) {
    events.push({
      level: 'info',
      key: 'circuitHealthy',
      params: {
        v: measuredVoltageV.toFixed(2),
        i: measuredCurrentA.toFixed(2)
      }
    });
  }

  return {
    psu: {
      ...circuit.psu,
      measuredVoltageV,
      measuredCurrentA,
      mode: overCurrent ? 'cc' : 'cv',
      shortCircuit: false,
      overCurrent,
      hasReturnPath
    },
    nodeVoltages,
    activePartUids,
    faultPartUids,
    poweredKeys,
    stateUpdates,
    events
  };
}

function findDirectPartBetween(
  aKey: string,
  bKey: string,
  parts: PlacedPart[],
  parent: Map<string, string>
): PlacedPart | null {
  const rootOf = (k: string): string => {
    let cur = k;
    while (parent.get(cur) && parent.get(cur) !== cur) {
      cur = parent.get(cur)!;
    }
    return cur;
  };
  const ra = rootOf(aKey);
  const rb = rootOf(bKey);

  for (const part of parts) {
    if (part.kind === 'chip') continue;
    const pinRoots = BENCH_CATALOG[part.kind].pins.map((p) => rootOf(`pin:${part.uid}:${p.id}`));
    if (pinRoots.includes(ra) && pinRoots.includes(rb)) {
      return part;
    }
  }
  return null;
}

export function readUt33aMeter(
  powered: boolean,
  mode: DmmMode,
  redKey: string | null,
  blackKey: string | null,
  parts: PlacedPart[],
  wires: Wire[],
  nodeVoltages: Map<string, number>
): { mainText: string; subText: string; beep: boolean } {
  if (!powered) {
    return { mainText: '', subText: '', beep: false };
  }

  if (!redKey && !blackKey) {
    return { mainText: '0.00', subText: 'UT33A+', beep: false };
  }

  const keys = new Set<string>(STANDARD_BUS_KEYS);
  if (redKey) keys.add(redKey);
  if (blackKey) keys.add(blackKey);
  for (const w of wires) {
    keys.add(w.fromKey);
    keys.add(w.toKey);
  }
  for (const part of parts) {
    if (part.kind === 'chip') {
      if (!part.chipId) continue;
      const layout = getChipLayout(part.chipId);
      if (!layout) continue;
      for (const pin of layout.pins) {
        keys.add(`pin:${part.uid}:${pin.id}`);
      }
      continue;
    }
    for (const pin of BENCH_CATALOG[part.kind].pins) {
      keys.add(`pin:${part.uid}:${pin.id}`);
    }
  }

  const parent = buildUnionFind(keys, wires);
  const rootOf = (k: string): string => {
    let cur = k;
    while (parent.get(cur) && parent.get(cur) !== cur) {
      cur = parent.get(cur)!;
    }
    return cur;
  };

  const sameNet = Boolean(redKey && blackKey && (redKey === blackKey || rootOf(redKey) === rootOf(blackKey)));
  const directPart = redKey && blackKey ? findDirectPartBetween(redKey, blackKey, parts, parent) : null;

  if (mode === 'dc_v') {
    const vr = redKey ? (nodeVoltages.get(redKey) ?? 0) : 0;
    const vb = blackKey ? (nodeVoltages.get(blackKey) ?? 0) : 0;
    const dv = vr - vb;
    if (Math.abs(dv) < 1 && Math.abs(dv) > 0.001) {
      return { mainText: `${(dv * 1000).toFixed(1)} mV`, subText: 'DC mV', beep: false };
    }
    return { mainText: `${dv.toFixed(2)} V`, subText: 'DC V', beep: false };
  }

  if (mode === 'ac_v') {
    const vr = redKey ? (nodeVoltages.get(redKey) ?? 0) : 0;
    const vb = blackKey ? (nodeVoltages.get(blackKey) ?? 0) : 0;
    const rms = Math.abs(vr - vb) > 0 ? Number((Math.abs(vr - vb) * 0.05).toFixed(2)) : 0;
    return { mainText: `${rms.toFixed(2)} V~`, subText: 'AC V', beep: false };
  }

  if (mode === 'continuity') {
    if (!redKey || !blackKey) return { mainText: 'OL', subText: 'CONT', beep: false };
    return {
      mainText: sameNet ? '0.0 Ω' : 'OL',
      subText: sameNet ? 'BEEP' : 'OPEN',
      beep: sameNet
    };
  }

  if (mode === 'resistance') {
    if (!redKey || !blackKey) return { mainText: 'OL', subText: 'Ω', beep: false };
    if (sameNet) return { mainText: '0.0 Ω', subText: 'SHORT', beep: false };
    if (directPart?.kind === 'resistor') {
      const ohms = directPart.params.ohms ?? 330;
      return {
        mainText: ohms >= 1000 ? `${(ohms / 1000).toFixed(2)} kΩ` : `${ohms.toFixed(1)} Ω`,
        subText: directPart.uid,
        beep: false
      };
    }
    return { mainText: 'OL', subText: 'Ω', beep: false };
  }

  if (mode === 'diode') {
    if (!redKey || !blackKey) return { mainText: 'OL', subText: 'DIODE', beep: false };
    if (directPart?.kind === 'diode' || directPart?.kind === 'zener' || directPart?.kind === 'led') {
      const vf = directPart.params.vf ?? directPart.params.vz ?? 0.7;
      return { mainText: `${vf.toFixed(3)} V`, subText: directPart.uid, beep: false };
    }
    return { mainText: 'OL', subText: 'DIODE', beep: false };
  }

  if (!redKey || !blackKey) return { mainText: '0.00 µF', subText: 'CAP', beep: false };
  if (directPart?.kind === 'capacitor') {
    const uf = directPart.params.uf ?? 100;
    return { mainText: `${uf.toFixed(2)} µF`, subText: directPart.uid, beep: false };
  }
  return { mainText: '0.00 µF', subText: 'CAP', beep: false };
}