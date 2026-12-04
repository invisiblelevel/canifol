export type PartKind =
  | 'resistor'
  | 'capacitor'
  | 'diode'
  | 'zener'
  | 'npn'
  | 'pnp'
  | 'mosfet_n'
  | 'mosfet_p'
  | 'led'
  | 'chip'
  | 'inductor'
  | 'fuse'
  | 'potentiometer'
  | 'switch'
  | 'relay'
  | 'transformer'
  | 'triac';

export type DmmMode = 'dc_v' | 'ac_v' | 'resistance' | 'continuity' | 'diode' | 'capacitance';

export interface PartPinDef {
  id: string;
  labelKey: string;
  dCol: number;
  dRow: number;
}

export interface PartParamDef {
  key: string;
  labelKey: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

export interface PartSpec {
  kind: PartKind;
  nameKey: string;
  badgeText: string;
  spanCols: number;
  spanRows: number;
  maxCurrentA: number;
  pins: PartPinDef[];
  params: PartParamDef[];
  defaultParams: Record<string, number>;
}

export interface PlacedPart {
  uid: string;
  kind: PartKind;
  col: number;
  row: number;
  params: Record<string, number>;
  /** Только для kind === 'chip': идентификатор в pinoutsIcsData. */
  chipId?: string;
  /** Настройки поведения микросхемы (режим, ШИМ, вывод МК). */
  chipConfig?: ChipConfig;
  /** Состояние коммутационных деталей: предохранитель, симистор, ключ. */
  state?: Record<string, boolean | number>;
}

export type ChipMode = 'off' | 'astable' | 'monostable' | 'bistable' | 'pwm';
export type ChipPinMode = 'input' | 'high' | 'low' | 'pwm';

export interface ChipConfig {
  mode?: ChipMode;
  duty?: number;
  freq?: number;
  vout?: number;
  pinId?: string;
  pinMode?: ChipPinMode;
}

export interface Wire {
  id: string;
  fromKey: string;
  toKey: string;
  color: string;
}

export interface PsuState {
  enabled: boolean;
  voltageV: number;
  currentLimitA: number;
}

export interface PsuTelemetry extends PsuState {
  measuredVoltageV: number;
  measuredCurrentA: number;
  mode: 'off' | 'cv' | 'cc';
  shortCircuit: boolean;
  overCurrent: boolean;
  hasReturnPath: boolean;
}

export interface BenchCircuit {
  id: string;
  nameKey: string;
  psu: PsuState;
  parts: PlacedPart[];
  wires: Wire[];
}

export interface BenchPreset extends BenchCircuit {
  descriptionKey: string;
}

export interface BoardSocket {
  key: string;
  x: number;
  y: number;
  kind: 'v_bus' | 'gnd_bus' | 'cell';
  col: number;
  row: number;
}

export interface ProbeState {
  deployed: boolean;
  snappedKey: string | null;
  tipX: number;
  tipY: number;
}

export type BenchLogLevel = 'info' | 'warn' | 'error';

export interface PartStateUpdate {
  uid: string;
  key: string;
  value: boolean | number;
}

export type LogMessageKey =
  | 'psuEnabled'
  | 'circuitHealthy'
  | 'psuDisabled'
  | 'noLoadPath'
  | 'shortCircuit'
  | 'overCurrent'
  | 'partOverload'
  | 'partAdded'
  | 'partRemoved'
  | 'wireAdded'
  | 'wireRemoved'
  | 'circuitReset'
  | 'fuseBlown'
  | 'triacOn'
  | 'relayOn';

export interface BenchLogEntry {
  id: string;
  time: string;
  level: BenchLogLevel;
  text: string;
}