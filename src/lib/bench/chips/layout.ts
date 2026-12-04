import type { ChipLayout, ChipPinPosition, ChipSide, RawChipData } from './types.js';

function standardDipLayout(ids: string[], n: number): Array<{ side: ChipSide; index: number }> {
  const half = Math.ceil(n / 2);
  return ids.map((_, i) => {
    const num = i + 1;
    if (num <= half) {
      return { side: 'left' as const, index: num - 1 };
    }
    return { side: 'right' as const, index: n - num };
  });
}

function inferSpan(packageId: string, perSideMax: number, topBottomMax: number): { spanCols: number; spanRows: number } {
  if (packageId.startsWith('to220')) {
    return { spanCols: 4, spanRows: Math.max(3, perSideMax) };
  }
  if (packageId.startsWith('sot')) {
    return { spanCols: 3, spanRows: Math.max(2, perSideMax) };
  }
  if (packageId.startsWith('sop') || packageId.startsWith('soic')) {
    return { spanCols: 4, spanRows: Math.max(2, perSideMax) };
  }
  if (packageId.startsWith('module') || packageId === 'board' || packageId === 'board40') {
    return {
      spanCols: Math.max(6, topBottomMax),
      spanRows: Math.max(4, perSideMax)
    };
  }
  return {
    spanCols: Math.max(5, topBottomMax),
    spanRows: Math.max(2, perSideMax)
  };
}

export function computeChipLayout(chipId: string, raw: RawChipData): ChipLayout {
  const ids = Object.keys(raw.pins);
  const n = ids.length;

  if (n === 0) {
    return {
      chipId,
      name: raw.name,
      desc: raw.desc,
      packageId: raw.package ?? 'unknown',
      pins: [],
      spanCols: 4,
      spanRows: 2
    };
  }

  const explicit = ids.every((id) => raw.pins[id].side !== undefined && raw.pins[id].num !== undefined);

  let rawPositions: Array<{ side: ChipSide; rawOrder: number }>;
  if (explicit) {
    rawPositions = ids.map((id, i) => ({
      side: raw.pins[id].side as ChipSide,
      rawOrder: Number(raw.pins[id].num ?? i + 1)
    }));
  } else {
    const dip = standardDipLayout(ids, n);
    rawPositions = dip.map((d) => ({ side: d.side, rawOrder: d.index + 1 }));
  }

  // Нормируем индекс внутри каждой стороны отдельно (0, 1, 2, ...),
  // чтобы правый столбец начинался сверху корпуса, а не с num=9/21.
  const bySide: Record<ChipSide, Array<{ idx: number; order: number }>> = {
    left: [],
    right: [],
    top: [],
    bottom: []
  };

  rawPositions.forEach((p, idx) => {
    bySide[p.side].push({ idx, order: p.rawOrder });
  });

  const normalizedIndex = new Map<number, number>();
  (Object.keys(bySide) as ChipSide[]).forEach((side) => {
    // Для явно заданных физических номеров правый столбец DIP/SOIC идёт
    // снизу вверх: 8-й вывод сверху, 5-й снизу. Для автоматической раскладки
    // standardDipLayout уже вернул правильные индексы.
    const list =
      explicit && side === 'right'
        ? bySide[side].sort((a, b) => b.order - a.order)
        : bySide[side].sort((a, b) => a.order - b.order);
    list.forEach((item, posInSide) => {
      normalizedIndex.set(item.idx, posInSide);
    });
  });

  const pins: ChipPinPosition[] = ids.map((id, i) => ({
    id,
    name: raw.pins[id].name,
    desc: raw.pins[id].desc,
    side: rawPositions[i].side,
    index: normalizedIndex.get(i) ?? 0
  }));

  const leftCount = bySide.left.length;
  const rightCount = bySide.right.length;
  const topCount = bySide.top.length;
  const bottomCount = bySide.bottom.length;

  const perSideMax = Math.max(leftCount, rightCount, Math.ceil(n / 2));
  const topBottomMax = Math.max(topCount, bottomCount);

  const packageId = raw.package ?? `dip${n}`;
  const span = inferSpan(packageId, perSideMax, topBottomMax);

  return {
    chipId,
    name: raw.name,
    desc: raw.desc,
    packageId,
    pins,
    spanCols: span.spanCols,
    spanRows: span.spanRows
  };
}