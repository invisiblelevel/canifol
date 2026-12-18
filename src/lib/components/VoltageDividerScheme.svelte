<script>
  import { getStrings } from '../strings.svelte.js';
  import { formatVoltage } from '../utils/formulas.js';
  import { formatOhm } from '../utils/resistorCodes.js';

  let { uin = null, uout = null, r1 = null, r2 = null } = $props();
  const strings = $derived(getStrings());

  function fmtV(v) {
    return v == null || !Number.isFinite(v) ? '—' : formatVoltage(v);
  }
  function fmtR(v) {
    return v == null || !Number.isFinite(v) ? '—' : formatOhm(v);
  }
</script>

<div class="divider-scheme">
  <svg viewBox="0 0 300 300" width="100%" height="auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Voltage divider schematic">
    <defs>
      <linearGradient id="dv-wire" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fbbf24" />
        <stop offset="100%" stop-color="#f59e0b" />
      </linearGradient>
      <filter id="dv-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.5" result="blur" />
        <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
    </defs>

    <!-- main conductor -->
    <path d="M150 25 L150 80 M150 128 L150 155 M150 203 L150 232" stroke="url(#dv-wire)" stroke-width="3" fill="none" />
    <circle cx="150" cy="25" r="5" fill="#fbbf24" filter="url(#dv-glow)" />
    <text x="170" y="27" class="s-label input">Vin</text>
    <text x="170" y="45" class="s-value input">{fmtV(uin)}</text>

    <!-- R1 (upper resistor) -->
    <rect x="122" y="80" width="56" height="48" rx="6" fill="#1c1917" stroke="#fbbf24" stroke-width="2" />
    <path d="M130 93 L170 93 M130 102 L170 102 M130 111 L170 111" stroke="#b45309" stroke-width="2" opacity="0.65" />
    <text x="99" y="100" text-anchor="end" class="s-label">R1</text>
    <text x="99" y="117" text-anchor="end" class="s-value">{fmtR(r1)}</text>

    <!-- output node -->
    <circle cx="150" cy="155" r="5" fill="#fbbf24" />
    <path d="M150 155 L238 155" stroke="#fbbf24" stroke-width="2" stroke-dasharray="5 4" />
    <circle cx="238" cy="155" r="3" fill="#fbbf24" />
    <text x="247" y="151" class="s-label output">Vout</text>
    <text x="247" y="169" class="s-value output">{fmtV(uout)}</text>

    <!-- R2 (lower resistor) -->
    <rect x="122" y="155" width="56" height="48" rx="6" fill="#1c1917" stroke="#fbbf24" stroke-width="2" />
    <path d="M130 168 L170 168 M130 177 L170 177 M130 186 L170 186" stroke="#b45309" stroke-width="2" opacity="0.65" />
    <text x="99" y="175" text-anchor="end" class="s-label">R2</text>
    <text x="99" y="192" text-anchor="end" class="s-value">{fmtR(r2)}</text>

    <!-- ground -->
    <path d="M150 232 L150 247 M128 247 L172 247 M136 255 L164 255 M145 263 L155 263" stroke="#fbbf24" stroke-width="2" />
    <text x="182" y="267" class="s-label">GND</text>

    <!-- ratio badge -->
    <rect x="18" y="20" width="98" height="42" rx="7" fill="#0f172a" fill-opacity="0.55" stroke="#fbbf24" stroke-opacity="0.25" />
    <text x="67" y="37" text-anchor="middle" class="s-caption">Vout / Vin</text>
    <text x="67" y="54" text-anchor="middle" class="s-ratio">
      {uin != null && uin !== 0 && uout != null ? (uout / uin).toFixed(3) : '—'}
    </text>
  </svg>
</div>

<style>
  .divider-scheme {
    min-width: 0;
    padding: var(--space-2);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    background:
      radial-gradient(circle at 72% 42%, rgba(245, 158, 11, 0.08), transparent 42%),
      var(--bg-elevated-2);
  }
  svg { display: block; max-height: 360px; }
  .s-label { fill: var(--text-muted); font: 600 13px var(--font-mono); }
  .s-value { fill: var(--text-primary); font: 700 12px var(--font-mono); }
  .s-label.input, .s-value.input { fill: #fcd34d; }
  .s-label.output, .s-value.output { fill: #86efac; }
  .s-caption { fill: var(--text-muted); font: 600 9px var(--font-sans); }
  .s-ratio { fill: var(--accent); font: 800 15px var(--font-mono); }
  @media (max-width: 620px) {
    .s-label { font-size: 15px; }
    .s-value { font-size: 14px; }
    .s-caption { font-size: 11px; }
    .s-ratio { font-size: 17px; }
  }
</style>
