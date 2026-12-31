<script>
  import { onDestroy } from 'svelte';
  import Card from '../components/Card.svelte';
  import HelpButton from '../components/HelpButton.svelte';
  import SectionHelpModal from '../components/SectionHelpModal.svelte';
  import { getStrings } from '../strings.svelte.js';
  import { POSTCODE_PLATFORMS, POSTCODE_STATS } from './database.js';
  import PostSignalVisual from './PostSignalVisual.svelte';
  import { playCodeAudio, canPlayAudio, ledSequence } from './audio.js';
  import { Monitor, Laptop, Search, Volume2, Square, Play, ChevronDown, ExternalLink, ShieldAlert, Info, Keyboard } from '@lucide/svelte';

  const strings = $derived(getStrings());
  const T = (key, fallback = '') => strings.postcodes?.[key] ?? fallback;

  let platformId = $state('laptop');
  let brandId = $state('');
  let modelId = $state('');
  let codeId = $state('');
  let category = $state('all');
  let query = $state('');
  let viewing = $state(''); // selected code, also used by the detail panel
  let playing = $state(false);
  let ledLit = $state(false);
  let ledColor = $state('#f59e0b');
  let visibleLimit = $state(50);
  let showHelp = $state(false);
  let playbackNote = $state('');
  let audioHandle = null;
  let timers = [];

  const platform = $derived(POSTCODE_PLATFORMS.find((p) => p.id === platformId) || POSTCODE_PLATFORMS[0]);
  const brands = $derived((platform?.brands || []).filter((b) => b.models.length));
  const brand = $derived(brands.find((b) => b.id === brandId) || brands[0]);
  const models = $derived(brand?.models || []);
  const model = $derived(models.find((m) => m.id === modelId) || models[0]);
  const entries = $derived(model?.codes || []);
  const categories = $derived([...new Set(entries.map((e) => e.category).filter(Boolean))]);
  const filtered = $derived(entries.filter((e) => category === 'all' || e.category === category));
  const visibleCodes = $derived(filtered.slice(0, visibleLimit));
  const selected = $derived(entries.find((e) => e.code === viewing) || entries[0] || null);
  const isAudio = $derived(model?.signal === 'beep' || model?.signal === 'smartbeep');
  const canPlay = $derived(selected ? (isAudio ? canPlayAudio(model, selected) : true) : false);
  const confidence = $derived(selected?.confidence || model?.confidence || 'official');

  const searchResults = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out = [];
    for (const p of POSTCODE_PLATFORMS) {
      for (const b of p.brands) {
        for (const m of b.models) {
          for (const e of m.codes) {
            const hay = `${e.code} ${e.meaning} ${e.category || ''} ${e.action || ''} ${m.name} ${m.series || ''} ${b.name}`.toLowerCase();
            if (hay.includes(q)) {
              out.push({ platformId: p.id, brandId: b.id, modelId: m.id, code: e.code, meaning: e.meaning, modelName: m.name, brandName: b.name });
              if (out.length >= 120) return out;
            }
          }
        }
      }
    }
    return out;
  });

  $effect(() => {
    if (!entries.length) return;
    if (!entries.some((e) => e.code === viewing)) viewing = entries[0].code;
  });

  function stopPlayback() {
    audioHandle?.stop?.();
    audioHandle = null;
    for (const id of timers) clearTimeout(id);
    timers = [];
    playing = false;
    ledLit = false;
  }

  onDestroy(stopPlayback);

  function pickPlatform(id) {
    stopPlayback();
    platformId = id;
    query = '';
    const p = POSTCODE_PLATFORMS.find((x) => x.id === id);
    const b = p?.brands.find((x) => x.models.length);
    brandId = b?.id || '';
    modelId = b?.models[0]?.id || '';
    codeId = b?.models[0]?.codes[0]?.code || '';
    viewing = codeId;
    category = 'all';
    visibleLimit = 50;
  }
  function pickBrand(id) {
    stopPlayback();
    brandId = id;
    const b = brands.find((x) => x.id === id);
    modelId = b?.models[0]?.id || '';
    viewing = b?.models[0]?.codes[0]?.code || '';
    codeId = viewing;
    category = 'all';
    visibleLimit = 50;
  }
  function pickModel(id) {
    stopPlayback();
    modelId = id;
    const m = models.find((x) => x.id === id);
    viewing = m?.codes[0]?.code || '';
    codeId = viewing;
    category = 'all';
    visibleLimit = 50;
  }
  function pickCode(c) {
    if (viewing === c) return;
    stopPlayback();
    viewing = c;
    playbackNote = '';
  }
  function pickSearchResult(r) {
    stopPlayback();
    platformId = r.platformId;
    brandId = r.brandId;
    modelId = r.modelId;
    viewing = r.code;
    codeId = r.code;
    category = 'all';
    query = '';
    visibleLimit = 50;
  }
  function pickCategory(c) {
    stopPlayback();
    category = c;
    visibleLimit = 50;
  }

  function playSelected() {
    if (!model || !selected || playing) return;
    stopPlayback();
    playbackNote = '';
    if (isAudio) {
      const handle = playCodeAudio(model, selected);
      if (!handle) { playbackNote = T('wildcard', 'Wildcard code cannot be played'); return; }
      audioHandle = handle;
      playing = true;
      timers.push(setTimeout(() => { playing = false; audioHandle = null; }, handle.duration + 120));
    } else {
      const seq = ledSequence(model, selected);
      if (!seq.length) return;
      playing = true;
      let at = 80;
      for (const step of seq) {
        const color = step.color === 'amber' ? '#f59e0b' : step.color === 'white' ? '#f8fafc' : step.color;
        const show = () => { ledLit = true; ledColor = color || '#f59e0b'; };
        const hide = () => { ledLit = false; };
        timers.push(setTimeout(show, at));
        timers.push(setTimeout(hide, at + 240));
        at += 330;
      }
      timers.push(setTimeout(() => { playing = false; ledLit = false; }, at + 260));
    }
  }

  const total = POSTCODE_STATS;
  const signalLabel = $derived(T('signalTypes', {})?.[model?.signal] || T(`signal_${model?.signal}`, model?.signal || ''));
  const sev = (s) => T('severity', {})?.[s] || s;
</script>

<Card title={T('title', 'POST Codes')}>
  {#snippet actions()}
    <HelpButton onclick={() => (showHelp = true)} />
  {/snippet}

  <div class="pc-intro">
    <div>
      <p class="pc-sub">{T('subtitle', 'Boot diagnostics: beep codes, LED blink patterns and Q-LED / Debug LEDs')}</p>
      <p class="pc-desc">{T('intro', '')}</p>
    </div>
    <div class="pc-stats">
      <div><b>{total.platforms}</b><span>{T('platformsLabel', 'platforms')}</span></div>
      <div><b>{total.brands}</b><span>{T('brandsCount', 'manufacturers')}</span></div>
      <div><b>{total.models}</b><span>{T('modelsCount', 'models')}</span></div>
      <div><b>{total.codes}</b><span>{T('codesCount', 'codes')}</span></div>
    </div>
  </div>

  <!-- Platform cards -->
  <div class="pc-platforms">
    {#each POSTCODE_PLATFORMS as p (p.id)}
      <button type="button" class="pc-platform" class:active={platformId === p.id} onclick={() => pickPlatform(p.id)}>
        {#if p.icon === 'desktop'}<Monitor size={22} />{:else}<Laptop size={22} />{/if}
        <span>
          <strong>{T(`platforms`, {})?.[p.id] || p.name}</strong>
          <small>{T(`platformHints`, {})?.[p.id] || p.subtitle}</small>
        </span>
      </button>
    {/each}
  </div>

  <div class="pc-search">
    <Search size={16} />
    <input type="search" bind:value={query} placeholder={T('searchPlaceholder', 'Search…')} aria-label={T('searchPlaceholder', 'Search…')} />
    {#if query}<button type="button" class="pc-clear" onclick={() => (query = '')}>×</button>{/if}
  </div>

  {#if query.trim()}
    <div class="pc-search-results">
      <div class="pc-section-title">{T('searchResults', 'Search results')} <span>{searchResults.length}{searchResults.length >= 120 ? '+' : ''}</span></div>
      {#if searchResults.length === 0}
        <div class="pc-empty">{T('noResults', 'Nothing found')}</div>
      {:else}
        <div class="pc-result-list">
          {#each searchResults as r (r.platformId + r.brandId + r.modelId + r.code)}
            <button type="button" class="pc-result" onclick={() => pickSearchResult(r)}>
              <code>{r.code}</code>
              <span><b>{r.meaning}</b><small>{r.brandName} · {r.modelName}</small></span>
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {:else}
    <div class="pc-brand-row">
      <span class="pc-label">{T('brands', 'Manufacturer')}</span>
      <div class="pc-chips">
        {#each brands as b (b.id)}
          <button type="button" class:active={brand.id === b.id} onclick={() => pickBrand(b.id)}>{b.name}<small>{b.models.length}</small></button>
        {/each}
      </div>
    </div>

    <div class="pc-model-row">
      <span class="pc-label">{T('models', 'Model / family')}</span>
      <div class="pc-models">
        {#each models as m (m.id)}
          <button type="button" class="pc-model" class:active={model.id === m.id} onclick={() => pickModel(m.id)}>
            <strong>{m.name}</strong>
            <small>{m.series}</small>
            <span class="pc-model-meta">
              <i class="dot {m.confidence}"></i>{T('confidence', {})?.[m.confidence] || m.confidence}
              <em>{m.codes.length} {T('codesCount', 'codes')}</em>
            </span>
          </button>
        {/each}
      </div>
    </div>
  {/if}

  {#if model && selected}
    <div class="pc-detail-head">
      <div>
        <div class="pc-model-name">{model.name} <span class="pc-signal-badge {model.signal}">{signalLabel}</span></div>
        <p>{model.series}</p>
      </div>
      <div class="pc-badges">
        <span class="pc-conf {model.confidence}"><i></i>{T('confidence', {})?.[model.confidence] || model.confidence}</span>
        <a href={model.sourceUrl} target="_blank" rel="noreferrer">{T('source', 'Source')} <ExternalLink size={12} /></a>
      </div>
    </div>

    {#if model.warning}
      <div class="pc-warning"><ShieldAlert size={16} /><span><b>{T('modelWarning', 'Important')}:</b> {model.warning}</span></div>
    {/if}

    <div class="pc-hero">
      <PostSignalVisual platform={platformId} {model} entry={selected} {playing} {ledLit} {ledColor} />
      <div class="pc-play-panel">
        <div class="pc-kicker">{T('selectedCode', 'Selected code')}</div>
        <div class="pc-big-code">{selected.code}</div>
        <div class="pc-meaning"><b>{T('meaning', 'What it means')}</b><span>{selected.meaning}</span></div>
        <div class="pc-action"><b>{T('action', 'What to do')}</b><span>{selected.action || T('noAction', 'No additional steps.')}</span></div>
        <div class="pc-play-row">
          {#if playing}
            <button type="button" class="pc-play stop" onclick={stopPlayback}><Square size={15} /> {T('stop', 'Stop')}</button>
          {:else}
            <button type="button" class="pc-play" onclick={playSelected} disabled={!canPlay} title={!canPlay ? T('wildcard', 'Wildcard') : ''}>
              {#if isAudio}<Volume2 size={17} />{:else}<Play size={17} />{/if}
              {isAudio ? T('playSound', 'Play sound') : T('playLed', 'Play LED code')}
            </button>
          {/if}
          <span class="pc-play-hint">
            {#if playing}{T('playing', 'Playing…')}
            {:else if isAudio && !canPlay}{T('wildcard', 'Wildcard code cannot be played')}
            {:else if isAudio}{model.signal === 'smartbeep' ? 'FSK · 18 tones' : 'beep sequence'}
            {:else}{T('ledHint', 'LED sequence')}{/if}
          </span>
        </div>
        {#if isAudio && model.signal === 'smartbeep' && selected.code.length > 0}
          <div class="pc-fsk-hint"><Info size={12} /> {T('fskHint', 'Exact FSK audio code')}</div>
        {/if}
        {#if playbackNote}<div class="pc-play-error">{playbackNote}</div>{/if}
      </div>
    </div>

    <div class="pc-code-header">
      <div class="pc-section-title">{T('codes', 'Codes')} <span>{filtered.length}{filtered.length !== entries.length ? ` / ${entries.length}` : ''}</span></div>
      {#if categories.length > 1}
        <div class="pc-categories">
          <button type="button" class:active={category === 'all'} onclick={() => pickCategory('all')}>{T('allCategories', 'All categories')}</button>
          {#each categories as c (c)}
            <button type="button" class:active={category === c} onclick={() => pickCategory(c)}>{c}</button>
          {/each}
        </div>
      {/if}
    </div>

    <div class="pc-code-list">
      {#each visibleCodes as e (e.code)}
        <button type="button" class="pc-code-row" class:active={viewing === e.code} onclick={() => pickCode(e.code)}>
          <code>{e.code}</code>
          <span class="pc-code-meaning">{e.meaning}</span>
          <span class="pc-severity {e.severity || 'info'}">{sev(e.severity || 'info')}</span>
        </button>
      {:else}
        <div class="pc-empty">{T('noResults', 'Nothing found')}</div>
      {/each}
    </div>
    {#if filtered.length > visibleLimit}
      <div class="pc-more"><button type="button" class="pc-more-btn" onclick={() => (visibleLimit += 100)}>{T('showMore', 'Show more')} <ChevronDown size={14} /></button></div>
    {/if}

    <div class="pc-footnote">
      <Info size={13} />
      <span>{T('disclaimer', '')}</span>
    </div>
  {/if}
</Card>

<SectionHelpModal open={showHelp} onClose={() => (showHelp = false)} title={T('title', 'POST Codes')}>
  <h3>{T('title', 'POST Codes')}</h3>
  <p>{T('intro', '')}</p>
  <h3>{T('brands', 'Manufacturer')} → {T('models', 'Model')} → {T('codes', 'Codes')}</h3>
  <p>{T('signalTypes', {})?.smartbeep}: {T('fskHint', '')}</p>
  <p>{T('signalTypes', {})?.beep}: {T('beepHint', '')}</p>
  <p>{T('signalTypes', {})?.led}: {T('ledHint', '')}</p>
  <p>{T('playHint', '')}</p>
  <p>{T('license', 'Lenovo Smart-Beep: lenigma (MIT)')} · <a href="https://github.com/gebruder/lenigma" target="_blank" rel="noreferrer">github.com/gebruder/lenigma</a></p>
  <p>{T('disclaimer', '')}</p>
</SectionHelpModal>

<style>
  .pc-intro { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--space-4); flex-wrap: wrap; }
  .pc-sub { color: var(--accent); font-weight: 700; font-size: var(--font-size-base); margin: 0 0 4px; }
  .pc-desc { color: var(--text-muted); font-size: var(--font-size-sm); max-width: 720px; margin: 0; line-height: 1.5; }
  .pc-stats { display: flex; gap: var(--space-2); flex-wrap: wrap; }
  .pc-stats div { min-width: 68px; padding: 8px 11px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-elevated-2); text-align: center; }
  .pc-stats b { display: block; color: var(--accent); font-family: var(--font-mono); font-size: 20px; line-height: 1; }
  .pc-stats span { display: block; color: var(--text-muted); font-size: 10px; margin-top: 3px; }
  .pc-platforms { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin: var(--space-4) 0; }
  .pc-platform { display: flex; gap: 10px; align-items: center; text-align: left; padding: 12px 14px; border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); background: var(--bg-elevated-2); color: var(--text-secondary); transition: border-color var(--transition-fast), background var(--transition-fast); }
  .pc-platform:hover { border-color: var(--border-strong); color: var(--text-primary); }
  .pc-platform.active { border-color: var(--accent); background: var(--accent-dim); color: var(--accent); }
  .pc-platform span { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .pc-platform strong { font-size: var(--font-size-sm); }
  .pc-platform small { color: var(--text-muted); font-size: 11px; line-height: 1.3; }
  .pc-search { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-elevated-2); color: var(--text-muted); }
  .pc-search:focus-within { border-color: var(--accent); }
  .pc-search input { flex: 1; min-width: 0; background: transparent; border: none; outline: none; color: var(--text-primary); font-size: var(--font-size-sm); }
  .pc-clear { color: var(--text-muted); font-size: 18px; line-height: 1; padding: 0 4px; }
  .pc-brand-row, .pc-model-row { margin-top: var(--space-4); }
  .pc-label { display: block; color: var(--text-muted); font-size: 10px; text-transform: uppercase; letter-spacing: .7px; font-weight: 700; margin-bottom: 6px; }
  .pc-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .pc-chips button { padding: 6px 11px; border: 1px solid var(--border-subtle); border-radius: 999px; background: var(--bg-elevated-2); color: var(--text-secondary); font-size: var(--font-size-sm); font-weight: 600; }
  .pc-chips button:hover { border-color: var(--border-strong); color: var(--text-primary); }
  .pc-chips button.active { background: var(--accent-dim); border-color: var(--accent); color: var(--accent); }
  .pc-chips small { margin-left: 5px; opacity: .6; font-family: var(--font-mono); }
  .pc-models { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; }
  .pc-model { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; text-align: left; padding: 10px 12px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-elevated-2); color: var(--text-secondary); }
  .pc-model:hover { border-color: var(--border-strong); }
  .pc-model.active { border-color: var(--accent); background: var(--accent-dim); }
  .pc-model strong { font-size: var(--font-size-sm); color: var(--text-primary); }
  .pc-model small { font-size: 11px; color: var(--text-muted); line-height: 1.3; }
  .pc-model-meta { display: flex; align-items: center; gap: 5px; font-size: 10px; color: var(--text-muted); margin-top: 3px; }
  .pc-model-meta em { margin-left: auto; font-family: var(--font-mono); font-style: normal; color: var(--accent); }
  .dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; background: var(--success); }
  .dot.community { background: var(--warning); }
  .dot.unverified { background: var(--danger); }
  .pc-detail-head { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--space-3); margin-top: var(--space-5); padding-top: var(--space-4); border-top: 1px solid var(--border-subtle); flex-wrap: wrap; }
  .pc-model-name { font-size: var(--font-size-lg); font-weight: 700; color: var(--text-primary); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .pc-detail-head p { margin: 3px 0 0; color: var(--text-muted); font-size: var(--font-size-sm); }
  .pc-badges { display: flex; align-items: center; gap: 10px; font-size: 11px; flex-wrap: wrap; }
  .pc-badges a { color: var(--accent); display: inline-flex; align-items: center; gap: 3px; }
  .pc-conf { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border: 1px solid var(--border-subtle); border-radius: 999px; color: var(--text-muted); }
  .pc-conf i { width: 6px; height: 6px; border-radius: 50%; background: var(--success); }
  .pc-conf.community i { background: var(--warning); }
  .pc-conf.unverified i { background: var(--danger); }
  .pc-signal-badge { font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 999px; background: var(--bg-elevated-2); border: 1px solid var(--border-subtle); color: var(--text-muted); }
  .pc-signal-badge.smartbeep, .pc-signal-badge.beep { color: var(--accent); border-color: var(--accent); }
  .pc-warning { display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; margin-top: var(--space-3); border: 1px solid rgba(255,167,38,.25); border-radius: var(--radius-md); background: rgba(255,167,38,.07); color: var(--warning); font-size: var(--font-size-sm); line-height: 1.4; }
  .pc-hero { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(260px, 0.9fr); gap: var(--space-4); align-items: stretch; margin-top: var(--space-4); }
  .pc-play-panel { display: flex; flex-direction: column; gap: 9px; padding: var(--space-4); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); background: var(--bg-elevated-2); min-width: 0; }
  .pc-kicker { color: var(--text-muted); font-size: 10px; text-transform: uppercase; letter-spacing: .8px; font-weight: 700; }
  .pc-big-code { color: var(--accent); font-family: var(--font-mono); font-size: clamp(24px, 4vw, 38px); line-height: 1; font-weight: 800; overflow-wrap: anywhere; }
  .pc-meaning, .pc-action { display: flex; flex-direction: column; gap: 2px; }
  .pc-meaning b, .pc-action b { color: var(--text-muted); font-size: 10px; text-transform: uppercase; letter-spacing: .5px; }
  .pc-meaning span { color: var(--text-primary); font-size: var(--font-size-sm); line-height: 1.4; }
  .pc-action span { color: var(--text-secondary); font-size: 11px; line-height: 1.45; white-space: pre-line; max-height: 100px; overflow: auto; }
  .pc-play-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 2px; }
  .pc-play { display: inline-flex; align-items: center; gap: 7px; padding: 8px 13px; border: 1px solid var(--accent); border-radius: var(--radius-md); color: #111; background: var(--accent); font-weight: 700; font-size: var(--font-size-sm); }
  .pc-play:hover { filter: brightness(1.08); }
  .pc-play:disabled { opacity: .4; cursor: not-allowed; }
  .pc-play.stop { background: rgba(239,68,68,.15); border-color: #ef4444; color: #fca5a5; }
  .pc-play-hint { color: var(--text-muted); font-size: 10px; }
  .pc-fsk-hint { display: flex; align-items: center; gap: 5px; color: var(--text-muted); font-size: 10px; border-top: 1px solid var(--border-subtle); padding-top: 6px; }
  .pc-play-error { color: var(--warning); font-size: 11px; }
  .pc-code-header { margin-top: var(--space-4); }
  .pc-section-title { color: var(--accent); font-size: 11px; text-transform: uppercase; letter-spacing: .6px; font-weight: 800; display: flex; align-items: center; gap: 7px; }
  .pc-section-title span { color: var(--text-muted); font-family: var(--font-mono); font-weight: 400; }
  .pc-categories { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 8px; }
  .pc-categories button { padding: 4px 8px; border: 1px solid var(--border-subtle); border-radius: 999px; color: var(--text-muted); background: var(--bg-elevated-2); font-size: 10px; }
  .pc-categories button.active { color: var(--accent); border-color: var(--accent); background: var(--accent-dim); }
  .pc-code-list { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; max-height: 480px; overflow: auto; padding-right: 3px; }
  .pc-code-row { display: grid; grid-template-columns: 88px minmax(0, 1fr) auto; align-items: center; gap: 10px; text-align: left; padding: 7px 10px; border: 1px solid transparent; border-radius: var(--radius-md); background: var(--bg-elevated-2); color: var(--text-secondary); }
  .pc-code-row:hover { border-color: var(--border-strong); }
  .pc-code-row.active { border-color: var(--accent); background: var(--accent-dim); }
  .pc-code-row code { color: var(--accent); font-family: var(--font-mono); font-weight: 700; font-size: var(--font-size-sm); overflow-wrap: anywhere; }
  .pc-code-meaning { font-size: var(--font-size-sm); line-height: 1.35; }
  .pc-severity { font-size: 10px; color: var(--text-muted); font-weight: 600; }
  .pc-severity.critical, .pc-severity.error { color: #fca5a5; }
  .pc-severity.warn { color: var(--warning); }
  .pc-more { text-align: center; margin-top: 8px; }
  .pc-more-btn { display: inline-flex; align-items: center; gap: 4px; padding: 6px 11px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-elevated-2); color: var(--accent); font-size: 11px; }
  .pc-empty { padding: 20px; text-align: center; color: var(--text-muted); font-size: var(--font-size-sm); }
  .pc-search-results { margin-top: var(--space-3); padding: var(--space-3); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); background: var(--bg-elevated-2); }
  .pc-result-list { display: flex; flex-direction: column; gap: 4px; max-height: 280px; overflow: auto; margin-top: 8px; }
  .pc-result { display: flex; align-items: center; gap: 10px; text-align: left; padding: 7px 9px; border-radius: var(--radius-md); background: var(--bg-base); color: var(--text-secondary); }
  .pc-result:hover { background: var(--accent-dim); }
  .pc-result code { color: var(--accent); font-family: var(--font-mono); font-weight: 700; min-width: 56px; }
  .pc-result span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .pc-result b { font-size: var(--font-size-sm); font-weight: 500; line-height: 1.3; }
  .pc-result small { color: var(--text-muted); font-size: 10px; }
  .pc-footnote { display: flex; gap: 7px; align-items: flex-start; margin-top: var(--space-4); padding-top: var(--space-3); border-top: 1px solid var(--border-subtle); color: var(--text-muted); font-size: 11px; line-height: 1.45; }
  .pc-footnote svg { flex-shrink: 0; margin-top: 2px; }
  @media (max-width: 900px) {
    .pc-platforms { grid-template-columns: 1fr; }
    .pc-hero { grid-template-columns: 1fr; }
    .pc-code-row { grid-template-columns: 70px minmax(0, 1fr); }
    .pc-severity { grid-column: 2; }
  }
</style>
