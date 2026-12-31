<script>
  import { invoke } from '@tauri-apps/api/core';
  import { open, save } from '@tauri-apps/plugin-dialog';
  import { getCurrentWebview } from '@tauri-apps/api/webview';
  import { onMount, onDestroy } from 'svelte';
  import { getStrings } from '../strings.svelte.js';
  import HelpButton from '../components/HelpButton.svelte';
  import SectionHelpModal from '../components/SectionHelpModal.svelte';
  import {
    ArrowLeft, FolderOpen, Download, Search, ChevronLeft, ChevronRight,
    HardDrive, ShieldAlert, RefreshCw, Copy, Check, FileText, GitCompare,
    Pencil, Save, RotateCcw, Wrench, Play, AlertTriangle, Activity
  } from '@lucide/svelte';

  const strings = $derived(getStrings());
  const T = (key, fallback) => strings.firmware?.[key] ?? fallback;
  let { onExit = () => {} } = $props();

  const PAGE = 4096;
  let info = $state(null);
  let loading = $state(false);
  let error = $state('');
  let activeTab = $state('regions');
  let selectedRegion = $state(null);

  let hexPage = $state(0);
  let hexBytes = $state(new Uint8Array(0));
  let hexLoading = $state(false);
  let hexScroll = $state(null);
  let addressInput = $state('');

  let searchQuery = $state('');
  let searchHex = $state(false);
  let searchResults = $state([]);
  let searchError = $state('');
  let searchBusy = $state(false);
  let highlightedOffsets = $state(new Set());

  let diff = $state(null);
  let diffPath = $state('');
  let diffBusy = $state(false);
  let diffError = $state('');

  let busyAction = $state('');
  let status = $state('');
  let copied = $state(false);
  let isAndroid = /Android/i.test(navigator.userAgent);

  let editMode = $state(false);
  let edits = $state({});
  let editOffset = $state(null);
  let editValue = $state('');
  let confirmOpen = $state(false);
  let confirmPhrase = $state('');
  let pendingKind = $state('');
  let pendingPayload = $state(null);
  let backupInfo = $state(null);
  let meWizardOpen = $state(false);
  let showHelp = $state(false);
  let dropHover = $state(false);
  let convertOpen = $state(false);
  let convertFormat = $state('hex');
  let convertBase = $state('0');
  let convertFamily = $state('0');
  let convertResult = $state(null);
  let convertError = $state('');
  let convertBusy = $state(false);
  let analyzerOpen = $state(false);
  let analysis = $state([]);
  let analysisBusy = $state(false);
  let analysisError = $state('');
  let jedecInput = $state('');
  let jedecResult = $state(null);
  let jedecError = $state('');
  let logicFile = $state('');
  let logicProtocol = $state('auto');
  let logicBaud = $state('115200');
  let logicResult = $state(null);
  let logicError = $state('');
  let logicBusy = $state(false);
  let leftWidth = $state(Number(localStorage.getItem('canifol_fw_left_width')) || 280);
  let rightWidth = $state(Number(localStorage.getItem('canifol_fw_right_width')) || 320);
  let resizeKind = $state('');
  let resizeStartX = 0;
  let resizeStartW = 0;
  let toolPath = $state('');
  let toolArgs = $state('');
  let toolCwd = $state('');
  let toolBusy = $state(false);
  let toolResult = $state(null);

  const editCount = $derived(Object.keys(edits).length);
  const meRegion = $derived(info?.regions?.find(r => r.kind === 'me') || null);

  function fmtSize(n) {
    if (!Number.isFinite(n)) return '—';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} MB`;
    return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
  }

  function hex(n, width = 0) {
    const s = Number(n || 0).toString(16).toUpperCase();
    return width ? s.padStart(width, '0') : s;
  }

  function pct(v) {
    return `${Math.round((v || 0) * 100)}%`;
  }

  function regionClass(kind) {
    return `region-${kind || 'unknown'}`;
  }

  function regionColor(kind) {
    switch (kind) {
      case 'descriptor': return '#a78bfa';
      case 'bios': return '#38bdf8';
      case 'me': return '#fb7185';
      case 'region': return '#fbbf24';
      default: return '#64748b';
    }
  }

  async function openBinaryPath() {
    const selected = await open({
      multiple: false,
      filters: [{ name: 'Firmware / dump', extensions: ['bin', 'img', 'rom', 'fd', 'dump', 'fw', 'hex', 'spi', 'nand', 'emmc'] }]
    });
    if (!selected) return null;
    if (isAndroid) return await invoke('import_firmware_uri', { uri: selected });
    return selected;
  }

  async function openDump() {
    error = '';
    try {
      const path = await openBinaryPath();
      if (!path) return;
      await loadDump(path);
    } catch (e) {
      error = String(e);
    }
  }

  async function loadDump(path) {
    loading = true;
    error = '';
    info = null;
    selectedRegion = null;
    diff = null;
    searchResults = [];
    highlightedOffsets = new Set();
    hexPage = -1;
    hexBytes = new Uint8Array(0);
    edits = {};
    editOffset = null;
    backupInfo = null;
    toolResult = null;
    analysis = [];
    analysisError = '';
    jedecResult = null;
    logicResult = null;
    try {
      info = await invoke('read_firmware', { path });
      await goToOffset(0);
      void runAnalysis();
    } catch (e) {
      error = String(e);
    } finally {
      loading = false;
    }
  }

  async function loadPage(offset) {
    if (!info) return;
    const page = Math.max(0, Math.floor(offset / PAGE) * PAGE);
    if (page === hexPage && hexBytes.length) return;
    hexPage = page;
    hexLoading = true;
    try {
      const bytes = await invoke('read_firmware_chunk', { path: info.path, offset: page, length: PAGE });
      hexBytes = Uint8Array.from(bytes);
      addressInput = `0x${hex(page, 8)}`;
      if (hexScroll) hexScroll.scrollTop = 0;
    } catch (e) {
      error = String(e);
    } finally {
      hexLoading = false;
    }
  }

  async function goToOffset(offset) {
    if (!info) return;
    const safe = Math.max(0, Math.min(Number(offset) || 0, Math.max(0, info.size - 1)));
    await loadPage(safe);
  }

  function submitAddress() {
    const raw = addressInput.trim().replace(/^0x/i, '');
    if (!/^[0-9a-fA-F]+$/.test(raw)) return;
    goToOffset(parseInt(raw, 16));
  }

  function selectRegion(region) {
    selectedRegion = region;
    goToOffset(region.offset);
  }

  function selectSignature(sig) {
    goToOffset(sig.offset);
  }

  const hexRows = $derived.by(() => {
    const rows = [];
    const total = hexBytes.length;
    for (let i = 0; i < total; i += 16) {
      const bytes = [];
      const raw = [];
      for (let j = 0; j < 16; j++) {
        const abs = hexPage + i + j;
        const original = i + j < total ? hexBytes[i + j] : null;
        raw.push(original);
        bytes.push(original == null ? null : (edits[abs] ?? original));
      }
      const text = bytes.map(b => b == null ? ' ' : (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.')).join('');
      rows.push({ offset: hexPage + i, bytes, raw, text });
    }
    return rows;
  });

  function isSearchHit(offset) {
    return highlightedOffsets.has(offset);
  }

  async function runSearch() {
    if (!info || !searchQuery.trim()) {
      searchResults = [];
      highlightedOffsets = new Set();
      return;
    }
    searchBusy = true;
    searchError = '';
    try {
      searchResults = await invoke('search_firmware', {
        path: info.path,
        query: searchQuery.trim(),
        hex: searchHex
      });
      highlightedOffsets = new Set(searchResults.map(h => h.offset));
      if (searchResults.length) await goToOffset(searchResults[0].offset);
      else searchError = T('noMatches', 'Ничего не найдено');
    } catch (e) {
      searchError = String(e);
    } finally {
      searchBusy = false;
    }
  }

  function jumpHit(hit) {
    goToOffset(hit.offset);
  }

  async function exportRegion() {
    if (!info) return;
    const offset = selectedRegion?.offset ?? 0;
    const size = selectedRegion?.size ?? info.size;
    const defaultName = selectedRegion
      ? `${info.name.replace(/\.[^.]+$/, '')}_${selectedRegion.name.replace(/\s+/g, '_')}.bin`
      : `${info.name.replace(/\.[^.]+$/, '')}_dump.bin`;
    busyAction = 'export';
    try {
      let out;
      if (isAndroid) {
        out = await invoke('export_firmware_app', {
          path: info.path, offset, size,
          name: defaultName
        });
      } else {
        out = await save({ defaultPath: defaultName, filters: [{ name: 'Binary', extensions: ['bin'] }] });
        if (!out) { busyAction = ''; return; }
        await invoke('export_firmware_range', { path: info.path, offset, size, outPath: out });
      }
      status = `${T('exported', 'Регион сохранён')}: ${out}`;
      setTimeout(() => (status = ''), 4000);
    } catch (e) {
      error = String(e);
    } finally {
      busyAction = '';
    }
  }

  async function compareDump() {
    let second;
    try {
      second = await openBinaryPath();
    } catch (e) {
      error = String(e);
      return;
    }
    if (!second || !info) return;
    diffBusy = true;
    diffError = '';
    diff = null;
    diffPath = second;
    try {
      diff = await invoke('compare_firmware', { pathA: info.path, pathB: second });
    } catch (e) {
      diffError = String(e);
    } finally {
      diffBusy = false;
    }
  }

  function downloadDiffReport() {
    if (!diff || !info) return;
    const report = {
      generated: new Date().toISOString(),
      a: { path: info.path, size: diff.size_a },
      b: { path: diffPath, size: diff.size_b },
      changed_bytes: diff.changed_bytes,
      ranges: diff.ranges
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'firmware-diff.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function copySha() {
    if (!info) return;
    try {
      await navigator.clipboard.writeText(info.sha256);
      copied = true;
      setTimeout(() => (copied = false), 1500);
    } catch (e) { /* clipboard may be unavailable */ }
  }

  function outputName(suffix) {
    const base = (info?.name || 'firmware').replace(/\.[^.]+$/, '');
    return suffix.includes('.') ? `${base}_${suffix}` : `${base}_${suffix}.bin`;
  }

  async function chooseOutput(suffix) {
    const name = outputName(suffix);
    if (isAndroid) {
      try {
        return await invoke('firmware_cache_path', { name });
      } catch (e) {
        error = String(e);
        return null;
      }
    }
    return await save({
      defaultPath: name,
      filters: [{ name: 'Firmware', extensions: [name.split('.').pop() || 'bin'] }]
    });
  }

  function openConfirm(kind, payload) {
    pendingKind = kind;
    pendingPayload = payload;
    confirmPhrase = '';
    confirmOpen = true;
  }

  async function runConfirmed() {
    if (confirmPhrase.trim() !== 'CONFIRM') return;
    const kind = pendingKind;
    const payload = pendingPayload;
    const phrase = confirmPhrase;
    confirmOpen = false;
    confirmPhrase = '';
    try {
      if (kind === 'edits') {
        const patches = Object.entries(edits).map(([offset, value]) => ({ offset: Number(offset), bytes: [value] }));
        const result = await invoke('save_firmware', {
          path: info.path, outPath: payload.outPath, patches, confirm: phrase
        });
        const savedBackup = result.backup;
        status = `${T('saved', 'Сохранено')}: ${result.output}`;
        await loadDump(result.output);
        backupInfo = savedBackup;
      } else if (kind === 'convert') {
        convertBusy = true;
        const base = parseInt(payload.base.replace(/^0x/i, ''), 16) || 0;
        const family = parseInt(payload.family.replace(/^0x/i, ''), 16) || 0;
        const result = await invoke('convert_firmware', {
          path: info.path,
          outPath: payload.outPath,
          targetFormat: payload.format,
          baseAddress: base,
          familyId: family,
          confirm: phrase
        });
        convertResult = result;
        status = `${T('converted', 'Сконвертировано')}: ${result.output}`;
        convertBusy = false;
      } else if (kind === 'region') {
        const result = await invoke('apply_firmware_region', {
          path: info.path,
          outPath: payload.outPath,
          offset: payload.offset,
          size: payload.size,
          operation: payload.operation,
          value: payload.value ?? 0,
          donorPath: payload.donorPath ?? null,
          donorOffset: payload.donorOffset ?? 0,
          targetSize: payload.targetSize ?? 0,
          confirm: phrase
        });
        const savedBackup = result.backup;
        status = `${T('saved', 'Сохранено')}: ${result.output}`;
        await loadDump(result.output);
        backupInfo = savedBackup;
      } else if (kind === 'restore') {
        await invoke('restore_firmware_backup', {
          backupPath: payload.backupPath, targetPath: info.path, confirm: phrase
        });
        status = T('backupRestored', 'Бэкап восстановлен');
        await loadDump(info.path);
      }
      setTimeout(() => (status = ''), 3500);
    } catch (e) {
      error = String(e);
      if (kind === 'convert') convertError = String(e);
      convertBusy = false;
    }
  }

  async function saveEdits() {
    if (!info || !editCount) return;
    const outPath = await chooseOutput('edited');
    if (!outPath) return;
    openConfirm('edits', { outPath });
  }

  async function startConvert() {
    if (!info) return;
    convertError = '';
    convertResult = null;
    const ext = convertFormat === 'hex' ? 'hex' : convertFormat === 'srec' ? 's19' : convertFormat === 'uf2' ? 'uf2' : 'bin';
    const outPath = await chooseOutput(`converted.${ext}`);
    if (!outPath) return;
    openConfirm('convert', {
      outPath,
      format: convertFormat,
      base: convertBase,
      family: convertFamily
    });
  }

  async function fillSelected(value) {
    if (!info) return;
    const outPath = await chooseOutput(value === 255 ? 'ff' : '00');
    if (!outPath) return;
    const region = selectedRegion || { offset: 0, size: info.size };
    openConfirm('region', {
      outPath, offset: region.offset, size: region.size,
      operation: 'fill', value
    });
  }

  async function replaceSelected() {
    if (!info) return;
    let donor;
    try {
      donor = await openBinaryPath();
    } catch (e) {
      error = String(e);
      return;
    }
    if (!donor) return;
    const outPath = await chooseOutput('replaced');
    if (!outPath) return;
    const region = selectedRegion || { offset: 0, size: info.size };
    openConfirm('region', {
      outPath, offset: region.offset, size: region.size,
      operation: 'replace', donorPath: donor, donorOffset: 0
    });
  }

  async function byteswapSelected(width) {
    if (!info) return;
    const outPath = await chooseOutput(`swap${width}`);
    if (!outPath) return;
    const region = selectedRegion || { offset: 0, size: info.size };
    openConfirm('region', {
      outPath, offset: region.offset, size: region.size,
      operation: width === 16 ? 'byteswap16' : 'byteswap32'
    });
  }

  async function padtrimSelected() {
    if (!info) return;
    const raw = prompt(T('targetSizePrompt', 'Целевой размер в байтах:'), String(info.size));
    if (!raw) return;
    const target = parseInt(raw, 10);
    if (!Number.isFinite(target) || target < 1) return;
    const outPath = await chooseOutput('resized');
    if (!outPath) return;
    openConfirm('region', { outPath, offset: 0, size: info.size, operation: 'padtrim', targetSize: target });
  }

  function selectByte(absOffset, value) {
    if (!editMode) return;
    editOffset = absOffset;
    editValue = hex(value, 2);
  }

  function applyEdit() {
    if (editOffset == null) return;
    const v = parseInt(editValue.replace(/^0x/i, ''), 16);
    if (!Number.isFinite(v) || v < 0 || v > 255) return;
    edits = { ...edits, [editOffset]: v };
    editValue = hex(v, 2);
  }

  function undoEdit() {
    if (editOffset == null) return;
    const next = { ...edits };
    delete next[editOffset];
    edits = next;
  }

  function clearEdits() {
    edits = {};
    editOffset = null;
    editValue = '';
  }

  function mePayload(value) {
    if (!meRegion) return;
    meWizardOpen = false;
    const proceed = async () => {
      const outPath = await chooseOutput(value === 255 ? 'me_ff' : 'me_00');
      if (!outPath) return;
      openConfirm('region', {
        outPath, offset: meRegion.offset, size: meRegion.size,
        operation: 'fill', value
      });
    };
    proceed();
  }

  async function makeBackup() {
    if (!info) return;
    busyAction = 'backup';
    try {
      backupInfo = await invoke('create_firmware_backup', { path: info.path });
      status = T('backupCreated', 'Бэкап создан');
      setTimeout(() => (status = ''), 3000);
    } catch (e) {
      error = String(e);
    } finally {
      busyAction = '';
    }
  }

  function restoreBackup() {
    if (!backupInfo || !info) return;
    openConfirm('restore', { backupPath: backupInfo.path });
  }

  async function runAnalysis() {
    if (!info) return;
    analysisBusy = true;
    analysisError = '';
    try {
      analysis = await invoke('analyze_firmware_dump', { path: info.path });
    } catch (e) {
      analysisError = String(e);
      analysis = [];
    } finally {
      analysisBusy = false;
    }
  }

  async function lookupJedec() {
    if (!jedecInput.trim()) return;
    jedecError = '';
    jedecResult = null;
    try {
      jedecResult = await invoke('lookup_jedec_id', { id: jedecInput.trim() });
    } catch (e) {
      jedecError = String(e);
    }
  }

  async function chooseLogicCsv() {
    logicError = '';
    logicResult = null;
    try {
      const selected = await open({ multiple: false, filters: [{ name: 'Logic CSV', extensions: ['csv', 'txt'] }] });
      if (selected) {
        if (isAndroid) {
          logicError = T('logicDesktopOnly', 'Декодер логического CSV доступен на десктопе');
          return;
        }
        logicFile = selected;
      }
    } catch (e) { logicError = String(e); }
  }

  async function decodeLogic() {
    if (!logicFile) return;
    logicBusy = true;
    logicError = '';
    logicResult = null;
    try {
      logicResult = await invoke('decode_logic_csv', {
        path: logicFile,
        protocol: logicProtocol,
        baud: parseInt(logicBaud, 10) || 115200
      });
    } catch (e) {
      logicError = String(e);
    } finally {
      logicBusy = false;
    }
  }

  async function runExternal() {
    if (!toolPath.trim()) return;
    toolBusy = true;
    toolResult = null;
    try {
      const args = toolArgs.trim() ? toolArgs.match(/(?:[^\s"]+|"[^"]*")+/g).map(a => a.replace(/^"|"$/g, '')) : [];
      toolResult = await invoke('run_external_tool', {
        toolPath: toolPath.trim(),
        args,
        workingDir: toolCwd.trim() || null
      });
    } catch (e) {
      toolResult = { exit_code: -1, stdout: '', stderr: String(e) };
    } finally {
      toolBusy = false;
    }
  }

  function prevPage() { goToOffset(hexPage - PAGE); }
  function nextPage() { goToOffset(hexPage + PAGE); }

  function onHexWheel(e) {
    if (!info) return;
    if (e.deltaY > 0 && hexPage + PAGE < info.size) {
      const el = e.currentTarget;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
        e.preventDefault();
        nextPage();
      }
    } else if (e.deltaY < 0 && hexPage > 0) {
      const el = e.currentTarget;
      if (el.scrollTop <= 1) {
        e.preventDefault();
        prevPage();
      }
    }
  }

  function beginResize(kind, event) {
    event.preventDefault();
    resizeKind = kind;
    resizeStartX = event.clientX;
    resizeStartW = kind === 'left' ? leftWidth : rightWidth;
    window.addEventListener('pointermove', onResizeMove);
    window.addEventListener('pointerup', endResize, { once: true });
  }

  function onResizeMove(event) {
    if (!resizeKind) return;
    const delta = event.clientX - resizeStartX;
    if (resizeKind === 'left') {
      leftWidth = Math.max(190, Math.min(600, resizeStartW + delta));
      localStorage.setItem('canifol_fw_left_width', String(leftWidth));
    } else {
      rightWidth = Math.max(220, Math.min(700, resizeStartW - delta));
      localStorage.setItem('canifol_fw_right_width', String(rightWidth));
    }
  }

  function endResize() {
    resizeKind = '';
    window.removeEventListener('pointermove', onResizeMove);
  }

  let unlistenDrag = null;
  onMount(async () => {
    try {
      unlistenDrag = await getCurrentWebview().onDragDropEvent(async (event) => {
        const payload = event.payload;
        if (payload.type === 'enter' || payload.type === 'over') {
          dropHover = true;
          return;
        }
        if (payload.type === 'leave') {
          dropHover = false;
          return;
        }
        if (payload.type === 'drop') {
          dropHover = false;
          const first = payload.paths?.[0];
          if (!first) return;
          try {
            let target = first;
            if (isAndroid && first.startsWith('content://')) {
              target = await invoke('import_firmware_uri', { uri: first });
            }
            await loadDump(target);
          } catch (e) {
            error = String(e);
          }
        }
      });
    } catch (e) {
      // Drag/drop is unavailable on some Linux webviews; the picker still works.
      console.warn('Drag/drop unavailable:', e);
    }
  });

  onDestroy(() => {
    unlistenDrag?.();
    unlistenDrag = null;
  });
</script>

<svelte:window onkeydown={(e) => {
  if (e.key === 'Escape') onExit();
}} />

<div class="fw-root">
  <header class="fw-header">
    <button class="icon-btn" onclick={onExit} title={T('back', 'Выйти')}><ArrowLeft size={18} /></button>
    <div class="fw-title">
      <div class="fw-title__row">
        <HardDrive size={20} />
        <strong>{T('title', 'Прошивки / Дампы')}</strong>
        <span class="badge new">NEW</span><span class="badge beta">BETA</span>
      </div>
      <div class="fw-sub">{info ? info.path : T('subtitle', 'Анализ и сравнение бинарных дампов — локально, без облака')}</div>
    </div>
    <div class="fw-actions">
      <button class="fw-btn" onclick={openDump} disabled={loading}><FolderOpen size={16} /> {T('open', 'Открыть дамп')}</button>
      <button class="fw-btn" onclick={compareDump} disabled={!info || diffBusy}><GitCompare size={16} /> {T('compare', 'Сравнить')}</button>
      <button class="fw-btn" onclick={() => { convertOpen = true; convertResult = null; convertError = ''; }} disabled={!info}><RefreshCw size={16} /> {T('converter', 'Конвертер')}</button>
      <button class="fw-btn" onclick={() => (analyzerOpen = true)} disabled={!info}><Activity size={16} /> {T('analyzers', 'Анализаторы')}</button>
      <button class="fw-btn accent" onclick={exportRegion} disabled={!info || busyAction === 'export'}>
        <Download size={16} /> {selectedRegion ? T('exportRegion', 'Экспорт региона') : T('export', 'Экспорт')}
      </button>
      <HelpButton onclick={() => (showHelp = true)} />
    </div>
  </header>

  {#if dropHover}
    <div class="drop-overlay">
      <HardDrive size={44} />
      <strong>{T('dropHere', 'Отпусти дамп здесь')}</strong>
    </div>
  {/if}

  {#if loading}
    <div class="fw-center"><RefreshCw class="spin" size={28} /> {T('loading', 'Читаю дамп...')}</div>
  {:else if error}
    <div class="fw-center error"><ShieldAlert size={30} /><div>{error}</div><button class="fw-btn" onclick={openDump}>{T('tryAgain', 'Выбрать другой файл')}</button></div>
  {:else if !info}
    <div class="fw-center fw-empty">
      <HardDrive size={52} />
      <h2>{T('emptyTitle', 'Открой дамп флешки')}</h2>
      <p>{T('emptyDesc', 'SPI NOR, NAND, eMMC, BIOS/UEFI, Intel ME, EC. Анализ, регионы, поиск сигнатур, diff и экспорт.')}</p>
      <button class="fw-btn accent" onclick={openDump}><FolderOpen size={18} /> {T('open', 'Открыть дамп')}</button>
      <div class="readonly-note"><ShieldAlert size={14} /> {T('readonly', 'Только чтение: исходный файл не изменяется')}</div>
    </div>
  {:else}
    <div class="fw-grid" style={`grid-template-columns:${leftWidth}px 6px minmax(0,1fr) 6px ${rightWidth}px`}>
      <aside class="fw-panel fw-left">
        <div class="panel-tabs">
          <button class:active={activeTab === 'regions'} onclick={() => (activeTab = 'regions')}>{T('regions', 'Регионы')}</button>
          <button class:active={activeTab === 'signatures'} onclick={() => (activeTab = 'signatures')}>{T('signatures', 'Сигнатуры')}</button>
        </div>

        {#if activeTab === 'regions'}
          <div class="region-list">
            {#each info.regions as region (region.offset + region.name)}
              <button class="region-item" class:active={selectedRegion?.offset === region.offset && selectedRegion?.name === region.name} onclick={() => selectRegion(region)}>
                <span class="region-dot" style={`background:${regionColor(region.kind)}`}></span>
                <span class="region-txt">
                  <span class="region-name">{region.name}</span>
                  <span class="region-meta">0x{hex(region.offset)} · {fmtSize(region.size)} · {pct(region.fill)}</span>
                </span>
              </button>
            {/each}
          </div>
        {:else}
          <div class="region-list">
            {#each info.signatures as sig (sig.offset + sig.name)}
              <button class="region-item" onclick={() => selectSignature(sig)}>
                <span class="region-dot" style="background:#a78bfa"></span>
                <span class="region-txt">
                  <span class="region-name">{sig.name}</span>
                  <span class="region-meta">0x{hex(sig.offset)} · {sig.detail}</span>
                </span>
              </button>
            {:else}
              <div class="panel-empty">{T('noSignatures', 'Сигнатуры не найдены')}</div>
            {/each}
          </div>
        {/if}
      </aside>

      <div class="col-resizer" onpointerdown={(e) => beginResize('left', e)} title={strings.common.resize || 'Изменить ширину'}></div>

      <main class="fw-center-panel">
        <div class="hex-toolbar">
          <div class="addr-box">
            <span>0x</span>
            <input value={addressInput} oninput={(e) => addressInput = e.currentTarget.value} onkeydown={(e) => e.key === 'Enter' && submitAddress()} aria-label={T('address', 'Адрес')} />
          </div>
          <button class="icon-btn" onclick={prevPage} disabled={hexPage <= 0} title="Prev"><ChevronLeft size={16} /></button>
          <button class="icon-btn" onclick={nextPage} disabled={hexPage + PAGE >= info.size} title="Next"><ChevronRight size={16} /></button>
          <button class="icon-btn" class:active={editMode} onclick={() => (editMode = !editMode)} title={T('editMode', 'Режим правки')}><Pencil size={15} /></button>
          <div class="page-label">0x{hex(hexPage, 8)} — 0x{hex(Math.min(hexPage + PAGE, info.size) - 1, 8)}</div>
          <div class="hex-spacer"></div>
          <div class="search-box">
            <Search size={14} />
            <input bind:value={searchQuery} placeholder={T('searchPlaceholder', 'Байты или строка...')} onkeydown={(e) => e.key === 'Enter' && runSearch()} />
            <label class="hex-toggle" title={T('hexSearch', 'Hex')}><input type="checkbox" bind:checked={searchHex} />HEX</label>
            <button class="search-go" onclick={runSearch} disabled={searchBusy}>{searchBusy ? '…' : T('find', 'Найти')}</button>
          </div>
        </div>

        <div class="hex-wrap">
          {#if hexLoading}
            <div class="hex-loading"><RefreshCw class="spin" size={20} /></div>
          {/if}
          <div class="hex-scroll" bind:this={hexScroll} onwheel={onHexWheel}>
            {#each hexRows as row (row.offset)}
              <div class="hex-row" class:selected-row={editOffset != null && editOffset >= row.offset && editOffset < row.offset + 16}>
                <span class="hex-addr">{hex(row.offset, 8)}</span>
                <span class="hex-bytes">
                  {#each row.bytes as b, i}
                    {#if b == null}
                      <span class="hex-byte empty">  </span>
                    {:else}
                      <span
                        class="hex-byte"
                        class:search-hit={isSearchHit(row.offset + i)}
                        class:edited={row.raw[i] !== b}
                        class:selected={editOffset === row.offset + i}
                        onclick={() => selectByte(row.offset + i, b)}
                      >{hex(b, 2)}</span>
                    {/if}
                  {/each}
                </span>
                <span class="hex-ascii">{row.text}</span>
              </div>
            {/each}
          </div>
        </div>

        {#if searchResults.length}
          <div class="search-results">
            <span>{T('found', 'Найдено')}: {searchResults.length}</span>
            <div class="search-list">
              {#each searchResults.slice(0, 30) as hit (hit.offset)}
                <button class="hit" onclick={() => jumpHit(hit)}><b>0x{hex(hit.offset)}</b> {hit.preview}</button>
              {/each}
            </div>
          </div>
        {:else if searchError}
          <div class="search-error">{searchError}</div>
        {/if}
      </main>

      <div class="col-resizer" onpointerdown={(e) => beginResize('right', e)} title={strings.common.resize || 'Изменить ширину'}></div>

      <aside class="fw-panel fw-right">
        <div class="side-card">
          <div class="side-title">{T('summary', 'Сводка')}</div>
          <div class="kv"><span>{T('type', 'Тип')}</span><b>{info.image_type}</b></div>
          <div class="kv"><span>{T('size', 'Размер')}</span><b>{fmtSize(info.size)}</b></div>
          <div class="kv"><span>{T('flashType', 'Типовая флешка')}</span><b>{fmtSize(info.flash_size)} {info.flash_match ? '✓' : '!'}</b></div>
          <div class="kv"><span>{T('regionsCount', 'Регионов')}</span><b>{info.regions.length}</b></div>
          <div class="kv"><span>{T('signaturesCount', 'Сигнатур')}</span><b>{info.signatures.length}</b></div>
          <div class="kv kv--stack"><span>SHA-256</span><button class="sha" onclick={copySha} title="Copy">{info.sha256} {#if copied}<Check size={12} />{:else}<Copy size={12} />{/if}</button></div>
          <div class="kv"><span>CRC32</span><b class="mono">0x{hex(info.crc32, 8)}</b></div>
          {#if info.spd_type}
            <div class="kv"><span>SPD</span><b>{info.spd_type}{info.spd_speed ? ` · ${info.spd_speed} MT/s` : ''}</b></div>
          {/if}
        </div>

        <div class="side-card analyzer-card">
          <div class="side-title"><Activity size={15} /> {T('analyzers', 'Анализаторы')} {#if analysis.length}<span class="count-pill">{analysis.length}</span>{/if}</div>
          {#if analysisBusy}
            <div class="hint-line"><RefreshCw class="spin" size={12} /> {T('analysisBusy', 'Анализирую дамп…')}</div>
          {:else if analysis.length}
            {#each analysis.slice(0, 3) as a (a.id)}
              <div class="analysis-chip"><b>{a.title}</b><span>{a.summary}</span></div>
            {/each}
          {:else if analysisError}
            <div class="error-text">{analysisError}</div>
          {:else}
            <div class="hint-line">{T('analyzersHint', 'eMMC/UFS, NAND, SPD, SMART, USB, PCI, logic CSV, JEDEC ID')}</div>
          {/if}
          <button class="fw-btn full" onclick={() => (analyzerOpen = true)}><Activity size={14} /> {T('openAnalyzer', 'Открыть анализатор')}</button>
        </div>

        {#if selectedRegion}
          <div class="side-card">
            <div class="side-title">{selectedRegion.name}</div>
            <div class="kv"><span>{T('offset', 'Смещение')}</span><b class="mono">0x{hex(selectedRegion.offset)}</b></div>
            <div class="kv"><span>{T('size', 'Размер')}</span><b>{fmtSize(selectedRegion.size)}</b></div>
            <div class="kv"><span>{T('fill', 'Заполнение')}</span><b>{pct(selectedRegion.fill)}</b></div>
            <button class="fw-btn accent full" onclick={exportRegion}><Download size={15} /> {T('exportRegion', 'Экспорт региона')}</button>
          </div>
        {/if}

        <div class="side-card">
          <div class="side-title"><Pencil size={15} /> {T('edit', 'Правка')} {#if editCount}<span class="count-pill">{editCount}</span>{/if}</div>
          <label class="toggle-row"><input type="checkbox" bind:checked={editMode} /> {T('editMode', 'Режим правки байтов')}</label>
          {#if editMode}
            {#if editOffset != null}
              <div class="kv"><span>{T('address', 'Адрес')}</span><b class="mono">0x{hex(editOffset, 8)}</b></div>
              <div class="edit-row">
                <span>{T('byte', 'Байт')}</span>
                <input class="hex-input" value={editValue} oninput={(e) => editValue = e.currentTarget.value} onkeydown={(e) => e.key === 'Enter' && applyEdit()} maxlength="2" />
                <button class="mini-btn accent" onclick={applyEdit}>{T('apply', 'OK')}</button>
                <button class="mini-btn" onclick={undoEdit}>↶</button>
              </div>
            {:else}
              <div class="hint-line">{T('clickByte', 'Кликни байт в hex-просмотре')}</div>
            {/if}
            <div class="btn-row">
              <button class="mini-btn" onclick={clearEdits} disabled={!editCount}>{T('clear', 'Сброс')}</button>
              <button class="mini-btn accent" onclick={saveEdits} disabled={!editCount}><Save size={12} /> {T('save', 'Сохранить')}</button>
            </div>
          {/if}
        </div>

        <div class="side-card">
          <div class="side-title"><Wrench size={15} /> {T('operations', 'Операции')}</div>
          <div class="hint-line">{selectedRegion ? selectedRegion.name : T('wholeImage', 'Весь образ')}</div>
          <div class="btn-grid">
            <button class="mini-btn" onclick={() => fillSelected(255)}>{T('fillFF', 'Fill FF')}</button>
            <button class="mini-btn" onclick={() => fillSelected(0)}>{T('fill00', 'Fill 00')}</button>
            <button class="mini-btn" onclick={replaceSelected}>{T('replace', 'Replace')}</button>
            <button class="mini-btn" onclick={() => byteswapSelected(16)}>{T('swap16', 'Swap 16')}</button>
            <button class="mini-btn" onclick={() => byteswapSelected(32)}>{T('swap32', 'Swap 32')}</button>
            <button class="mini-btn" onclick={padtrimSelected}>{T('padtrim', 'Pad/Trim')}</button>
          </div>
        </div>

        {#if meRegion}
          <div class="side-card me-card">
            <div class="side-title"><AlertTriangle size={15} /> Intel ME</div>
            <div class="kv"><span>{T('region', 'Регион')}</span><b class="mono">0x{hex(meRegion.offset)} · {fmtSize(meRegion.size)}</b></div>
            <button class="fw-btn full danger" onclick={() => (meWizardOpen = true)}>{T('meWizard', 'Мастер очистки ME')}</button>
          </div>
        {/if}

        <div class="side-card">
          <div class="side-title"><Save size={15} /> {T('backup', 'Бэкап')}</div>
          <button class="fw-btn full" onclick={makeBackup} disabled={busyAction === 'backup'}><Save size={14} /> {T('makeBackup', 'Создать бэкап')}</button>
          {#if backupInfo}
            <div class="backup-path">{backupInfo.path}</div>
            <button class="mini-btn danger full" onclick={restoreBackup}><RotateCcw size={12} /> {T('restore', 'Восстановить')}</button>
          {/if}
        </div>

        <details class="side-card tools-card">
          <summary><Wrench size={14} /> {T('externalTools', 'Внешние утилиты')}</summary>
          <input class="tool-input" bind:value={toolPath} placeholder={T('toolPath', 'Путь к me_cleaner.exe')} />
          <input class="tool-input" bind:value={toolArgs} placeholder={T('toolArgs', 'Аргументы')} />
          <input class="tool-input" bind:value={toolCwd} placeholder={T('toolCwd', 'Рабочая папка (необязательно)')} />
          <button class="mini-btn accent full" onclick={runExternal} disabled={toolBusy || !toolPath.trim()}>
            <Play size={12} /> {toolBusy ? '…' : T('run', 'Запустить')}
          </button>
          {#if toolResult}
            <div class="tool-log">
              <div>exit: {toolResult.exit_code}</div>
              {#if toolResult.stdout}<pre>{toolResult.stdout}</pre>{/if}
              {#if toolResult.stderr}<pre class="err">{toolResult.stderr}</pre>{/if}
            </div>
          {/if}
        </details>

        {#if info.warnings.length}
          <div class="side-card warning-card">
            <div class="side-title"><ShieldAlert size={15} /> {T('warnings', 'Предупреждения')}</div>
            {#each info.warnings as w}<div class="warning-line">{w}</div>{/each}
          </div>
        {/if}

        {#if diffBusy}
          <div class="side-card"><RefreshCw class="spin" size={16} /> {T('comparing', 'Сравниваю...')}</div>
        {:else if diff}
          <div class="side-card">
            <div class="side-title"><GitCompare size={15} /> {T('diff', 'Diff')}</div>
            <div class="kv"><span>{T('diffA', 'A')}</span><b>{fmtSize(diff.size_a)}</b></div>
            <div class="kv"><span>{T('diffB', 'B')}</span><b>{fmtSize(diff.size_b)}</b></div>
            <div class="kv"><span>{T('changed', 'Изменено')}</span><b>{fmtSize(diff.changed_bytes)}</b></div>
            <div class="diff-ranges">
              {#each diff.ranges.slice(0, 20) as r (r.offset)}
                <button class="hit" onclick={() => goToOffset(r.offset)}>0x{hex(r.offset)} · {fmtSize(r.size)}</button>
              {/each}
            </div>
            <button class="fw-btn full" onclick={downloadDiffReport}><FileText size={15} /> JSON</button>
          </div>
        {:else if diffError}
          <div class="side-card error-text">{diffError}</div>
        {/if}
      </aside>
    </div>
  {/if}

  {#if meWizardOpen && meRegion}
    <div class="fw-modal-backdrop">
      <div class="fw-modal">
        <div class="modal-head"><AlertTriangle size={18} /> {T('meWizard', 'Мастер очистки ME')}</div>
        <p class="modal-warn">
          {T('meWizardRegion', 'Регион Intel ME')}: <b class="mono">0x{hex(meRegion.offset)} — 0x{hex(meRegion.offset + meRegion.size - 1)}</b>.
          {T('meWizardWarn', 'Очистка ME может привести к кирпичу, если платформа требует целостный ME. Сначала будет создан бэкап. Продолжай только если понимаешь риск.')}
        </p>
        <div class="modal-actions">
          <button class="fw-btn" onclick={() => (meWizardOpen = false)}>{T('cancel', 'Отмена')}</button>
          <button class="fw-btn danger" onclick={() => mePayload(255)}>Fill ME 0xFF</button>
          <button class="fw-btn danger" onclick={() => mePayload(0)}>Fill ME 0x00</button>
        </div>
      </div>
    </div>
  {/if}

  {#if convertOpen}
    <div class="fw-modal-backdrop">
      <div class="fw-modal">
        <div class="modal-head"><RefreshCw size={18} /> {T('converter', 'Конвертер')}</div>
        <p class="modal-warn">{T('converterDesc', 'Конвертация сохраняет байты без изменений. Поддерживаются BIN, Intel HEX, Motorola S-record и UF2. Форматы BIOS-капсул производителей не являются простыми контейнерами и не конвертируются автоматически.')}</p>
        <label class="convert-label">{T('targetFormat', 'Формат назначения')}</label>
        <select class="tool-input" bind:value={convertFormat}>
          <option value="bin">BIN / RAW</option>
          <option value="hex">Intel HEX</option>
          <option value="srec">Motorola S-record</option>
          <option value="uf2">UF2</option>
        </select>
        <div class="convert-grid">
          <label>{T('baseAddress', 'Базовый адрес')}<input class="tool-input" bind:value={convertBase} placeholder="0x0" /></label>
          <label>{T('familyId', 'Family ID (UF2)')}<input class="tool-input" bind:value={convertFamily} placeholder="0x0" /></label>
        </div>
        {#if convertFormat === 'uf2'}
          <p class="hint-line">{T('uf2Hint', 'Family ID нужен загрузчику конкретной платы. Без него UF2 может быть отклонён.')}</p>
        {/if}
        <div class="modal-actions">
          <button class="fw-btn" onclick={() => (convertOpen = false)}>{T('cancel', 'Отмена')}</button>
          <button class="fw-btn accent" onclick={startConvert} disabled={convertBusy}>{T('convert', 'Конвертировать')}</button>
        </div>
        {#if convertError}<div class="error-text">{convertError}</div>{/if}
        {#if convertResult}
          <div class="convert-result">
            <div><b>{convertResult.source_format.toUpperCase()} → {convertResult.target_format.toUpperCase()}</b> · {fmtSize(convertResult.bytes)}</div>
            <div class="backup-path">{convertResult.output}</div>
            {#each convertResult.warnings as w}<div class="warning-line">{w}</div>{/each}
          </div>
        {/if}
      </div>
    </div>
  {/if}

  {#if analyzerOpen}
    <div class="fw-modal-backdrop">
      <div class="fw-modal fw-modal--wide">
        <div class="modal-head"><Activity size={18} /> {T('analyzers', 'Анализаторы')} <button class="icon-btn analyzer-close" onclick={() => (analyzerOpen = false)} title={T('cancel', 'Закрыть')}>×</button></div>
        <p class="modal-warn">{T('analyzersDesc', 'Автоматическое распознавание дампа: eMMC/UFS health, SPI NAND, DDR SPD, SATA/NVMe SMART, USB/PCI descriptors и логические CSV. JEDEC ID можно проверить отдельно.')}</p>

        {#if analysisBusy}
          <div class="hint-line"><RefreshCw class="spin" size={12} /> {T('analysisBusy', 'Анализирую дамп…')}</div>
        {:else if analysisError}
          <div class="error-text">{analysisError}</div>
        {:else if analysis.length}
          {#each analysis as a (a.id)}
            <div class="analysis-block">
              <div class="analysis-title"><b>{a.title}</b><span>{a.summary}</span></div>
              {#each a.warnings as w}<div class="warning-line">{w}</div>{/each}
              <div class="analysis-grid">
                {#each a.entries as item (item.label)}
                  <div><span>{item.label}</span><b>{item.value}</b></div>
                {/each}
              </div>
              {#if a.table && a.table.rows.length}
                <div class="analysis-table-wrap">
                  <table class="analysis-table">
                    <thead><tr>{#each a.table.headers as h}<th>{h}</th>{/each}</tr></thead>
                    <tbody>{#each a.table.rows.slice(0, 120) as row}<tr>{#each row as cell}<td>{cell}</td>{/each}</tr>{/each}</tbody>
                  </table>
                </div>
              {/if}
            </div>
          {/each}
        {:else}
          <div class="hint-line">{T('analyzersHint', 'eMMC/UFS, NAND, SPD, SMART, USB, PCI, logic CSV, JEDEC ID')}</div>
        {/if}

        <div class="analysis-tools">
          <div class="analysis-tool">
            <div class="side-title"><Search size={14} /> {T('jedecLookup', 'Поиск SPI/NAND по JEDEC ID')}</div>
            <div class="edit-row">
              <input class="hex-input jedec-input" bind:value={jedecInput} placeholder="EF 40 17" onkeydown={(e) => e.key === 'Enter' && lookupJedec()} />
              <button class="mini-btn accent" onclick={lookupJedec}>{T('find', 'Найти')}</button>
            </div>
            {#if jedecError}<div class="error-text">{jedecError}</div>{/if}
            {#if jedecResult}
              <div class="analysis-chip"><b>{jedecResult.model}</b><span>{jedecResult.vendor} · {jedecResult.kind} · {fmtSize(jedecResult.capacity_bytes)}</span></div>
              <div class="analysis-grid">
                <div><span>JEDEC</span><b>{jedecResult.id}</b></div>
                <div><span>Page</span><b>{jedecResult.page_size} B</b></div>
                <div><span>OOB</span><b>{jedecResult.oob_size} B</b></div>
                <div><span>Erase block</span><b>{fmtSize(jedecResult.erase_block_bytes)}</b></div>
                <div><span>Blocks</span><b>{jedecResult.total_blocks}</b></div>
              </div>
            {/if}
          </div>

          <div class="analysis-tool">
            <div class="side-title"><Activity size={14} /> {T('logicCsv', 'Декодер логического CSV')}</div>
            <div class="edit-row">
              <button class="mini-btn" onclick={chooseLogicCsv}>{T('chooseCsv', 'Выбрать CSV')}</button>
              <span class="hint-line">{logicFile ? logicFile.replace(/^.*[\\/]/, '') : 'Saleae / sigrok CSV'}</span>
            </div>
            <div class="edit-row">
              <select class="tool-input" bind:value={logicProtocol}>
                <option value="auto">Auto</option><option value="i2c">I2C</option><option value="spi">SPI</option><option value="uart">UART</option>
              </select>
              <input class="tool-input" bind:value={logicBaud} placeholder="115200" title="UART baud" />
              <button class="mini-btn accent" onclick={decodeLogic} disabled={!logicFile || logicBusy}>{logicBusy ? '…' : 'Decode'}</button>
            </div>
            {#if logicError}<div class="error-text">{logicError}</div>{/if}
            {#if logicResult}
              <div class="analysis-chip"><b>{logicResult.title}</b><span>{logicResult.summary}</span></div>
              {#each logicResult.warnings as w}<div class="warning-line">{w}</div>{/each}
              {#if logicResult.table && logicResult.table.rows.length}
                <div class="analysis-table-wrap">
                  <table class="analysis-table"><thead><tr>{#each logicResult.table.headers as h}<th>{h}</th>{/each}</tr></thead><tbody>{#each logicResult.table.rows.slice(0, 80) as row}<tr>{#each row as cell}<td>{cell}</td>{/each}</tr>{/each}</tbody></table>
                </div>
              {/if}
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/if}

  {#if confirmOpen}
    <div class="fw-modal-backdrop">
      <div class="fw-modal">
        <div class="modal-head"><ShieldAlert size={18} /> {T('confirmTitle', 'Подтверждение записи')}</div>
        <p class="modal-warn">
          {T('confirmWarn', 'Изменения будут записаны в новый файл. Перед записью автоматически создаётся бэкап исходника с SHA-256. Для продолжения введи CONFIRM.')}
        </p>
        <input class="confirm-input" bind:value={confirmPhrase} placeholder="CONFIRM" autocomplete="off" />
        <div class="modal-actions">
          <button class="fw-btn" onclick={() => (confirmOpen = false)}>{T('cancel', 'Отмена')}</button>
          <button class="fw-btn danger" onclick={runConfirmed} disabled={confirmPhrase.trim() !== 'CONFIRM'}>
            {T('write', 'Записать')}
          </button>
        </div>
      </div>
    </div>
  {/if}

  {#if status}<div class="fw-toast">{status}</div>{/if}

  <SectionHelpModal open={showHelp} onClose={() => (showHelp = false)} title={T('helpTitle', 'Справка: Прошивки / Дампы')}>
    {#each strings.firmware?.helpSections ?? [] as section}
      <h3>{section.title}</h3>
      <p>{section.text}</p>
    {/each}
  </SectionHelpModal>
</div>

<style>
  .fw-root {
    position: fixed; inset: 0; z-index: 30; background: var(--bg-base); color: var(--text-primary);
    display: flex; flex-direction: column; overflow: hidden;
  }
  .drop-overlay {
    position: fixed; inset: 0; z-index: 70; background: rgba(0,0,0,0.62);
    border: 2px dashed var(--accent); display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 12px; color: var(--accent);
    font-size: 1.125rem; pointer-events: none;
  }
  .fw-header {
    display: flex; align-items: center; gap: 10px; padding: 8px 12px;
    background: var(--bg-elevated); border-bottom: 1px solid var(--border-subtle); flex-shrink: 0;
  }
  .icon-btn {
    width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center;
    border-radius: var(--radius-md); color: var(--text-secondary); background: var(--bg-elevated-2);
    border: 1px solid var(--border-subtle); flex-shrink: 0;
  }
  .icon-btn:hover { color: var(--accent); border-color: var(--accent); }
  .icon-btn.active { background: var(--accent-dim); color: var(--accent); border-color: var(--accent); }
  .icon-btn:disabled { opacity: 0.35; }
  .fw-title { min-width: 0; flex: 1; }
  .fw-title__row { display: flex; align-items: center; gap: 7px; }
  .fw-title__row strong { font-size: 1.125rem; }
  .fw-sub { color: var(--text-muted); font-size: 0.75rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 2px; }
  .badge { font-size: 0.625rem; font-weight: 800; padding: 1px 4px; border-radius: 3px; }
  .badge.new { background: #ef4444; color: #fff; }
  .badge.beta { background: var(--accent-dim); color: var(--accent); border: 1px solid var(--accent-glow); }
  .fw-actions { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
  .fw-btn {
    display: inline-flex; align-items: center; gap: 6px; padding: 7px 10px;
    border-radius: var(--radius-md); background: var(--bg-elevated-2); border: 1px solid var(--border-subtle);
    color: var(--text-secondary); font-size: 0.875rem; font-weight: 600; white-space: nowrap;
  }
  .fw-btn:hover { color: var(--text-primary); border-color: var(--border-strong); }
  .fw-btn:disabled { opacity: 0.45; }
  .fw-btn.accent { background: var(--accent-dim); color: var(--accent); border-color: var(--accent-glow); }
  .fw-btn.full { width: 100%; justify-content: center; margin-top: 8px; }
  .fw-btn.danger { background: rgba(239,68,68,0.12); color: #fca5a5; border-color: rgba(239,68,68,0.4); }
  .fw-btn.danger:hover { color: #fff; border-color: #ef4444; }
  .mini-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
    padding: 5px 8px; border-radius: 5px; background: var(--bg-elevated-3);
    border: 1px solid var(--border-subtle); color: var(--text-secondary); font-size: 0.75rem; font-weight: 650;
  }
  .mini-btn:hover { color: var(--text-primary); border-color: var(--border-strong); }
  .mini-btn:disabled { opacity: 0.4; }
  .mini-btn.accent { background: var(--accent-dim); color: var(--accent); border-color: var(--accent-glow); }
  .mini-btn.danger { color: #fca5a5; }
  .mini-btn.full { width: 100%; margin-top: 6px; }
  .btn-row { display: flex; gap: 5px; margin-top: 7px; }
  .btn-row .mini-btn { flex: 1; }
  .btn-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-top: 6px; }
  .count-pill { background: var(--accent); color: #111; border-radius: 8px; padding: 0 5px; font-size: 0.6875rem; margin-left: auto; }
  .toggle-row { display: flex; align-items: center; gap: 6px; color: var(--text-secondary); font-size: 0.75rem; }
  .toggle-row input { accent-color: var(--accent); }
  .edit-row { display: flex; align-items: center; gap: 5px; margin: 6px 0; font-size: 0.75rem; color: var(--text-muted); }
  .hex-input { width: 45px; padding: 4px; background: var(--bg-base); border: 1px solid var(--border-strong); border-radius: 4px; color: var(--accent); font-family: var(--font-mono); font-size: 0.875rem; text-align: center; }
  .hint-line { color: var(--text-muted); font-size: 0.75rem; line-height: 1.4; margin: 4px 0; overflow-wrap: anywhere; }
  .backup-path { font-family: var(--font-mono); font-size: 0.625rem; color: var(--text-muted); word-break: break-all; margin-top: 5px; }
  .me-card { border-color: rgba(251,113,133,0.35); }
  .me-card .side-title { color: #fb7185; }
  .tools-card summary { cursor: pointer; color: var(--accent); font-size: 0.8125rem; font-weight: 800; display: flex; align-items: center; gap: 5px; }
  .tool-input { width: 100%; margin-top: 6px; padding: 5px; border-radius: 4px; background: var(--bg-base); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 0.75rem; }
  .tool-log { margin-top: 6px; max-height: 160px; overflow: auto; font-family: var(--font-mono); font-size: 0.6875rem; color: var(--text-secondary); }
  .tool-log pre { white-space: pre-wrap; margin: 3px 0; }
  .tool-log .err { color: #fca5a5; }
  .fw-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.68); z-index: 60; display: flex; align-items: center; justify-content: center; padding: 20px; }
  .fw-modal--wide { width: min(980px, 96vw); max-height: 92vh; overflow-y: auto; }
  .analyzer-close { margin-left: auto; font-size: 18px; }
  .analysis-block { margin-top: 10px; padding: 10px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-base); }
  .analysis-title { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
  .analysis-title b { color: var(--accent); font-size: 0.875rem; }
  .analysis-title span { color: var(--text-muted); font-size: 0.75rem; }
  .analysis-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 5px 10px; }
  .analysis-grid > div { display: flex; flex-direction: column; gap: 1px; padding: 4px 6px; border-radius: 4px; background: var(--bg-elevated-2); min-width: 0; }
  .analysis-grid span { color: var(--text-muted); font-size: 0.6875rem; }
  .analysis-grid b { color: var(--text-primary); font-family: var(--font-mono); font-size: 0.75rem; overflow-wrap: anywhere; }
  .analysis-table-wrap { max-height: 230px; overflow: auto; margin-top: 7px; border: 1px solid var(--border-subtle); border-radius: 5px; }
  .analysis-table { width: 100%; border-collapse: collapse; font-family: var(--font-mono); font-size: 0.6875rem; }
  .analysis-table th { position: sticky; top: 0; background: var(--bg-elevated-3); color: var(--accent); text-align: left; padding: 4px 6px; }
  .analysis-table td { padding: 3px 6px; border-top: 1px solid var(--border-subtle); color: var(--text-secondary); white-space: nowrap; }
  .analysis-tools { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
  .analysis-tool { padding: 9px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--bg-elevated-2); min-width: 0; }
  .analysis-tool .edit-row { flex-wrap: wrap; }
  .analysis-tool select.tool-input { width: auto; flex: 1; }
  .jedec-input { width: 110px !important; }
  .analysis-chip { display: flex; flex-direction: column; gap: 2px; padding: 5px 7px; margin: 4px 0; border-left: 2px solid var(--accent); background: var(--bg-base); border-radius: 4px; }
  .analysis-chip b { color: var(--text-primary); font-size: 0.75rem; }
  .analysis-chip span { color: var(--text-muted); font-size: 0.6875rem; overflow-wrap: anywhere; }
  @media (max-width: 720px) { .analysis-tools { grid-template-columns: 1fr; } }
  .fw-modal { width: min(520px, 94vw); background: var(--bg-elevated); border: 1px solid var(--border-strong); border-radius: 10px; padding: 16px; box-shadow: var(--shadow-lg); }
  .modal-head { display: flex; align-items: center; gap: 7px; color: var(--warning); font-weight: 800; font-size: 0.9375rem; }
  .modal-warn { font-size: 0.8125rem; line-height: 1.55; color: var(--text-secondary); }
  .confirm-input { width: 100%; padding: 8px; border-radius: 5px; background: var(--bg-base); border: 1px solid var(--border-strong); color: var(--accent); font-family: var(--font-mono); font-weight: 800; letter-spacing: 2px; }
  .modal-actions { display: flex; justify-content: flex-end; gap: 7px; margin-top: 10px; flex-wrap: wrap; }
  .error-text { color: var(--danger); font-size: 0.75rem; }
  .convert-label { display: block; margin-top: 10px; color: var(--text-muted); font-size: 0.8125rem; }
  .convert-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
  .convert-grid label { display: flex; flex-direction: column; gap: 4px; color: var(--text-muted); font-size: 0.8125rem; }
  .convert-result { margin-top: 12px; padding: 9px; border: 1px solid var(--border-subtle); border-radius: 6px; background: var(--bg-base); font-size: 0.8125rem; }
  .fw-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 30px; text-align: center; color: var(--text-muted); }
  .fw-center.error { color: var(--danger); }
  .fw-center.error div { max-width: 760px; overflow-wrap: anywhere; }
  .fw-empty h2 { color: var(--text-primary); margin: 0; font-size: 1.5rem; }
  .fw-empty p { max-width: 520px; line-height: 1.6; margin: 0; }
  .readonly-note { display: flex; align-items: center; gap: 6px; font-size: 0.8125rem; color: var(--success); }
  .fw-grid {
    flex: 1; min-height: 0; display: grid;
    grid-template-columns: minmax(15rem, 20%) minmax(0, 1fr) minmax(17rem, 22%);
  }
  .fw-panel { min-height: 0; overflow-y: auto; background: var(--bg-elevated); }
  .col-resizer {
    cursor: col-resize;
    background: var(--border-subtle);
    position: relative;
    touch-action: none;
    transition: background var(--transition-fast);
  }
  .col-resizer:hover, .col-resizer:active { background: var(--accent); }
  .col-resizer::after {
    content: '↔';
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    color: var(--text-muted); font-size: 0.75rem; pointer-events: none;
  }
  .col-resizer:hover::after { color: #111; }
  .fw-left { border-right: 1px solid var(--border-subtle); }
  .fw-right { border-left: 1px solid var(--border-subtle); padding: 10px; display: flex; flex-direction: column; gap: 10px; }
  .panel-tabs { display: flex; gap: 4px; padding: 8px; border-bottom: 1px solid var(--border-subtle); position: sticky; top: 0; background: var(--bg-elevated); z-index: 1; }
  .panel-tabs button { flex: 1; padding: 5px; border-radius: 5px; color: var(--text-muted); font-size: 0.8125rem; font-weight: 700; }
  .panel-tabs button.active { background: var(--accent-dim); color: var(--accent); }
  .region-list { padding: 5px; display: flex; flex-direction: column; gap: 2px; }
  .region-item {
    display: flex; align-items: flex-start; gap: 7px; width: 100%; text-align: left;
    padding: 7px 6px; border-radius: 5px; color: var(--text-secondary);
  }
  .region-item:hover { background: var(--bg-elevated-2); }
  .region-item.active { background: var(--accent-dim); color: var(--text-primary); }
  .region-dot { width: 8px; height: 8px; border-radius: 2px; margin-top: 4px; flex-shrink: 0; }
  .region-txt { display: flex; flex-direction: column; min-width: 0; gap: 1px; }
  .region-name { font-size: 0.875rem; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .region-meta { font-family: var(--font-mono); font-size: 0.6875rem; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .panel-empty { padding: 20px; text-align: center; color: var(--text-muted); font-size: 0.875rem; }
  .fw-center-panel { min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--bg-base); }
  .hex-toolbar { display: flex; align-items: center; gap: 5px; padding: 6px 8px; background: var(--bg-elevated); border-bottom: 1px solid var(--border-subtle); flex-wrap: wrap; }
  .addr-box { display: flex; align-items: center; gap: 2px; background: var(--bg-elevated-2); border: 1px solid var(--border-subtle); border-radius: 5px; padding: 3px 6px; font-family: var(--font-mono); font-size: 0.8125rem; color: var(--text-muted); }
  .addr-box input { width: 5rem; background: transparent; border: none; outline: none; color: var(--text-primary); font-family: var(--font-mono); font-size: 0.8125rem; }
  .page-label { font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-muted); white-space: nowrap; }
  .hex-spacer { flex: 1; min-width: 4px; }
  .search-box { display: flex; align-items: center; gap: 4px; background: var(--bg-elevated-2); border: 1px solid var(--border-subtle); border-radius: 5px; padding: 3px 6px; min-width: 190px; }
  .search-box input { background: transparent; border: none; outline: none; color: var(--text-primary); font-size: 0.8125rem; width: 100%; min-width: 70px; }
  .hex-toggle { display: flex; align-items: center; gap: 3px; color: var(--text-muted); font-size: 0.6875rem; font-weight: 700; }
  .hex-toggle input { accent-color: var(--accent); }
  .search-go { color: var(--accent); font-size: 0.75rem; font-weight: 700; }
  .hex-wrap { position: relative; flex: 1; min-height: 0; }
  .hex-scroll { position: absolute; inset: 0; overflow: auto; padding: 6px 8px 20px; font-family: var(--font-mono); }
  .hex-row { display: flex; gap: 0.55rem; height: 1.45rem; white-space: nowrap; font-size: 0.875rem; line-height: 1.45rem; border-radius: 2px; }
  .hex-row.selected-row { background: rgba(255, 212, 0, 0.08); }
  .hex-addr { color: var(--accent); opacity: 0.8; width: 4.8rem; flex-shrink: 0; }
  .hex-bytes { display: flex; gap: 0.22rem; }
  .hex-byte { width: 1.35rem; text-align: center; color: var(--text-secondary); border-radius: 2px; cursor: pointer; }
  .hex-byte.empty { color: transparent; }
  .hex-byte.edited { color: #fbbf24; text-decoration: underline; font-weight: 800; }
  .hex-byte.selected {
    background: #ffd400;
    color: #111827;
    outline: 2px solid #ff3b30;
    outline-offset: 0;
    font-weight: 900;
    box-shadow: 0 0 0 3px rgba(255, 212, 0, 0.25);
  }
  .hex-byte.search-hit { background: var(--accent); color: #111; font-weight: 800; }
  .hex-ascii { color: var(--text-muted); border-left: 1px solid var(--border-subtle); padding-left: 0.6rem; }
  .hex-loading { position: absolute; right: 15px; top: 10px; z-index: 2; color: var(--accent); }
  .search-results { border-top: 1px solid var(--border-subtle); background: var(--bg-elevated); padding: 5px 8px; max-height: 88px; overflow: auto; font-size: 0.75rem; color: var(--text-muted); flex-shrink: 0; }
  .search-list { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 3px; }
  .hit { display: inline-flex; gap: 5px; padding: 3px 6px; border-radius: 4px; background: var(--bg-elevated-2); color: var(--text-secondary); font-family: var(--font-mono); font-size: 0.75rem; }
  .hit:hover { color: var(--accent); }
  .hit b { color: var(--accent); }
  .more { color: var(--text-muted); }
  .search-error { color: var(--danger); font-size: 0.8125rem; padding: 5px 8px; }
  .side-card { background: var(--bg-elevated-2); border: 1px solid var(--border-subtle); border-radius: 7px; padding: 9px; }
  .side-title { display: flex; align-items: center; gap: 5px; color: var(--accent); font-size: 0.8125rem; font-weight: 800; margin-bottom: 7px; text-transform: uppercase; letter-spacing: 0.3px; }
  .kv { display: flex; justify-content: space-between; gap: 10px; font-size: 0.75rem; margin: 4px 0; color: var(--text-muted); }
  .kv b { color: var(--text-primary); font-weight: 650; text-align: right; overflow: hidden; text-overflow: ellipsis; }
  .kv--stack { flex-direction: column; gap: 3px; }
  .sha { font-family: var(--font-mono); font-size: 0.625rem; color: var(--text-secondary); text-align: left; word-break: break-all; display: flex; gap: 4px; align-items: flex-start; }
  .sha:hover { color: var(--accent); }
  .mono { font-family: var(--font-mono); }
  .warning-card { border-color: rgba(251,191,36,0.35); }
  .warning-card .side-title { color: var(--warning); }
  .warning-line { color: var(--text-secondary); font-size: 0.75rem; line-height: 1.45; margin-top: 4px; }
  .diff-ranges { display: flex; flex-direction: column; gap: 3px; max-height: 100px; overflow: auto; margin-top: 5px; }
  .diff-ranges .hit { justify-content: flex-start; }
  .fw-toast { position: fixed; bottom: 18px; right: 18px; background: var(--success); color: #07120a; padding: 8px 12px; border-radius: 6px; font-weight: 700; font-size: 0.875rem; z-index: 50; }
  .spin { animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  @media (max-width: 900px) {
    .fw-grid { display: flex; flex-direction: column; overflow-y: auto; }
    .col-resizer { display: none; }
    .fw-center-panel { order: 1; min-height: 55vh; flex: none; }
    .fw-left { order: 2; border-right: none; border-top: 1px solid var(--border-subtle); max-height: 240px; }
    .fw-right { order: 3; border-left: none; border-top: 1px solid var(--border-subtle); }
    .fw-header { padding: 6px 8px; }
    .fw-title__row strong { font-size: 0.9375rem; }
    .fw-sub { display: none; }
    .fw-actions .fw-btn { padding: 6px 7px; font-size: 0.75rem; }
    .hex-row { font-size: 0.75rem; gap: 0.3rem; }
    .hex-byte { width: 1rem; }
    .hex-addr { width: 4rem; }
    .hex-ascii { font-size: 0.75rem; }
    .search-box { min-width: 140px; }
    .page-label { display: none; }
  }
</style>
