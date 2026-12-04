<script>
  import { getStrings } from '../strings.svelte.js';
  import { getChipProfile } from './chips/profiles.js';
  import { listAllChips } from './chips/registry.js';
  import { Search, X, Cpu, Plus } from '@lucide/svelte';

  let { open = false, onClose = () => {}, onSelect = () => {} } = $props();

  const strings = $derived(getStrings());
  const b = $derived(strings?.bench?.bench ?? strings?.bench ?? {});

  let query = $state('');
  let category = $state('all');
  let searchInput = $state(null);

  $effect(() => {
    if (open) {
      queueMicrotask(() => searchInput?.focus());
    }
  });

  const CATEGORIES = [
    { id: 'all', labelKey: 'bench.filters.all' },
    { id: 'power', labelKey: 'bench.filters.power' },
    { id: 'timer', labelKey: 'bench.filters.timer' },
    { id: 'logic', labelKey: 'bench.filters.logic' },
    { id: 'mcu', labelKey: 'bench.filters.mcu' },
    { id: 'driver', labelKey: 'bench.filters.driver' },
    { id: 'analog', labelKey: 'bench.filters.analog' },
    { id: 'other', labelKey: 'bench.filters.other' }
  ];

  function categoryOf(chipId) {
    const kind = getChipProfile(chipId).kind;
    if (kind === 'regulator') return 'power';
    if (kind === 'timer555' || kind === 'pwm') return 'timer';
    if (kind === 'logic') return 'logic';
    if (kind === 'mcu') return 'mcu';
    if (kind === 'driver') return 'driver';
    if (kind === 'opamp' || kind === 'optocoupler') return 'analog';
    return 'other';
  }

  const chips = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return listAllChips().filter((chip) => {
      if (category !== 'all' && categoryOf(chip.chipId) !== category) return false;
      if (!q) return true;
      return `${chip.name} ${chip.desc} ${chip.chipId}`.toLowerCase().includes(q);
    });
  });

  const popular = $derived.by(() => {
    const ids = ['ne555', 'tl494', 'lm7805', 'lm317', 'atmega328p', 'esp32-cam', 'lm358', 'uln2003'];
    const all = listAllChips();
    return ids.map((id) => all.find((c) => c.chipId === id)).filter(Boolean);
  });

  function label(key, fallback) {
    const parts = key.split('.');
    let cur = b;
    for (const part of parts) cur = cur?.[part];
    return typeof cur === 'string' ? cur : fallback;
  }

  function pick(id) {
    onSelect(id);
    query = '';
    onClose();
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (open && e.key === 'Escape') onClose();
  }}
/>

{#if open}
  <div class="picker-backdrop" role="presentation" onclick={onClose}>
    <section
      class="picker-panel"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      aria-label={label('chipPicker', 'Choose a chip')}
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <header class="picker-head">
        <div class="picker-title">
          <Cpu size={18} />
          <div>
            <strong>{label('chipPicker', 'Choose a chip')}</strong>
            <span>{label('chipPickerHint', 'Chips from the Pinouts database')}</span>
          </div>
        </div>
        <button type="button" class="icon-close" onclick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </header>

      <div class="picker-search">
        <Search size={15} />
        <input
          type="search"
          bind:this={searchInput}
          bind:value={query}
          placeholder={label('searchChips', 'Search by name, package or function…')}
        />
      </div>

      <div class="cat-row" role="tablist">
        {#each CATEGORIES as cat (cat.id)}
          <button
            type="button"
            class="cat-chip"
            class:active={category === cat.id}
            onclick={() => (category = cat.id)}
          >
            {label(cat.labelKey.replace('bench.', ''), cat.id)}
          </button>
        {/each}
      </div>

      {#if !query && category === 'all' && popular.length}
        <div class="popular">
          <div class="section-label">{label('popularChips', 'Popular')}</div>
          <div class="popular-row">
            {#each popular as chip (chip.chipId)}
              <button type="button" class="popular-chip" onclick={() => pick(chip.chipId)}>
                <Plus size={12} />
                <span>{chip.name}</span>
              </button>
            {/each}
          </div>
        </div>
      {/if}

      <div class="chip-list">
        {#if chips.length === 0}
          <p class="empty">{label('noChips', 'Nothing found. Try another search.')}</p>
        {:else}
          {#each chips as chip (chip.chipId)}
            <button type="button" class="chip-card" onclick={() => pick(chip.chipId)}>
              <span class="chip-badge">{chip.packageId}</span>
              <span class="chip-main">
                <strong>{chip.name}</strong>
                <small>{chip.desc}</small>
              </span>
              <span class="chip-count">{chip.pins.length} {label('pinsShort', 'pin')}</span>
            </button>
          {/each}
        {/if}
      </div>
    </section>
  </div>
{/if}

<style>
  .picker-backdrop {
    position: fixed;
    inset: 0;
    z-index: 80;
    display: grid;
    place-items: center;
    padding: 18px;
    background: rgba(0, 0, 0, 0.62);
    backdrop-filter: blur(3px);
  }

  .picker-panel {
    width: min(720px, 100%);
    max-height: min(760px, 88vh);
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px;
    border-radius: 14px;
    border: 1px solid var(--border-col, #3a332e);
    background: var(--bg-panel, #262321);
    color: var(--text-primary, #f0e9e0);
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.55);
  }

  .picker-head,
  .picker-title,
  .picker-search,
  .chip-card,
  .popular-chip {
    display: flex;
    align-items: center;
  }

  .picker-head {
    justify-content: space-between;
    gap: 12px;
  }

  .picker-title {
    gap: 10px;
  }

  .picker-title div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .picker-title strong {
    font-size: 16px;
  }

  .picker-title span {
    font-size: 11px;
    color: var(--text-muted, #857b70);
  }

  .icon-close {
    border: 0;
    background: transparent;
    color: var(--text-muted, #857b70);
    cursor: pointer;
  }

  .picker-search {
    gap: 8px;
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid var(--border-col, #3a332e);
    background: var(--bg-card, #2d2926);
  }

  .picker-search input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: inherit;
    font-size: 13px;
  }

  .cat-row {
    display: flex;
    align-items: center;
    gap: 5px;
    overflow-x: auto;
    min-height: 28px;
    padding-bottom: 2px;
  }

  .cat-chip {
    display: inline-flex;
    align-items: center;
    min-height: 26px;
    flex: 0 0 auto;
    padding: 4px 9px;
    border-radius: 99px;
    border: 1px solid var(--border-col, #3a332e);
    background: var(--bg-card, #2d2926);
    color: var(--text-secondary, #bdb2a6);
    font-size: 11px;
    line-height: 1.2;
    cursor: pointer;
  }

  .cat-chip.active {
    border-color: var(--accent-col, #f5b83d);
    background: var(--accent-soft, rgba(245, 184, 61, 0.14));
    color: var(--accent-col, #f5b83d);
  }

  .section-label {
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-muted, #857b70);
    margin-bottom: 5px;
  }

  .popular-row {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
  }

  .popular-chip {
    gap: 4px;
    padding: 4px 8px;
    border-radius: 6px;
    border: 1px solid var(--border-col, #3a332e);
    background: var(--bg-card, #2d2926);
    color: var(--accent-col, #f5b83d);
    font-size: 11px;
    cursor: pointer;
  }

  .chip-list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-right: 2px;
  }

  .chip-card {
    gap: 9px;
    width: 100%;
    padding: 8px;
    text-align: left;
    border-radius: 8px;
    border: 1px solid var(--border-col, #3a332e);
    background: var(--bg-card, #2d2926);
    color: inherit;
    cursor: pointer;
  }

  .chip-card:hover {
    border-color: var(--accent-col, #f5b83d);
    background: var(--accent-soft, rgba(245, 184, 61, 0.1));
  }

  .chip-badge {
    flex: 0 0 72px;
    font-family: monospace;
    font-size: 9px;
    color: var(--accent-col, #f5b83d);
    text-transform: uppercase;
  }

  .chip-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .chip-main strong {
    font-size: 12px;
  }

  .chip-main small {
    font-size: 10px;
    color: var(--text-muted, #857b70);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chip-count {
    flex: 0 0 auto;
    font-size: 10px;
    color: var(--text-muted, #857b70);
  }

  .empty {
    padding: 24px 8px;
    text-align: center;
    color: var(--text-muted, #857b70);
    font-size: 12px;
  }

  @media (max-width: 640px) {
    .picker-backdrop {
      padding: 0;
      place-items: end stretch;
    }

    .picker-panel {
      width: 100%;
      max-height: 92vh;
      border-radius: 14px 14px 0 0;
      padding: 12px;
    }

    .chip-badge {
      flex-basis: 60px;
    }
  }
</style>
