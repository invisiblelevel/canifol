<script>
  let { platform = 'desktop', model = null, entry = null, playing = false, ledColor = '#f59e0b', ledLit = false } = $props();
  const isDesktop = $derived(platform === 'desktop');
  const signal = $derived(model?.signal || 'beep');
  const isAudio = $derived(signal === 'beep' || signal === 'smartbeep');
  const isQled = $derived(signal === 'qled');
  const isLed = $derived(signal === 'led');
  const codeDisplay = $derived(entry?.code || '----');
  // Keep even long beep patterns (e.g. "1 long, 2 short") inside the SVG box.
  const codeFont = $derived(Math.max(13, Math.min(isDesktop ? 40 : 34,
    Math.floor((isDesktop ? 124 : 140) / (Math.max(4, codeDisplay.length) * 0.62)))));
  const qled = ['CPU', 'DRAM', 'VGA', 'BOOT'];
  const qColors = { CPU: '#ef4444', DRAM: '#f59e0b', VGA: '#f8fafc', BOOT: '#22c55e' };
</script>

<div class="pc-visual" class:playing>
  <svg viewBox="0 0 820 300" width="100%" height="auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="POST signal diagnostic visual">
    <defs>
      <radialGradient id="pc-glow" cx="50%" cy="45%" r="60%">
        <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.18" />
        <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="pc-board" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1d2b24" />
        <stop offset="100%" stop-color="#0b1511" />
      </linearGradient>
      <pattern id="pc-grid" width="18" height="18" patternUnits="userSpaceOnUse">
        <path d="M18 0H0V18" fill="none" stroke="#4ade80" stroke-opacity="0.07" stroke-width="1" />
      </pattern>
      <filter id="pc-blur"><feGaussianBlur stdDeviation="5" /></filter>
    </defs>

    <ellipse cx="410" cy="150" rx="390" ry="140" fill="url(#pc-glow)" />

    {#if isDesktop}
      <!-- Motherboard -->
      <rect x="86" y="28" width="648" height="242" rx="14" fill="url(#pc-board)" stroke="#35634c" stroke-width="2" />
      <rect x="92" y="34" width="636" height="230" rx="11" fill="url(#pc-grid)" />
      <rect x="570" y="48" width="22" height="176" rx="3" fill="#0b1220" stroke="#64748b" stroke-width="1.5" />
      <rect x="602" y="48" width="22" height="176" rx="3" fill="#0b1220" stroke="#64748b" stroke-width="1.5" />
      <g fill="#f59e0b" opacity="0.5"><rect x="574" y="60" width="14" height="4" /><rect x="606" y="60" width="14" height="4" /></g>
      <rect x="500" y="65" width="26" height="145" rx="4" fill="#0b1220" stroke="#64748b" stroke-width="1.5" />
      <rect x="536" y="65" width="20" height="145" rx="4" fill="#0b1220" stroke="#64748b" stroke-width="1.5" />
      <rect x="130" y="70" width="150" height="150" rx="8" fill="#111827" stroke="#475569" stroke-width="2" />
      <g stroke="#64748b" stroke-width="2">
        <path d="M130 82H120 M130 98H120 M130 114H120 M130 130H120 M130 146H120 M130 162H120 M130 178H120 M130 194H120" />
        <path d="M280 82H292 M280 98H292 M280 114H292 M280 130H292 M280 146H292 M280 162H292 M280 178H292 M280 194H292" />
      </g>
      <text x="205" y="152" text-anchor="middle" class="pc-chip">CHIPSET</text>
      <text x="357" y="226" text-anchor="middle" class="pc-caption">MOTHERBOARD · POST DIAGNOSTICS</text>
      <!-- debug area -->
      {#if isQled}
        <g transform="translate(320 72)">
          <rect x="0" y="0" width="160" height="112" rx="10" fill="#0b1220" stroke="#475569" />
          <text x="80" y="20" text-anchor="middle" class="pc-caption">Q-LED / DEBUG</text>
          {#each qled as name, i}
            {@const on = entry?.indicator === name}
            <circle cx="25" cy={38 + i * 20} r={on ? 7 : 5} fill={on ? qColors[name] : '#1e293b'} stroke={qColors[name]} stroke-width="1.5" class:led-pulse={on && playing} />
            <text x="40" y={42 + i * 20} class="pc-led-label" fill={on ? qColors[name] : '#64748b'}>{name}</text>
            {#if on}<text x="113" y={42 + i * 20} class="pc-led-on">FAULT</text>{/if}
          {/each}
        </g>
      {:else}
        <g transform="translate(330 66)">
          <rect x="0" y="0" width="140" height="100" rx="10" fill="#080d14" stroke="#475569" stroke-width="1.5" />
          <text x="70" y="18" text-anchor="middle" class="pc-caption">POST DISPLAY</text>
          <text x="70" y="66" text-anchor="middle" class="pc-code" style={`font-size:${codeFont}px`}>{codeDisplay}</text>
          <text x="70" y="87" text-anchor="middle" class="pc-caption"> {isAudio ? 'POST BEEP' : 'DEBUG CODE'} </text>
        </g>
      {/if}
    {:else}
      <!-- Laptop -->
      <rect x="90" y="28" width="640" height="212" rx="16" fill="url(#pc-board)" stroke="#35634c" stroke-width="2" />
      <rect x="96" y="34" width="628" height="200" rx="12" fill="url(#pc-grid)" />
      <circle cx="162" cy="92" r="24" fill="#0b1220" stroke="#64748b" stroke-width="2" />
      <circle cx="162" cy="92" r="13" fill={isLed ? (ledLit ? ledColor : '#1e293b') : '#1e293b'} stroke={isLed ? '#fbbf24' : '#475569'} stroke-width="2" class:led-blink={playing && isLed} />
      <text x="162" y="136" text-anchor="middle" class="pc-caption">{isLed ? 'BATTERY / POWER LED' : 'DIAGNOSTIC LED'}</text>
      <rect x="298" y="66" width="156" height="100" rx="10" fill="#080d14" stroke="#475569" stroke-width="1.5" />
      <text x="376" y="86" text-anchor="middle" class="pc-caption">POST CODE</text>
      <text x="376" y="133" text-anchor="middle" class="pc-code pc-code--laptop" style={`font-size:${codeFont}px`}>{codeDisplay}</text>
      {#if isAudio}
        <g transform="translate(466 72)" class:wave-on={playing}>
          <path d="M8 24 L24 24 L32 14 L32 56 L24 44 L8 44 Z" fill="#fbbf24" />
          <path d="M42 24 Q54 34 42 44" fill="none" stroke="#fbbf24" stroke-width="3" />
          <path d="M50 17 Q68 34 50 51" fill="none" stroke="#fbbf24" stroke-opacity="0.65" stroke-width="3" />
          <path d="M58 10 Q84 34 58 58" fill="none" stroke="#fbbf24" stroke-opacity="0.35" stroke-width="3" />
        </g>
        <text x="560" y="148" text-anchor="middle" class="pc-caption">{signal === 'smartbeep' ? 'FSK SMART-BEEP' : 'AUDIBLE BEEP'}</text>
      {:else if isLed}
        <g transform="translate(455 118)">
          {#each Array.from({ length: 5 }) as _, i}
            <circle cx={i * 22} cy="0" r="6" fill="#1e293b" stroke="#475569" />
          {/each}
          <text x="44" y="28" text-anchor="middle" class="pc-caption">BLINK COUNT</text>
        </g>
      {:else if isQled}
        <g transform="translate(470 70)">
          {#each qled as name, i}
            {@const on = entry?.indicator === name}
            <circle cx="20" cy={i * 20} r={on ? 6 : 4} fill={on ? qColors[name] : '#1e293b'} stroke={qColors[name]} stroke-width="1.4" />
            <text x="34" y={i * 20 + 4} class="pc-led-label" fill={on ? qColors[name] : '#64748b'}>{name}</text>
          {/each}
        </g>
      {/if}
      <path d="M90 240 H730 L770 266 H50 Z" fill="#111827" stroke="#35634c" stroke-width="1.5" />
      <g stroke="#475569" stroke-width="1"><path d="M130 248H690 M140 256H680 M150 262H670" /></g>
    {/if}

    {#if playing && isAudio}
      <g class="sound-rings" transform="translate(410 36)" stroke="#fbbf24" fill="none" stroke-width="2">
        <circle r="6" /><circle r="16" opacity="0.6" /><circle r="27" opacity="0.3" />
      </g>
    {/if}
  </svg>
</div>

<style>
  .pc-visual { border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); background: radial-gradient(circle at 50% 35%, rgba(245,158,11,0.08), transparent 55%), var(--bg-elevated-2); overflow: hidden; }
  svg { display: block; max-height: 320px; }
  .pc-chip { fill: #cbd5e1; font: 700 16px var(--font-mono); letter-spacing: 1px; }
  .pc-caption { fill: #94a3b8; font: 600 17px var(--font-sans); letter-spacing: .3px; }
  .pc-code { fill: #fbbf24; font: 800 40px var(--font-mono); letter-spacing: 1px; }
  .pc-code--laptop { font-size: 34px; }
  .pc-led-label { font: 700 17px var(--font-mono); }
  .pc-led-on { fill: #fca5a5; font: 700 11px var(--font-sans); }
  .led-pulse { animation: led-pulse 0.7s ease-in-out infinite; }
  .led-blink { animation: led-blink 0.5s steps(2, end) infinite; }
  .pc-visual.playing .sound-rings { animation: sound-pulse 0.9s ease-out infinite; }
  @keyframes led-pulse { 50% { opacity: .25; filter: drop-shadow(0 0 8px currentColor); } }
  @keyframes led-blink { 50% { opacity: .15; } }
  @keyframes sound-pulse { 0% { opacity: .9; transform: translate(410px, 36px) scale(.8); } 100% { opacity: 0; transform: translate(410px, 36px) scale(1.35); } }
  @media (max-width: 620px) { svg { max-height: 230px; } }
</style>
