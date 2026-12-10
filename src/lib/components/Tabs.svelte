<script>
  import { getStrings } from '../strings.svelte.js';
  import { navStore } from '../stores/navigation.svelte.js';
  import { Cpu, HardDrive } from '@lucide/svelte';
  const strings = $derived(getStrings());
</script>

<nav class="tabs no-select" role="tablist">
  <button
    type="button"
    class="tabs__item"
    class:active={navStore.firmwareMode}
    onclick={() => navStore.enterFirmware()}
  >
    <HardDrive size={18} strokeWidth={2} />
    <span class="tabs__label-wrap">
      <span class="tabs__badges">
        <span class="tabs__new-badge">NEW</span>
        <span class="tabs__beta-badge">BETA</span>
      </span>
      <span>{strings.firmware?.title ?? 'Прошивки / Дампы'}</span>
    </span>
  </button>

  <button
    type="button"
    class="tabs__item"
    class:active={navStore.benchMode}
    onclick={() => navStore.enterBench()}
  >
    <Cpu size={18} strokeWidth={2} />
    <span class="tabs__label-wrap">
      <span class="tabs__badges"><span class="tabs__beta-badge">BETA</span></span>
      <span>{strings.bench?.bench?.title ?? strings.bench?.title ?? 'Макетный режим'}</span>
    </span>
  </button>

  <div class="tabs__divider"></div>

  {#each navStore.sections as section (section.id)}
    {@const Icon = section.icon}
    <button
      type="button"
      class="tabs__item"
      class:active={!navStore.benchMode && !navStore.firmwareMode && navStore.current === section.id}
      role="tab"
      aria-selected={!navStore.benchMode && !navStore.firmwareMode && navStore.current === section.id}
      onclick={() => navStore.current = section.id}
    >
      <Icon size={18} strokeWidth={2} />
      <span>{strings.sections[section.id]}</span>
    </button>
  {/each}
</nav>

<style>
  .tabs {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: var(--space-3);
  }
  .tabs__divider {
    height: 1px;
    background: var(--border-subtle);
    margin: var(--space-1) 0 var(--space-2);
  }
  .tabs__item {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: var(--touch-target);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-md);
    color: var(--text-secondary);
    font-size: var(--font-size-base);
    text-align: left;
    transition: background var(--transition-fast), color var(--transition-fast);
  }
  .tabs__item:hover {
    background: var(--bg-elevated-2);
    color: var(--text-primary);
  }
  .tabs__item.active {
    background: var(--accent-dim);
    color: var(--accent);
    box-shadow: inset 2px 0 0 var(--accent);
  }
  .tabs__label-wrap {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 1px;
    min-width: 0;
  }
  .tabs__badges { display: flex; gap: 3px; line-height: 1; }
  .tabs__new-badge,
  .tabs__beta-badge {
    display: inline-block;
    padding: 1px 4px;
    border-radius: 3px;
    font-size: 8px;
    font-weight: 800;
    letter-spacing: 0.4px;
    line-height: 1.4;
  }
  .tabs__new-badge { background: #ef4444; color: #fff; }
  .tabs__beta-badge { background: var(--accent-dim); color: var(--accent); border: 1px solid var(--accent-glow); }
  @media (max-width: 768px) {
    .tabs__item { min-height: 40px; font-size: var(--font-size-sm); }
  }
</style>
