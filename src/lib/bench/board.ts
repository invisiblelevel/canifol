import { BENCH_CATALOG } from './catalog.js';
import type { BoardSocket, PlacedPart } from './types.js';
import { getChipLayout } from './chips/registry.js';
import type { ChipPinPosition } from './chips/types.js';

export const BOARD_GEOMETRY = {
  cellStepX: 34,
  cellStepY: 28,
  // Полоса шин питания повторяется каждые 24 строки сетки: между парами
  // +V/GND остаётся широкая рабочая зона для деталей и проводов.
  bandPeriodRows: 24,
  snapRadiusPx: 18
};

export interface SnapPoint {
  key: string;
  x: number;
  y: number;
  priority: number;
}

export function gridToCanvas(col: number, row: number): { x: number; y: number } {
  return {
    x: col * BOARD_GEOMETRY.cellStepX,
    y: row * BOARD_GEOMETRY.cellStepY
  };
}

export function canvasToGrid(x: number, y: number): { col: number; row: number } {
  return {
    col: Math.round(x / BOARD_GEOMETRY.cellStepX),
    row: Math.round(y / BOARD_GEOMETRY.cellStepY)
  };
}

export function isVBusKey(key: string): boolean {
  return key.startsWith('vbus:') || key.startsWith('bus:v_');
}

export function isGndBusKey(key: string): boolean {
  return key.startsWith('gnd:') || key.startsWith('bus:gnd_');
}

let _socketsCacheKey = '';
let _socketsCacheVal: BoardSocket[] = [];

export function getSocketsInBounds(
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): BoardSocket[] {
  const cacheKey = `${minX}|${minY}|${maxX}|${maxY}`;
  if (cacheKey === _socketsCacheKey) return _socketsCacheVal;

  const { cellStepX, cellStepY, bandPeriodRows } = BOARD_GEOMETRY;
  const cStart = Math.floor(minX / cellStepX) - 1;
  const cEnd = Math.ceil(maxX / cellStepX) + 1;
  const rStart = Math.floor(minY / cellStepY) - 1;
  const rEnd = Math.ceil(maxY / cellStepY) + 1;

  const sockets: BoardSocket[] = [];

  const bStart = Math.floor(rStart / bandPeriodRows);
  const bEnd = Math.ceil(rEnd / bandPeriodRows);

  for (let b = bStart; b <= bEnd; b++) {
    const vRow = b * bandPeriodRows;
    const gndRow = vRow + 1;
    const vY = vRow * cellStepY;
    const gndY = gndRow * cellStepY;

    for (let c = cStart; c <= cEnd; c++) {
      const x = c * cellStepX;
      sockets.push({ key: `vbus:${b}:${c}`, x, y: vY, kind: 'v_bus', col: c, row: vRow });
      sockets.push({ key: `gnd:${b}:${c}`, x, y: gndY, kind: 'gnd_bus', col: c, row: gndRow });
    }
  }

  for (let r = rStart; r <= rEnd; r++) {
    const mod = ((r % bandPeriodRows) + bandPeriodRows) % bandPeriodRows;
    if (mod === 0 || mod === 1) continue;
    for (let c = cStart; c <= cEnd; c++) {
      const x = c * cellStepX;
      const y = r * cellStepY;
      sockets.push({ key: `cell:${c}:${r}`, x, y, kind: 'cell', col: c, row: r });
    }
  }

  _socketsCacheKey = cacheKey;
  _socketsCacheVal = sockets;
  return sockets;
}

/** Смещение пина чипа в клетках сетки от левого-верхнего угла корпуса. */
function pinToCellOffset(
  pin: ChipPinPosition,
  spanCols: number,
  spanRows: number
): { dCol: number; dRow: number } {
  switch (pin.side) {
    case 'left':
      return { dCol: 0, dRow: pin.index };
    case 'right':
      return { dCol: spanCols, dRow: pin.index };
    case 'top':
      return { dCol: pin.index, dRow: 0 };
    case 'bottom':
      return { dCol: pin.index, dRow: spanRows };
  }
}

function getPartPinList(part: PlacedPart): Array<{ id: string }> {
  if (part.kind === 'chip') {
    if (!part.chipId) return [];
    return getChipLayout(part.chipId)?.pins ?? [];
  }
  return BENCH_CATALOG[part.kind]?.pins ?? [];
}

export function getPartPinCoords(part: PlacedPart, pinId: string): { x: number; y: number } | null {
  if (part.kind === 'chip') {
    if (!part.chipId) return null;
    const layout = getChipLayout(part.chipId);
    if (!layout) return null;
    const pin = layout.pins.find((p) => p.id === pinId);
    if (!pin) return null;
    const anchor = gridToCanvas(part.col, part.row);
    const offset = pinToCellOffset(pin, layout.spanCols, layout.spanRows);
    return {
      x: anchor.x + offset.dCol * BOARD_GEOMETRY.cellStepX,
      y: anchor.y + offset.dRow * BOARD_GEOMETRY.cellStepY
    };
  }

  const spec = BENCH_CATALOG[part.kind];
  if (!spec) return null;
  const pin = spec.pins.find((p) => p.id === pinId);
  if (!pin) return null;
  const anchor = gridToCanvas(part.col, part.row);
  return {
    x: anchor.x + pin.dCol * BOARD_GEOMETRY.cellStepX,
    y: anchor.y + pin.dRow * BOARD_GEOMETRY.cellStepY
  };
}

export function resolveKeyCoords(
  key: string,
  parts: PlacedPart[],
  _sockets?: BoardSocket[]
): { x: number; y: number } | null {
  if (!key) return null;

  if (key.startsWith('pin:')) {
    const [, uid, pinId] = key.split(':');
    const part = parts.find((p) => p.uid === uid);
    return part ? getPartPinCoords(part, pinId) : null;
  }

  if (key.startsWith('cell:')) {
    const [, cStr, rStr] = key.split(':');
    return gridToCanvas(Number(cStr), Number(rStr));
  }

  if (key.startsWith('vbus:')) {
    const [, bStr, cStr] = key.split(':');
    const row = Number(bStr) * BOARD_GEOMETRY.bandPeriodRows;
    return gridToCanvas(Number(cStr), row);
  }

  if (key.startsWith('gnd:')) {
    const [, bStr, cStr] = key.split(':');
    const row = Number(bStr) * BOARD_GEOMETRY.bandPeriodRows + 1;
    return gridToCanvas(Number(cStr), row);
  }

  if (key.startsWith('grid:')) {
    const [, cStr, rStr] = key.split(':');
    return gridToCanvas(Number(cStr), Number(rStr) + 4);
  }
  if (key.startsWith('bus:v_')) {
    const partsKey = key.split(':');
    const idx = Number(partsKey[2] ?? 0);
    const isBot = partsKey[1]?.endsWith('bot');
    const band = isBot ? 2 : 0;
    return gridToCanvas(idx + 1, band * BOARD_GEOMETRY.bandPeriodRows);
  }
  if (key.startsWith('bus:gnd_')) {
    const partsKey = key.split(':');
    const idx = Number(partsKey[2] ?? 0);
    const isBot = partsKey[1]?.endsWith('bot');
    const band = isBot ? 2 : 0;
    return gridToCanvas(idx + 1, band * BOARD_GEOMETRY.bandPeriodRows + 1);
  }

  return null;
}

export function findNearestSnapPoint(
  x: number,
  y: number,
  parts: PlacedPart[],
  radiusPx = BOARD_GEOMETRY.snapRadiusPx
): SnapPoint | null {
  let best: SnapPoint | null = null;
  let bestScore = Infinity;

  for (const part of parts) {
    const pins = getPartPinList(part);
    for (const pin of pins) {
      const coords = getPartPinCoords(part, pin.id);
      if (!coords) continue;
      const dist = Math.hypot(coords.x - x, coords.y - y);
      if (dist <= radiusPx) {
        const score = dist - 3;
        if (score < bestScore) {
          bestScore = score;
          best = {
            key: `pin:${part.uid}:${pin.id}`,
            x: coords.x,
            y: coords.y,
            priority: 2
          };
        }
      }
    }
  }

  const nearSockets = getSocketsInBounds(x - radiusPx - 20, y - radiusPx - 20, x + radiusPx + 20, y + radiusPx + 20);
  for (const s of nearSockets) {
    const dist = Math.hypot(s.x - x, s.y - y);
    if (dist <= radiusPx && dist < bestScore) {
      bestScore = dist;
      best = {
        key: s.key,
        x: s.x,
        y: s.y,
        priority: 1
      };
    }
  }

  return best;
}