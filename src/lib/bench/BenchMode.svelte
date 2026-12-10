<script>
  import { onMount } from 'svelte';
  import { getStrings } from '../strings.svelte.js';
  import { getActiveLocale } from './chips/locales.js';
  import { BENCH_CATALOG, LINE_COLORS, PART_KINDS, getResistorBands, inferWireColor } from './catalog.js';
  import {
    BOARD_GEOMETRY,
    canvasToGrid,
    findNearestSnapPoint,
    getPartPinCoords,
    getSocketsInBounds,
    gridToCanvas,
    resolveKeyCoords
  } from './board.js';
  import { BENCH_PRESETS } from './presets.js';
  import { readUt33aMeter, simulateCircuit } from './solver.js';
  import { listAllChips, getChipLayout } from './chips/registry.js';
  import { defaultChipConfig, getChipProfile } from './chips/profiles.js';
  import { isGroundPinName, isPowerPinName } from './chips/profiles.js';
  import { getLogicGateType } from './chips/profiles.js';
  import IcPicker from './IcPicker.svelte';
  import { drawPartArt } from './partArt.js';
  import {
    Power,
    RotateCcw,
    ArrowLeft,
    Plus,
    Trash2,
    Volume2,
    Cable,
    Crosshair,
    AlertTriangle,
    CheckCircle2,
    Hand,
    ZoomIn,
    ZoomOut,
    Maximize2,
    Cpu,
    SlidersHorizontal
  } from '@lucide/svelte';

  const strings = $derived(getStrings());
  const b = $derived(strings?.bench?.bench ?? strings?.bench ?? {});
  const ctxLabels = $derived(b.ctx ?? {});
  const allChips = $derived(listAllChips());

  let { onExit = () => {} } = $props();

  function lookupKey(obj, path) {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
  }

  function t(path, params) {
    const candidates = [
      lookupKey(b, path),
      lookupKey(strings, path),
      lookupKey(strings?.bench, path),
      lookupKey(strings?.bench?.bench, path)
    ];
    const raw = candidates.find((v) => typeof v === 'string');
    const tpl = raw ?? path;
    if (!params) return tpl;
    return tpl.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
  }

  const THEMES = {
    amber: {
      shellBg: 'var(--bg-base, #1c1b1a)',
      panelBg: 'var(--bg-elevated, #262321)',
      cardBg: 'var(--bg-elevated-2, #2d2926)',
      border: 'var(--border-subtle, #3a332e)',
      accent: 'var(--accent, #f5b83d)',
      accentSoft: 'var(--accent-dim, rgba(245, 184, 61, 0.14))',
      boardBg: '#19221d',
      boardGrid: 'rgba(189, 178, 166, 0.08)',
      vBusFill: 'rgba(239, 68, 68, 0.22)',
      gndBusFill: '#09090b',
      poweredStroke: '#f5b83d',
      healthyStroke: '#8bc47a'
    },
    cobalt: {
      shellBg: '#0b1018',
      panelBg: '#121a26',
      cardBg: '#192333',
      border: '#29384f',
      accent: '#38bdf8',
      accentSoft: 'rgba(56, 189, 248, 0.18)',
      boardBg: '#0f2235',
      boardGrid: 'rgba(148, 163, 184, 0.09)',
      vBusFill: 'rgba(239, 68, 68, 0.22)',
      gndBusFill: '#09090b',
      poweredStroke: '#38bdf8',
      healthyStroke: '#4ade80'
    }
  };

  let themeId = $state('amber');
  const palette = $derived(THEMES[themeId] ?? THEMES.amber);

  // Мобильная вкладка: 'board' | 'parts' | 'instruments'
  let mobileTab = $state('board');
  let leftTab = $state('parts');
  let isMobileViewport = $state(false);

  let selectedPresetId = $state(BENCH_PRESETS[0].id);
  let parts = $state(JSON.parse(JSON.stringify(BENCH_PRESETS[0].parts)));
  let wires = $state(JSON.parse(JSON.stringify(BENCH_PRESETS[0].wires)));
  let psuConfig = $state({ ...BENCH_PRESETS[0].psu });
  let logs = $state([]);

  // По умолчанию 'hand' — никаких случайных проводов и точек при тапах/перетаскивании
  let toolMode = $state('hand');
  let zoom = $state(1.0);
  let panX = $state(60);
  let panY = $state(50);
  let spaceHeld = $state(false);

  let selectedPartUid = $state(BENCH_PRESETS[0].parts[0]?.uid ?? null);
  let wiringFromKey = $state(null);
  let chipPickerOpen = $state(false);

  const STORAGE_KEY = 'canifol_bench_state_v1';
  let storageHydrated = false;

  let dmmBox = $state({ x: -2000, y: -2000, w: 0, h: 0 });
  let psuBox = $state({ x: -2000, y: -2000, w: 0, h: 0 });

  let dmmPowered = $state(true);
  let dmmMode = $state('dc_v');

  let dmmRedProbe = $state({
    deployed: false,
    snappedKey: null,
    tipX: 420,
    tipY: 95
  });

  let dmmBlackProbe = $state({
    deployed: false,
    snappedKey: null,
    tipX: 420,
    tipY: 145
  });

  let psuPlusProbe = $state({
    deployed: false,
    snappedKey: null,
    tipX: 420,
    tipY: 255
  });

  let psuMinusProbe = $state({
    deployed: false,
    snappedKey: null,
    tipX: 420,
    tipY: 305
  });

  let activeTipPos = $state(null);

  let canvasEl = $state(null);
  let canvasResizeTick = $state(0);
  let hoverSnapKey = $state(null);
  let worldPointer = $state({ x: 0, y: 0 });

  let contextMenu = $state({
    open: false,
    x: 0,
    y: 0,
    wx: 0,
    wy: 0,
    wireId: null,
    partUid: null,
    snapKey: null
  });

  let dragMode = $state(null);
  let dragPartUid = $state(null);
  let dragCellOffset = { dCol: 0, dRow: 0 };
  let boxDragOffset = { dx: 0, dy: 0 };
  let panStart = { clientX: 0, clientY: 0, origPanX: 0, origPanY: 0 };

  // Трекинг мультитача для пинч-зума и долгого тапа
  const activePointers = new Map();
  let pinchState = null;
  let longPressTimer = null;
  let longPressOrigin = null;

  onMount(() => {
    const updateViewport = () => {
      const mobile = window.innerWidth < 768;
      isMobileViewport = mobile;
      canvasResizeTick++;
      if (mobile) {
        toolMode = 'hand';
        wiringFromKey = null;
      }
    };
    updateViewport();
    if (window.innerWidth < 768) {
      panX = 20;
      panY = 40;
    }
    window.addEventListener('resize', updateViewport);

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.parts) && Array.isArray(saved.wires)) {
          parts = saved.parts;
          wires = saved.wires;
          if (saved.psuConfig) psuConfig = { ...psuConfig, ...saved.psuConfig };
          if (saved.themeId === 'amber' || saved.themeId === 'cobalt') themeId = saved.themeId;
          if (typeof saved.selectedPresetId === 'string') selectedPresetId = saved.selectedPresetId;
          selectedPartUid = parts[0]?.uid ?? null;
        }
      }
    } catch {
      // повреждённое сохранение не должно блокировать макетный режим
    }
    storageHydrated = true;

    return () => window.removeEventListener('resize', updateViewport);
  });

  $effect(() => {
    if (!canvasEl) return;
    const ro = new ResizeObserver(() => {
      // A canvas bitmap is not resized by CSS. Redraw whenever its CSS box
      // changes (window resize, panel resize, orientation change).
      canvasResizeTick++;
    });
    ro.observe(canvasEl);
    return () => ro.disconnect();
  });

  let saveTimer = null;
  $effect(() => {
    if (!storageHydrated) return;
    const snapshot = JSON.stringify({
      parts,
      wires,
      psuConfig,
      themeId,
      selectedPresetId
    });
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, snapshot);
      } catch {
        // приватный режим / переполнение хранилища — не критично
      }
    }, 250);
    return () => clearTimeout(saveTimer);
  });

  const selectedPart = $derived.by(() => parts.find((p) => p.uid === selectedPartUid) ?? null);
  const selectedPartSpec = $derived.by(() => (selectedPart ? BENCH_CATALOG[selectedPart.kind] : null));

  const effectiveWires = $derived.by(() => {
    const list = [...wires];
    if (psuConfig.enabled && psuPlusProbe.deployed && psuPlusProbe.snappedKey) {
      list.push({
        id: '__psu_plus_probe__',
        fromKey: 'vbus:0:0',
        toKey: psuPlusProbe.snappedKey,
        color: LINE_COLORS.plus
      });
    }
    if (psuConfig.enabled && psuMinusProbe.deployed && psuMinusProbe.snappedKey) {
      list.push({
        id: '__psu_minus_probe__',
        fromKey: 'gnd:0:0',
        toKey: psuMinusProbe.snappedKey,
        color: LINE_COLORS.minus
      });
    }
    return list;
  });

  const sim = $derived.by(() => {
    try {
      return simulateCircuit({
        id: selectedPresetId,
        nameKey: '',
        psu: psuConfig,
        parts,
        wires: effectiveWires
      });
    } catch (error) {
      // A malformed chip layout or an unexpected solver edge case must never
      // freeze the whole bench. Keep a safe idle simulation and report it.
      console.error('Bench simulation failed:', error);
      return {
        psu: { ...psuConfig, shortCircuit: false, overCurrent: false, hasReturnPath: false },
        nodeVoltages: new Map(),
        poweredKeys: new Set(),
        activePartUids: new Set(),
        faultPartUids: new Set(),
        events: [],
        stateUpdates: []
      };
    }
  });

  let lastStateUpdateKey = '';
  let stateApplyCount = 0;
  $effect(() => {
    const updates = sim.stateUpdates;
    if (!updates.length) {
      lastStateUpdateKey = '';
      stateApplyCount = 0;
      return;
    }
    const key = updates.map((u) => `${u.uid}:${u.key}:${String(u.value)}`).join('|');
    if (!key || key === lastStateUpdateKey) return;
    if (stateApplyCount >= 50) return;
    stateApplyCount++;
    lastStateUpdateKey = key;
    let changed = false;
    const nextParts = parts.map((part) => {
      const own = updates.filter((u) => u.uid === part.uid);
      if (!own.length) return part;
      const state = { ...(part.state ?? {}) };
      let partChanged = false;
      for (const u of own) {
        if (state[u.key] !== u.value) {
          state[u.key] = u.value;
          partChanged = true;
        }
      }
      if (!partChanged) return part;
      changed = true;
      return { ...part, state };
    });
    if (changed) parts = nextParts;
  });

  const isCircuitHealthy = $derived(
    Boolean(psuConfig.enabled && !sim.psu.shortCircuit && !sim.psu.overCurrent && sim.psu.hasReturnPath)
  );

  const liveColor = $derived(isCircuitHealthy ? palette.healthyStroke : palette.poweredStroke);

  const dmmReadout = $derived.by(() =>
    readUt33aMeter(
      dmmPowered,
      dmmMode,
      dmmRedProbe.snappedKey,
      dmmBlackProbe.snappedKey,
      parts,
      effectiveWires,
      sim.nodeVoltages
    )
  );

  let lastEventsSignature = '';
  $effect(() => {
    const sig = sim.events.map((e) => `${e.level}:${e.key}:${JSON.stringify(e.params ?? {})}`).join('|');
    if (sig && sig !== lastEventsSignature) {
      lastEventsSignature = sig;
      for (const ev of sim.events) {
        pushLog(ev.level, ev.key, ev.params);
      }
    } else if (!sig) {
      lastEventsSignature = '';
    }
  });

  let lastOpenPathLogged = false;
  $effect(() => {
    if (psuConfig.enabled && !sim.psu.shortCircuit && !sim.psu.hasReturnPath && !lastOpenPathLogged) {
      lastOpenPathLogged = true;
      pushLog('warn', 'noLoadPath');
    } else if (!psuConfig.enabled || sim.psu.hasReturnPath || sim.psu.shortCircuit) {
      lastOpenPathLogged = false;
    }
  });

  function setMode(nextMode) {
    toolMode = nextMode;
    if (nextMode !== 'wire') {
      wiringFromKey = null;
      if (dragMode === 'wire_drag') dragMode = null;
    }
  }

  function clearLongPress() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    longPressOrigin = null;
  }

  function openContextMenuAt(clientX, clientY) {
    _lastTouchContextAt = Date.now();
    const wp = screenToWorld(clientX, clientY);
    const hitW = toolMode === 'wire' ? hitTestWire(wp.x, wp.y) : null;
    const snap = toolMode === 'wire' ? findNearestSnapPoint(wp.x, wp.y, parts, 18 / zoom) : null;
    const hitP = hitTestPart(wp.x, wp.y);

    if (hitP) selectedPartUid = hitP.uid;

    const menuW = 224;
    const menuH = 290;
    const safeX = Math.min(Math.max(8, clientX), window.innerWidth - menuW - 8);
    const safeY = Math.min(Math.max(8, clientY), window.innerHeight - menuH - 8);

    contextMenu = {
      open: true,
      x: safeX,
      y: safeY,
      wx: wp.x,
      wy: wp.y,
      wireId: hitW ? hitW.id : null,
      partUid: hitP ? hitP.uid : null,
      snapKey: snap ? snap.key : null
    };
  }

  function closeContextMenu() {
    if (contextMenu.open) {
      contextMenu = { ...contextMenu, open: false };
    }
  }

  function pushLog(level, key, params) {
    const stamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    logs = [
      {
        id: `${Date.now()}_${Math.random()}`,
        time: stamp,
        level,
        text: t(`logs.${key}`, params)
      },
      ...logs
    ].slice(0, 80);
  }

  function togglePsuPower() {
    psuConfig = { ...psuConfig, enabled: !psuConfig.enabled };
    if (psuConfig.enabled) {
      pushLog('info', 'psuEnabled', {
        v: Number(psuConfig.voltageV).toFixed(1),
        i: Number(psuConfig.currentLimitA).toFixed(2)
      });
    } else {
      // Симистор закрывается при снятии питания (упрощённо — по нулю тока).
      parts = parts.map((part) =>
        part.kind === 'triac' ? { ...part, state: { ...(part.state ?? {}), on: false } } : part
      );
      pushLog('info', 'psuDisabled');
    }
  }

  function loadPreset(id) {
    const preset = BENCH_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    selectedPresetId = preset.id;
    parts = JSON.parse(JSON.stringify(preset.parts));
    wires = JSON.parse(JSON.stringify(preset.wires));
    psuConfig = { ...preset.psu };
    selectedPartUid = preset.parts[0]?.uid ?? null;
    wiringFromKey = null;
    activeTipPos = null;
    parkAllProbes();
    lastEventsSignature = '';
    lastOpenPathLogged = false;
    logs = [];
    closeContextMenu();
    pushLog('info', 'circuitReset', { name: t(preset.nameKey) });
  }

  function addComponent(kind, atCol, atRow, chipId) {
    if (kind === 'chip') {
      if (!chipId) return;
      const layout = getChipLayout(chipId);
      if (!layout || !layout.pins?.length) return;
      if (!Number.isFinite(layout.spanCols) || !Number.isFinite(layout.spanRows) || layout.spanCols <= 0 || layout.spanRows <= 0) return;
      const prefix = layout.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'U';
      let count = 1;
      while (parts.some((p) => p.uid === `${prefix}${count}`)) count++;
      const uid = `${prefix}${count}`;
      const col = atCol !== undefined ? atCol : 2 + ((parts.length * 2) % 6);
      const row = atRow !== undefined ? atRow : 2 + ((parts.length * 2) % 8);
      parts = [
        ...parts,
        {
          uid,
          kind: 'chip',
          chipId,
          col,
          row,
          params: {},
          chipConfig: defaultChipConfig(chipId, layout)
        }
      ];
      selectedPartUid = uid;
      leftTab = 'inspector';
      pushLog('info', 'partAdded', { uid });
      return;
    }

    const spec = BENCH_CATALOG[kind];
    const count = parts.filter((p) => p.kind === kind).length + 1;
    const prefixMap = {
      resistor: 'R',
      led: 'LED',
      capacitor: 'C',
      diode: 'D',
      zener: 'DZ',
      npn: 'Q',
      pnp: 'Q',
      mosfet_n: 'M',
      mosfet_p: 'M',
      inductor: 'L',
      fuse: 'F',
      potentiometer: 'RP',
      switch: 'SW',
      relay: 'K',
      transformer: 'T',
      triac: 'VT'
    };
    const prefix = prefixMap[kind];
    let n = 1;
    while (parts.some((p) => p.uid === `${prefix}${n}`)) n++;
    const uid = `${prefix}${n}`;
    const col = atCol !== undefined ? atCol : 2 + ((parts.length * 3) % 14);
    const row = atRow !== undefined ? atRow : 3 + ((parts.length * 2) % 12);

    parts = [
      ...parts,
      {
        uid,
        kind,
        col,
        row,
        params: { ...spec.defaultParams }
      }
    ];
    selectedPartUid = uid;
    leftTab = 'inspector';
    pushLog('info', 'partAdded', { uid });
  }

  function duplicatePart(uid) {
    const source = parts.find((p) => p.uid === uid);
    if (!source) return;
    const prefixMap = {
      resistor: 'R',
      led: 'LED',
      capacitor: 'C',
      diode: 'D',
      zener: 'DZ',
      npn: 'Q',
      pnp: 'Q',
      mosfet_n: 'M',
      mosfet_p: 'M',
      inductor: 'L',
      fuse: 'F',
      potentiometer: 'RP',
      switch: 'SW',
      relay: 'K',
      transformer: 'T',
      triac: 'VT',
      chip: 'U'
    };
    const prefix = prefixMap[source.kind] ?? 'U';
    let count = 1;
    while (parts.some((p) => p.uid === `${prefix}${count}`)) count++;
    const nextUid = `${prefix}${count}`;
    parts = [
      ...parts,
      {
        uid: nextUid,
        kind: source.kind,
        chipId: source.chipId,
        chipConfig: source.chipConfig ? { ...source.chipConfig } : undefined,
        col: source.col + 2,
        row: source.row + 2,
        params: { ...source.params }
      }
    ];
    selectedPartUid = nextUid;
    pushLog('info', 'partAdded', { uid: nextUid });
  }

  function removePartByUid(uid) {
    if (!uid) return;
    parts = parts.filter((p) => p.uid !== uid);
    wires = wires.filter((w) => !w.fromKey.startsWith(`pin:${uid}:`) && !w.toKey.startsWith(`pin:${uid}:`));
    if (dmmRedProbe.snappedKey?.startsWith(`pin:${uid}:`)) dmmRedProbe.snappedKey = null;
    if (dmmBlackProbe.snappedKey?.startsWith(`pin:${uid}:`)) dmmBlackProbe.snappedKey = null;
    if (psuPlusProbe.snappedKey?.startsWith(`pin:${uid}:`)) psuPlusProbe.snappedKey = null;
    if (psuMinusProbe.snappedKey?.startsWith(`pin:${uid}:`)) psuMinusProbe.snappedKey = null;
    if (selectedPartUid === uid) selectedPartUid = parts[0]?.uid ?? null;
    pushLog('info', 'partRemoved', { uid });
  }

  function removeSelectedPart() {
    if (selectedPartUid) removePartByUid(selectedPartUid);
  }

  function clearBoard() {
    if (!parts.length && !wires.length) return;
    const ok = window.confirm(t('confirmClear', {}));
    if (!ok) return;
    parts = [];
    wires = [];
    selectedPartUid = null;
    wiringFromKey = null;
    parkAllProbes();
    logs = [];
    pushLog('info', 'circuitReset', { name: t('clearBoard') });
  }

  function removeWireById(wireId) {
    const found = wires.find((w) => w.id === wireId);
    if (!found) return;
    wires = wires.filter((w) => w.id !== wireId);
    pushLog('info', 'wireRemoved', { a: found.fromKey, b: found.toKey });
  }

  function cycleWireColor(wireId) {
    const order = [LINE_COLORS.plus, LINE_COLORS.minus, LINE_COLORS.logic, LINE_COLORS.signal];
    wires = wires.map((w) => {
      if (w.id !== wireId) return w;
      const idx = order.indexOf(w.color);
      return { ...w, color: order[(idx + 1) % order.length] };
    });
  }

const PARAM_FALLBACK_LABELS = {
    ohms: { ru: 'Сопротивление', en: 'Resistance', zh: '电阻' },
    vf: { ru: 'Падение Vf', en: 'Forward Vf', zh: '正向压降 Vf' },
    vz: { ru: 'Стабилизация Vz', en: 'Zener Vz', zh: '稳压值 Vz' },
    uf: { ru: 'Ёмкость', en: 'Capacitance', zh: '电容量' },
    vbe: { ru: 'Порог Vbe', en: 'Vbe threshold', zh: '基极阈值 Vbe' },
    hfe: { ru: 'Усиление hFE', en: 'Gain hFE', zh: '放大倍数 hFE' },
    vceSat: { ru: 'Насыщение Vce(sat)', en: 'Vce(sat)', zh: '饱和压降 Vce(sat)' },
    vth: { ru: 'Порог Vth', en: 'Threshold Vth', zh: '开启阈值 Vth' },
    rdsOn: { ru: 'Сопротивление Rds(on)', en: 'Rds(on)', zh: '导通电阻 Rds(on)' }
  };

  function getParamLabel(param) {
    const loc = getActiveLocale();
    const translated = t(param.labelKey);
    const hasTranslation = translated && translated !== param.labelKey && !translated.includes('.');
    const baseLabel = hasTranslation
      ? translated
      : (PARAM_FALLBACK_LABELS[param.key]?.[loc] ?? PARAM_FALLBACK_LABELS[param.key]?.en ?? param.key);
    return param.unit ? `${baseLabel} (${param.unit})` : baseLabel;
  }

  const SHORT_PART_NAMES = {
    ru: {
      potentiometer: 'Переменный',
      npn: 'NPN',
      pnp: 'PNP',
      mosfet_n: 'N-MOS',
      mosfet_p: 'P-MOS'
    },
    en: {
      potentiometer: 'Pot',
      npn: 'NPN',
      pnp: 'PNP',
      mosfet_n: 'N-MOS',
      mosfet_p: 'P-MOS'
    },
    zh: {
      potentiometer: '电位器',
      npn: 'NPN',
      pnp: 'PNP',
      mosfet_n: 'N-MOS',
      mosfet_p: 'P-MOS'
    }
  };

  function shortPartName(kind) {
    const full = t(BENCH_CATALOG[kind].nameKey);
    const custom = SHORT_PART_NAMES[getActiveLocale()]?.[kind];
    if (custom) return custom;
    return full.replace(/\s*\(.*$/, '').split(' ')[0] || full;
  }

  function formatPartValue(part) {    if (part.kind === 'resistor') {
      const r = part.params.ohms ?? 330;
      return r >= 1000 ? `${(r / 1000).toFixed(r >= 10000 ? 0 : 1)}kΩ` : `${Math.round(r)}Ω`;
    }
    if (part.kind === 'capacitor') {
      const c = part.params.uf ?? 100;
      return c >= 1000 ? `${(c / 1000).toFixed(1)}mF` : `${c.toFixed(c < 10 ? 1 : 0)}µF`;
    }
    if (part.kind === 'led') return `${(part.params.vf ?? 2).toFixed(1)}V LED`;
    if (part.kind === 'diode') return `${(part.params.vf ?? 0.7).toFixed(1)}V`;
    if (part.kind === 'zener') return `${(part.params.vz ?? 5.1).toFixed(1)}V`;
    if (part.kind === 'inductor') {
      const mh = part.params.mh ?? 10;
      return mh >= 1000 ? `${(mh / 1000).toFixed(2)}H` : `${mh.toFixed(mh < 10 ? 2 : 1)}mH`;
    }
    if (part.kind === 'fuse') return `${(part.params.ratingA ?? 1).toFixed(2)}A`;
    if (part.kind === 'potentiometer') return `${Math.round(part.params.wiper ?? 50)}%`;
    if (part.kind === 'relay') return `coil ${(part.params.pullInV ?? 5).toFixed(1)}V`;
    if (part.kind === 'transformer') return `1:${(part.params.ratio ?? 0.1).toFixed(2)}`;
    if (part.kind === 'triac') return `Vgt ${(part.params.vgt ?? 1.5).toFixed(1)}V`;
    return '';
  }

  function updateSelectedParam(paramKey, val) {
    if (!selectedPart) return;
    const num = Number(val);
    if (Number.isNaN(num)) return;
    parts = parts.map((p) =>
      p.uid === selectedPart.uid
        ? { ...p, params: { ...p.params, [paramKey]: num } }
        : p
    );
  }

  function updateChipConfig(patch) {
    if (!selectedPart || selectedPart.kind !== 'chip') return;
    parts = parts.map((p) =>
      p.uid === selectedPart.uid
        ? { ...p, chipConfig: { ...(p.chipConfig ?? {}), ...patch } }
        : p
    );
  }

  function updatePartState(uid, key, value) {
    parts = parts.map((p) =>
      p.uid === uid ? { ...p, state: { ...(p.state ?? {}), [key]: value } } : p
    );
  }

  function chipSignalPins(layout) {
    if (!layout) return [];
    return layout.pins.filter((p) => !isPowerPinName(p.name) && !isGroundPinName(p.name));
  }

  function chipProfileKind(chipId) {
    return getChipProfile(chipId ?? '').kind;
  }

  function chipHasGateModel(chipId) {
    return Boolean(getLogicGateType(chipId ?? ''));
  }

  function getProbeRef(which) {
    if (which === 'dmm_red') return dmmRedProbe;
    if (which === 'dmm_black') return dmmBlackProbe;
    if (which === 'psu_plus') return psuPlusProbe;
    return psuMinusProbe;
  }

  function getProbeJackCoords(which) {
    if (which === 'dmm_red') return { x: dmmBox.x + 122, y: dmmBox.y + dmmBox.h - 18 };
    if (which === 'dmm_black') return { x: dmmBox.x + 42, y: dmmBox.y + dmmBox.h - 18 };
    if (which === 'psu_plus') return { x: psuBox.x + 128, y: psuBox.y + psuBox.h - 18 };
    return { x: psuBox.x + 44, y: psuBox.y + psuBox.h - 18 };
  }

  function getDmmDialCenter() {
    return { x: dmmBox.x + dmmBox.w / 2, y: dmmBox.y + 98, r: 24 };
  }

  function getCurrentProbeTip(which, probe) {
    if (
      activeTipPos &&
      ((which === 'dmm_red' && dragMode === 'tip_dmm_red') ||
        (which === 'dmm_black' && dragMode === 'tip_dmm_black') ||
        (which === 'psu_plus' && dragMode === 'tip_psu_plus') ||
        (which === 'psu_minus' && dragMode === 'tip_psu_minus'))
    ) {
      return activeTipPos;
    }
    if (probe.snappedKey) {
      return resolveKeyCoords(probe.snappedKey, parts) ?? { x: probe.tipX, y: probe.tipY };
    }
    return { x: probe.tipX, y: probe.tipY };
  }

  function snapProbeToKey(which, key) {
    const pt = resolveKeyCoords(key, parts);
    if (!pt) return;
    const p = getProbeRef(which);
    p.deployed = true;
    p.snappedKey = key;
    p.tipX = pt.x;
    p.tipY = pt.y;
  }

  function toggleProbeDeploy(which, atKey = null) {
    const p = getProbeRef(which);
    if (p.deployed && !atKey) {
      p.deployed = false;
      p.snappedKey = null;
      return;
    }
    p.deployed = true;
    if (atKey) {
      snapProbeToKey(which, atKey);
      return;
    }
    p.snappedKey = null;
    const defaults = {
      dmm_red: { x: 420, y: 95 },
      dmm_black: { x: 420, y: 145 },
      psu_plus: { x: 420, y: 255 },
      psu_minus: { x: 420, y: 305 }
    };
    const point = defaults[which] ?? { x: 420, y: 145 };
    p.tipX = point.x;
    p.tipY = point.y;
    if (window.innerWidth < 768) {
      mobileTab = 'board';
    }
  }

  function parkAllProbes() {
    activeTipPos = null;
    for (const p of [dmmRedProbe, dmmBlackProbe, psuPlusProbe, psuMinusProbe]) {
      p.deployed = false;
      p.snappedKey = null;
    }
  }

  function setZoomAround(nextZoom, screenX, screenY) {
    const clamped = Math.max(0.25, Math.min(3.0, Number(nextZoom.toFixed(2))));
    if (!canvasEl) {
      zoom = clamped;
      return;
    }
    const rect = canvasEl.getBoundingClientRect();
    const cx = screenX ?? rect.left + rect.width / 2;
    const cy = screenY ?? rect.top + rect.height / 2;
    const lx = cx - rect.left;
    const ly = cy - rect.top;

    const wx = (lx - panX) / zoom;
    const wy = (ly - panY) / zoom;

    zoom = clamped;
    panX = lx - wx * zoom;
    panY = ly - wy * zoom;
  }

  function resetView() {
    zoom = 1.0;
    panX = window.innerWidth < 768 ? 20 : 60;
    panY = window.innerWidth < 768 ? 40 : 50;
  }

  function screenToWorld(clientX, clientY) {
    if (!canvasEl) return { x: 0, y: 0 };
    const rect = canvasEl.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    return {
      x: (lx - panX) / zoom,
      y: (ly - panY) / zoom
    };
  }

  function onKeyDown(e) {
    const tag = e.target?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
    if (isTyping) return;

    if (e.code === 'Space') {
      spaceHeld = true;
    } else if (e.key === 'Escape') {
      wiringFromKey = null;
      dragMode = null;
      dragPartUid = null;
      activeTipPos = null;
      clearLongPress();
      closeContextMenu();
      chipPickerOpen = false;
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedPartUid) {
      e.preventDefault();
      removeSelectedPart();
    }
  }

  function onKeyUp(e) {
    if (e.code === 'Space') {
      spaceHeld = false;
      if (dragMode === 'pan') dragMode = null;
    }
  }

  function commitWire(fromKey, toKey) {
    if (toolMode !== 'wire') return;
    if (!fromKey || !toKey || fromKey === toKey) return;
    const color = inferWireColor(fromKey, toKey);
    wires = [
      ...wires,
      {
        id: `w_${Date.now()}_${wires.length}`,
        fromKey,
        toKey,
        color
      }
    ];
    pushLog('info', 'wireAdded', { a: fromKey, b: toKey });
  }

  function handlePinOrSocketAction(key, allowStartWireDrag = true) {
    // В режиме «Рука» точки и провода полностью заблокированы
    if (toolMode !== 'wire') return;

    if (!wiringFromKey) {
      wiringFromKey = key;
      if (allowStartWireDrag) {
        dragMode = 'wire_drag';
      }
    } else if (wiringFromKey !== key) {
      commitWire(wiringFromKey, key);
      wiringFromKey = null;
      dragMode = null;
    } else {
      wiringFromKey = null;
      dragMode = null;
    }
  }

  function hitTestPart(wx, wy) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const part = parts[i];
      let w, h;
      if (part.kind === 'chip') {
        const layout = part.chipId ? getChipLayout(part.chipId) : null;
        if (!layout) continue;
        w = layout.spanCols * BOARD_GEOMETRY.cellStepX;
        h = layout.spanRows * BOARD_GEOMETRY.cellStepY;
      } else {
        const spec = BENCH_CATALOG[part.kind];
        w = spec.spanCols * BOARD_GEOMETRY.cellStepX;
        h = spec.spanRows * BOARD_GEOMETRY.cellStepY;
      }
      const anchor = gridToCanvas(part.col, part.row);
      if (wx >= anchor.x - 14 && wx <= anchor.x + w + 14 && wy >= anchor.y - 14 && wy <= anchor.y + h + 14) {
        return part;
      }
    }
    return null;
  }

  function hitTestWire(wx, wy) {
    const tol = 12 / zoom;
    for (let i = wires.length - 1; i >= 0; i--) {
      const w = wires[i];
      const a = resolveKeyCoords(w.fromKey, parts);
      const bPt = resolveKeyCoords(w.toKey, parts);
      if (!a || !bPt) continue;

      // Грубый AABB по управляющим точкам кривой + допуск.
      const minX = Math.min(a.x, bPt.x) - tol;
      const maxX = Math.max(a.x, bPt.x) + tol;
      const minY = Math.min(a.y, bPt.y) - Math.max(tol, 24);
      const maxY = Math.max(a.y, bPt.y) + tol;
      if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;

      const midX = (a.x + bPt.x) / 2;
      const midYCurve = Math.min(a.y, bPt.y) - 24;

      for (let tStep = 0; tStep <= 1; tStep += 0.05) {
        const inv = 1 - tStep;
        const px = inv * inv * a.x + 2 * inv * tStep * midX + tStep * tStep * bPt.x;
        const py = inv * inv * a.y + 2 * inv * tStep * midYCurve + tStep * tStep * bPt.y;
        if (Math.hypot(px - wx, py - wy) <= tol) {
          return w;
        }
      }
    }
    return null;
  }

  let _lastTouchContextAt = 0;
  function onCanvasContextMenu(e) {
    e.preventDefault();
    // На touch браузер дублирует contextmenu после long-press.
    // Игнорируем, если меню уже открыто менее 600 мс назад.
    if (Date.now() - _lastTouchContextAt < 600) return;
    openContextMenuAt(e.clientX, e.clientY);
  }

  function onCanvasPointerDown(e) {
    if (e.button === 2) return;
    e.preventDefault();
    closeContextMenu();

    activePointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    // Если активны два пальца — переходим в пинч-зум и сбрасываем текущие захваты
    if (activePointers.size === 2) {
      clearLongPress();
      wiringFromKey = null;
      const [p1, p2] = Array.from(activePointers.values());
      const dist = Math.max(10, Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY));
      const midX = (p1.clientX + p2.clientX) / 2;
      const midY = (p1.clientY + p2.clientY) / 2;
      pinchState = {
        startDist: dist,
        startZoom: zoom,
        startMidX: midX,
        startMidY: midY,
        startPanX: panX,
        startPanY: panY
      };
      dragMode = 'pinch';
      dragPartUid = null;
      activeTipPos = null;
      return;
    }

    const isTouch = e.pointerType === 'touch';
    if (isTouch) {
      clearLongPress();
      longPressOrigin = { clientX: e.clientX, clientY: e.clientY };
      longPressTimer = setTimeout(() => {
        if (longPressOrigin && activePointers.size === 1) {
          dragMode = null;
          dragPartUid = null;
          activeTipPos = null;
          openContextMenuAt(longPressOrigin.clientX, longPressOrigin.clientY);
        }
        clearLongPress();
      }, 520);
    }

    const wp = screenToWorld(e.clientX, e.clientY);
    worldPointer = wp;

    if (e.button === 1 || spaceHeld) {
      dragMode = 'pan';
      panStart = { clientX: e.clientX, clientY: e.clientY, origPanX: panX, origPanY: panY };
      return;
    }

    const tipGrabRadius = (isTouch ? 36 : 26) / zoom;
    const jackRadius = isTouch ? 18 : 13;
    const snapRadius = (isTouch ? 18 : 13) / zoom;

    const probeChecks = [
      { which: 'dmm_red', mode: 'tip_dmm_red', p: dmmRedProbe },
      { which: 'dmm_black', mode: 'tip_dmm_black', p: dmmBlackProbe },
      { which: 'psu_plus', mode: 'tip_psu_plus', p: psuPlusProbe },
      { which: 'psu_minus', mode: 'tip_psu_minus', p: psuMinusProbe }
    ];

    for (const item of probeChecks) {
      if (!item.p.deployed) continue;
      const coords = item.p.snappedKey ? resolveKeyCoords(item.p.snappedKey, parts) : { x: item.p.tipX, y: item.p.tipY };
      if (coords && Math.hypot(wp.x - coords.x, wp.y - coords.y) <= tipGrabRadius) {
        dragMode = item.mode;
        item.p.snappedKey = null;
        activeTipPos = { x: wp.x, y: wp.y };
        return;
      }
    }

    // В режиме «Провод» сначала ловим пины/гнёзда/провода, чтобы клик по пину
    // не перехватывался хитбоксом корпуса детали или микросхемы.
    if (toolMode === 'wire') {
      const snap = findNearestSnapPoint(wp.x, wp.y, parts, snapRadius);
      if (snap) {
        handlePinOrSocketAction(snap.key, true);
        return;
      }

      const hitW = hitTestWire(wp.x, wp.y);
      if (hitW) {
        removeWireById(hitW.id);
        return;
      }
    }

    // ДЕТАЛИ — раньше DMM/PSU, иначе PNP/NPN под боксом не схватить
    const hitPart = hitTestPart(wp.x, wp.y);
    if (hitPart) {
      selectedPartUid = hitPart.uid;
      leftTab = 'inspector';
      const cell = canvasToGrid(wp.x, wp.y);
      dragMode = 'part';
      dragPartUid = hitPart.uid;
      dragCellOffset = {
        dCol: cell.col - hitPart.col,
        dRow: cell.row - hitPart.row
      };
      return;
    }

    // DMM-бокс
    if (wp.x >= dmmBox.x && wp.x <= dmmBox.x + dmmBox.w && wp.y >= dmmBox.y && wp.y <= dmmBox.y + dmmBox.h) {
      const redJack = getProbeJackCoords('dmm_red');
      const blackJack = getProbeJackCoords('dmm_black');
      const dial = getDmmDialCenter();

      if (Math.hypot(wp.x - redJack.x, wp.y - redJack.y) <= jackRadius) {
        toggleProbeDeploy('dmm_red');
        return;
      }
      if (Math.hypot(wp.x - blackJack.x, wp.y - blackJack.y) <= jackRadius) {
        toggleProbeDeploy('dmm_black');
        return;
      }
      if (Math.hypot(wp.x - dial.x, wp.y - dial.y) <= dial.r + (isTouch ? 6 : 0)) {
        dmmPowered = !dmmPowered;
        return;
      }

      dragMode = 'dmm_box';
      boxDragOffset = { dx: wp.x - dmmBox.x, dy: wp.y - dmmBox.y };
      return;
    }

    // PSU-бокс
    if (wp.x >= psuBox.x && wp.x <= psuBox.x + psuBox.w && wp.y >= psuBox.y && wp.y <= psuBox.y + psuBox.h) {
      const plusJack = getProbeJackCoords('psu_plus');
      const minusJack = getProbeJackCoords('psu_minus');

      if (Math.hypot(wp.x - plusJack.x, wp.y - plusJack.y) <= jackRadius) {
        toggleProbeDeploy('psu_plus');
        return;
      }
      if (Math.hypot(wp.x - minusJack.x, wp.y - minusJack.y) <= jackRadius) {
        toggleProbeDeploy('psu_minus');
        return;
      }
      if (wp.y >= psuBox.y + 24 && wp.y <= psuBox.y + 64) {
        togglePsuPower();
        return;
      }

      dragMode = 'psu_box';
      boxDragOffset = { dx: wp.x - psuBox.x, dy: wp.y - psuBox.y };
      return;
    }

    wiringFromKey = null;
    dragMode = 'pan';
    panStart = { clientX: e.clientX, clientY: e.clientY, origPanX: panX, origPanY: panY };
  }

  function onWindowPointerMove(e) {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    }

    if (longPressOrigin && Math.hypot(e.clientX - longPressOrigin.clientX, e.clientY - longPressOrigin.clientY) > 10) {
      clearLongPress();
    }

    if (dragMode === 'pinch' && pinchState && activePointers.size >= 2 && canvasEl) {
      const [p1, p2] = Array.from(activePointers.values());
      const dist = Math.max(10, Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY));
      const midX = (p1.clientX + p2.clientX) / 2;
      const midY = (p1.clientY + p2.clientY) / 2;

      const rect = canvasEl.getBoundingClientRect();
      const lx = pinchState.startMidX - rect.left;
      const ly = pinchState.startMidY - rect.top;

      const nextZoom = Math.max(
        0.25,
        Math.min(3.0, Number((pinchState.startZoom * (dist / pinchState.startDist)).toFixed(2)))
      );
      const wx = (lx - pinchState.startPanX) / pinchState.startZoom;
      const wy = (ly - pinchState.startPanY) / pinchState.startZoom;

      zoom = nextZoom;
      panX = midX - rect.left - wx * nextZoom;
      panY = midY - rect.top - wy * nextZoom;
      return;
    }

    if (!dragMode) {
      if (!canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        const wp = screenToWorld(e.clientX, e.clientY);
        worldPointer = wp;
        if (toolMode === 'wire') {
          const snap = findNearestSnapPoint(wp.x, wp.y, parts, BOARD_GEOMETRY.snapRadiusPx / zoom);
          hoverSnapKey = snap ? snap.key : null;
        } else {
          hoverSnapKey = null;
        }
      }
      return;
    }

    if (dragMode === 'pan') {
      panX = panStart.origPanX + (e.clientX - panStart.clientX);
      panY = panStart.origPanY + (e.clientY - panStart.clientY);
      return;
    }

    const wp = screenToWorld(e.clientX, e.clientY);
    worldPointer = wp;

    if (toolMode === 'wire') {
      const snap = findNearestSnapPoint(wp.x, wp.y, parts, BOARD_GEOMETRY.snapRadiusPx / zoom);
      hoverSnapKey = snap ? snap.key : null;
    } else {
      hoverSnapKey = null;
    }

    if (dragMode === 'dmm_box') {
      dmmBox.x = Math.round(wp.x - boxDragOffset.dx);
      dmmBox.y = Math.round(wp.y - boxDragOffset.dy);
      return;
    }

    if (dragMode === 'psu_box') {
      psuBox.x = Math.round(wp.x - boxDragOffset.dx);
      psuBox.y = Math.round(wp.y - boxDragOffset.dy);
      return;
    }

    if (
      dragMode === 'tip_dmm_red' ||
      dragMode === 'tip_dmm_black' ||
      dragMode === 'tip_psu_plus' ||
      dragMode === 'tip_psu_minus'
    ) {
      activeTipPos = { x: wp.x, y: wp.y };
      return;
    }

    if (dragMode === 'part' && dragPartUid) {
      const cell = canvasToGrid(wp.x, wp.y);
      const nextCol = cell.col - dragCellOffset.dCol;
      const nextRow = cell.row - dragCellOffset.dRow;

      for (let i = 0; i < parts.length; i++) {
        if (parts[i].uid === dragPartUid) {
          parts[i].col = nextCol;
          parts[i].row = nextRow;
          break;
        }
      }
    }
  }

  function onWindowPointerUp(e) {
    activePointers.delete(e.pointerId);
    clearLongPress();

    if (dragMode === 'pinch') {
      pinchState = null;
      if (activePointers.size === 1) {
        const remaining = Array.from(activePointers.values())[0];
        dragMode = 'pan';
        panStart = { clientX: remaining.clientX, clientY: remaining.clientY, origPanX: panX, origPanY: panY };
      } else {
        dragMode = null;
      }
      return;
    }

    if (!dragMode) return;
    const wp = screenToWorld(e.clientX, e.clientY);

    if (dragMode === 'wire_drag' && wiringFromKey && toolMode === 'wire') {
      const snap = findNearestSnapPoint(wp.x, wp.y, parts, (BOARD_GEOMETRY.snapRadiusPx + 6) / zoom);
      if (snap && snap.key !== wiringFromKey) {
        commitWire(wiringFromKey, snap.key);
        wiringFromKey = null;
      }
    } else if (
      dragMode === 'tip_dmm_red' ||
      dragMode === 'tip_dmm_black' ||
      dragMode === 'tip_psu_plus' ||
      dragMode === 'tip_psu_minus'
    ) {
      const finalX = activeTipPos ? activeTipPos.x : wp.x;
      const finalY = activeTipPos ? activeTipPos.y : wp.y;
      const which =
        dragMode === 'tip_dmm_red'
          ? 'dmm_red'
          : dragMode === 'tip_dmm_black'
            ? 'dmm_black'
            : dragMode === 'tip_psu_plus'
              ? 'psu_plus'
              : 'psu_minus';
      const p = getProbeRef(which);
      const snap = findNearestSnapPoint(finalX, finalY, parts, (BOARD_GEOMETRY.snapRadiusPx + 8) / zoom);
      if (snap) {
        snapProbeToKey(which, snap.key);
      } else {
        p.snappedKey = null;
        p.tipX = finalX;
        p.tipY = finalY;
      }
      activeTipPos = null;
    }

    dragMode = null;
    dragPartUid = null;
  }

  function onCanvasWheel(e) {
    e.preventDefault();
    closeContextMenu();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setZoomAround(zoom * factor, e.clientX, e.clientY);
  }

  // pointercancel приходит, когда ОС отменяет жест (звонок, уведомление на Android).
  // У него clientX/clientY === 0, поэтому onWindowPointerUp использовать нельзя —
  // он попытается закоммитить провод или поставить пробу в точку (0,0).
  function onWindowPointerCancel(e) {
    activePointers.delete(e.pointerId);
    clearLongPress();
    if (dragMode === 'pinch') {
      pinchState = null;
      if (activePointers.size === 1) {
        const remaining = Array.from(activePointers.values())[0];
        dragMode = 'pan';
        panStart = { clientX: remaining.clientX, clientY: remaining.clientY, origPanX: panX, origPanY: panY };
      } else {
        dragMode = null;
      }
      return;
    }
    dragMode = null;
    dragPartUid = null;
    activeTipPos = null;
    wiringFromKey = null;
  }

  $effect(() => {
    const _deps = [
      parts,
      wires,
      psuConfig,
      sim,
      dmmBox,
      psuBox,
      dmmRedProbe,
      dmmBlackProbe,
      psuPlusProbe,
      psuMinusProbe,
      activeTipPos,
      dmmReadout,
      hoverSnapKey,
      wiringFromKey,
      selectedPartUid,
      themeId,
      toolMode,
      zoom,
      panX,
      panY,
      mobileTab,
      canvasResizeTick
    ];
    void _deps;
    if (!canvasEl) return;

    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const rect = canvasEl.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const cw = Math.max(1, Math.round(rect.width));
    const ch = Math.max(1, Math.round(rect.height));

    if (canvasEl.width !== cw * dpr || canvasEl.height !== ch * dpr) {
      canvasEl.width = cw * dpr;
      canvasEl.height = ch * dpr;
    }

    const p = palette;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cw, ch);

    ctx.fillStyle = p.boardBg;
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(panX, panY);
    ctx.scale(zoom, zoom);

    const minWorldX = -panX / zoom - 120;
    const maxWorldX = (cw - panX) / zoom + 120;
    const minWorldY = -panY / zoom - 120;
    const maxWorldY = (ch - panY) / zoom + 120;

    const { cellStepX, cellStepY, bandPeriodRows } = BOARD_GEOMETRY;
    const bStart = Math.floor(minWorldY / (bandPeriodRows * cellStepY)) - 1;
    const bEnd = Math.ceil(maxWorldY / (bandPeriodRows * cellStepY)) + 1;

    for (let b = bStart; b <= bEnd; b++) {
      const vY = b * bandPeriodRows * cellStepY;
      const gndY = (b * bandPeriodRows + 1) * cellStepY;

      ctx.fillStyle = p.vBusFill;
      ctx.fillRect(minWorldX, vY - 6, maxWorldX - minWorldX, 12);

      ctx.fillStyle = p.gndBusFill;
      ctx.fillRect(minWorldX, gndY - 6, maxWorldX - minWorldX, 12);
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(minWorldX, gndY - 6);
      ctx.lineTo(maxWorldX, gndY - 6);
      ctx.moveTo(minWorldX, gndY + 6);
      ctx.lineTo(maxWorldX, gndY + 6);
      ctx.stroke();
    }

    ctx.strokeStyle = p.boardGrid;
    ctx.lineWidth = 1;
    const startX = Math.floor(minWorldX / cellStepX) * cellStepX;
    const startY = Math.floor(minWorldY / cellStepY) * cellStepY;

    for (let gx = startX; gx <= maxWorldX; gx += cellStepX) {
      ctx.beginPath();
      ctx.moveTo(gx, minWorldY);
      ctx.lineTo(gx, maxWorldY);
      ctx.stroke();
    }
    for (let gy = startY; gy <= maxWorldY; gy += cellStepY) {
      ctx.beginPath();
      ctx.moveTo(minWorldX, gy);
      ctx.lineTo(maxWorldX, gy);
      ctx.stroke();
    }

    const visibleSockets = getSocketsInBounds(minWorldX, minWorldY, maxWorldX, maxWorldY);
    for (const s of visibleSockets) {
      const isHovered = toolMode === 'wire' && hoverSnapKey === s.key;
      const isWireStart = toolMode === 'wire' && wiringFromKey === s.key;
      const isLive = sim.poweredKeys.has(s.key);
      ctx.beginPath();
      ctx.arc(s.x, s.y, isHovered || isWireStart ? 5.5 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = isWireStart
        ? p.accent
        : isHovered
          ? '#38bdf8'
          : isLive
            ? liveColor
            : s.kind === 'v_bus'
              ? LINE_COLORS.plus
              : s.kind === 'gnd_bus'
                ? '#09090b'
                : '#cbd5e1';
      ctx.fill();
      if (s.kind === 'gnd_bus') {
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#a1a1aa';
        ctx.stroke();
      }
    }

    for (const part of parts) {
      const chipLayout = part.kind === 'chip' && part.chipId ? getChipLayout(part.chipId) : null;
      // `chip` is not in BENCH_CATALOG (it is a database-backed part). Give the
      // renderer a small geometry shim; without it spec.spanCols threw on the
      // first chip and aborted the whole canvas draw (no wires/parts at all).
      const spec = part.kind === 'chip'
        ? (chipLayout ? {
            spanCols: chipLayout.spanCols,
            spanRows: chipLayout.spanRows,
            pins: chipLayout.pins,
            badgeText: ''
          } : null)
        : BENCH_CATALOG[part.kind];
      if (!spec) continue;
      const anchor = gridToCanvas(part.col, part.row);
      const isSelected = part.uid === selectedPartUid;
      const isLit = sim.activePartUids.has(part.uid);
      const isFault = sim.faultPartUids.has(part.uid) || (part.kind === 'fuse' && Boolean(part.state?.blown));

      if (part.kind !== 'chip' && part.kind !== 'transformer' && part.kind !== 'relay') {
        for (const pin of spec.pins) {
          const pCoords = getPartPinCoords(part, pin.id);
          if (!pCoords) continue;
          const pinLive = sim.poweredKeys.has(`pin:${part.uid}:${pin.id}`);
          ctx.strokeStyle = isFault ? LINE_COLORS.plus : pinLive ? liveColor : '#cbd5e1';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(pCoords.x, pCoords.y);
          ctx.lineTo(
            anchor.x + (spec.spanCols * BOARD_GEOMETRY.cellStepX) / 2,
            anchor.y + (spec.spanRows * BOARD_GEOMETRY.cellStepY) / 2
          );
          ctx.stroke();
        }
      }

      if (
        drawPartArt(ctx, part, spec, anchor, {
          selected: isSelected,
          lit: isLit,
          fault: isFault,
          accent: p.accent,
          liveColor
        })
      ) {
        // Деталь нарисована собственным реалистичным символом.
      } else if (part.kind === 'led') {
        const cx = anchor.x + (spec.spanCols * BOARD_GEOMETRY.cellStepX) / 2;
        const cy = anchor.y;
        const r = 14;

        if (isLit && !isFault) {
          const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, 34);
          grad.addColorStop(0, 'rgba(250, 204, 21, 0.85)');
          grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.35)');
          grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, 34, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isFault ? '#dc2626' : isLit ? '#fde047' : '#7c2d12';
        ctx.strokeStyle = isFault ? '#fca5a5' : isSelected ? p.accent : '#f8fafc';
        ctx.lineWidth = isSelected || isLit ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + r - 2, cy - 8);
        ctx.lineTo(cx + r - 2, cy + 8);
        ctx.stroke();
      } else if (part.kind === 'resistor') {
        const rx = anchor.x + 12;
        const ry = anchor.y - 12;
        const rw = spec.spanCols * BOARD_GEOMETRY.cellStepX - 24;
        const rh = 24;

        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(rx, ry + 5, rw, rh, 9);
        ctx.fill();

        ctx.fillStyle = '#e7d3a8';
        ctx.strokeStyle = isFault ? LINE_COLORS.plus : isSelected ? p.accent : isLit && isCircuitHealthy ? liveColor : '#927848';
        ctx.lineWidth = isFault || isSelected ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.roundRect(rx, ry, rw, rh, 9);
        ctx.fill();
        ctx.stroke();

        const bands = getResistorBands(part.params.ohms ?? 330);
        bands.forEach((colHex, idx) => {
          ctx.fillStyle = colHex;
          ctx.fillRect(rx + 18 + idx * 14, ry + 2, 7, rh - 4);
        });
      } else if (part.kind === 'capacitor') {
        const cx = anchor.x + (spec.spanCols * BOARD_GEOMETRY.cellStepX) / 2;
        const cy = anchor.y;
        const radius = 18;

        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy + 5, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = isFault ? LINE_COLORS.plus : isSelected ? p.accent : isLit && isCircuitHealthy ? liveColor : '#64748b';
        ctx.lineWidth = isFault || isSelected ? 2.5 : 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 4, Math.PI * 0.7, Math.PI * 1.3);
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText('+', cx + 4, cy + 4);
      } else if (part.kind === 'diode' || part.kind === 'zener') {
        const x1 = anchor.x + 14;
        const x2 = anchor.x + spec.spanCols * BOARD_GEOMETRY.cellStepX - 14;
        const cy = anchor.y;

        ctx.fillStyle = isFault ? LINE_COLORS.plus : isLit && isCircuitHealthy ? liveColor : part.kind === 'zener' ? p.accent : '#38bdf8';
        ctx.strokeStyle = isFault ? '#fca5a5' : isSelected ? '#fde047' : '#e2e8f0';
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(x1, cy - 11);
        ctx.lineTo(x2 - 8, cy);
        ctx.lineTo(x1, cy + 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(x2 - 6, cy - 12);
        ctx.lineTo(x2 - 6, cy + 12);
        ctx.stroke();
      } else if (part.kind === 'chip') {
        const layout = part.chipId ? getChipLayout(part.chipId) : null;
        if (!layout) continue;
        const px = anchor.x + 4;
        const py = anchor.y;
        const pw = layout.spanCols * BOARD_GEOMETRY.cellStepX - 8;
        const ph = layout.spanRows * BOARD_GEOMETRY.cellStepY;

        ctx.fillStyle = isFault ? '#3b1116' : '#1b1917';
        ctx.strokeStyle = isFault ? LINE_COLORS.plus : isSelected ? p.accent : '#574e44';
        ctx.lineWidth = isFault || isSelected ? 2.5 : 1.75;
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 5);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#574e44';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py + ph / 2, 5, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();

        ctx.fillStyle = p.accent;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(layout.name.toUpperCase(), px + pw / 2, py + ph / 2 + 4);
        ctx.textAlign = 'start';

        // uid и название над корпусом
        ctx.fillStyle = isFault ? LINE_COLORS.plus : isSelected ? p.accent : '#f0e9e0';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`${part.uid} · ${layout.name}`, px + 4, py - 6);
      } else {
        const px = anchor.x + 10;
        const py = anchor.y - 8;
        const pw = spec.spanCols * BOARD_GEOMETRY.cellStepX - 20;
        const ph = spec.spanRows * BOARD_GEOMETRY.cellStepY + 16;

        ctx.fillStyle = isFault ? 'rgba(239, 68, 68, 0.35)' : 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.roundRect(px, py + 6, pw, ph, 7);
        ctx.fill();

        ctx.fillStyle = isFault ? '#3b1116' : isLit && isCircuitHealthy ? '#14291d' : isLit ? '#2d2416' : '#1b1917';
        ctx.strokeStyle = isFault ? LINE_COLORS.plus : isSelected ? p.accent : isLit ? liveColor : '#574e44';
        ctx.lineWidth = isFault || isSelected ? 2.5 : 1.75;
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isFault ? '#fca5a5' : '#9c9286';
        ctx.fillRect(px + 4, py + 3, pw - 8, 9);

        ctx.fillStyle = isFault ? '#fca5a5' : isLit && isCircuitHealthy ? liveColor : p.accent;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(spec.badgeText, px + pw / 2, py + ph / 2 + 6);
        ctx.textAlign = 'start';
      }

      const valueLabel = part.kind === 'chip' ? '' : formatPartValue(part);
      if (valueLabel) {
        ctx.fillStyle = isFault ? '#fca5a5' : isSelected ? p.accent : '#bdb2a6';
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          valueLabel,
          anchor.x + (spec.spanCols * BOARD_GEOMETRY.cellStepX) / 2,
          anchor.y + Math.max(24, spec.spanRows * BOARD_GEOMETRY.cellStepY + 12)
        );
        ctx.textAlign = 'start';
      }

      if (part.kind !== 'chip') {
        ctx.fillStyle = isFault ? LINE_COLORS.plus : isSelected ? p.accent : isLit && isCircuitHealthy ? liveColor : '#f0e9e0';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(part.uid, anchor.x + 8, anchor.y - 18);
      }

      {
        const pinList =
          part.kind === 'chip'
            ? (part.chipId ? getChipLayout(part.chipId)?.pins ?? [] : [])
            : spec.pins;
        for (const pin of pinList) {
          const pCoords = getPartPinCoords(part, pin.id);
          if (!pCoords) continue;
          const pinKey = `pin:${part.uid}:${pin.id}`;
          const active = toolMode === 'wire' && (wiringFromKey === pinKey || hoverSnapKey === pinKey);
          const pinLive = sim.poweredKeys.has(pinKey);

          ctx.beginPath();
          ctx.arc(pCoords.x, pCoords.y, active ? 7 : 5, 0, Math.PI * 2);
          ctx.fillStyle = active ? p.accent : pinLive ? liveColor : '#1c1b1a';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#f0e9e0';
          ctx.stroke();

          ctx.fillStyle = '#e6dfd5';
          ctx.font = '10px monospace';

          // Для чипов — рисуем имя ноги снаружи корпуса (GND, VCC, TRIG).
          // Для остальных — как было: id рядом с пином.
          if (part.kind === 'chip') {
            const chipLayout = part.chipId ? getChipLayout(part.chipId) : null;
            const pinPos = chipLayout?.pins.find((pp) => pp.id === pin.id);
            const label = pinPos ? `${pin.id} ${pinPos.name}` : pin.id;
            if (pinPos?.side === 'left') {
              ctx.textAlign = 'right';
              ctx.fillText(label, pCoords.x - 9, pCoords.y + 3);
            } else if (pinPos?.side === 'right') {
              ctx.textAlign = 'left';
              ctx.fillText(label, pCoords.x + 9, pCoords.y + 3);
            } else {
              ctx.textAlign = 'center';
              ctx.fillText(label, pCoords.x, pCoords.y - 10);
            }
            ctx.textAlign = 'start';
          } else {
            ctx.fillText(pin.id, pCoords.x + 8, pCoords.y - 6);
          }
        }
      }
    }

    for (const wire of wires) {
      const a = resolveKeyCoords(wire.fromKey, parts);
      const bPt = resolveKeyCoords(wire.toKey, parts);
      if (!a || !bPt) continue;

      const midX = (a.x + bPt.x) / 2;
      const midYCurve = Math.min(a.y, bPt.y) - 24;
      const isBlackWire = wire.color === LINE_COLORS.minus;

      ctx.strokeStyle = isBlackWire ? 'rgba(244, 244, 245, 0.35)' : 'rgba(0,0,0,0.48)';
      ctx.lineWidth = isBlackWire ? 5.5 : 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 3);
      ctx.quadraticCurveTo(midX, midYCurve + 3, bPt.x, bPt.y + 3);
      ctx.stroke();

      ctx.strokeStyle = wire.color;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(midX, midYCurve, bPt.x, bPt.y);
      ctx.stroke();
    }

    if (toolMode === 'wire' && wiringFromKey) {
      const startPt = resolveKeyCoords(wiringFromKey, parts);
      if (startPt) {
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(startPt.x, startPt.y);
        ctx.lineTo(worldPointer.x, worldPointer.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    if (false) {
    {
      const dial = getDmmDialCenter();
      const comJack = getProbeJackCoords('dmm_black');
      const vJack = getProbeJackCoords('dmm_red');

      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.roundRect(dmmBox.x, dmmBox.y + 5, dmmBox.w, dmmBox.h, 12);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = dragMode === 'dmm_box' ? '#fde047' : '#b45309';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(dmmBox.x, dmmBox.y, dmmBox.w, dmmBox.h, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('UT33A+ DMM', dmmBox.x + 12, dmmBox.y + 18);

      ctx.fillStyle = dmmPowered ? '#14291d' : '#27272a';
      ctx.beginPath();
      ctx.roundRect(dmmBox.x + 12, dmmBox.y + 26, dmmBox.w - 24, 34, 6);
      ctx.fill();

      ctx.fillStyle = dmmPowered ? '#86efac' : '#71717a';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(dmmPowered ? dmmReadout.mainText : 'OFF', dmmBox.x + 20, dmmBox.y + 48);

      ctx.fillStyle = dmmPowered ? '#27272a' : '#3f3f46';
      ctx.beginPath();
      ctx.arc(dial.x, dial.y, dial.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dmmPowered ? '#fde047' : '#a1a1aa';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(dmmPowered ? 'PWR' : 'OFF', dial.x, dial.y + 4);
      ctx.textAlign = 'start';

      ctx.beginPath();
      ctx.arc(comJack.x, comJack.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#18181b';
      ctx.fill();
      ctx.lineWidth = dmmBlackProbe.deployed ? 3 : 2;
      ctx.strokeStyle = dmmBlackProbe.deployed ? '#fde047' : '#f4f4f5';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(vJack.x, vJack.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = LINE_COLORS.plus;
      ctx.fill();
      ctx.lineWidth = dmmRedProbe.deployed ? 3 : 2;
      ctx.strokeStyle = dmmRedProbe.deployed ? '#fde047' : '#f4f4f5';
      ctx.stroke();
    }

    {
      const gndJack = getProbeJackCoords('psu_minus');
      const vPlusJack = getProbeJackCoords('psu_plus');

      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.roundRect(psuBox.x, psuBox.y + 5, psuBox.w, psuBox.h, 12);
      ctx.fill();

      ctx.fillStyle = '#27272a';
      ctx.strokeStyle = dragMode === 'psu_box' ? p.accent : psuConfig.enabled ? '#22c55e' : '#52525b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(psuBox.x, psuBox.y, psuBox.w, psuBox.h, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f4f4f5';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('BENCH PSU', psuBox.x + 12, psuBox.y + 18);

      ctx.fillStyle = psuConfig.enabled ? '#052e16' : '#09090b';
      ctx.strokeStyle = psuConfig.enabled ? '#22c55e' : '#3f3f46';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(psuBox.x + 12, psuBox.y + 26, psuBox.w - 24, 36, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = psuConfig.enabled ? '#f5b83d' : '#a1a1aa';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(
        psuConfig.enabled
          ? `${sim.psu.measuredVoltageV.toFixed(1)}V  ${sim.psu.measuredCurrentA.toFixed(2)}A`
          : 'CLICK TO ON',
        psuBox.x + 18,
        psuBox.y + 49
      );

      ctx.beginPath();
      ctx.arc(gndJack.x, gndJack.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#18181b';
      ctx.fill();
      ctx.lineWidth = psuMinusProbe.deployed ? 3 : 2;
      ctx.strokeStyle = psuMinusProbe.deployed ? '#fde047' : '#f4f4f5';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(vPlusJack.x, vPlusJack.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = LINE_COLORS.plus;
      ctx.fill();
      ctx.lineWidth = psuPlusProbe.deployed ? 3 : 2;
      ctx.strokeStyle = psuPlusProbe.deployed ? '#fde047' : '#f4f4f5';
      ctx.stroke();
    }
    }

    const drawModuleProbe = (which, probe, _jack, wireColor, isDraggingTip) => {
      if (!probe.deployed) return;
      const tip = getCurrentProbeTip(which, probe);
      if (!tip) return;
      // Инструменты находятся в правой панели; на плате показываем только
      // сам щуп, который можно перетащить на нужную точку.
      const jack = tip;

      const ctrlX = (jack.x + tip.x) / 2;
      const ctrlY = Math.max(jack.y, tip.y) + 32;

      if (wireColor === LINE_COLORS.minus) {
        ctx.strokeStyle = 'rgba(244, 244, 245, 0.35)';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(jack.x, jack.y + 2);
        ctx.quadraticCurveTo(ctrlX, ctrlY + 2, tip.x, tip.y + 2);
        ctx.stroke();
      }

      ctx.strokeStyle = wireColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(jack.x, jack.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tip.x, tip.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, isDraggingTip ? 17 : 12, 0, Math.PI * 2);
      ctx.strokeStyle = isDraggingTip ? '#fde047' : 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, probe.snappedKey ? 9 : 8.5, 0, Math.PI * 2);
      ctx.fillStyle = wireColor;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#f8fafc';
      ctx.stroke();
    };

    drawModuleProbe('dmm_black', dmmBlackProbe, getProbeJackCoords('dmm_black'), LINE_COLORS.minus, dragMode === 'tip_dmm_black');
    drawModuleProbe('dmm_red', dmmRedProbe, getProbeJackCoords('dmm_red'), LINE_COLORS.plus, dragMode === 'tip_dmm_red');
    drawModuleProbe('psu_minus', psuMinusProbe, getProbeJackCoords('psu_minus'), LINE_COLORS.minus, dragMode === 'tip_psu_minus');
    drawModuleProbe('psu_plus', psuPlusProbe, getProbeJackCoords('psu_plus'), LINE_COLORS.plus, dragMode === 'tip_psu_plus');

    ctx.restore();
    ctx.restore();
  });
</script>

<svelte:window
  onkeydown={onKeyDown}
  onkeyup={onKeyUp}
  onpointermove={onWindowPointerMove}
  onpointerup={onWindowPointerUp}
  onpointercancel={onWindowPointerCancel}
  onclick={closeContextMenu}
/>

<div
  class="bench-shell"
  style="
    --bg-shell:{palette.shellBg};
    --bg-panel:{palette.panelBg};
    --bg-card:{palette.cardBg};
    --border-col:{palette.border};
    --accent-col:{palette.accent};
    --accent-soft:{palette.accentSoft};
  "
>
  <header class="bench-header">
    <button type="button" class="btn" onclick={onExit}>
      <ArrowLeft size={16} />
      <span>{b.exitBench}</span>
    </button>

    <h1 class="bench-heading">{b.title}</h1>

    <div class="tool-group">
      <button
        type="button"
        class="btn"
        class:tool-active={toolMode === 'hand'}
        onclick={() => setMode('hand')}
      >
        <Hand size={14} />
        <span>{b.toolHand}</span>
      </button>
      <button
        type="button"
        class="btn"
        class:tool-active={toolMode === 'wire'}
        onclick={() => setMode('wire')}
      >
        <Cable size={14} />
        <span>{b.toolWire}</span>
      </button>
    </div>

    <div class="zoom-group">
      <button type="button" class="mini" onclick={() => setZoomAround(zoom * 0.85)} title={b.zoomOut}>
        <ZoomOut size={13} />
      </button>
      <span class="zoom-label">{Math.round(zoom * 100)}%</span>
      <button type="button" class="mini" onclick={() => setZoomAround(zoom * 1.18)} title={b.zoomIn}>
        <ZoomIn size={13} />
      </button>
      <button type="button" class="mini" onclick={resetView} title={b.resetView ?? 'Reset view'}>
        <Maximize2 size={13} />
      </button>
      <button type="button" class="mini" onclick={resetView} title={b.zoomReset}>
        <Maximize2 size={13} />
      </button>
    </div>

    <label class="picker preset-picker">
      <span>{b.preset}:</span>
      <select value={selectedPresetId} onchange={(e) => loadPreset(e.currentTarget.value)}>
        {#each BENCH_PRESETS as preset (preset.id)}
          <option value={preset.id}>{t(preset.nameKey)}</option>
        {/each}
      </select>
    </label>

    <label class="picker theme-picker">
      <span>{b.theme}:</span>
      <select bind:value={themeId}>
        <option value="amber">{b.themeAmber}</option>
        <option value="cobalt">{b.themeCobalt}</option>
      </select>
    </label>

    <button type="button" class="btn" onclick={() => loadPreset(selectedPresetId)}>
      <RotateCcw size={15} />
      <span>{b.reset}</span>
    </button>
  </header>

  <div class="mobile-switchbar">
    <button type="button" class="mobile-tab" class:active={mobileTab === 'board'} onclick={() => (mobileTab = 'board')}>
      <Cpu size={14} />
      <span>{b.title}</span>
    </button>
    <button type="button" class="mobile-tab" class:active={mobileTab === 'parts'} onclick={() => (mobileTab = 'parts')}>
      <Plus size={14} />
      <span>{b.addPart}</span>
    </button>
    <button
      type="button"
      class="mobile-tab"
      class:active={mobileTab === 'instruments'}
      onclick={() => (mobileTab = 'instruments')}
    >
      <SlidersHorizontal size={14} />
      <span>{b.dmmTitle}</span>
    </button>
  </div>

  <div class="bench-main">
    <aside class="left-col" class:mobile-hidden={mobileTab !== 'parts'}>
      <div class="left-tabs">
        <button
          type="button"
          class:active={leftTab === 'parts'}
          onclick={() => (leftTab = 'parts')}
        >
          {b.partsTab ?? 'Детали'}
        </button>
        <button
          type="button"
          class:active={leftTab === 'inspector'}
          onclick={() => (leftTab = 'inspector')}
        >
          {b.inspectorTab ?? 'Инспектор'}
          {#if selectedPart}<span class="tab-dot"></span>{/if}
        </button>
      </div>

      {#if leftTab === 'parts'}
      <details class="bench-help">
        <summary>{b.quickHelp ?? 'Быстрый старт'}</summary>
        <ol>
          <li>{b.helpAdd ?? 'Добавь деталь или микросхему из списка.'}</li>
          <li>{b.helpWire ?? 'Включи «Провод» и соедини выводы/гнёзда.'}</li>
          <li>{b.helpPower ?? 'Подключи VCC и GND, затем включи питание.'}</li>
          <li>{b.helpProbe ?? 'Тащи щупы мультиметра на нужные точки.'}</li>
          <li>{b.helpChip ?? 'У выбранной микросхемы настрой режим/ШИМ слева.'}</li>
        </ol>
      </details>

      <div class="section-title">{b.addPart}</div>
      <div class="parts-grid">
        {#each PART_KINDS as kind (kind)}
          <button
            type="button"
            class="add-chip"
            title={t(BENCH_CATALOG[kind].nameKey)}
            aria-label={t(BENCH_CATALOG[kind].nameKey)}            onclick={() => {
              addComponent(kind);
              if (window.innerWidth < 768) mobileTab = 'board';
            }}
          >
            <Plus size={12} />
            <span>{shortPartName(kind)}</span>
          </button>
        {/each}
      </div>

      <div class="section-title section-row">
        <span>{b.chips ?? 'Микросхемы'}</span>
        <span class="muted-count">{allChips.length}</span>
      </div>
      <button type="button" class="btn full-btn add-ic-btn" onclick={() => (chipPickerOpen = true)}>
        <Cpu size={14} />
        <span>{b.addChip ?? 'Добавить микросхему'}</span>
      </button>
      <div class="popular-mini">
        {#each ['ne555', 'tl494', 'lm7805', 'atmega328p'] as id (id)}
          {@const chip = allChips.find((c) => c.chipId === id)}
          {#if chip}
            <button
              type="button"
              class="mini-chip"
              onclick={() => {
                addComponent('chip', undefined, undefined, id);
                if (window.innerWidth < 768) mobileTab = 'board';
              }}
            >
              {chip.name}
            </button>
          {/if}
        {/each}
      </div>

      <button type="button" class="btn full-btn" onclick={() => (wires = [])}>
        <Cable size={14} />
        <span>{b.clearWires}</span>
      </button>
      <button type="button" class="btn full-btn clear-board-btn" onclick={clearBoard}>
        <Trash2 size={14} />
        <span>{b.clearBoard ?? 'Очистить плату'}</span>
      </button>
      {:else}
      <div class="section-title">{b.selectedPart}</div>
      {#if selectedPart && selectedPart.kind === 'chip'}
        {@const chipLayout = selectedPart.chipId ? getChipLayout(selectedPart.chipId) : null}
        <div class="inspector-box" class:fault={sim.faultPartUids.has(selectedPart.uid)}>
          <div class="inspector-top">
            <strong>{selectedPart.uid}</strong>
            <span>{chipLayout?.name ?? '—'}</span>
            <button type="button" class="icon-btn danger" onclick={removeSelectedPart} title={b.deletePart}>
              <Trash2 size={14} />
            </button>
          </div>

          {#if chipLayout}
            <div class="chip-desc">{chipLayout.desc}</div>
            {@const chipKind = chipProfileKind(selectedPart.chipId)}
            {@const chipCfg = selectedPart.chipConfig ?? {}}
            {@const signalPins = chipSignalPins(chipLayout)}
            <div class="chip-config">
              {#if chipKind === 'regulator'}
                <label class="param-row">
                  <span>{b.regulatorVout ?? 'Output voltage'}</span>
                  <input
                    type="number"
                    min="-24"
                    max="48"
                    step="0.1"
                    value={chipCfg.vout ?? 5}
                    oninput={(e) => updateChipConfig({ vout: Number(e.currentTarget.value) })}
                  />
                </label>
              {:else if chipKind === 'timer555'}
                <label class="param-row">
                  <span>{b.chipMode ?? 'Mode'}</span>
                  <select
                    value={chipCfg.mode ?? 'astable'}
                    onchange={(e) => updateChipConfig({ mode: e.currentTarget.value })}
                  >
                    <option value="astable">{b.modeAstable ?? 'Astable PWM'}</option>
                    <option value="monostable">{b.modeMonostable ?? 'Monostable'}</option>
                    <option value="bistable">{b.modeBistable ?? 'Bistable'}</option>
                    <option value="off">{b.modeOff ?? 'Off'}</option>
                  </select>
                </label>
                <label class="param-row">
                  <span>{b.duty ?? 'Duty'}</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={chipCfg.duty ?? 50}
                    oninput={(e) => updateChipConfig({ duty: Number(e.currentTarget.value) })}
                  />
                  <span class="param-val">{Math.round(chipCfg.duty ?? 50)}%</span>
                </label>
                <label class="param-row">
                  <span>{b.frequency ?? 'Frequency'}</span>
                  <input
                    type="number"
                    min="0.1"
                    max="1000000"
                    step="1"
                    value={chipCfg.freq ?? 1000}
                    oninput={(e) => updateChipConfig({ freq: Number(e.currentTarget.value) })}
                  />
                  <span class="param-unit">Hz</span>
                </label>
              {:else if chipKind === 'pwm'}
                <label class="param-row">
                  <span>{b.chipMode ?? 'Mode'}</span>
                  <select
                    value={chipCfg.mode ?? 'pwm'}
                    onchange={(e) => updateChipConfig({ mode: e.currentTarget.value })}
                  >
                    <option value="pwm">{b.modePwm ?? 'PWM'}</option>
                    <option value="off">{b.modeOff ?? 'Off'}</option>
                  </select>
                </label>
                <label class="param-row">
                  <span>{b.duty ?? 'Duty'}</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={chipCfg.duty ?? 50}
                    oninput={(e) => updateChipConfig({ duty: Number(e.currentTarget.value) })}
                  />
                  <span class="param-val">{Math.round(chipCfg.duty ?? 50)}%</span>
                </label>
                <label class="param-row">
                  <span>{b.frequency ?? 'Frequency'}</span>
                  <input
                    type="number"
                    min="1"
                    max="1000000"
                    step="1"
                    value={chipCfg.freq ?? 50000}
                    oninput={(e) => updateChipConfig({ freq: Number(e.currentTarget.value) })}
                  />
                  <span class="param-unit">Hz</span>
                </label>
              {:else if chipKind === 'mcu'}
                <label class="param-row">
                  <span>{b.mcuPin ?? 'MCU pin'}</span>
                  <select
                    value={chipCfg.pinId ?? signalPins[0]?.id ?? ''}
                    onchange={(e) => updateChipConfig({ pinId: e.currentTarget.value })}
                  >
                    {#each signalPins as pin (pin.id)}
                      <option value={pin.id}>{pin.id} — {pin.name}</option>
                    {/each}
                  </select>
                </label>
                <label class="param-row">
                  <span>{b.pinMode ?? 'Pin mode'}</span>
                  <select
                    value={chipCfg.pinMode ?? 'input'}
                    onchange={(e) => updateChipConfig({ pinMode: e.currentTarget.value })}
                  >
                    <option value="input">{b.pinInput ?? 'Input (Hi-Z)'}</option>
                    <option value="high">{b.pinHigh ?? 'High (VCC)'}</option>
                    <option value="low">{b.pinLow ?? 'Low (GND)'}</option>
                    <option value="pwm">{b.pinPwm ?? 'PWM'}</option>
                  </select>
                </label>
                {#if (chipCfg.pinMode ?? 'input') === 'pwm'}
                  <label class="param-row">
                    <span>{b.duty ?? 'Duty'}</span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={chipCfg.duty ?? 50}
                      oninput={(e) => updateChipConfig({ duty: Number(e.currentTarget.value) })}
                    />
                    <span class="param-val">{Math.round(chipCfg.duty ?? 50)}%</span>
                  </label>
                {/if}
              {:else if chipKind === 'logic' && chipHasGateModel(selectedPart.chipId)}
                <p class="chip-note">{b.logicHint ?? 'Logic chip — outputs follow its inputs.'}</p>
              {:else if chipKind === 'opamp' || chipKind === 'optocoupler' || chipKind === 'driver'}
                <p class="chip-note">{b.autoChipHint ?? 'Behaviour is calculated automatically from the pin voltages.'}</p>
              {:else}
                <label class="param-row">
                  <span>{b.mcuPin ?? 'Pin'}</span>
                  <select
                    value={chipCfg.pinId ?? signalPins[0]?.id ?? ''}
                    onchange={(e) => updateChipConfig({ pinId: e.currentTarget.value })}
                  >
                    {#each signalPins as pin (pin.id)}
                      <option value={pin.id}>{pin.id} — {pin.name}</option>
                    {/each}
                  </select>
                </label>
                <label class="param-row">
                  <span>{b.pinMode ?? 'Pin mode'}</span>
                  <select
                    value={chipCfg.pinMode ?? 'input'}
                    onchange={(e) => updateChipConfig({ pinMode: e.currentTarget.value })}
                  >
                    <option value="input">{b.pinInput ?? 'Input (Hi-Z)'}</option>
                    <option value="high">{b.pinHigh ?? 'High (VCC)'}</option>
                    <option value="low">{b.pinLow ?? 'Low (GND)'}</option>
                    <option value="pwm">{b.pinPwm ?? 'PWM'}</option>
                  </select>
                </label>
                {#if (chipCfg.pinMode ?? 'input') === 'pwm'}
                  <label class="param-row">
                    <span>{b.duty ?? 'Duty'}</span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={chipCfg.duty ?? 50}
                      oninput={(e) => updateChipConfig({ duty: Number(e.currentTarget.value) })}
                    />
                    <span class="param-val">{Math.round(chipCfg.duty ?? 50)}%</span>
                  </label>
                {/if}
                <p class="chip-note">{b.genericChipHint ?? 'Visual / pinout only: this chip has no behavioural model yet.'}</p>
              {/if}
            </div>
            <div class="chip-pins">
              {#each chipLayout.pins as pin (pin.id)}
                <div class="chip-pin-row">
                  <span class="pin-id">{pin.id}</span>
                  <span class="pin-name">{pin.name}</span>
                  <span class="pin-desc">{pin.desc}</span>
                  <span class="pin-v">
                    {(sim.nodeVoltages.get(`pin:${selectedPart.uid}:${pin.id}`) ?? 0).toFixed(2)} V
                  </span>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {:else if selectedPart && selectedPartSpec}
        <div class="inspector-box" class:fault={sim.faultPartUids.has(selectedPart.uid)}>
          <div class="inspector-top">
            <strong>{selectedPart.uid}</strong>
            <span>{selectedPartSpec.badgeText}</span>
            <button type="button" class="icon-btn danger" onclick={removeSelectedPart} title={b.deletePart}>
              <Trash2 size={14} />
            </button>
          </div>

          {#each selectedPartSpec.params as param (param.key)}
            <label class="param-row">
              <span>{getParamLabel(param)}</span>
              <input
                type="number"
                min={param.min}
                max={param.max}
                step={param.step}
                value={selectedPart.params[param.key] ?? selectedPartSpec.defaultParams[param.key]}
                oninput={(e) => updateSelectedParam(param.key, e.currentTarget.value)}
              />
            </label>
          {/each}

          {#if selectedPart.kind === 'resistor'}
            <div class="band-preview">
              <span class="band-preview__label">{formatPartValue(selectedPart)}</span>
              <span class="band-preview__bands">
                {#each getResistorBands(selectedPart.params.ohms ?? 330) as color}
                  <i style={`background:${color}`}></i>
                {/each}
              </span>
            </div>
          {/if}

          {#if selectedPart.kind === 'fuse'}
            <div class="state-row" class:bad={selectedPart.state?.blown}>
              <span>{selectedPart.state?.blown ? (b.fuseBlown ?? 'Fuse blown') : (b.fuseOk ?? 'Fuse OK')}</span>
              {#if selectedPart.state?.blown}
                <button
                  type="button"
                  class="mini"
                  onclick={() => updatePartState(selectedPart.uid, 'blown', false)}
                >
                  {b.resetFuse ?? 'Reset fuse'}
                </button>
              {/if}
            </div>
          {:else if selectedPart.kind === 'switch'}
            <button
              type="button"
              class="btn full-btn"
              class:power-on={selectedPart.state?.closed}
              onclick={() => updatePartState(selectedPart.uid, 'closed', !selectedPart.state?.closed)}
            >
              {selectedPart.state?.closed ? (b.switchClosed ?? 'Closed') : (b.switchOpen ?? 'Open')}
            </button>
          {:else if selectedPart.kind === 'triac'}
            <div class="state-row" class:on={selectedPart.state?.on}>
              <span>{selectedPart.state?.on ? (b.triacOn ?? 'Triac ON') : (b.triacOff ?? 'Triac OFF')}</span>
              {#if selectedPart.state?.on}
                <button
                  type="button"
                  class="mini"
                  onclick={() => updatePartState(selectedPart.uid, 'on', false)}
                >
                  {b.resetTriac ?? 'Reset'}
                </button>
              {/if}
            </div>
          {:else if selectedPart.kind === 'relay'}
            <div class="state-row">
              <span>{b.relayNote ?? 'Contacts switch automatically from coil voltage'}</span>
            </div>
          {:else if selectedPart.kind === 'transformer'}
            <p class="chip-note">{b.transformerNote ?? 'DC/AC simplified model: Vs = Vp × turns ratio.'}</p>
          {/if}
        </div>
      {:else}
        <p class="muted-hint">{b.noSelection}</p>
      {/if}
      {/if}
    </aside>

    <div class="stage-col" class:mobile-hidden={mobileTab !== 'board'}>
      <div class="status-strip">
        <span>
          {#if toolMode !== 'wire'}
            {b.toolHand} — {b.noSelection}
          {:else if wiringFromKey}
            {t('wiringActive', { from: wiringFromKey })}
          {:else}
            {b.wireHint}
          {/if}
        </span>
        <span class="desktop-hint">{b.probeGrabHint}</span>
      </div>

      <canvas
        bind:this={canvasEl}
        class="board-canvas"
        class:panning={dragMode === 'pan' || spaceHeld}
        class:wire-cursor={toolMode === 'wire'}
        onpointerdown={onCanvasPointerDown}
        oncontextmenu={onCanvasContextMenu}
        onwheel={onCanvasWheel}
      ></canvas>

      {#if contextMenu.open}
        <div
          class="ctx-menu"
          style="left:{contextMenu.x}px; top:{contextMenu.y}px;"
          onclick={(e) => e.stopPropagation()}
        >
          {#if contextMenu.wireId && toolMode === 'wire'}
            <button
              type="button"
              class="ctx-item danger"
              onclick={() => {
                removeWireById(contextMenu.wireId);
                closeContextMenu();
              }}
            >
              {ctxLabels.deleteWire}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                cycleWireColor(contextMenu.wireId);
                closeContextMenu();
              }}
            >
              {ctxLabels.cycleWireColor}
            </button>
          {/if}

          {#if contextMenu.snapKey && toolMode === 'wire'}
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                wiringFromKey = contextMenu.snapKey;
                closeContextMenu();
              }}
            >
              {ctxLabels.startWireHere}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                toggleProbeDeploy('dmm_red', contextMenu.snapKey);
                closeContextMenu();
              }}
            >
              {ctxLabels.probeRedHere}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                toggleProbeDeploy('dmm_black', contextMenu.snapKey);
                closeContextMenu();
              }}
            >
              {ctxLabels.probeBlackHere}
            </button>
            <button
              type="button"
              class="ctx-item danger"
              onclick={() => {
                const k = contextMenu.snapKey;
                wires = wires.filter((w) => w.fromKey !== k && w.toKey !== k);
                closeContextMenu();
              }}
            >
              {ctxLabels.clearPointWires}
            </button>
          {/if}

          {#if contextMenu.partUid}
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                duplicatePart(contextMenu.partUid);
                closeContextMenu();
              }}
            >
              {ctxLabels.duplicatePart}
            </button>
            <button
              type="button"
              class="ctx-item danger"
              onclick={() => {
                removePartByUid(contextMenu.partUid);
                closeContextMenu();
              }}
            >
              {ctxLabels.deletePart}
            </button>
          {/if}

          {#if !contextMenu.wireId && !contextMenu.partUid}
            {@const cell = canvasToGrid(contextMenu.wx, contextMenu.wy)}
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                addComponent('resistor', cell.col, cell.row);
                closeContextMenu();
              }}
            >
              {ctxLabels.addResistor}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                addComponent('led', cell.col, cell.row);
                closeContextMenu();
              }}
            >
              {ctxLabels.addLed}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                addComponent('capacitor', cell.col, cell.row);
                closeContextMenu();
              }}
            >
              {ctxLabels.addCapacitor}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                addComponent('diode', cell.col, cell.row);
                closeContextMenu();
              }}
            >
              {ctxLabels.addDiode}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                addComponent('npn', cell.col, cell.row);
                closeContextMenu();
              }}
            >
              {ctxLabels.addNpn}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                addComponent('mosfet_n', cell.col, cell.row);
                closeContextMenu();
              }}
            >
              {ctxLabels.addMosfetN}
            </button>
            <button
              type="button"
              class="ctx-item"
              onclick={() => {
                resetView();
                closeContextMenu();
              }}
            >
              {ctxLabels.resetCamera}
            </button>
          {/if}
        </div>
      {/if}
    </div>

    <aside class="right-col" class:mobile-hidden={mobileTab !== 'instruments'}>
      <section class="instrument psu-box">
        <div class="inst-header">
          <span>{b.psuTitle}</span>
          <span class="badge" class:cc={sim.psu.mode === 'cc'} class:off={sim.psu.mode === 'off'}>
            {sim.psu.mode === 'off' ? b.outputOff : sim.psu.mode === 'cc' ? b.modeCc : b.modeCv}
          </span>
        </div>

        <button
          type="button"
          class="btn power-btn psu-power-btn"
          class:on={psuConfig.enabled}
          onclick={togglePsuPower}
        >
          <Power size={15} />
          <span>{psuConfig.enabled ? b.powerOff : b.powerOn}</span>
        </button>

        {#if psuConfig.enabled}
          <div
            class="rail-status"
            class:live={isCircuitHealthy}
            class:fault={sim.psu.shortCircuit || sim.psu.overCurrent}
          >
            {#if sim.psu.shortCircuit || sim.psu.overCurrent}
              <AlertTriangle size={14} />
              <span>{b.railFault}</span>
            {:else if isCircuitHealthy}
              <CheckCircle2 size={14} />
              <span>{b.railLive}</span>
            {:else}
              <AlertTriangle size={14} />
              <span>{b.railOpen}</span>
            {/if}
          </div>
        {/if}

        <div class="psu-screens">
          <div class="lcd amber">
            <small>V</small>
            <strong>{sim.psu.measuredVoltageV.toFixed(2)}</strong>
          </div>
          <div class="lcd green">
            <small>A</small>
            <strong>{sim.psu.measuredCurrentA.toFixed(3)}</strong>
          </div>
        </div>

        <div class="psu-knobs">
          <label>
            <span>{b.voltage} (V)</span>
            <input type="number" min="0" max="30" step="0.5" bind:value={psuConfig.voltageV} />
          </label>
          <label>
            <span>{b.currentLimit} (A)</span>
            <input type="number" min="0.05" max="10" step="0.1" bind:value={psuConfig.currentLimitA} />
          </label>
        </div>

        <div class="probe-list">
          <div class="probe-item">
            <span class="dot red"></span>
            <span>{b.psuPlusProbe}: {psuPlusProbe.snappedKey ? t('probeAt', { pin: psuPlusProbe.snappedKey }) : b.parked}</span>
            <button
              type="button"
              class="mini"
              class:active={psuPlusProbe.deployed}
              onclick={() => toggleProbeDeploy('psu_plus')}
            >
              <Crosshair size={12} />
              <span>+V</span>
            </button>
          </div>
          <div class="probe-item">
            <span class="dot black"></span>
            <span>{b.psuMinusProbe}: {psuMinusProbe.snappedKey ? t('probeAt', { pin: psuMinusProbe.snappedKey }) : b.parked}</span>
            <button
              type="button"
              class="mini"
              class:active={psuMinusProbe.deployed}
              onclick={() => toggleProbeDeploy('psu_minus')}
            >
              <Crosshair size={12} />
              <span>GND</span>
            </button>
          </div>
        </div>
      </section>

      <section class="instrument dmm-box">
        <div class="inst-header">
          <span>{b.dmmTitle}</span>
          <button
            type="button"
            class="mini"
            class:active={dmmPowered}
            onclick={() => (dmmPowered = !dmmPowered)}
          >
            <Power size={12} />
            <span>{dmmPowered ? b.dmmPowerOn : b.dmmPowerOff}</span>
          </button>
        </div>

        <div class="dmm-display" class:off={!dmmPowered} class:match={dmmPowered && dmmReadout.beep}>
          {#if !dmmPowered}
            <span>{b.dmmOffScreen}</span>
          {:else}
            <span>{dmmReadout.mainText}</span>
            <small>{dmmReadout.subText}</small>
            {#if dmmReadout.beep}<Volume2 size={15} />{/if}
          {/if}
        </div>

        <div class="dial-grid">
          <button type="button" class="mini" class:active={dmmMode === 'dc_v'} onclick={() => (dmmMode = 'dc_v')}>{b.dmmDcV}</button>
          <button type="button" class="mini" class:active={dmmMode === 'ac_v'} onclick={() => (dmmMode = 'ac_v')}>{b.dmmAcV}</button>
          <button type="button" class="mini" class:active={dmmMode === 'resistance'} onclick={() => (dmmMode = 'resistance')}>{b.dmmOhm}</button>
          <button type="button" class="mini" class:active={dmmMode === 'continuity'} onclick={() => (dmmMode = 'continuity')}>{b.dmmCont}</button>
          <button type="button" class="mini" class:active={dmmMode === 'diode'} onclick={() => (dmmMode = 'diode')}>{b.dmmDiode}</button>
          <button type="button" class="mini" class:active={dmmMode === 'capacitance'} onclick={() => (dmmMode = 'capacitance')}>{b.dmmCap}</button>
        </div>

        <div class="probe-list">
          <div class="probe-item">
            <span class="dot red"></span>
            <span>{b.redProbe}: {dmmRedProbe.snappedKey ? t('probeAt', { pin: dmmRedProbe.snappedKey }) : b.parked}</span>
            <button
              type="button"
              class="mini"
              class:active={dmmRedProbe.deployed}
              onclick={() => toggleProbeDeploy('dmm_red')}
            >
              <Crosshair size={12} />
              <span>{b.pullRedProbe}</span>
            </button>
          </div>

          <div class="probe-item">
            <span class="dot black"></span>
            <span>{b.blackProbe}: {dmmBlackProbe.snappedKey ? t('probeAt', { pin: dmmBlackProbe.snappedKey }) : b.parked}</span>
            <button
              type="button"
              class="mini"
              class:active={dmmBlackProbe.deployed}
              onclick={() => toggleProbeDeploy('dmm_black')}
            >
              <Crosshair size={12} />
              <span>{b.pullBlackProbe}</span>
            </button>
          </div>
        </div>

        <button type="button" class="mini full" onclick={parkAllProbes}>
          {b.parkProbes}
        </button>
      </section>

      <section class="instrument log-box">
        <div class="inst-header">
          <span>{b.logTitle}</span>
          <button type="button" class="mini" onclick={() => (logs = [])}>{b.clearLog}</button>
        </div>

        <div class="log-entries">
          {#if logs.length === 0}
            <div class="muted-hint">{b.logEmpty}</div>
          {:else}
            {#each logs as item (item.id)}
              <div class="log-line {item.level}">
                <time>{item.time}</time>
                <span>{item.text}</span>
              </div>
            {/each}
          {/if}
        </div>
      </section>
    </aside>
  </div>
</div>

<IcPicker
  open={chipPickerOpen}
  onClose={() => (chipPickerOpen = false)}
  onSelect={(chipId) => {
    addComponent('chip', undefined, undefined, chipId);
    if (window.innerWidth < 768) mobileTab = 'board';
  }}
/>

<style>
  .bench-shell {
    display: flex;
    flex-direction: column;
    height: 100dvh;
    background: var(--bg-shell);
    color: var(--text-primary, #f0e9e0);
    overflow: hidden;
  }

  .bench-header {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 12px;
    background: var(--bg-panel);
    border-bottom: 1px solid var(--border-col);
  }

  .bench-heading {
    margin: 0 auto 0 4px;
    font-size: 15px;
    color: var(--accent-col);
  }

  .tool-group,
  .zoom-group {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .zoom-label {
    font-family: monospace;
    font-size: 11px;
    min-width: 38px;
    text-align: center;
    color: var(--text-secondary, #bdb2a6);
  }

  .picker {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
  }

  .picker select {
    background: var(--bg-card);
    color: var(--text-primary, #f0e9e0);
    border: 1px solid var(--border-col);
    border-radius: 6px;
    padding: 4px 7px;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border-radius: 7px;
    border: 1px solid var(--border-col);
    background: var(--bg-card);
    color: var(--text-primary, #f0e9e0);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    min-height: 32px;
  }

  .btn.tool-active {
    border-color: var(--accent-col);
    background: var(--accent-soft);
    color: var(--accent-col);
  }

  .btn.power-btn.on {
    background: #15803d;
    border-color: #8bc47a;
  }

  .psu-power-btn {
    width: 100%;
    justify-content: center;
  }

  .btn.power-on {
    background: #15803d;
    border-color: #8bc47a;
    color: #ecfdf5;
  }

  .state-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 5px 7px;
    border-radius: 6px;
    border: 1px solid var(--border-col);
    background: var(--bg-shell);
    font-size: 10px;
    color: var(--text-secondary, #bdb2a6);
  }

  .state-row.bad {
    border-color: #ef4444;
    color: #fca5a5;
  }

  .state-row.on {
    border-color: #22c55e;
    color: #86efac;
  }

  .btn.full-btn {
    width: 100%;
    justify-content: center;
  }

  .clear-board-btn {
    color: #fca5a5;
  }

  .mobile-switchbar {
    display: none;
  }

  .bench-main {
    flex: 1;
    display: grid;
    grid-template-columns: 230px 1fr 315px;
    min-height: 0;
  }

  .left-col,
  .right-col {
    background: var(--bg-panel);
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow-y: auto;
  }

  .left-col {
    border-right: 1px solid var(--border-col);
  }

  .right-col {
    border-left: 1px solid var(--border-col);
  }

  .section-title {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-muted, #857b70);
  }

  .bench-help {
    border: 1px solid var(--border-col);
    border-radius: 7px;
    background: var(--bg-card);
    padding: 6px 8px;
    color: var(--text-secondary, #bdb2a6);
    font-size: 10px;
  }

  .bench-help summary {
    color: var(--accent-col);
    cursor: pointer;
    font-size: 11px;
    font-weight: 600;
  }

  .bench-help ol {
    margin: 6px 0 0 16px;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    line-height: 1.35;
  }

  .parts-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
  }

  .left-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    margin-bottom: 2px;
  }

  .left-tabs button {
    position: relative;
    min-height: 28px;
    padding: 3px 6px;
    border-radius: 6px;
    border: 1px solid var(--border-col);
    background: var(--bg-card);
    color: var(--text-secondary, #bdb2a6);
    font-size: 10px;
    font-weight: 600;
    cursor: pointer;
  }

  .left-tabs button.active {
    border-color: var(--accent-col);
    background: var(--accent-soft);
    color: var(--accent-col);
  }

  .tab-dot {
    display: inline-block;
    width: 5px;
    height: 5px;
    margin-left: 4px;
    border-radius: 50%;
    background: #22c55e;
    vertical-align: middle;
  }

  .add-chip {
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 2px 4px;
    border-radius: 6px;
    border: 1px solid var(--border-col);
    background: var(--bg-card);
    color: var(--text-primary, #f0e9e0);
    font-size: 9px;
    cursor: pointer;
    min-height: 28px;
    overflow: hidden;
  }

  .add-chip span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .add-chip svg {
    flex: 0 0 auto;
    opacity: 0.7;
  }

  .chip-picker {
    width: 100%;
    background: var(--bg-card);
    color: var(--text-primary, #f0e9e0);
    border: 1px solid var(--border-col);
    border-radius: 6px;
    padding: 6px 8px;
    font-size: 11px;
  }

  .section-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .muted-count {
    color: var(--text-muted, #857b70);
    font-size: 10px;
  }

  .add-ic-btn {
    border-color: var(--accent-col);
    color: var(--accent-col);
  }

  .popular-mini {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .mini-chip {
    padding: 3px 6px;
    border-radius: 5px;
    border: 1px solid var(--border-col);
    background: var(--bg-card);
    color: var(--text-secondary, #bdb2a6);
    font-size: 10px;
    cursor: pointer;
  }

  .mini-chip:hover {
    border-color: var(--accent-col);
    color: var(--accent-col);
  }

  .chip-config {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 7px;
    border-radius: 7px;
    background: var(--bg-shell);
    border: 1px solid var(--border-col);
  }

  .chip-config select {
    min-width: 0;
    max-width: 150px;
    padding: 3px 5px;
    border-radius: 5px;
    border: 1px solid var(--border-col);
    background: var(--bg-card);
    color: var(--text-primary, #f0e9e0);
    font-size: 11px;
  }

  .chip-config input[type='range'] {
    flex: 1;
    min-width: 60px;
    accent-color: var(--accent-col);
  }

  .param-val,
  .param-unit {
    flex: 0 0 auto;
    color: var(--accent-col);
    font-family: monospace;
    font-size: 10px;
  }

  .chip-note {
    margin: 0;
    color: var(--text-muted, #857b70);
    font-size: 10px;
    line-height: 1.35;
  }

  .inspector-box {
    background: var(--bg-card);
    border: 1px solid var(--border-col);
    border-radius: 8px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .chip-desc {
    font-size: 10px;
    color: var(--text-muted, #857b70);
    margin: 2px 0 4px;
  }

  .chip-pins {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-family: monospace;
    font-size: 10px;
    max-height: 240px;
    overflow-y: auto;
    padding-right: 2px;
  }

  .chip-pin-row {
    display: grid;
    grid-template-columns: 18px 44px 1fr 48px;
    gap: 4px;
    align-items: center;
    padding: 2px 4px;
    border-radius: 3px;
  }

  .chip-pin-row:hover {
    background: var(--accent-soft);
  }

  .pin-id {
    color: var(--accent-col);
    font-weight: 700;
  }

  .pin-name {
    color: var(--text-primary, #f0e9e0);
    font-weight: 700;
  }

  .pin-desc {
    color: var(--text-muted, #857b70);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pin-v {
    text-align: right;
    color: #8bc47a;
  }

  .inspector-box.fault {
    border-color: #ef4444;
  }

  .inspector-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 12px;
  }

  .inspector-top span {
    color: var(--accent-col);
    font-family: monospace;
    font-size: 11px;
  }

  .param-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    gap: 6px;
    min-width: 0;
  }

  .param-row span {
    flex: 1 1 auto;
    min-width: 0;
    line-height: 1.25;
    color: var(--text-secondary, #bdb2a6);
  }

  .param-row input {
    width: 68px;
    flex: 0 0 68px;
    min-width: 0;
    box-sizing: border-box;
    background: var(--bg-shell);
    color: var(--accent-col);
    border: 1px solid var(--border-col);
    border-radius: 5px;
    padding: 4px 6px;
  }

  .band-preview {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 5px;
    padding: 5px 7px;
    border: 1px solid var(--border-col);
    border-radius: 6px;
    background: var(--bg-shell);
  }

  .band-preview__label {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--accent-col);
    font-weight: 700;
  }

  .band-preview__bands {
    display: flex;
    gap: 3px;
    align-items: center;
  }

  .band-preview__bands i {
    display: block;
    width: 8px;
    height: 16px;
    border-radius: 2px;
    border: 1px solid rgba(255, 255, 255, 0.2);
  }

  .stage-col {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .status-strip {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 5px 12px;
    font-size: 11px;
    background: var(--bg-panel);
    border-bottom: 1px solid var(--border-col);
    color: var(--text-secondary, #bdb2a6);
  }

  .board-canvas {
    flex: 1;
    width: 100%;
    height: 100%;
    cursor: grab;
    display: block;
    touch-action: none;
  }

  .board-canvas.wire-cursor {
    cursor: crosshair;
  }

  .board-canvas.panning {
    cursor: grabbing;
  }

  .ctx-menu {
    position: fixed;
    z-index: 60;
    min-width: 215px;
    background: var(--bg-card);
    border: 1px solid var(--border-col);
    border-radius: 8px;
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
  }

  .ctx-item {
    text-align: left;
    padding: 7px 10px;
    border-radius: 5px;
    font-size: 12px;
    color: var(--text-primary, #f0e9e0);
    background: transparent;
    border: none;
    cursor: pointer;
  }

  .ctx-item:hover {
    background: var(--accent-soft);
    color: var(--accent-col);
  }

  .ctx-item.danger:hover {
    background: rgba(239, 68, 68, 0.2);
    color: #fca5a5;
  }

  .instrument {
    background: var(--bg-card);
    border: 1px solid var(--border-col);
    border-radius: 10px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .inst-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 700;
  }

  .badge {
    font-size: 10px;
    padding: 2px 6px;
    border-radius: 4px;
    background: #166534;
    color: #bbf7d0;
    flex-shrink: 0;
  }

  .badge.cc {
    background: #9a3412;
    color: #fed7aa;
  }

  .badge.off {
    background: #3a332e;
    color: var(--text-secondary, #bdb2a6);
  }

  .rail-status {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;
    background: rgba(245, 184, 61, 0.14);
    color: #fde68a;
    border: 1px solid rgba(245, 184, 61, 0.35);
  }

  .rail-status.live {
    background: rgba(139, 196, 122, 0.16);
    color: #8bc47a;
    border-color: rgba(139, 196, 122, 0.4);
  }

  .rail-status.fault {
    background: rgba(239, 68, 68, 0.18);
    color: #fca5a5;
    border-color: rgba(239, 68, 68, 0.5);
  }

  .psu-screens {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .lcd {
    background: #0e0d0c;
    border: 1px solid var(--border-col);
    border-radius: 7px;
    padding: 7px 9px;
    display: flex;
    flex-direction: column;
    font-family: monospace;
  }

  .lcd.amber strong {
    color: #f5b83d;
    font-size: 17px;
  }

  .lcd.green strong {
    color: #8bc47a;
    font-size: 17px;
  }

  .psu-knobs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    font-size: 11px;
  }

  .psu-knobs label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .psu-knobs input {
    background: var(--bg-shell);
    color: var(--text-primary, #f0e9e0);
    border: 1px solid var(--border-col);
    border-radius: 5px;
    padding: 4px 6px;
  }

  .dmm-display {
    background: #0c140f;
    border: 1px solid #2b4c35;
    border-radius: 7px;
    padding: 8px 10px;
    font-family: monospace;
    color: #8bc47a;
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 40px;
  }

  .dmm-display.off {
    background: #141210;
    border-color: var(--border-col);
    color: var(--text-muted, #857b70);
  }

  .dmm-display span {
    font-size: 17px;
    font-weight: 700;
  }

  .dmm-display.match {
    border-color: #f5b83d;
    color: #f5b83d;
  }

  .dial-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }

  .mini {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 5px 6px;
    border-radius: 6px;
    border: 1px solid var(--border-col);
    background: var(--bg-shell);
    color: var(--text-primary, #f0e9e0);
    font-size: 11px;
    cursor: pointer;
    min-width: 0;
    white-space: nowrap;
  }

  .dial-grid .mini {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mini.active {
    border-color: var(--accent-col);
    background: var(--accent-soft);
    color: #f5b83d;
  }

  .mini.full {
    width: 100%;
    justify-content: center;
  }

  .probe-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .probe-item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    min-width: 0;
  }

  .probe-item > span:nth-of-type(2) {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .probe-item .mini {
    flex-shrink: 0;
    padding: 4px 7px;
  }

  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .dot.red {
    background: #ef4444;
  }

  .dot.black {
    background: #18181b;
    border: 1px solid #f4f4f5;
  }

  .log-box {
    flex: 1;
    min-height: 140px;
  }

  .log-entries {
    display: flex;
    flex-direction: column;
    gap: 4px;
    overflow-y: auto;
    max-height: 180px;
    font-size: 11px;
  }

  .log-line {
    display: flex;
    gap: 6px;
    padding: 4px 6px;
    border-radius: 5px;
    background: var(--bg-shell);
  }

  .log-line.warn {
    border-left: 2px solid #f5b83d;
  }

  .log-line.error {
    border-left: 2px solid #ef4444;
  }

  .icon-btn {
    background: transparent;
    border: none;
    color: var(--text-muted, #857b70);
    cursor: pointer;
  }

  .icon-btn.danger:hover {
    color: #ef4444;
  }

  .muted-hint {
    font-size: 11px;
    color: var(--text-muted, #857b70);
    margin: 0;
  }

  @media (max-width: 768px) {
    .bench-header {
      padding: 6px 8px;
      gap: 6px;
    }

    .bench-heading {
      display: none;
    }

    .zoom-group,
    .theme-picker {
      display: none;
    }

    .preset-picker select {
      max-width: 150px;
    }

    .tool-group .btn span {
      display: none;
    }

    .power-btn span {
      display: inline;
    }

    .picker span {
      display: none;
    }

    .desktop-hint {
      display: none;
    }

    .mobile-switchbar {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 4px;
      padding: 6px 8px;
      background: var(--bg-panel);
      border-bottom: 1px solid var(--border-col);
    }

    .mobile-tab {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-height: 38px;
      padding: 4px 8px;
      border-radius: 7px;
      border: 1px solid var(--border-col);
      background: var(--bg-card);
      color: var(--text-secondary, #bdb2a6);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }

    .mobile-tab.active {
      border-color: var(--accent-col);
      background: var(--accent-soft);
      color: var(--accent-col);
    }

    .bench-main {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
    }

    .left-col,
    .right-col {
      border: none;
      flex: 1;
      min-height: 0;
    }

    .stage-col {
      flex: 1;
      min-height: 0;
    }

    .mobile-hidden {
      display: none !important;
    }
  }
</style>