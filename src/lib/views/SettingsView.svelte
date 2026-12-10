<script>
  import { onMount } from 'svelte';
  import { invoke } from '@tauri-apps/api/core';
  import Card from '../components/Card.svelte';
  import Button from '../components/Button.svelte';
  import { getStrings } from '../strings.svelte.js';
  import { uiScaleStore } from '../stores/uiScale.svelte.js';
  import { themeStore } from '../stores/theme.svelte.js';

  const strings = $derived(getStrings());

  let cacheSize = $state(0);
  let clearing = $state(false);
  let cleared = $state(false);

  let favSize = $state(0);
  let favClearing = $state(false);
  let favCleared = $state(false);

  let guidesSize = $state(0);
  let guidesClearing = $state(false);
  let guidesCleared = $state(false);

  let dbSize = $state(0);
  let dbClearing = $state(false);
  let dbCleared = $state(false);
  // The database can live in a user-selected folder; without passing it, the
  // Settings block always reported 0 B and "Clear" removed nothing.
  let dbPath = $state(localStorage.getItem('canifol_db_path') || '');

  const theme = $derived(themeStore.current);
  function setTheme(name) {
    themeStore.set(name);
  }

  function formatBytes(bytes) {
    if (bytes === 0) return `0 ${strings.units.b}`;
    if (bytes < 1024) return `${bytes} ${strings.units.b}`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ${strings.units.kb}`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} ${strings.units.mb}`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} ${strings.units.gb}`;
  }

  async function loadCacheSize() {
    try { cacheSize = await invoke('get_cache_size'); } catch (e) { console.error(e); }
  }
  async function loadFavSize() {
    try { favSize = await invoke('get_favorites_size'); } catch (e) { console.error(e); }
  }
  async function loadGuidesSize() {
    try { guidesSize = await invoke('get_guides_cache_size'); } catch (e) { console.error(e); }
  }
  async function loadDbSize() {
    try { dbSize = await invoke('get_database_size', { path: dbPath || null }); } catch (e) { console.error(e); }
  }

  async function clearCache() {
    if (!confirm(strings.settings.confirmClear)) return;
    clearing = true;
    try {
      await invoke('clear_cache');
      await loadCacheSize();
      cleared = true;
      setTimeout(() => (cleared = false), 2000);
    } catch (e) { console.error(e); alert('Error: ' + e); }
    finally { clearing = false; }
  }

  async function clearFavorites() {
    if (!confirm(strings.settings.confirmClearFavorites)) return;
    favClearing = true;
    try {
      await invoke('clear_favorites');
      await loadFavSize();
      favCleared = true;
      setTimeout(() => (favCleared = false), 2000);
    } catch (e) { console.error(e); alert('Error: ' + e); }
    finally { favClearing = false; }
  }

  async function clearGuides() {
    if (!confirm(strings.settings.confirmClearGuides)) return;
    guidesClearing = true;
    try {
      await invoke('clear_guides_cache');
      await loadGuidesSize();
      guidesCleared = true;
      setTimeout(() => (guidesCleared = false), 2000);
    } catch (e) { console.error(e); alert('Error: ' + e); }
    finally { guidesClearing = false; }
  }

  async function clearDb() {
    if (!confirm(strings.database.localDbHint + ' ' + strings.database.clear + '?')) return;
    dbClearing = true;
    try {
      await invoke('clear_database', { path: dbPath || null });
      await loadDbSize();
      dbCleared = true;
      setTimeout(() => (dbCleared = false), 2000);
    } catch (e) { console.error(e); alert('Error: ' + e); }
    finally { dbClearing = false; }
  }

  function setScale(value) {
    uiScaleStore.set(value);
  }

  onMount(() => {
    loadCacheSize();
    loadFavSize();
    loadGuidesSize();
    loadDbSize();
  });
</script>

<Card title={strings.settings.title}>
  <div class="settings">
    <div class="section">
      <div class="section__title">{strings.settings.themeTitle}</div>
      <div class="section__hint">{strings.settings.themeHint}</div>
      <div class="theme-grid">
        {#each themeStore.themes as t (t.id)}
          <button class="theme-btn theme-btn--card" class:active={theme === t.id} onclick={() => setTheme(t.id)}>
            <span class="theme-swatch theme-swatch--{t.id}"></span>
            <span>{strings.settings[t.labelKey] || t.id}</span>
          </button>
        {/each}
      </div>
    </div>

    <div class="section">
      <div class="section__title">{strings.settings.scaleTitle}</div>
      <div class="section__hint">{strings.settings.scaleHint}</div>
      <div class="scale-control">
        <input
          type="range" min="70" max="200" step="5"
          value={uiScaleStore.current}
          oninput={(e) => setScale(parseInt(e.currentTarget.value, 10))}
          class="scale-slider"
        />
        <div class="scale-value">{uiScaleStore.current}%</div>
      </div>
      <div class="scale-presets">
        {#each [80, 90, 100, 110, 125, 150, 175, 200] as preset}
          <button class="preset-btn" class:active={uiScaleStore.current === preset}
            onclick={() => setScale(preset)}>{preset}%</button>
        {/each}
      </div>
    </div>

    <div class="section">
      <div class="section__title">{strings.settings.cacheTitle}</div>
      <div class="section__hint">{strings.settings.cacheHint}</div>
      <div class="cache-row">
        <div class="cache-info">
          <span class="cache-info__label">{strings.settings.cacheSize}:</span>
          <span class="cache-info__value">
            {cacheSize > 0 ? formatBytes(cacheSize) : strings.settings.cacheEmpty}
          </span>
        </div>
        <Button variant={cacheSize > 0 ? 'secondary' : 'ghost'} size="sm"
          onclick={clearCache} loading={clearing} disabled={cacheSize === 0}>
          {cleared ? strings.settings.cacheCleared : strings.buttons.clearCache}
        </Button>
      </div>
    </div>

    <div class="section">
      <div class="section__title">{strings.settings.favoritesCacheTitle}</div>
      <div class="section__hint">{strings.settings.favoritesCacheHint}</div>
      <div class="cache-row">
        <div class="cache-info">
          <span class="cache-info__label">{strings.settings.cacheSize}:</span>
          <span class="cache-info__value">
            {favSize > 0 ? formatBytes(favSize) : strings.settings.cacheEmpty}
          </span>
        </div>
        <div class="cache-buttons">
          <Button variant={favSize > 0 ? 'danger' : 'ghost'} size="sm"
            onclick={clearFavorites} loading={favClearing} disabled={favSize === 0}>
            {favCleared ? strings.settings.cacheCleared : strings.settings.clearFavorites}
          </Button>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section__title">{strings.settings.guidesCacheTitle}</div>
      <div class="section__hint">{strings.settings.guidesCacheHint}</div>
      <div class="cache-row">
        <div class="cache-info">
          <span class="cache-info__label">{strings.settings.cacheSize}:</span>
          <span class="cache-info__value">
            {guidesSize > 0 ? formatBytes(guidesSize) : strings.settings.cacheEmpty}
          </span>
        </div>
        <Button variant={guidesSize > 0 ? 'secondary' : 'ghost'} size="sm"
          onclick={clearGuides} loading={guidesClearing} disabled={guidesSize === 0}>
          {guidesCleared ? strings.settings.cacheCleared : strings.settings.clearGuides}
        </Button>
      </div>
    </div>

    <div class="section">
      <div class="section__title">{strings.database.localDbTitle}</div>
      <div class="section__hint">{strings.database.localDbHint}</div>
      <div class="cache-row">
        <div class="cache-info">
          <span class="cache-info__label">{strings.database.size}:</span>
          <span class="cache-info__value">
            {dbSize > 0 ? formatBytes(dbSize) : strings.database.empty}
          </span>
        </div>
        <Button variant={dbSize > 0 ? 'danger' : 'ghost'} size="sm"
          onclick={clearDb} loading={dbClearing} disabled={dbSize === 0}>
          {dbCleared ? strings.database.cleared : strings.database.clear}
        </Button>
      </div>
    </div>
  </div>
</Card>

<style>
  .settings { display: flex; flex-direction: column; gap: var(--space-5); }
  .section { display: flex; flex-direction: column; gap: var(--space-3); padding-bottom: var(--space-4); border-bottom: 1px solid var(--border-subtle); }
  .section:last-of-type { border-bottom: none; padding-bottom: 0; }
  .section__title { font-size: var(--font-size-base); font-weight: 600; color: var(--text-primary); }
  .section__hint { font-size: var(--font-size-sm); color: var(--text-muted); line-height: 1.5; }

  .theme-switcher { display: flex; gap: var(--space-2); }
  .theme-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--space-2); }
  .theme-btn--card { display: flex; align-items: center; gap: var(--space-2); text-align: left; }
  .theme-swatch { width: 22px; height: 22px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); flex-shrink: 0; }
  .theme-swatch--amber { background: linear-gradient(135deg, #1c1b1a 50%, #f5b83d 50%); }
  .theme-swatch--graphite { background: linear-gradient(135deg, #14171c 50%, #7dd3fc 50%); }
  .theme-swatch--ocean { background: linear-gradient(135deg, #0a1220 50%, #38bdf8 50%); }
  .theme-swatch--forest { background: linear-gradient(135deg, #0f1713 50%, #4ade80 50%); }
  .theme-swatch--light { background: linear-gradient(135deg, #faf8f5 50%, #d97706 50%); }
  .theme-btn {
    flex: 1;
    padding: 10px 16px;
    background: var(--bg-elevated-2);
    color: var(--text-secondary);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    font-size: var(--font-size-base);
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
  }
  .theme-btn:hover { border-color: var(--border-strong); }
  .theme-btn.active {
    background: var(--accent-dim);
    color: var(--accent);
    border-color: var(--accent);
  }

  .scale-control { display: flex; align-items: center; gap: var(--space-3); }
  .scale-slider { flex: 1; accent-color: var(--accent); }
  .scale-value { min-width: 60px; text-align: right; font-family: var(--font-mono); font-weight: 600; color: var(--accent); }

  .scale-presets { display: flex; gap: var(--space-2); flex-wrap: wrap; }
  .preset-btn { min-height: 36px; padding: 0 var(--space-3); border-radius: var(--radius-md); font-size: var(--font-size-sm); color: var(--text-secondary); background: var(--bg-elevated-2); border: 1px solid var(--border-subtle); }
  .preset-btn:hover { color: var(--text-primary); border-color: var(--border-strong); }
  .preset-btn.active { background: var(--accent-dim); color: var(--accent); border-color: var(--accent); }

  .cache-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
  .cache-info { display: flex; gap: var(--space-2); align-items: baseline; }
  .cache-info__label { font-size: var(--font-size-sm); color: var(--text-muted); }
  .cache-info__value { font-family: var(--font-mono); font-size: var(--font-size-base); color: var(--text-primary); font-weight: 600; }
  .cache-buttons { display: flex; gap: var(--space-2); flex-wrap: wrap; }
</style>