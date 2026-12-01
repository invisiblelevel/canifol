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
  Wire
} from './types.js';

export interface SimulationResult {
  psu: PsuTelemetry;
  nodeVoltages: Map<string, number>;
  activePartUids: Set<string>;
  faultPartUids: Set<string>;
  poweredKeys: Set<string>;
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
          psu: circuit.psu,
          pass,
          nodeVoltages,
          poweredKeys,
          activePartUids,
          faultPartUids,
          events,
          vSourceNets,
          gndSourceNets,
          rootOf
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
          nodeVoltages.set(k1, v2);
          poweredKeys.add(k1);
        }
        if (!vSourceNets.has(r2) && !gndSourceNets.has(r2) && v1 > 0.05) {
          nodeVoltages.set(k2, v1);
          poweredKeys.add(k2);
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
          activePartUids.add(part.uid);
          const rk = rootOf(kk);
          if (!vSourceNets.has(rk) && !gndSourceNets.has(rk)) {
            const outV = Number(Math.max(0, va - vf).toFixed(2));
            nodeVoltages.set(kk, outV);
            if (outV > 0.05) poweredKeys.add(kk);
          }
          const estCurrentA = (va - vk - vf) / 22;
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
            nodeVoltages.set(kk, outV);
            if (outV > 0.05) poweredKeys.add(kk);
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
            nodeVoltages.set(kk, outV);
            if (outV > 0.05) poweredKeys.add(kk);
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
            nodeVoltages.set(ke, outV);
            if (outV > 0.05) poweredKeys.add(ke);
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
            nodeVoltages.set(kc, outV);
            if (outV > 0.05) poweredKeys.add(kc);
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
            nodeVoltages.set(ks, outV);
            if (outV > 0.05) poweredKeys.add(ks);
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
            nodeVoltages.set(kd, outV);
            if (outV > 0.05) poweredKeys.add(kd);
          }
        }
      }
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