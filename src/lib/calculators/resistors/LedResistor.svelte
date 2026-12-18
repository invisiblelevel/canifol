<script>
  import Input from '../../components/Input.svelte';
  import Button from '../../components/Button.svelte';
  import { getStrings } from '../../strings.svelte.js';

  const strings = $derived(getStrings());
  const L = $derived(strings.resistors.labels);

  let vs = $state('12');
  let vf = $state('2.0');
  let ifma = $state('20');
  let count = $state('1');

  const num = (s) => { const n = parseFloat(String(s).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const supply = $derived(num(vs));
  const forward = $derived(num(vf));
  const currentMa = $derived(num(ifma));
  const leds = $derived(Math.max(1, Math.round(num(count))));
  const drop = $derived(supply - forward * leds);
  const valid = $derived(supply > 0 && forward > 0 && currentMa > 0 && drop > 0);
  const currentA = $derived(currentMa / 1000);
  const idealR = $derived(valid ? drop / currentA : null);
  const power = $derived(valid ? drop * currentA : null);

  function nearestE24(r) {
    if (!r || r <= 0) return null;
    const exp = Math.floor(Math.log10(r));
    const base = r / 10 ** exp;
    const series = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
    let pick = series.find((s) => s >= base - 1e-9) ?? 10;
    return pick * 10 ** exp;
  }

  const e24 = $derived(nearestE24(idealR));
  const actualMa = $derived(valid && e24 ? (drop / e24) * 1000 : null);
  const rating = $derived.by(() => {
    if (!power) return null;
    const needed = power * 1.5;
    return [0.125, 0.25, 0.5, 1, 2, 5, 10].find((p) => p >= needed) ?? null;
  });

  function fmtOhm(v) {
    if (v == null) return '—';
    if (v >= 1e6) return `${(v / 1e6).toFixed(2)} MΩ`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(2)} kΩ`;
    return `${Math.round(v)} Ω`;
  }
</script>

<div class="led-calc">
  <div class="led-layout">
    <div class="led-fields">
      <div class="led-grid">
        <Input bind:value={vs} label={L.ledSupply} inputmode="decimal" suffix="V" />
        <Input bind:value={vf} label={L.ledForward} inputmode="decimal" suffix="V" />
        <Input bind:value={ifma} label={L.ledCurrent} inputmode="decimal" suffix="mA" />
        <Input bind:value={count} label={L.ledCount} inputmode="numeric" />
      </div>
      <div class="led-buttons">
        <button type="button" class="preset" onclick={() => { vs = '5'; vf = '2.0'; ifma = '20'; count = '1'; }}>5 V</button>
        <button type="button" class="preset" onclick={() => { vs = '12'; vf = '2.0'; ifma = '20'; count = '1'; }}>12 V</button>
        <button type="button" class="preset" onclick={() => { vs = '24'; vf = '2.0'; ifma = '20'; count = '6'; }}>24 V</button>
        <button type="button" class="preset" onclick={() => { vs = '12'; vf = '3.2'; ifma = '350'; count = '1'; }}>LED 1 W</button>
      </div>
    </div>

    <div class="led-scheme">
      <svg viewBox="0 0 340 190" width="100%" height="auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="LED resistor schematic">
        <defs>
          <radialGradient id="led-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#facc15" stop-opacity="0.55" />
            <stop offset="100%" stop-color="#facc15" stop-opacity="0" />
          </radialGradient>
          <filter id="led-blur"><feGaussianBlur stdDeviation="4" /></filter>
        </defs>
        <path d="M25 60 L88 60 M152 60 L196 60 M238 60 L305 60 M305 60 L305 145 M25 60 L25 145 M25 145 L165 145" stroke="#fbbf24" stroke-width="2.5" fill="none" />
        <circle cx="25" cy="60" r="5" fill="#fbbf24" />
        <text x="25" y="40" text-anchor="middle" fill="#fbbf24" font-family="var(--font-mono)" font-size="12" font-weight="700">+ {supply || '—'} V</text>
        <rect x="88" y="42" width="64" height="36" rx="6" fill="#1c1917" stroke="#fbbf24" stroke-width="2" />
        <path d="M96 52 L144 52 M96 60 L144 60 M96 68 L144 68" stroke="#b45309" stroke-width="2" opacity="0.6" />
        <text x="120" y="30" text-anchor="middle" fill="var(--accent)" font-family="var(--font-mono)" font-size="11" font-weight="700">R = {fmtOhm(e24)}</text>

        <g transform="translate(196 60)">
          <circle cx="21" cy="0" r="20" fill="url(#led-glow)" filter="url(#led-blur)" />
          <path d="M0 -14 L26 0 L0 14 Z" fill="#facc15" opacity="0.85" />
          <path d="M26 -14 L26 14 M34 -10 L34 10" stroke="#f8fafc" stroke-width="2.5" />
          <circle cx="21" cy="0" r="20" fill="none" stroke="#fbbf24" stroke-opacity="0.35" />
        </g>
        <text x="218" y="30" text-anchor="middle" fill="var(--accent)" font-family="var(--font-mono)" font-size="11">{count} × LED</text>
        <text x="218" y="96" text-anchor="middle" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10">{actualMa != null ? `${actualMa.toFixed(1)} mA` : '—'}</text>

        <path d="M165 135 L165 152 M148 152 L182 152 M154 159 L176 159 M161 166 L169 166" stroke="#fbbf24" stroke-width="2" />
        <text x="195" y="145" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10">GND</text>
        <text x="120" y="112" text-anchor="middle" fill="var(--text-muted)" font-family="var(--font-sans)" font-size="10">U = {supply || '—'} V · ULED = {forward || '—'} V × {count}</text>
      </svg>
    </div>
  </div>

  {#if valid}
    <div class="led-result">
      <div><span>{L.ledIdealR}</span><b>{fmtOhm(idealR)}</b></div>
      <div><span>{L.ledNearestE24}</span><b>{fmtOhm(e24)}</b></div>
      <div><span>{L.ledActualCurrent}</span><b>{actualMa?.toFixed(1)} mA</b></div>
      <div><span>{L.ledPower}</span><b>{power?.toFixed(3)} W</b></div>
      {#if rating}<div><span>{L.recommendedPower}</span><b>{rating} W</b></div>{/if}
    </div>
  {:else}
    <div class="led-warn">{L.ledInvalid}</div>
  {/if}
</div>

<style>
  .led-calc { display: flex; flex-direction: column; gap: var(--space-4); }
  .led-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(230px, 0.9fr); gap: var(--space-4); align-items: center; }
  .led-fields { display: flex; flex-direction: column; gap: var(--space-3); min-width: 0; }
  .led-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
  .led-buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .preset { padding: 5px 9px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); color: var(--text-secondary); background: var(--bg-elevated-2); font-family: var(--font-mono); font-size: 0.75rem; }
  .preset:hover { color: var(--accent); border-color: var(--accent); }
  .led-scheme { min-width: 0; padding: var(--space-2); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); background: var(--bg-elevated-2); }
  .led-scheme svg { display: block; max-height: 280px; }
  .led-result { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--space-2); }
  .led-result > div { display: flex; flex-direction: column; gap: 3px; padding: var(--space-3); background: var(--bg-elevated-2); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); }
  .led-result span { color: var(--text-muted); font-size: var(--font-size-sm); }
  .led-result b { color: var(--accent); font-family: var(--font-mono); font-size: var(--font-size-lg); }
  .led-warn { padding: var(--space-3); color: var(--warning); background: rgba(255, 167, 38, 0.08); border: 1px solid rgba(255, 167, 38, 0.25); border-radius: var(--radius-md); font-size: var(--font-size-sm); }
  @media (max-width: 720px) { .led-layout { grid-template-columns: 1fr; } .led-grid { grid-template-columns: 1fr; } }
</style>
