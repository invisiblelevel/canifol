export type ChipSide = 'left' | 'right' | 'top' | 'bottom';

export interface ChipPinPosition {
  id: string;
  name: string;
  desc: string;
  side: ChipSide;
  index: number;
}

export interface ChipLayout {
  chipId: string;
  name: string;
  desc: string;
  packageId: string;
  pins: ChipPinPosition[];
  spanCols: number;
  spanRows: number;
}

export interface RawChipPin {
  name: string;
  desc: string;
  side?: ChipSide;
  num?: number;
}

export interface RawChipData {
  name: string;
  desc: string;
  package?: string;
  pins: Record<string, RawChipPin>;
}