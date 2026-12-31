// Sound and LED playback helpers for the POST-code reference.
// No audio is bundled: patterns are synthesised locally with Web Audio.

const FSK_FREQ = [800, 850, 900, 960, 1010, 1070, 1140, 1200, 1270, 1350, 1430, 1520, 1600, 1700, 1800, 1920];
const FSK_START = 2050;
const FSK_STOP = 730;

/**
 * Lenovo Smart-Beep error-code message: START + date bytes + 4 ASCII bytes + checksum + STOP.
 * The full wire message also carries six date/time bytes. For the interactive
 * simulator the default is the compact code signature (no timestamp), so every
 * selected code sounds different from the very beginning.
 */
export function smartBeepNibbles(codeText, includeTimestamp = true) {
  if (!/^[\x21-\x7e]{4}$/.test(codeText) || /x/.test(codeText)) return null;
  const ts = includeTimestamp ? [0, 1, 1, 0, 0, 0] : [];
  const bytes = [...ts, ...Array.from(codeText).map((c) => c.charCodeAt(0))];
  const nibbles = [];
  for (const b of bytes) { nibbles.push(b & 0x0f, (b >> 4) & 0x0f); }
  const sum = bytes.reduce((n, b) => n + b, 0) & 0xff;
  nibbles.push(sum & 0x0f, (sum >> 4) & 0x0f);
  return [FSK_START, ...nibbles.map((n) => FSK_FREQ[n]), FSK_STOP];
}

export function canPlayAudio(model, entry) {
  if (!model || !entry) return false;
  if (model.signal === 'smartbeep') return smartBeepNibbles(entry.code) !== null;
  if (model.signal === 'beep') return true;
  return false;
}

function beepTokens(entry) {
  if (entry.beepPattern === 'continuous') return [{ type: 'continuous' }];
  const pattern = String(entry.pattern || entry.code || '');
  if (/^\d+(?:-\d+)+$/.test(pattern)) {
    return pattern.split('-').map(() => ({ type: 'short' }));
  }
  const tokens = [];
  const re = /(\d+)?\s*(long|short)/gi;
  let m;
  while ((m = re.exec(pattern))) {
    const count = Math.max(1, parseInt(m[1] || '1', 10));
    for (let i = 0; i < count; i++) tokens.push({ type: m[2].toLowerCase() });
  }
  return tokens.length ? tokens : [{ type: 'short' }];
}

/** Schedule a beep pattern; returns duration in ms. */
function playBeepTokens(ctx, entry, startAt, sources) {
  const tokens = beepTokens(entry);
  let t = startAt;
  for (const token of tokens) {
    const isLong = token.type === 'long';
    const isContinuous = token.type === 'continuous';
    const dur = isContinuous ? 1.8 : isLong ? 0.6 : 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.09, t + 0.012);
    gain.gain.setValueAtTime(0.09, t + Math.max(0.02, dur - 0.025));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
    sources.push(osc);
    t += dur + (isContinuous ? 0 : 0.16);
  }
  return (t - startAt) * 1000;
}

function playFsk(ctx, frequencies, startAt, sources) {
  // Real Smart-Beep recordings hold each symbol for about 0.2 s. 0.18 s is
  // still comfortably inside the decoder's 64 ms FFT window while staying
  // musical instead of turning into a blur.
  const step = 0.18;
  let t = startAt;
  for (const hz of frequencies) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.012);
    gain.gain.setValueAtTime(0.12, t + step - 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + step - 0.004);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + step);
    sources.push(osc);
    t += step;
  }
  return (t - startAt) * 1000;
}

/**
 * Play a code. Returns a promise of { duration, stop() }.
 * The context MUST be resumed (and actually reach "running") before scheduling:
 * on Android WebView/emulator resume() can take >40 ms. Scheduling tones against
 * a still-suspended context made every tone start at once after resume — one
 * identical burst of noise for every code.
 */
export async function playCodeAudio(model, entry) {
  if (!canPlayAudio(model, entry)) return null;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  const ctx = new AudioCtor();
  try {
    await Promise.race([
      Promise.resolve(ctx.resume?.()).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 700))
    ]);
  } catch {}
  if (ctx.state !== 'running') {
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  if (ctx.state !== 'running') {
    try { await ctx.close(); } catch {}
    return null;
  }
  const startAt = ctx.currentTime + 0.12;
  let duration = 0;
  const sources = [];
  if (model.signal === 'smartbeep') {
    const seq = smartBeepNibbles(entry.code, false);
    if (!seq) { ctx.close(); return null; }
    duration = playFsk(ctx, seq, startAt, sources);
  } else {
    duration = playBeepTokens(ctx, entry, startAt, sources);
  }
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    for (const osc of sources) { try { osc.stop(); } catch {} }
    try { ctx.close(); } catch {}
  };
  const timer = setTimeout(stop, duration + 150);
  return { duration, stop: () => { clearTimeout(timer); stop(); } };
}

/** LED sequence for a code: [{color,count}] or a single indicator for Q-LED. */
export function ledSequence(model, entry) {
  if (!model || !entry) return [];
  if (model.signal === 'led') {
    if (entry.led) return [
      ...Array.from({ length: entry.led.amber }, () => ({ color: 'amber' })),
      ...Array.from({ length: entry.led.white }, () => ({ color: 'white' }))
    ];
    if (entry.blinks) return Array.from({ length: entry.blinks }, () => ({ color: 'amber' }));
  }
  if (model.signal === 'qled') return [{ color: entry.ledColor || '#f59e0b', count: 1 }];
  return [];
}

export { FSK_FREQ, FSK_START, FSK_STOP };
