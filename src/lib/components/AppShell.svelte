<script>
  import { layoutStore } from '../stores/layout.svelte.js';
  import { localeStore } from '../stores/locale.svelte.js';
  import { themeStore } from '../stores/theme.svelte.js';
  import { getStrings } from '../strings.svelte.js';
  const strings = $derived(getStrings());
  import Tabs from './Tabs.svelte';
  import Logo from './Logo.svelte';
  import { Menu, X, Info, Settings, Sun, Moon } from '@lucide/svelte';
  import { navStore } from '../stores/navigation.svelte.js';

  let { children, title = '', onOpenAbout = () => {} } = $props();

  let menuOpen = $state(false);
  let sidebarWidth = $state(Number(localStorage.getItem('canifol_sidebar_width')) || 240);
  let sidebarResizing = false;
  let sidebarStartX = 0;
  let sidebarStartW = 0;

  function beginSidebarResize(e) {
    e.preventDefault();
    sidebarResizing = true;
    sidebarStartX = e.clientX;
    sidebarStartW = sidebarWidth;
    window.addEventListener('pointermove', onSidebarResize);
    window.addEventListener('pointerup', endSidebarResize, { once: true });
  }
  function onSidebarResize(e) {
    if (!sidebarResizing) return;
    sidebarWidth = Math.max(190, Math.min(420, sidebarStartW + e.clientX - sidebarStartX));
    localStorage.setItem('canifol_sidebar_width', String(sidebarWidth));
  }
  function endSidebarResize() {
    sidebarResizing = false;
    window.removeEventListener('pointermove', onSidebarResize);
  }

  function toggleMenu() { menuOpen = !menuOpen; }
  function closeMenu() { menuOpen = false; }
  function handleOpenAbout() { menuOpen = false; onOpenAbout(); }
  function openSettings() { navStore.setSettings(); menuOpen = false; }

  function toggleTheme() {
    themeStore.toggle();
  }

  $effect(() => {
    if (!layoutStore.isMobile) menuOpen = false;
  });
</script>

<div class="shell" class:mobile={layoutStore.isMobile} style={`--sidebar-width:${sidebarWidth}px`}>
  {#if layoutStore.isMobile}
    <header class="topbar no-select">
      <button type="button" class="topbar__burger" aria-label={strings.nav.menu} onclick={toggleMenu}>
        <Menu size={22} strokeWidth={2} />
      </button>
      <div class="topbar__brand">
        <Logo size={28} />
        <span class="topbar__title">{strings.app.name}</span>
      </div>

      <button type="button" class="topbar__icon" aria-label={strings.common.theme} onclick={toggleTheme}>
        {#if themeStore.isDark}<Sun size={20} strokeWidth={2} />{:else}<Moon size={20} strokeWidth={2} />{/if}
      </button>

      <button type="button" class="topbar__icon" aria-label="Info" onclick={handleOpenAbout}>
        <Info size={20} strokeWidth={2} />
      </button>
    </header>

    {#if menuOpen}
      <div class="overlay" onclick={closeMenu} role="presentation"></div>
      <aside class="drawer" role="dialog" aria-label={strings.nav.sections}>
        <div class="drawer__head">
          <span>{strings.nav.sections}</span>
          <button type="button" class="drawer__close" aria-label={strings.nav.close} onclick={closeMenu}>
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <div onclick={closeMenu} class="drawer-tabs">
          <Tabs />
        </div>
        
        <div class="drawer__footer">
          <div class="lang-switch">
            <button type="button" class="lang-btn" class:active={localeStore.current === 'ru'} onclick={() => localeStore.current = 'ru'}>RU</button>
            <button type="button" class="lang-btn" class:active={localeStore.current === 'en'} onclick={() => localeStore.current = 'en'}>EN</button>
            <button type="button" class="lang-btn" class:active={localeStore.current === 'zh'} onclick={() => localeStore.current = 'zh'}>ZH</button>
          </div>
          
          <div class="footer-row">
            <!-- Тема: только иконка -->
            <button type="button" class="drawer__link icon-only" onclick={toggleTheme} title={strings.common.theme}>
              {#if themeStore.isDark}<Sun size={16} strokeWidth={2} />{:else}<Moon size={16} strokeWidth={2} />{/if}
            </button>
            <button type="button" class="drawer__link" onclick={handleOpenAbout}>
              <Info size={16} strokeWidth={2} />
              <span>About</span>
            </button>
            <button type="button" class="drawer__link" onclick={openSettings}>
              <Settings size={16} strokeWidth={2} />
              <span>{strings.settings.title}</span>
            </button>
          </div>
        </div>
      </aside>
    {/if}
  {:else}
    <aside class="sidebar">
      <div class="sidebar__brand">
        <Logo size={72} />
        <div class="sidebar__brand-name">{strings.app.name}</div>
        <div class="sidebar__brand-tagline">{strings.app.tagline}</div>
      </div>

      <Tabs />

      <div class="sidebar__footer">
        <div class="lang-switch">
          <button type="button" class="lang-btn" class:active={localeStore.current === 'ru'} onclick={() => localeStore.current = 'ru'}>RU</button>
          <button type="button" class="lang-btn" class:active={localeStore.current === 'en'} onclick={() => localeStore.current = 'en'}>EN</button>
          <button type="button" class="lang-btn" class:active={localeStore.current === 'zh'} onclick={() => localeStore.current = 'zh'}>ZH</button>
        </div>
        
        <div class="footer-row">
          <!-- Тема: только иконка -->
          <button type="button" class="sidebar__link icon-only" onclick={toggleTheme} title={strings.common.theme}>
            {#if themeStore.isDark}<Sun size={16} strokeWidth={2} />{:else}<Moon size={16} strokeWidth={2} />{/if}
          </button>
          <button type="button" class="sidebar__link" onclick={handleOpenAbout}>
            <Info size={16} strokeWidth={2} />
            <span>About</span>
          </button>
          <button type="button" class="sidebar__link" onclick={openSettings}>
            <Settings size={16} strokeWidth={2} />
            <span>{strings.settings.title}</span>
          </button>
        </div>
      </div>
      <div class="sidebar-resizer" onpointerdown={beginSidebarResize} title={strings.common.resize || 'Изменить ширину'}></div>
    </aside>
  {/if}

  <main class="content">
    {#if title}<h1 class="content__title">{title}</h1>{/if}
    {@render children()}
  </main>
</div>

<style>
  .shell { display: grid; height: 100%; overflow: hidden; }
  .shell:not(.mobile) { grid-template-columns: var(--sidebar-width) 1fr; }
  .shell.mobile { grid-template-rows: var(--header-height) 1fr; grid-template-columns: 1fr; }

  /* ИСПРАВЛЕНО: жестко фиксируем ширину и убираем горизонтальный скролл */
  .sidebar { 
    display: flex; 
    flex-direction: column; 
    background: var(--bg-elevated); 
    border-right: 1px solid var(--border-subtle); 
    padding: var(--space-3); 
    overflow-y: auto; 
    overflow-x: hidden; /* УБИРАЕТ ТУ САМУЮ ПОЛОСОЧКУ */
    min-width: 0;
    position: relative;
  }
  .sidebar-resizer {
    position: absolute; top: 0; right: 0; bottom: 0; width: 7px;
    cursor: col-resize; z-index: 5; touch-action: none;
  }
  .sidebar-resizer::after {
    content: '↔'; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    color: var(--border-strong); font-size: 0.8rem; opacity: 0; transition: opacity .15s;
    background: var(--bg-elevated); border-radius: 4px; padding: 2px 1px;
  }
  .sidebar-resizer:hover::after { opacity: 1; color: var(--accent); }

  .sidebar__brand {
    display: flex; flex-direction: column; align-items: center; text-align: center;
    padding: var(--space-2) var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--border-subtle);
    margin-bottom: var(--space-3);
    gap: var(--space-2);
  }
  .sidebar__brand-name { font-size: var(--font-size-xl); font-weight: 700; color: var(--accent); letter-spacing: 0.5px; }
  .sidebar__brand-tagline { font-size: var(--font-size-sm); color: var(--text-muted); }
  
  .sidebar__footer { 
    margin-top: auto; 
    padding-top: var(--space-3); 
    border-top: 1px solid var(--border-subtle); 
    display: flex; 
    flex-direction: column; 
    gap: var(--space-2); 
    padding-bottom: env(safe-area-inset-bottom); 
  }
  
  .footer-row { 
    display: flex; 
    align-items: center; 
    gap: 2px; 
    width: 100%; 
  }
  
  .sidebar__link, .drawer__link {
    display: flex; align-items: center; gap: var(--space-1);
    padding: var(--space-2) var(--space-2);
    border-radius: var(--radius-md);
    color: var(--text-secondary); font-size: var(--font-size-sm);
    white-space: nowrap;
    transition: background var(--transition-fast), color var(--transition-fast);
    flex: 1; justify-content: flex-start;
  }
  .sidebar__link:hover, .drawer__link:hover { background: var(--bg-elevated-2); color: var(--text-primary); }

  /* НОВЫЙ СТИЛЬ: для кнопки без текста (только иконка) */
  .sidebar__link.icon-only, .drawer__link.icon-only {
    flex: 0 0 32px;
    justify-content: center;
    padding: 0;
    height: 32px;
  }

  .topbar { display: flex; align-items: center; gap: var(--space-2); padding: 0 var(--space-3); padding-top: env(safe-area-inset-top); background: var(--bg-elevated); border-bottom: 1px solid var(--border-subtle); position: relative; z-index: 10; }
  .topbar__burger { display: flex; align-items: center; justify-content: center; width: var(--touch-target); height: var(--touch-target); color: var(--text-primary); border-radius: var(--radius-md); }
  .topbar__burger:hover { background: var(--bg-elevated-2); }
  .topbar__brand { display: flex; align-items: center; gap: var(--space-2); color: var(--accent); flex: 1; }
  .topbar__title { font-size: var(--font-size-lg); font-weight: 600; }
  .topbar__icon { display: flex; align-items: center; justify-content: center; width: var(--touch-target); height: var(--touch-target); color: var(--text-secondary); border-radius: var(--radius-md); transition: background var(--transition-fast), color var(--transition-fast); }
  .topbar__icon:hover { background: var(--bg-elevated-2); color: var(--text-primary); }

  .overlay { position: fixed; inset: 0; background: var(--bg-overlay); z-index: 20; }
  .drawer { position: fixed; top: 0; left: 0; bottom: 0; width: min(80vw, 300px); background: var(--bg-elevated); border-right: 1px solid var(--border-subtle); z-index: 30; padding: var(--space-3); display: flex; flex-direction: column; overflow-y: auto; padding-top: env(safe-area-inset-top); }
  .drawer__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); font-size: var(--font-size-sm); text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--border-subtle); margin-bottom: var(--space-2); }
  .drawer__close { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: var(--radius-md); color: var(--text-secondary); }
  .drawer__close:hover { background: var(--bg-elevated-2); color: var(--text-primary); }
  .drawer__footer { margin-top: auto; padding-top: var(--space-3); border-top: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: var(--space-2); padding-bottom: env(safe-area-inset-bottom); }
  
  .drawer-tabs { cursor: pointer; }

  .lang-switch { display: flex; gap: 4px; padding: 4px; background: var(--bg-elevated-2); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); }
  .lang-btn { flex: 1; min-height: 32px; border-radius: var(--radius-sm); font-size: var(--font-size-sm); font-weight: 600; color: var(--text-secondary); background: transparent; transition: background var(--transition-fast), color var(--transition-fast); }
  .lang-btn.active { background: var(--accent-dim); color: var(--accent); }

  .content { overflow-y: auto; padding: var(--space-4); min-width: 0; }
  .content__title { font-size: var(--font-size-xl); margin-bottom: var(--space-4); }
  @media (max-width: 768px) { .content { padding: var(--space-3); } .content__title { font-size: var(--font-size-lg); margin-bottom: var(--space-3); } }
</style>