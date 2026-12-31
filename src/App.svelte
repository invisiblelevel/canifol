<script>
  import { onMount } from 'svelte';
  import AppShell from './lib/components/AppShell.svelte';
  import AboutModal from './lib/components/AboutModal.svelte';
  import SupportModal from './lib/components/SupportModal.svelte';
  import BenchMode from './lib/bench/BenchMode.svelte';
  import FirmwareMode from './lib/firmware/FirmwareMode.svelte';
  import PostCodesView from './lib/postcodes/PostCodesView.svelte';
  import { navStore } from './lib/stores/navigation.svelte.js';
  import { detectSystemLocale } from './lib/stores/locale.svelte.js';
  import SketchView from './lib/views/SketchView.svelte';

  import FavoritesView from './lib/views/FavoritesView.svelte';
  import ResistorsView from './lib/views/ResistorsView.svelte';
  import CapacitorsView from './lib/views/CapacitorsView.svelte';
  import InductorsView from './lib/views/InductorsView.svelte';
  import BmsView from './lib/views/BmsView.svelte';
  import TransistorsView from './lib/views/TransistorsView.svelte';
  import DatasheetsView from './lib/views/DatasheetsView.svelte';
  import SettingsView from './lib/views/SettingsView.svelte';
  import PinoutsView from './lib/views/PinoutsView.svelte';
  import SmdSearchView from './lib/views/SmdSearchView.svelte';
  import BoardViewView from './lib/views/BoardViewView.svelte';
  import DatabaseView from './lib/views/DatabaseView.svelte';
  import GuidesView from './lib/views/GuidesView.svelte';

  let showAbout = $state(false);
  let showSupport = $state(false);

  const views = {
    favorites:  FavoritesView,
    sketch:     SketchView,
    resistors:  ResistorsView,
    capacitors: CapacitorsView,
    inductors:  InductorsView,
    bms:        BmsView,
    transistors: TransistorsView,
    datasheets: DatasheetsView,
    settings:   SettingsView,
    pinouts:    PinoutsView,
    smd:        SmdSearchView,
    boardview:  BoardViewView,
    postcodes:  PostCodesView,
    database:   DatabaseView,
    guides:     GuidesView
  };

  const currentView = $derived(views[navStore.current]);

  onMount(() => {
    detectSystemLocale();
  });
</script>

{#if navStore.firmwareMode}
  <FirmwareMode onExit={() => navStore.exitFirmware()} />
{:else if navStore.benchMode}
  <BenchMode onExit={() => navStore.exitBench()} />
{:else}
  <AppShell onOpenAbout={() => showAbout = true}>
    {#if currentView === FavoritesView}
      <FavoritesView />
    {:else if currentView === SketchView}
      <SketchView />
    {:else if currentView === ResistorsView}
      <ResistorsView />
    {:else if currentView === CapacitorsView}
      <CapacitorsView />
    {:else if currentView === InductorsView}
      <InductorsView />
    {:else if currentView === BmsView}
      <BmsView />
    {:else if currentView === TransistorsView}
      <TransistorsView />
    {:else if currentView === SettingsView}
      <SettingsView />
    {:else if currentView === PinoutsView}
      {#key navStore.pinoutKey}
        <PinoutsView 
          initialTab={navStore.payload?.pinoutTab || 'connectors'} 
          initialId={navStore.payload?.pinoutId || ''} 
        />
      {/key}
    {:else if currentView === SmdSearchView}
      <SmdSearchView />
    {:else if currentView === BoardViewView}
      <BoardViewView />
    {:else if currentView === PostCodesView}
      <PostCodesView />
    {:else if currentView === DatabaseView}
      <DatabaseView />
    {:else if currentView === GuidesView}
      <GuidesView />
    {:else}
      <DatasheetsView />
    {/if}
  </AppShell>
{/if}

<AboutModal
  open={showAbout}
  onClose={() => showAbout = false}
  onOpenSupport={() => { showAbout = false; showSupport = true; }}
/>

<SupportModal
  open={showSupport}
  onClose={() => showSupport = false}
/>