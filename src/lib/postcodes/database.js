import lenovoRaw from '../data/postcodes/lenovoSmartBeep.json';

const code = (code, meaning, action = '', category = 'General', severity = 'info', extra = {}) => ({
  code, meaning, action, category, severity, confidence: 'official', ...extra
});

const lenovoCodes = (origin) => Object.entries(lenovoRaw)
  .filter(([, v]) => v.origin === origin)
  .map(([c, v]) => ({
    code: c,
    meaning: v.description,
    action: Array.isArray(v.repairs) ? v.repairs.join('\n\n') : '',
    category: v.category || 'Lenovo',
    severity: v.severity || 'info',
    confidence: 'official',
    sourceNote: v.sources?.join(' ') || ''
  }));

const beepModel = (id, name, codes, source, sourceUrl, extra = {}) => ({
  id, name, signal: 'beep', confidence: 'official', source, sourceUrl, ...extra,
  codes: codes.map((c) => ({ ...c, signal: 'beep' }))
});

const ledModel = (id, name, codes, source, sourceUrl, extra = {}) => ({
  id, name, signal: 'led', confidence: 'official', source, sourceUrl, ...extra,
  codes
});

const laptopModels = [
  {
    id: 'lenovo-thinkpad-smartbeep',
    name: 'ThinkPad — Smart-Beep audio codes',
    series: 'ThinkPad (models with Smart-Beep)',
    signal: 'smartbeep',
    confidence: 'official',
    source: 'Lenovo Smart-Beep database · lenigma (MIT)',
    sourceUrl: 'https://github.com/gebruder/lenigma',
    warning: 'Smart-Beep is an audio FSK sequence, not a count of beeps. Some models do not have a speaker; use the hardware LED table for those.',
    codes: lenovoCodes('thinkpad')
  },
  beepModel('lenovo-thinkpad-beep', 'ThinkPad — classic audible beep codes', [
    code('1 short', 'Normal POST; system started successfully.', 'If the screen stays blank, check the display, RAM and panel cable.', 'Power-on', 'info', { pattern: '1 short' }),
    code('1-1-1', 'System board / system failure.', 'Power off, disconnect AC and battery, reseat RAM and retry. If the pattern repeats, service the system board.', 'System board', 'critical', { pattern: '1-1-1' }),
    code('1-1-2', 'System board / system failure.', 'Disconnect power, reseat RAM and check for swollen capacitors. Replace the system board if it repeats.', 'System board', 'critical', { pattern: '1-1-2' }),
    code('1-1-3', 'System board / system failure.', 'Power off, remove all power sources, clear CMOS and retry.', 'System board', 'critical', { pattern: '1-1-3' }),
    code('1-1-4', 'System board / system failure.', 'Reseat RAM and check the DC power rails; service the board if it persists.', 'System board', 'critical', { pattern: '1-1-4' }),
    code('1-2-1', 'System board / system failure.', 'Check the power supply and system board; replace the failing board.', 'System board', 'critical', { pattern: '1-2-1' }),
    code('1-2-2', 'System board / system failure.', 'Disconnect power, reseat RAM and clear CMOS; service the board if it repeats.', 'System board', 'critical', { pattern: '1-2-2' }),
    code('1-2-3', 'System board / system failure.', 'Check the system board and power rails.', 'System board', 'critical', { pattern: '1-2-3' }),
    code('1-3-1', 'System board / system failure.', 'Reseat memory and check the board.', 'System board', 'critical', { pattern: '1-3-1' }),
    code('1-3-2', 'System board / system failure.', 'Reseat memory and check the board.', 'System board', 'critical', { pattern: '1-3-2' }),
    code('1-3-3', 'Memory error.', 'Power off, remove all power sources, reseat the SO-DIMMs. Test one module at a time and replace a faulty DIMM.', 'Memory', 'critical', { pattern: '1-3-3' }),
    code('1-3-3-1', 'Memory error.', 'Reseat or replace the memory module. If it persists, service the system board.', 'Memory', 'critical', { pattern: '1-3-3-1' }),
    code('1-3-3-2', 'Memory error.', 'Reseat or replace the memory module. If it persists, service the system board.', 'Memory', 'critical', { pattern: '1-3-3-2' }),
    code('1-3-4-3', 'Memory error.', 'Reseat or replace the memory module. If it persists, service the system board.', 'Memory', 'critical', { pattern: '1-3-4-3' }),
    code('1 long, 2 short', 'Display / graphics error.', 'Power off immediately and check the display cable, panel and GPU. Service the system if the pattern repeats.', 'Display', 'critical', { pattern: '1 long, 2 short' }),
    code('1 long, 3 short', 'Display / graphics error.', 'Check the display cable and panel; service the system if the pattern repeats.', 'Display', 'critical', { pattern: '1 long, 3 short' }),
    code('1 long, 4 short', 'Display / graphics error.', 'Check the display cable and panel; service the system if the pattern repeats.', 'Display', 'critical', { pattern: '1 long, 4 short' })
  ], 'Lenovo ThinkPad X250 User Guide — Audible beep errors', 'https://download.lenovo.com/pccbbs/mobiles_pdf/x250_ug_en.pdf', {
    series: 'ThinkPad X/T/P/L/E series with a piezoelectric speaker',
    warning: 'Exact patterns depend on the ThinkPad generation. Newer models may use Smart-Beep or a battery LED instead; check your model guide.'
  }),
  ledModel('dell-latitude-led', 'Latitude — amber/white battery LED codes', [
    { code: '1,1', meaning: 'TPM / system-board security failure', action: 'Check TPM/BIOS settings; if the error remains, replace the system board.', category: 'TPM / board', severity: 'critical', led: { amber: 1, white: 1 } },
    { code: '1,2', meaning: 'BIOS ROM failure', action: 'Recover BIOS; if recovery fails, replace the system board.', category: 'BIOS', severity: 'critical', led: { amber: 1, white: 2 } },
    { code: '1,3', meaning: 'Chipset failure', action: 'Check the chipset power rails; replace the system board if it persists.', category: 'Chipset', severity: 'critical', led: { amber: 1, white: 3 } },
    { code: '1,4', meaning: 'Memory failure', action: 'Reseat the memory module; test one DIMM at a time and replace faulty RAM.', category: 'Memory', severity: 'critical', led: { amber: 1, white: 4 } },
    { code: '1,5', meaning: 'EC unable to program i-Fuse', action: 'Replace the system board (EC / i-Fuse failure).', category: 'Embedded controller', severity: 'critical', led: { amber: 1, white: 5 } },
    { code: '1,6', meaning: 'Graphics / GPU failure', action: 'Check the GPU and display cable; replace the system board if needed.', category: 'Graphics', severity: 'critical', led: { amber: 1, white: 6 } },
    { code: '1,7', meaning: 'CPU failure', action: 'Check CPU power and socket; replace the system board.', category: 'Processor', severity: 'critical', led: { amber: 1, white: 7 } },
    { code: '1,8', meaning: 'LCD / display failure', action: 'Check the display cable, panel and eDP connection.', category: 'Display', severity: 'critical', led: { amber: 1, white: 8 } },
    { code: '2,1', meaning: 'Memory failure', action: 'Reseat RAM; replace faulty memory modules.', category: 'Memory', severity: 'critical', led: { amber: 2, white: 1 } },
    { code: '2,2', meaning: 'Memory failure', action: 'Reseat RAM; replace faulty memory modules.', category: 'Memory', severity: 'critical', led: { amber: 2, white: 2 } },
    { code: '2,3', meaning: 'No memory / RAM not detected', action: 'Power off, disconnect battery, reseat the SO-DIMMs. Test one module at a time.', category: 'Memory', severity: 'critical', led: { amber: 2, white: 3 } },
    { code: '2,4', meaning: 'Memory failure', action: 'Reseat RAM; replace faulty memory modules.', category: 'Memory', severity: 'critical', led: { amber: 2, white: 4 } },
    { code: '2,5', meaning: 'BIOS failure', action: 'Recover BIOS; replace the system board if recovery fails.', category: 'BIOS', severity: 'critical', led: { amber: 2, white: 5 } },
    { code: '2,6', meaning: 'Graphics / video failure', action: 'Check GPU and display cable; replace the system board if needed.', category: 'Graphics', severity: 'critical', led: { amber: 2, white: 6 } },
    { code: '2,7', meaning: 'BIOS failure', action: 'Recover BIOS; replace the system board if recovery fails.', category: 'BIOS', severity: 'critical', led: { amber: 2, white: 7 } },
    { code: '3,1', meaning: 'RTC / CMOS failure', action: 'Replace the RTC/coin-cell battery and reset BIOS settings.', category: 'RTC', severity: 'warn', led: { amber: 3, white: 1 } },
    { code: '3,2', meaning: 'PCI / PCIe failure', action: 'Remove PCIe devices one at a time and retry.', category: 'Expansion bus', severity: 'critical', led: { amber: 3, white: 2 } },
    { code: '3,3', meaning: 'BIOS recovery failure', action: 'Try BIOS recovery; replace the system board if it fails.', category: 'BIOS', severity: 'critical', led: { amber: 3, white: 3 } },
    { code: '3,4', meaning: 'Memory failure', action: 'Reseat or replace memory modules.', category: 'Memory', severity: 'critical', led: { amber: 3, white: 4 } },
    { code: '3,5', meaning: 'Power rail failure', action: 'Check the power rails and adapter; replace the system board if it persists.', category: 'Power', severity: 'critical', led: { amber: 3, white: 5 } },
    { code: '3,6', meaning: 'BIOS failure', action: 'Recover BIOS; replace the system board if recovery fails.', category: 'BIOS', severity: 'critical', led: { amber: 3, white: 6 } },
    { code: '3,7', meaning: 'Intel ME failure', action: 'Re-flash BIOS/ME firmware; replace the system board if it persists.', category: 'Intel ME', severity: 'critical', led: { amber: 3, white: 7 } },
    { code: '3,8', meaning: 'Power rail failure', action: 'Check the 3.3 V / 5 V rails; replace the system board if it persists.', category: 'Power', severity: 'critical', led: { amber: 3, white: 8 } },
    { code: '4,1', meaning: 'Memory failure', action: 'Reseat or replace memory modules.', category: 'Memory', severity: 'critical', led: { amber: 4, white: 1 } },
    { code: '4,2', meaning: 'System board failure', action: 'Check all power rails and connectors; replace the system board.', category: 'System board', severity: 'critical', led: { amber: 4, white: 2 } },
    { code: '4,3', meaning: 'System board failure', action: 'Replace the system board.', category: 'System board', severity: 'critical', led: { amber: 4, white: 3 } },
    { code: '4,4', meaning: 'System board failure', action: 'Replace the system board.', category: 'System board', severity: 'critical', led: { amber: 4, white: 4 } },
    { code: '4,5', meaning: 'System board failure', action: 'Replace the system board.', category: 'System board', severity: 'critical', led: { amber: 4, white: 5 } },
    { code: '4,6', meaning: 'System board failure', action: 'Replace the system board.', category: 'System board', severity: 'critical', led: { amber: 4, white: 6 } },
    { code: '4,7', meaning: 'System board failure', action: 'Replace the system board.', category: 'System board', severity: 'critical', led: { amber: 4, white: 7 } }
  ], 'Dell Latitude diagnostic LED and battery LED codes', 'https://www.dell.com/support/kbdoc/en-us/000127927', {
    series: 'Latitude 2018–present · some Vostro / Inspiron models',
    warning: 'Dell explicitly notes that LED sequences depend on the model. This table is a reference starting point — verify the code against your exact Dell service manual.'
  }),
  ledModel('hp-keyboard-led', 'Notebook — Caps Lock / Num Lock blink codes', [
    { code: '1 blink', meaning: 'CPU failure', action: 'Check CPU power; service the system board.', category: 'CPU', severity: 'critical', blinks: 1 },
    { code: '2 blinks', meaning: 'BIOS corruption failure', action: 'Recover/re-flash BIOS; replace the system board if it fails.', category: 'BIOS', severity: 'critical', blinks: 2 },
    { code: '3 blinks', meaning: 'Memory failure', action: 'Reseat or replace memory modules.', category: 'Memory', severity: 'critical', blinks: 3 },
    { code: '4 blinks', meaning: 'Graphics / GPU failure', action: 'Check the graphics chip and display; service the system board.', category: 'Graphics', severity: 'critical', blinks: 4 },
    { code: '5 blinks', meaning: 'System board failure', action: 'Replace the system board.', category: 'System board', severity: 'critical', blinks: 5 },
    { code: '6 blinks', meaning: 'BIOS corruption failure', action: 'Recover/re-flash BIOS; replace the system board if it fails.', category: 'BIOS', severity: 'critical', blinks: 6 }
  ], 'HP Notebook — Caps Lock / Num Lock blink meanings', 'https://support.hp.com/us-en/document/c05193932', {
    series: 'HP notebooks with UEFI (late 2008+)',
    warning: 'The LED repeats the code in groups of 3 with pauses. Not all models have a speaker.'
  }),
  ledModel('hp-post-led', 'Notebook — front-panel POST major.minor codes', [
    { code: '2.2', meaning: 'BIOS main area (DXE) is corrupted and no recovery image is available.', action: 'Recover/re-flash BIOS; service the board if recovery fails.', category: 'BIOS', severity: 'critical', blinks: 2 },
    { code: '2.4', meaning: 'Embedded controller is checking or recovering the boot block.', action: 'Wait for recovery to finish; if it loops, recover BIOS.', category: 'BIOS', severity: 'warn', blinks: 2 },
    { code: '3.5', meaning: 'Processor is not detected.', action: 'Check CPU power, socket and seating; if it persists, replace the system board.', category: 'CPU', severity: 'critical', blinks: 3 },
    { code: '4.2', meaning: 'Processor over-temperature condition detected.', action: 'Check the fan, heatsink, thermal paste and dust blockage.', category: 'Thermal', severity: 'critical', blinks: 4 }
  ], 'HP service guide — interpreting POST diagnostic front-panel LEDs and audible codes', 'https://support.hp.com/us-en/document/ish_2759629-2540231-16', {
    series: 'HP commercial notebooks / workstations with front-panel LED diagnostics',
    warning: 'Major = long red blinks, minor = short white blinks. Not every HP model exposes these indicators.'
  }),
  ledModel('msi-battery-led', 'Laptop — battery / power LED blink codes', [
    { code: '1 blink', meaning: 'Battery communication failure (battery not detected or SMBus error).', action: 'Reseat the battery connector; test with a known-good battery.', category: 'Battery', severity: 'warn', blinks: 1, confidence: 'community' },
    { code: '2 blinks', meaning: 'Battery temperature protection triggered.', action: 'Let the battery cool, check the thermistor and charging circuit.', category: 'Battery', severity: 'warn', blinks: 2, confidence: 'community' },
    { code: '3 blinks', meaning: 'AC adapter / input power fault.', action: 'Try a known-good adapter and check the DC-in jack.', category: 'Power', severity: 'warn', blinks: 3, confidence: 'community' },
    { code: '4 blinks', meaning: 'Charging controller fault.', action: 'Check the charging circuit; service the board if it persists.', category: 'Charging', severity: 'warn', blinks: 4, confidence: 'community' },
    { code: '5 blinks', meaning: 'Battery pack failure — replacement required.', action: 'Replace the battery pack.', category: 'Battery', severity: 'error', blinks: 5, confidence: 'community' }
  ], 'MSI laptop battery LED blink codes — community observation', 'https://www.reddit.com/r/MSILaptops/comments/1ub4uwl/battery_flickering_charged_and_not/', {
    series: 'MSI gaming / creator laptops (model-dependent)',
    warning: 'Community-collected observations, not an official MSI service table. Some models only show a continuous blink for battery failure.',
    confidence: 'community'
  }),
  ledModel('asus-laptop-led', 'ROG / TUF / VivoBook — power LED blink codes (community)', [
    { code: '2 blinks', meaning: 'CPU failure (community report).', action: 'Check CPU power and cooling; service the board if it persists.', category: 'CPU', severity: 'critical', blinks: 2, confidence: 'community' },
    { code: '3 blinks', meaning: 'DRAM / memory failure (community report).', action: 'Reseat RAM; test one SO-DIMM at a time.', category: 'Memory', severity: 'critical', blinks: 3, confidence: 'community' },
    { code: '4 blinks', meaning: 'Display / GPU failure (community report).', action: 'Check the display cable, panel and GPU.', category: 'Display', severity: 'critical', blinks: 4, confidence: 'community' },
    { code: 'Continuous', meaning: 'Boot device / boot failure (community report).', action: 'Reseat the SSD/HDD and check BIOS boot options.', category: 'Boot', severity: 'warn', blinks: 0, confidence: 'community' }
  ], 'ASUS laptop power LED blink reports — community data', 'https://nopowerfix.com/en/laptop/error-codes/asus/', {
    series: 'ROG / TUF / VivoBook / ZenBook — model-dependent',
    warning: 'ASUS does not publish a universal laptop blink table. These are community reports and may not apply to your model; use official diagnostics when available.',
    confidence: 'community'
  })
];

const desktopModels = [
  {
    id: 'asus-qled', name: 'Q-LED — CPU / DRAM / VGA / BOOT', series: 'ASUS desktop motherboards', signal: 'qled', confidence: 'official',
    source: 'ASUS Q-LED diagnostic indicators FAQ', sourceUrl: 'https://www.asus.com/support/faq/1042678/',
    codes: [
      { code: 'CPU', meaning: 'CPU not detected or CPU failed.', action: 'Check CPU power, socket and cooler; clear CMOS and retry.', category: 'Processor', severity: 'critical', indicator: 'CPU', ledColor: '#ef4444', confidence: 'official' },
      { code: 'DRAM', meaning: 'Memory not detected or memory failed.', action: 'Reseat DIMMs, try one stick, check XMP and DIMM slots.', category: 'Memory', severity: 'critical', indicator: 'DRAM', ledColor: '#f59e0b', confidence: 'official' },
      { code: 'VGA', meaning: 'Graphics card not detected or GPU failed.', action: 'Reseat GPU, check PCIe power, try another slot or integrated graphics.', category: 'Graphics', severity: 'critical', indicator: 'VGA', ledColor: '#f8fafc', confidence: 'official' },
      { code: 'BOOT', meaning: 'No bootable device detected.', action: 'Check drive power/data cables, boot order and BIOS boot mode.', category: 'Boot', severity: 'warn', indicator: 'BOOT', ledColor: '#22c55e', confidence: 'official' }
    ]
  },
  {
    id: 'msi-ezdebug', name: 'EZ Debug LED — CPU / DRAM / VGA / BOOT', series: 'MSI desktop motherboards', signal: 'qled', confidence: 'official',
    source: 'MSI support — no boot / no display diagnostics', sourceUrl: 'https://www.msi.com/support/technical_details/MB_Boot_No_Display',
    codes: [
      { code: 'CPU', meaning: 'CPU not detected or failed.', action: 'Check CPU power, socket and BIOS; clear CMOS.', category: 'Processor', severity: 'critical', indicator: 'CPU', ledColor: '#ef4444', confidence: 'official' },
      { code: 'DRAM', meaning: 'Memory not detected or training failed.', action: 'Reseat RAM, try one DIMM, clear CMOS; wait for memory training.', category: 'Memory', severity: 'critical', indicator: 'DRAM', ledColor: '#f59e0b', confidence: 'official' },
      { code: 'VGA', meaning: 'GPU not detected or failed.', action: 'Reseat the GPU and check PCIe power; try integrated video.', category: 'Graphics', severity: 'critical', indicator: 'VGA', ledColor: '#f8fafc', confidence: 'official' },
      { code: 'BOOT', meaning: 'Boot device not detected or boot failed.', action: 'Check drives, cables, BIOS boot order and boot mode.', category: 'Boot', severity: 'warn', indicator: 'BOOT', ledColor: '#22c55e', confidence: 'official' }
    ]
  },
  {
    id: 'gigabyte-debug', name: 'Debug LED — CPU / DRAM / VGA / BOOT', series: 'Gigabyte desktop motherboards', signal: 'qled', confidence: 'community',
    source: 'Gigabyte motherboard Debug LED reference', sourceUrl: 'https://www.gigabyte.com/Support/FAQ',
    codes: [
      { code: 'CPU', meaning: 'CPU not detected or failed.', action: 'Check CPU power, socket and BIOS; clear CMOS.', category: 'Processor', severity: 'critical', indicator: 'CPU', ledColor: '#ef4444', confidence: 'community' },
      { code: 'DRAM', meaning: 'Memory not detected or memory error.', action: 'Reseat RAM, try one DIMM and clear CMOS.', category: 'Memory', severity: 'critical', indicator: 'DRAM', ledColor: '#f59e0b', confidence: 'community' },
      { code: 'VGA', meaning: 'Graphics card not detected.', action: 'Reseat GPU, check PCIe power and try another slot.', category: 'Graphics', severity: 'critical', indicator: 'VGA', ledColor: '#f8fafc', confidence: 'community' },
      { code: 'BOOT', meaning: 'Boot device not detected.', action: 'Reseat drives and check SATA/M.2 and BIOS boot order.', category: 'Boot', severity: 'warn', indicator: 'BOOT', ledColor: '#22c55e', confidence: 'community' }
    ]
  },
  beepModel('ami-beep', 'AMI BIOS — audible beep codes', [
    code('1 short', 'Normal POST — system booted successfully.', 'No action needed.', 'Power-on', 'info', { pattern: '1 short' }),
    code('1 long, 1 short', 'Memory failure.', 'Reseat or replace RAM; test one DIMM at a time.', 'Memory', 'critical', { pattern: '1 long, 1 short' }),
    code('1 long, 2 short', 'Memory parity error.', 'Reseat/replace RAM; clear CMOS.', 'Memory', 'critical', { pattern: '1 long, 2 short' }),
    code('1 long, 3 short', 'Memory test failure.', 'Reseat RAM; replace faulty modules.', 'Memory', 'critical', { pattern: '1 long, 3 short' }),
    code('1 long, 8 short', 'Display / video adapter failure.', 'Reseat the GPU, check PCIe power and monitor connection.', 'Graphics', 'critical', { pattern: '1 long, 8 short' }),
    code('1 long, 9 short', 'BIOS ROM checksum error.', 'Re-flash or recover BIOS; replace BIOS chip if needed.', 'BIOS', 'critical', { pattern: '1 long, 9 short' }),
    code('3 long', 'Memory test failure.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '3 long' }),
    code('Continuous', 'Memory or power failure.', 'Check PSU, reseat RAM, test minimal configuration.', 'Power / memory', 'critical', { pattern: 'continuous', beepPattern: 'continuous' })
  ], 'AMI BIOS beep codes — standard reference', 'https://www.ami.com/', { series: 'AMI BIOS desktop boards' }),
  beepModel('award-beep', 'Award BIOS — audible beep codes', [
    code('1 short', 'Normal POST — system booted successfully.', 'No action needed.', 'Power-on', 'info', { pattern: '1 short' }),
    code('1 long, 1 short', 'Memory failure.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '1 long, 1 short' }),
    code('1 long, 2 short', 'Display / video failure.', 'Reseat GPU and check monitor connection.', 'Graphics', 'critical', { pattern: '1 long, 2 short' }),
    code('1 long, 3 short', 'Keyboard controller failure.', 'Reseat keyboard/USB devices and clear CMOS.', 'Input', 'critical', { pattern: '1 long, 3 short' }),
    code('1 long, 9 short', 'BIOS ROM checksum error.', 'Re-flash/recover BIOS.', 'BIOS', 'critical', { pattern: '1 long, 9 short' }),
    code('2 short', 'Memory parity error.', 'Reseat or replace RAM; clear CMOS.', 'Memory', 'critical', { pattern: '2 short' })
  ], 'Award BIOS beep code reference', 'https://www.award.com/', { series: 'Award BIOS desktop boards' }),
  beepModel('phoenix-beep', 'Phoenix BIOS — audible beep codes', [
    code('1-1-3', 'CMOS read/write or memory failure.', 'Clear CMOS, reseat RAM; replace BIOS battery if needed.', 'CMOS / memory', 'critical', { pattern: '1-1-3' }),
    code('1-2-1', 'Programmable interval timer failure.', 'Replace the system board.', 'System board', 'critical', { pattern: '1-2-1' }),
    code('1-2-2', 'DMA controller failure.', 'Replace the system board.', 'System board', 'critical', { pattern: '1-2-2' }),
    code('1-2-3', 'DMA controller failure.', 'Replace the system board.', 'System board', 'critical', { pattern: '1-2-3' }),
    code('1-3-1', 'Memory refresh failure.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '1-3-1' }),
    code('1-3-2', 'Memory parity error.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '1-3-2' }),
    code('1-3-3', 'Memory test failure.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '1-3-3' }),
    code('1-4-1', 'Memory address line failure.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '1-4-1' }),
    code('1-4-2', 'Memory test failure.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '1-4-2' }),
    code('1-4-3', 'Memory test failure.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '1-4-3' }),
    code('1-4-4', 'Memory test failure.', 'Reseat or replace RAM.', 'Memory', 'critical', { pattern: '1-4-4' })
  ], 'Phoenix BIOS beep code reference', 'https://www.phoenix.com/', { series: 'Phoenix BIOS desktop boards' }),
  {
    id: 'lenovo-thinkstation-smartbeep',
    name: 'ThinkStation — Smart-Beep audio codes',
    series: 'ThinkStation P / X / PX series (all Smart-Beep models)',
    signal: 'smartbeep',
    confidence: 'official',
    source: 'Lenovo Smart-Beep database · lenigma (MIT)',
    sourceUrl: 'https://github.com/gebruder/lenigma',
    warning: 'These are FSK audio codes, not LED blink counts. A wildcard code (for example B4x0) describes a family; choose an exact code to play it.',
    codes: lenovoCodes('thinkstation')
  }
];

export const POSTCODE_PLATFORMS = [
  {
    id: 'desktop', name: 'Desktop motherboards', subtitle: 'Boards, POST beeps, Q-LED / Debug LEDs, workstation smart-beep', icon: 'desktop',
    brands: [
      { id: 'lenovo', name: 'Lenovo', models: desktopModels.filter((m) => m.id.startsWith('lenovo-')) },
      { id: 'asus', name: 'ASUS', models: desktopModels.filter((m) => m.id.startsWith('asus-')) },
      { id: 'msi', name: 'MSI', models: desktopModels.filter((m) => m.id.startsWith('msi-')) },
      { id: 'gigabyte', name: 'Gigabyte', models: desktopModels.filter((m) => m.id.startsWith('gigabyte-')) },
      { id: 'bios', name: 'BIOS vendors', models: desktopModels.filter((m) => ['ami-beep', 'award-beep', 'phoenix-beep'].includes(m.id)) }
    ]
  },
  {
    id: 'laptop', name: 'Laptop / notebook', subtitle: 'Battery and keyboard LED blinks, audible beeps, Smart-Beep', icon: 'laptop',
    brands: [
      { id: 'lenovo', name: 'Lenovo', models: laptopModels.filter((m) => m.id.startsWith('lenovo-')) },
      { id: 'dell', name: 'Dell', models: laptopModels.filter((m) => m.id.startsWith('dell-')) },
      { id: 'hp', name: 'HP', models: laptopModels.filter((m) => m.id.startsWith('hp-')) },
      { id: 'msi', name: 'MSI', models: laptopModels.filter((m) => m.id.startsWith('msi-')) },
      { id: 'asus', name: 'ASUS', models: laptopModels.filter((m) => m.id.startsWith('asus-')) }
    ]
  }
];

export const POSTCODE_STATS = {
  platforms: POSTCODE_PLATFORMS.length,
  brands: POSTCODE_PLATFORMS.reduce((n, p) => n + p.brands.filter((b) => b.models.length).length, 0),
  models: POSTCODE_PLATFORMS.reduce((n, p) => n + p.brands.reduce((k, b) => k + b.models.length, 0), 0),
  codes: POSTCODE_PLATFORMS.reduce((n, p) => n + p.brands.reduce((k, b) => k + b.models.reduce((m, x) => m + x.codes.length, 0), 0), 0)
};
