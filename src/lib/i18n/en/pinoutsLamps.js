export const pinoutsLampsData = {
  all: 'All',
  pin1: 'Pin 1',
  key: 'KEY',
  pin1Hint: 'Pin 1 is counted clockwise from the key when looking at the base from below',
  groups: { indicator: 'Indicator tubes', amplifier: 'Amplifier tubes' },
  desc: {
    neon: 'Neon glow-discharge indicator. Two leads: anode and cathode; current is limited by a resistor.',
    neonLinear: 'Linear glow-discharge level indicator. Anode and cathode; the glow moves along the scale.',
    vfd: 'Vacuum fluorescent indicator. Heater, control grids and anode segments.',
    vfdMulti: 'Multi-digit VFD indicator. Heater, grids and individual digit/segment anodes.',
    dualTriode: 'Dual triode in a noval envelope: two independent triodes sharing one heater.',
    dualTriodeOctal: 'Dual triode in an octal envelope: two independent triodes sharing one heater.',
    powerPentode: 'Beam pentode/tetrode for output stages. Anode, screen grid, control grid and cathode.',
    beamTetrode: 'Beam tetrode for power amplifiers. Anode, screen grid, control grid and cathode.',
    powerTriode: 'Power triode, directly heated, for single-ended or push-pull amplifiers.'
  },
  pinNames: {
    A: 'Anode', A1: 'Anode 1', A2: 'Anode 2',
    G: 'Control grid', G1: 'Control grid', G2: 'Screen grid', G3: 'Suppressor grid',
    K: 'Cathode', K1: 'Cathode 1', K2: 'Cathode 2',
    H: 'Heater', HCT: 'Heater centre tap', SHIELD: 'Shield',
    NC: 'Not connected', D1: 'Digit 1 anode', D2: 'Digit 2 anode', D3: 'Digit 3 anode',
    D4: 'Digit 4 anode', D5: 'Digit 5 anode', D6: 'Digit 6 anode', D7: 'Digit 7 anode',
    D8: 'Digit 8 anode', D9: 'Digit 9 anode', DP: 'Decimal point', SEG: 'Segment'
  }
};
