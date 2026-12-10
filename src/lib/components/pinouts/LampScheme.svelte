<script>
  let { lamp, groupLabel = '', pin1Label = 'Pin 1', keyLabel = 'KEY', pin1Hint = '' } = $props();

  const isIndicator = $derived(lamp?.group === 'indicator');
  const pins = $derived(Object.entries(lamp?.pins ?? {}));
  const n = $derived(pins.length);
  const spread = $derived(n > 1 ? Math.min(18, 190 / (n - 1)) : 0);
  const pinPos = $derived(pins.map(([num, code], i) => ({
    num,
    code,
    index: i,
    x: 210 + (i - (n - 1) / 2) * spread
  })));
  const isVfd = $derived(lamp?.layout === 'rect');
</script>

<div class="lamp-scheme">
  <svg viewBox="0 0 420 345" width="100%" height="auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={lamp?.name}>
    <defs>
      <radialGradient id="lamp-glass" cx="40%" cy="30%" r="75%">
        <stop offset="0%" stop-color="#fff7d6" stop-opacity="0.22" />
        <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.08" />
        <stop offset="100%" stop-color="#111827" stop-opacity="0.35" />
      </radialGradient>
      <radialGradient id="lamp-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffb020" stop-opacity="0.55" />
        <stop offset="60%" stop-color="#f97316" stop-opacity="0.12" />
        <stop offset="100%" stop-color="#f97316" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="lamp-metal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#d6d3d1" />
        <stop offset="45%" stop-color="#78716c" />
        <stop offset="100%" stop-color="#292524" />
      </linearGradient>
      <filter id="lamp-blur" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="7" />
      </filter>
      <filter id="lamp-soft" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="1.5" />
      </filter>
    </defs>

    <ellipse cx="210" cy="150" rx="150" ry="120" fill="url(#lamp-glow)" filter="url(#lamp-blur)" />

    {#if isIndicator}
      {#if isVfd}
        <rect x="105" y="45" width="210" height="130" rx="14" fill="url(#lamp-glass)" stroke="#f59e0b" stroke-opacity="0.45" stroke-width="2" />
        <rect x="120" y="60" width="180" height="100" rx="8" fill="#0b1220" fill-opacity="0.55" stroke="#fbbf24" stroke-opacity="0.25" />
        <g stroke="#ffb020" stroke-width="5" stroke-linecap="round" filter="url(#lamp-soft)">
          <path d="M140 75 L160 75 L160 105 L140 105" />
          <path d="M180 75 L200 75 L200 105 L180 105" />
          <path d="M220 75 L240 75 L240 105 L220 105" />
          <path d="M260 75 L280 75 L280 105 L260 105" />
          <path d="M140 130 L160 130 L160 145 L140 145" />
          <path d="M180 130 L200 130 L200 145 L180 145" />
          <path d="M220 130 L240 130 L240 145 L220 145" />
        </g>
        <g stroke="#fbbf24" stroke-opacity="0.5" stroke-width="1">
          <line x1="120" y1="120" x2="300" y2="120" />
          <line x1="120" y1="150" x2="300" y2="150" />
        </g>
        <text x="210" y="36" text-anchor="middle" fill="#fbbf24" font-family="var(--font-mono)" font-size="10">VFD · {lamp.name}</text>
      {:else}
        <circle cx="210" cy="120" r="78" fill="url(#lamp-glass)" stroke="#f59e0b" stroke-opacity="0.5" stroke-width="2" />
        <circle cx="210" cy="120" r="66" fill="#160f08" fill-opacity="0.8" stroke="#fbbf24" stroke-opacity="0.25" />
        <g stroke="#ffb020" stroke-width="2.4" fill="none" filter="url(#lamp-soft)">
          <path d="M175 96 L245 96 L245 144 L175 144 Z" />
          <path d="M175 96 L210 70 L245 96" />
          <path d="M190 112 L230 112 L230 128 L190 128 Z" />
        </g>
        <circle cx="210" cy="120" r="8" fill="#ffcf5c" filter="url(#lamp-soft)" />
        <path d="M210 42 L210 58 M198 50 L222 50" stroke="#fbbf24" stroke-opacity="0.6" stroke-width="2" />
        <text x="210" y="22" text-anchor="middle" fill="#fbbf24" font-family="var(--font-mono)" font-size="10">NEON · {lamp.name}</text>
      {/if}
    {:else}
      <path d="M145 185 Q145 48 210 30 Q275 48 275 185 Z" fill="url(#lamp-glass)" stroke="#a8a29e" stroke-opacity="0.6" stroke-width="2" />
      <path d="M160 165 Q160 75 210 52 Q260 75 260 165" fill="none" stroke="#fbbf24" stroke-opacity="0.18" stroke-width="4" />
      <g stroke="#fbbf24" stroke-width="2" fill="none" filter="url(#lamp-soft)">
        <path d="M180 78 L180 150 M240 78 L240 150" />
        <path d="M180 92 L240 92 M180 104 L240 104 M180 116 L240 116" stroke-dasharray="4 5" />
        <path d="M180 136 L240 136" />
      </g>
      <path d="M170 180 L250 180" stroke="#d6d3d1" stroke-opacity="0.35" stroke-width="2" />
      <text x="210" y="20" text-anchor="middle" fill="#fbbf24" font-family="var(--font-mono)" font-size="10">{lamp.name} · {groupLabel}</text>
    {/if}

    <ellipse cx="210" cy="200" rx="78" ry="22" fill="#1c1917" stroke="#78716c" stroke-width="2" />
    <ellipse cx="210" cy="196" rx="70" ry="16" fill="url(#lamp-metal)" />
    <ellipse cx="210" cy="196" rx="45" ry="9" fill="#292524" stroke="#a8a29e" stroke-opacity="0.4" />
    <!-- Base key: the gap from which pin 1 is counted clockwise (bottom view). -->
    <rect x="203" y="203" width="14" height="9" rx="2" fill="#0b1220" stroke="#f59e0b" stroke-width="1.6" />
    <path d="M210 205 L210 224" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="3 3" />
    <text x="228" y="222" fill="#f59e0b" font-family="var(--font-mono)" font-size="8">{keyLabel}</text>

    {#each pinPos as pin}
      {@const first = pin.index === 0}
      <line x1={pin.x} y1="208" x2={pin.x} y2={first ? 274 : 282} stroke={first ? '#ff3b30' : '#a8a29e'} stroke-width={first ? 3 : 2} />
      <circle cx={pin.x} cy="282" r={first ? 7 : 5} fill={first ? '#7f1d1d' : '#0b1220'} stroke={first ? '#ff3b30' : '#fbbf24'} stroke-width={first ? 3 : 1.6} />
      <text x={pin.x} y="304" text-anchor="middle" fill={first ? '#ff6b5f' : '#fbbf24'} font-family="var(--font-mono)" font-size={first ? 11 : 9} font-weight={first ? 800 : 400}>{pin.num}</text>
      <text x={pin.x} y="318" text-anchor="middle" fill={first ? '#ff6b5f' : '#a8a29e'} font-family="var(--font-mono)" font-size="7">{pin.code}</text>
      {#if first}
        <path d={`M${pin.x - 7} 258 L${pin.x} 248 L${pin.x + 7} 258`} fill="none" stroke="#ff3b30" stroke-width="2" />
        <text x={pin.x} y="244" text-anchor="middle" fill="#ff6b5f" font-family="var(--font-sans)" font-size="8" font-weight="800">{pin1Label}</text>
      {/if}
    {/each}
    {#if pin1Hint}
      <text x="210" y="326" text-anchor="middle" fill="#a8a29e" font-family="var(--font-sans)" font-size="7">{pin1Hint}</text>
    {/if}
  </svg>
</div>

<style>
  .lamp-scheme {
    width: 100%;
    max-height: 390px;
    padding: var(--space-2);
    background:
      radial-gradient(circle at 50% 28%, rgba(245, 158, 11, 0.07), transparent 55%),
      linear-gradient(180deg, var(--bg-elevated), var(--bg-base));
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
  }
</style>
