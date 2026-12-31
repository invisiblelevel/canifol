// Sound playback for the POST-code reference.
// The whole clip is rendered to a small 16-bit mono WAV and played by the
// platform's normal audio element.  We deliberately do NOT schedule dozens of
// Web Audio oscillators: on several Android WebViews/emulators the audio clock
// does not start when expected, so all oscillators begin together and every
// code sounds like the same burst of noise.

const FSK_FREQ = [800, 850, 900, 960, 1010, 1070, 1140, 1200, 1270, 1350, 1430, 1520, 1600, 1700, 1800, 1920];
const FSK_START = 2050;
const FSK_STOP = 730;
const SAMPLE_RATE = 16000;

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
  if (model.signal === 'smartbeep') return smartBeepNibbles(entry.code, false) !== null;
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

function makeWav(samples) {
  const dataBytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const put = (off, text) => { for (let i = 0; i < text.length; i++) view.setUint8(off + i, text.charCodeAt(i)); };
  put(0, 'RIFF'); view.setUint32(4, 36 + dataBytes, true); put(8, 'WAVE');
  put(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true); view.setUint32(28, SAMPLE_RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  put(36, 'data'); view.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(v * 32767), true);
  }
  return new Uint8Array(buf);
}

function toBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function addTone(out, freq, seconds, gain, shape = 'sine') {
  const n = Math.round(seconds * SAMPLE_RATE);
  const fade = Math.max(1, Math.round(0.006 * SAMPLE_RATE));
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, i / fade, (n - 1 - i) / fade);
    let wave;
    if (shape === 'square') {
      wave = Math.sin(2 * Math.PI * freq * t) >= 0 ? 1 : -1;
    } else {
      wave = Math.sin(2 * Math.PI * freq * t);
    }
    out.push(wave * gain * env);
  }
}
function addSilence(out, seconds) {
  const n = Math.round(seconds * SAMPLE_RATE);
  for (let i = 0; i < n; i++) out.push(0);
}

/** Render the complete code to a WAV data URL. No audio hardware is needed here. */
export function buildCodeWav(model, entry) {
  if (!model || !entry) return null;
  const samples = [];
  addSilence(samples, 0.03);
  if (model.signal === 'smartbeep') {
    const seq = smartBeepNibbles(entry.code, false);
    if (!seq) return null;
    for (const hz of seq) addTone(samples, hz, 0.18, 0.34, 'sine');
  } else if (model.signal === 'beep') {
    for (const token of beepTokens(entry)) {
      const dur = token.type === 'long' ? 0.6 : token.type === 'continuous' ? 1.8 : 0.14;
      addTone(samples, 880, dur, 0.25, 'square');
      if (token.type !== 'continuous') addSilence(samples, 0.16);
    }
  } else {
    return null;
  }
  addSilence(samples, 0.03);
  const wav = makeWav(samples);
  return { url: `data:audio/wav;base64,${toBase64(wav)}`, duration: (samples.length / SAMPLE_RATE) * 1000 };
}

/**
 * Play a code via a single HTMLAudioElement. Returns a promise of
 * { duration, stop() }. `audio.play()` is invoked synchronously before the
 * first await, which keeps the user-gesture autoplay permission intact.
 */
export async function playCodeAudio(model, entry) {
  if (!canPlayAudio(model, entry)) return null;
  const clip = buildCodeWav(model, entry);
  if (!clip) return null;
  const audio = new Audio();
  audio.preload = 'auto';
  audio.volume = 1;
  audio.src = clip.url;
  // Attach to the DOM: some Android WebViews only drive attached media elements.
  audio.style.display = 'none';
  document.body.appendChild(audio);
  let stopped = false;
  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch {}
    audio.remove();
  };
  const timer = setTimeout(cleanup, clip.duration + 120);
  const stop = () => { clearTimeout(timer); cleanup(); };
  audio.addEventListener('ended', () => { clearTimeout(timer); cleanup(); });
  try {
    await audio.play();
  } catch (err) {
    stop();
    throw err;
  }
  return { duration: clip.duration, stop };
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
