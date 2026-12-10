// Tube pinouts for the Lamps section.
// Pin codes are technical and translated in i18n/pinoutsLamps.js.
const p = (...codes) => Object.fromEntries(codes.map((code, i) => [String(i + 1), code]));

const neon = p('A', 'K');
const vfd5 = p('H', 'H', 'G1', 'G2', 'A');
const vfd12 = p('H', 'H', 'G1', 'G2', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'DP');
const dualTriode9 = p('A1', 'G1', 'K1', 'H', 'H', 'A2', 'G2', 'K2', 'SHIELD');
const dualTriode8 = p('A1', 'G1', 'K1', 'H', 'H', 'A2', 'G2', 'K2');
const powerPentode9 = p('A', 'G2', 'G1', 'H', 'H', 'K', 'G3', 'NC', 'NC');
const powerPentode8 = p('A', 'G2', 'G1', 'H', 'H', 'K', 'G3', 'NC');
const beamTetrode8 = p('A', 'G2', 'G1', 'H', 'H', 'K', 'NC', 'NC');
const triode4 = p('A', 'G1', 'K', 'H');
const tube807 = p('H', 'H', 'A', 'G2', 'G1');

export const lamps = [
  // Neon indicator tubes
  { id: 'in-1', group: 'indicator', name: 'ИН-1', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-2', group: 'indicator', name: 'ИН-2', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-3', group: 'indicator', name: 'ИН-3', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-4', group: 'indicator', name: 'ИН-4', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-7', group: 'indicator', name: 'ИН-7', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-8', group: 'indicator', name: 'ИН-8', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-12a', group: 'indicator', name: 'ИН-12А', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-12b', group: 'indicator', name: 'ИН-12Б', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-14', group: 'indicator', name: 'ИН-14', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-16', group: 'indicator', name: 'ИН-16', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-17', group: 'indicator', name: 'ИН-17', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-18', group: 'indicator', name: 'ИН-18', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-19a', group: 'indicator', name: 'ИН-19А', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-19b', group: 'indicator', name: 'ИН-19Б', layout: 'circle', pins: neon, descKey: 'neon' },
  { id: 'in-9', group: 'indicator', name: 'ИН-9', layout: 'circle', pins: neon, descKey: 'neonLinear' },
  { id: 'in-13', group: 'indicator', name: 'ИН-13', layout: 'circle', pins: neon, descKey: 'neonLinear' },

  // VFD / segment indicators
  { id: 'iv-3', group: 'indicator', name: 'ИВ-3', layout: 'rect', pins: vfd5, descKey: 'vfd' },
  { id: 'iv-6', group: 'indicator', name: 'ИВ-6', layout: 'rect', pins: vfd5, descKey: 'vfd' },
  { id: 'iv-11', group: 'indicator', name: 'ИВ-11', layout: 'rect', pins: vfd12, descKey: 'vfdMulti' },
  { id: 'iv-18', group: 'indicator', name: 'ИВ-18', layout: 'rect', pins: vfd12, descKey: 'vfdMulti' },
  { id: 'iv-21', group: 'indicator', name: 'ИВ-21', layout: 'rect', pins: vfd12, descKey: 'vfdMulti' },
  { id: 'iv-22', group: 'indicator', name: 'ИВ-22', layout: 'rect', pins: vfd12, descKey: 'vfdMulti' },

  // Soviet noval / octal dual triodes
  { id: '6n1p', group: 'amplifier', name: '6Н1П', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '6n2p', group: 'amplifier', name: '6Н2П', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '6n3p', group: 'amplifier', name: '6Н3П', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '6n6p', group: 'amplifier', name: '6Н6П', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '6n8s', group: 'amplifier', name: '6Н8С', layout: 'bulb', pins: dualTriode8, descKey: 'dualTriodeOctal' },
  { id: '6n9s', group: 'amplifier', name: '6Н9С', layout: 'bulb', pins: dualTriode8, descKey: 'dualTriodeOctal' },
  { id: '6n23p', group: 'amplifier', name: '6Н23П', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '6n24p', group: 'amplifier', name: '6Н24П', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '6n30p', group: 'amplifier', name: '6Н30П', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },

  // Soviet power tubes
  { id: '6p1p', group: 'amplifier', name: '6П1П', layout: 'bulb', pins: powerPentode9, descKey: 'powerPentode' },
  { id: '6p3s', group: 'amplifier', name: '6П3С', layout: 'bulb', pins: beamTetrode8, descKey: 'beamTetrode' },
  { id: '6p6s', group: 'amplifier', name: '6П6С', layout: 'bulb', pins: beamTetrode8, descKey: 'beamTetrode' },
  { id: '6p13s', group: 'amplifier', name: '6П13С', layout: 'bulb', pins: beamTetrode8, descKey: 'beamTetrode' },
  { id: '6p14p', group: 'amplifier', name: '6П14П', layout: 'bulb', pins: powerPentode9, descKey: 'powerPentode' },
  { id: '6p15p', group: 'amplifier', name: '6П15П', layout: 'bulb', pins: powerPentode9, descKey: 'powerPentode' },
  { id: '6p36s', group: 'amplifier', name: '6П36С', layout: 'bulb', pins: beamTetrode8, descKey: 'beamTetrode' },
  { id: '6p45s', group: 'amplifier', name: '6П45С', layout: 'bulb', pins: beamTetrode8, descKey: 'beamTetrode' },

  // Popular international audio tubes
  { id: 'el34', group: 'amplifier', name: 'EL34', layout: 'bulb', pins: powerPentode8, descKey: 'powerPentode' },
  { id: 'el84', group: 'amplifier', name: 'EL84', layout: 'bulb', pins: powerPentode9, descKey: 'powerPentode' },
  { id: '12ax7', group: 'amplifier', name: '12AX7 / ECC83', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '12au7', group: 'amplifier', name: '12AU7 / ECC82', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '12at7', group: 'amplifier', name: '12AT7 / ECC81', layout: 'bulb', pins: dualTriode9, descKey: 'dualTriode' },
  { id: '6v6gt', group: 'amplifier', name: '6V6GT', layout: 'bulb', pins: beamTetrode8, descKey: 'beamTetrode' },
  { id: '6l6gc', group: 'amplifier', name: '6L6GC', layout: 'bulb', pins: beamTetrode8, descKey: 'beamTetrode' },
  { id: 'kt88', group: 'amplifier', name: 'KT88 / 6550', layout: 'bulb', pins: beamTetrode8, descKey: 'beamTetrode' },
  { id: '300b', group: 'amplifier', name: '300B', layout: 'bulb', pins: triode4, descKey: 'powerTriode' },
  { id: '2a3', group: 'amplifier', name: '2A3', layout: 'bulb', pins: triode4, descKey: 'powerTriode' },
  { id: '807', group: 'amplifier', name: '807', layout: 'bulb', pins: tube807, descKey: 'powerPentode' }
];

export const lampPinouts = lamps.map((lamp) => ({
  id: lamp.id,
  group: lamp.group,
  pins: Object.keys(lamp.pins),
  pinCount: Object.keys(lamp.pins).length
}));

export function findLamp(id) {
  return lamps.find((lamp) => lamp.id === id) || lamps[0];
}
