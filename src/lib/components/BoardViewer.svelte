<script>
  import { invoke } from '@tauri-apps/api/core';
  import { onMount, onDestroy, tick } from 'svelte';
  import { getStrings } from '../strings.svelte.js';
  import { themeStore } from '../stores/theme.svelte.js';
  import {
    Palette, Search, Maximize2, Minimize2, Layers, ZoomIn, ZoomOut,
    Scan, X, Eye, EyeOff, Crosshair
  } from '@lucide/svelte';

  const strings = $derived(getStrings());
  const S = (key, fallback) => strings.boardview?.[key] ?? fallback;
  let { path = '', data: externalData = null } = $props();

  let canvas = $state(null);
  let ctx = null;
  let data = $state(null);
  let loading = $state(!externalData);
  let error = $state('');
  let loadedPath = '';
  let preparedKey = null;

  // ---------------------------------------------------------------- palette
  const THEMES = {
    canifol: {
      bg: '#101418', grid: 'rgba(148,163,184,0.055)', text: '#e2e8f0', muted: '#94a3b8',
      board: '#22c55e', boardFill: 'rgba(34,197,94,0.035)', silk: '#cbd5e1',
      top: '#38bdf8', bottom: '#fb7185', inner: ['#a78bfa', '#fbbf24', '#34d399', '#f472b6', '#60a5fa'],
      pad: '#f8fafc', padBottom: '#fda4af', via: '#f8fafc', highlight: '#ffd400',
      labelBg: 'rgba(2,6,23,0.78)'
    },
    obv: {
      bg: '#1e2228', grid: 'rgba(148,163,184,0.05)', text: '#dbeafe', muted: '#93a4b8',
      board: '#60a5fa', boardFill: 'rgba(96,165,250,0.04)', silk: '#cbd5e1',
      top: '#60a5fa', bottom: '#f87171', inner: ['#c084fc', '#facc15', '#4ade80', '#fb923c', '#38bdf8'],
      pad: '#f8fafc', padBottom: '#fca5a5', via: '#f8fafc', highlight: '#ffcc00',
      labelBg: 'rgba(15,23,42,0.82)'
    },
    light: {
      bg: '#f8fafc', grid: 'rgba(15,23,42,0.055)', text: '#0f172a', muted: '#64748b',
      board: '#15803d', boardFill: 'rgba(21,128,61,0.04)', silk: '#334155',
      top: '#0369a1', bottom: '#be123c', inner: ['#6d28d9', '#a16207', '#047857', '#be185d', '#1d4ed8'],
      pad: '#0f172a', padBottom: '#9f1239', via: '#0f172a', highlight: '#c2410c',
      labelBg: 'rgba(255,255,255,0.9)'
    }
  };
  const THEME_CYCLE = ['canifol', 'obv', 'light'];
  let manualTheme = $state(localStorage.getItem('canifol_bv_theme') || null);
  const autoTheme = $derived(themeStore.current === 'light' ? 'light' : (themeStore.current === 'graphite' || themeStore.current === 'ocean' ? 'obv' : 'canifol'));
  let themeName = $state(manualTheme || autoTheme);
  const theme = $derived(THEMES[themeName] || THEMES.canifol);

  function toggleTheme() {
    const idx = THEME_CYCLE.indexOf(themeName);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    themeName = next;
    manualTheme = next;
    localStorage.setItem('canifol_bv_theme', next);
    requestDraw();
  }

  // ---------------------------------------------------------------- layers
  let layers = $state([]);
  let layerVis = $state({});
  let sideMode = $state('both');
  let layersOpen = $state(false);
  let showCopper = $state(true);
  let showLines = $state(true);
  let showComponents = $state(true);
  let showPins = $state(true);
  let showLabels = $state(true);

  let pins = $state([]);
  let components = $state([]);
  let tracks = $state([]);
  let vias = $state([]);
  let pads = $state([]);
  let polygons = $state([]);
  let lines = $state([]);
  let pinGrid = null;
  let pinGridCell = 2;

  let bounds = $state({ minX: 0, minY: 0, maxX: 100, maxY: 100, w: 100, h: 100 });
  let zoom = $state(1);
  let panX = $state(0);
  let panY = $state(0);
  let cursor = $state({ x: 0, y: 0, inside: false });
  let hoverPin = $state(null);
  let selectedPin = $state(null);
  let selectedRef = $state('');
  let activeNet = $state('');
  let isPanning = false;
  let lastX = 0;
  let lastY = 0;
  let moved = false;
  let pendingPin = null;
  let pendingComp = null;
  let isFullscreen = $state(false);
  let searchQuery = $state('');
  let searchMessage = $state('');

  let touchStartDist = 0;
  let touchLastDist = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartPanX = 0;
  let touchStartPanY = 0;
  let touchMoved = false;
  let lastTouch = null;

  let drawPending = false;
  function requestDraw() {
    if (drawPending) return;
    drawPending = true;
    requestAnimationFrame(() => { drawPending = false; draw(); });
  }

  function validLayer(name, fallback = 'TOP') {
    return (name || fallback).toString();
  }

  function deriveLayer(name) {
    const upper = name.toUpperCase();
    const side = /BOARD|OUTLINE|EDGE/.test(upper)
      ? 'both'
      : (/BOT|B\.|BOTTOM/.test(upper) && !/BOTH/.test(upper)
        ? 'bottom'
        : (/TOP|F\.|FRONT/.test(upper) ? 'top' : 'both'));
    const kind = /BOARD|OUTLINE|EDGE/.test(upper)
      ? 'board'
      : (/SILK|COMPONENT|ASSEMBLY/.test(upper) ? 'silkscreen' : (/CU|COPPER|LAYER|TOP|BOT|INNER/.test(upper) ? 'copper' : 'other'));
    return { id: name, name, side, kind };
  }

  function buildLayers(d) {
    const byId = new Map();
    const add = (name) => {
      const n = String(name || '').trim();
      if (!n) return;
      const key = n.toUpperCase();
      if (!byId.has(key)) byId.set(key, deriveLayer(n));
    };
    for (const l of d.layers || []) add(l.id || l.name);
    for (const l of d.lines || []) add(l.layer);
    for (const r of d.routes || []) add(r.layer);
    for (const t of d.tracks || []) add(t.layer);
    for (const p of d.pads || []) add(p.layer);
    for (const p of d.polygons || []) add(p.layer);
    for (const c of d.components || []) add(c.layer);
    if (!byId.size) add('TOP');
    return [...byId.values()].sort((a, b) => {
      const rank = (x) => x.kind === 'board' ? 0 : x.kind === 'copper' ? 1 : x.kind === 'silkscreen' ? 2 : 3;
      return rank(a) - rank(b) || a.name.localeCompare(b.name);
    });
  }

  function layerColor(layer) {
    if (!layer) return theme.top;
    const n = layer.name.toUpperCase();
    if (layer.kind === 'board') return theme.board;
    if (layer.kind === 'silkscreen') return theme.silk;
    if (/BOT|B\.|BOTTOM/.test(n) && !/BOTH/.test(n)) return theme.bottom;
    if (/TOP|F\.|FRONT/.test(n)) return theme.top;
    const inner = theme.inner || [theme.top];
    let h = 0;
    for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return inner[h % inner.length];
  }

  function baseLayer(name) {
    return layers.find(l => l.name.toUpperCase() === String(name || '').toUpperCase());
  }

  function layerAllowed(name) {
    const n = String(name || '');
    if (!n) return true;
    const meta = baseLayer(n) || deriveLayer(n);
    if (meta.side === 'top' && sideMode === 'bottom') return false;
    if (meta.side === 'bottom' && sideMode === 'top') return false;
    if (meta.kind === 'board') return layerVis[n] !== false;
    if (meta.kind === 'silkscreen') return showLines && layerVis[n] !== false;
    if (meta.kind === 'copper') return showCopper && layerVis[n] !== false;
    return layerVis[n] !== false;
  }

  function layerChecked(layer) {
    return layerVis[layer.name] !== false;
  }

  function toggleLayer(name) {
    layerVis = { ...layerVis, [name]: layerVis[name] === false };
    requestDraw();
  }

  function setAllLayers(on) {
    const next = {};
    for (const l of layers) next[l.name] = on;
    layerVis = next;
    requestDraw();
  }

  // ---------------------------------------------------------------- bounds
  function boundsOf(d) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const add = (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    };
    for (const p of d.pins || []) add(p.x, p.y);
    for (const l of d.lines || []) { add(l.x1, l.y1); add(l.x2, l.y2); }
    for (const r of d.routes || []) { add(r.x1, r.y1); add(r.x2, r.y2); }
    for (const t of d.tracks || []) { add(t.x1, t.y1); add(t.x2, t.y2); }
    for (const v of d.vias || []) add(v.x, v.y);
    for (const p of d.pads || []) { add(p.x1, p.y1); add(p.x2, p.y2); }
    for (const p of d.polygons || []) for (const pt of p.points || []) add(pt.x, pt.y);
    for (const c of d.components || []) {
      if (Number.isFinite(c.bounds_x1)) { add(c.bounds_x1, c.bounds_y1); add(c.bounds_x2, c.bounds_y2); }
    }
    if (minX === Infinity) { minX = 0; minY = 0; maxX = 100; maxY = 100; }
    if (maxX - minX < 1) maxX = minX + 1;
    if (maxY - minY < 1) maxY = minY + 1;
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
  }

  function componentsFromPins() {
    const known = new Set(components.map(c => c.ref_name));
    const groups = new Map();
    for (const p of pins) {
      const dot = p.name.indexOf('.');
      if (dot <= 0) continue;
      const ref = p.name.slice(0, dot);
      if (known.has(ref)) continue;
      let g = groups.get(ref);
      if (!g) {
        g = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, bottom: false };
        groups.set(ref, g);
      }
      g.minX = Math.min(g.minX, p.x); g.maxX = Math.max(g.maxX, p.x);
      g.minY = Math.min(g.minY, p.y); g.maxY = Math.max(g.maxY, p.y);
      if (p.side === 'bottom') g.bottom = true;
    }
    const out = [];
    for (const [ref, g] of groups) {
      if (!Number.isFinite(g.minX)) continue;
      const pad = 0.35;
      out.push({
        ref_name: ref,
        x: (g.minX + g.maxX) / 2,
        y: (g.minY + g.maxY) / 2,
        layer: g.bottom ? 'BOTTOM' : 'TOP',
        bounds_x1: g.minX - pad,
        bounds_y1: g.minY - pad,
        bounds_x2: g.maxX + pad,
        bounds_y2: g.maxY + pad,
        device: '',
        rotation: 0,
        mirror: g.bottom
      });
    }
    return out;
  }

  function buildPinGrid() {
    pinGridCell = Math.max(0.35, Math.max(bounds.w, bounds.h) / 72);
    const grid = new Map();
    pins.forEach((p, index) => {
      const key = `${Math.floor(p.x / pinGridCell)},${Math.floor(p.y / pinGridCell)}`;
      let bucket = grid.get(key);
      if (!bucket) { bucket = []; grid.set(key, bucket); }
      bucket.push(index);
    });
    pinGrid = grid;
  }

  function applyData(d, key) {
    if (!d) return;
    const tracksRaw = (d.tracks && d.tracks.length)
      ? d.tracks
      : (d.routes || []).map(r => ({ ...r, width: 0.2, net: '' }));
    pins = (d.pins || []).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
    components = (d.components || []).filter(c => Number.isFinite(c.bounds_x1));
    const fallbackComponents = componentsFromPins();
    if (fallbackComponents.length) components = [...components, ...fallbackComponents];
    tracks = tracksRaw.filter(t => Number.isFinite(t.x1) && Number.isFinite(t.y1));
    vias = (d.vias || []).filter(v => Number.isFinite(v.x) && Number.isFinite(v.y));
    pads = (d.pads || []).filter(p => Number.isFinite(p.x1) && Number.isFinite(p.y1));
    polygons = (d.polygons || []).filter(p => (p.points || []).length >= 3);
    lines = (d.lines || []).filter(l => Number.isFinite(l.x1) && Number.isFinite(l.y1));
    layers = buildLayers(d);
    const vis = {};
    for (const l of layers) vis[l.name] = true;
    layerVis = vis;
    const bottomPins = pins.filter(p => p.side === 'bottom').length;
    const bottomComps = components.filter(c => isBottomLayer(c.layer)).length;
    sideMode = bottomPins + bottomComps > 0 ? 'both' : 'top';
    data = d;
    bounds = boundsOf({ ...d, components, pins, tracks, vias, pads, polygons, lines });
    buildPinGrid();
    selectedPin = null;
    selectedRef = '';
    activeNet = '';
    hoverPin = null;
    searchMessage = '';
    zoom = 1;
    panX = 0;
    panY = 0;
    preparedKey = key;
    loading = false;
    error = '';
    tick().then(() => { if (canvas) ctx = canvas.getContext('2d'); requestDraw(); });
  }

  async function loadFile() {
    if (!path) { loading = false; return; }
    loadedPath = path;
    loading = true;
    error = '';
    try {
      const result = await invoke('read_boardview', { path });
      applyData(result, path);
      loadedPath = path;
    } catch (e) {
      error = String(e);
      loading = false;
      loadedPath = '';
    }
  }

  // ---------------------------------------------------------------- geometry
  function getView(rect) {
    const padding = Math.max(32, Math.min(rect.width, rect.height) * 0.06);
    const fitScale = Math.max(0.00001, Math.min(
      (rect.width - padding * 2) / bounds.w,
      (rect.height - padding * 2) / bounds.h
    ));
    return {
      cx: rect.width / 2 + panX,
      cy: rect.height / 2 + panY,
      scale: fitScale * zoom,
      fitScale,
      worldCx: bounds.minX + bounds.w / 2,
      worldCy: bounds.minY + bounds.h / 2
    };
  }
  function w2s(x, y, v) {
    return { x: v.cx + (x - v.worldCx) * v.scale, y: v.cy + (y - v.worldCy) * v.scale };
  }
  function s2w(x, y, v) {
    return { x: v.worldCx + (x - v.cx) / v.scale, y: v.worldCy + (y - v.cy) / v.scale };
  }
  function onScreen(x, y, rect, margin = 40, view = null) {
    const p = w2s(x, y, view || getView(rect));
    return p.x >= -margin && p.x <= rect.width + margin && p.y >= -margin && p.y <= rect.height + margin;
  }

  function fitView() {
    zoom = 1;
    panX = 0;
    panY = 0;
    requestDraw();
  }

  function zoomBy(factor, mx = null, my = null) {
    const rect = canvas?.getBoundingClientRect();
    if (!rect) { zoom = Math.max(0.15, Math.min(40, zoom * factor)); requestDraw(); return; }
    const v = getView(rect);
    const before = mx == null ? s2w(rect.width / 2, rect.height / 2, v) : s2w(mx, my, v);
    const next = Math.max(0.15, Math.min(40, zoom * factor));
    const actual = next / zoom;
    zoom = next;
    const newScale = v.fitScale * zoom;
    if (mx == null) {
      panX = 0;
      panY = 0;
    } else {
      panX -= (before.x - v.worldCx) * (newScale - v.scale);
      panY -= (before.y - v.worldCy) * (newScale - v.scale);
    }
    requestDraw();
  }

  function centerOn(x, y) {
    const rect = canvas?.getBoundingClientRect();
    if (!rect) return;
    const v = getView(rect);
    panX = -(x - v.worldCx) * v.scale;
    panY = -(y - v.worldCy) * v.scale;
    requestDraw();
  }

  function pinVisible(pin) {
    if (!showPins) return false;
    if (sideMode === 'top' && pin.side === 'bottom') return false;
    if (sideMode === 'bottom' && pin.side !== 'bottom' && pin.side !== 'both') return false;
    return true;
  }

  function isBottomLayer(name) {
    const n = String(name || '').toUpperCase();
    return n === 'BOT' || n.includes('BOTTOM') || n.startsWith('B.');
  }

  function compVisible(comp) {
    if (!showComponents) return false;
    if (!isBottomLayer(comp.layer) && !String(comp.layer || '').toUpperCase().includes('BOTH')) {
      if (sideMode === 'bottom') return false;
    } else if (isBottomLayer(comp.layer)) {
      if (sideMode === 'top') return false;
    }
    return true;
  }

  function findPinAt(mx, my) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const v = getView(rect);
    const world = s2w(mx, my, v);
    const probeCell = 2;
    let best = null;
    let bestDist = 14;
    const check = (p) => {
      if (!pinVisible(p)) return;
      const s = w2s(p.x, p.y, v);
      if (s.x < -14 || s.x > rect.width + 14 || s.y < -14 || s.y > rect.height + 14) return;
      const d = Math.hypot(s.x - mx, s.y - my);
      if (d < bestDist) { bestDist = d; best = p; }
    };
    if (pinGrid) {
      const cx = Math.floor(world.x / pinGridCell);
      const cy = Math.floor(world.y / pinGridCell);
      for (let dx = -probeCell; dx <= probeCell; dx++) {
        for (let dy = -probeCell; dy <= probeCell; dy++) {
          const bucket = pinGrid.get(`${cx + dx},${cy + dy}`);
          if (bucket) for (const index of bucket) check(pins[index]);
        }
      }
      return best;
    }
    for (const p of pins) check(p);
    return best;
  }

  function selectPin(pin) {
    if (!pin) return;
    selectedPin = pin;
    selectedRef = pin.name.includes('.') ? pin.name.split('.')[0] : '';
    activeNet = pin.net || '';
    searchMessage = '';
    requestDraw();
  }

  function findComponentAt(mx, my) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const v = getView(rect);
    let best = null;
    let bestArea = Infinity;
    for (const c of components) {
      if (!compVisible(c)) continue;
      const a = w2s(c.bounds_x1, c.bounds_y1, v);
      const b = w2s(c.bounds_x2, c.bounds_y2, v);
      if (mx < a.x || mx > b.x || my < a.y || my > b.y) continue;
      const area = Math.max(1, (b.x - a.x) * (b.y - a.y));
      if (area < bestArea) { bestArea = area; best = c; }
    }
    return best;
  }

  function selectComponent(c) {
    if (!c) return;
    selectedRef = c.ref_name;
    selectedPin = null;
    activeNet = pins.find(p => p.name.startsWith(c.ref_name + '.'))?.net || '';
    searchMessage = '';
    requestDraw();
  }

  function clearSelection() {
    selectedPin = null;
    selectedRef = '';
    activeNet = '';
    searchMessage = '';
    requestDraw();
  }

  function netCount(net) {
    if (!net) return 0;
    return pins.filter(p => p.net === net).length;
  }

  function runSearch(value) {
    searchQuery = value;
    const q = value.trim().toUpperCase();
    if (!q) {
      selectedPin = null;
      selectedRef = '';
      activeNet = '';
      searchMessage = '';
      requestDraw();
      return;
    }
    const comp = components.find(c => c.ref_name.toUpperCase() === q)
      || components.find(c => c.ref_name.toUpperCase().startsWith(q));
    if (comp) {
      selectedRef = comp.ref_name;
      selectedPin = null;
      activeNet = pins.find(p => p.name.startsWith(comp.ref_name + '.'))?.net || '';
      const cx = comp.x ?? (comp.bounds_x1 + comp.bounds_x2) / 2;
      const cy = comp.y ?? (comp.bounds_y1 + comp.bounds_y2) / 2;
      centerOn(cx, cy);
      searchMessage = '';
      return;
    }
    const net = pins.find(p => (p.net || '').toUpperCase() === q);
    if (net) {
      activeNet = net.net;
      selectedRef = '';
      selectedPin = null;
      searchMessage = `${S('net', 'Net')}: ${net.net}`;
      requestDraw();
      return;
    }
    const pin = pins.find(p => p.name.toUpperCase() === q);
    if (pin) { selectPin(pin); return; }
    selectedPin = null;
    selectedRef = '';
    activeNet = '';
    searchMessage = S('notFound', 'Not found');
    requestDraw();
  }

  // ---------------------------------------------------------------- drawing
  function trackVisible(t) {
    return showCopper && layerAllowed(t.layer);
  }

  function draw() {
    if (!canvas) return;
    if (!ctx) ctx = canvas.getContext('2d');
    if (!ctx || !data) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, rect.width, rect.height);
    drawGrid(rect);
    const v = getView(rect);

    // Copper pours / zones first, so tracks and pads sit on top.
    if (showCopper) {
      for (const poly of polygons) {
        if (!layerAllowed(poly.layer) || (poly.points || []).length < 3) continue;
        const pts = poly.points.map(p => w2s(p.x, p.y, v));
        if (pts.every(p => p.x < -60 || p.x > rect.width + 60 || p.y < -60 || p.y > rect.height + 60)) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        const c = layerColor(baseLayer(poly.layer));
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = c;
        if (poly.filled) ctx.fill();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = c;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Tracks, grouped by layer so each path is one stroke call.
    if (showCopper) {
      const byLayer = new Map();
      for (const t of tracks) {
        if (!trackVisible(t)) continue;
        if (!onScreen(t.x1, t.y1, rect, 30, v) && !onScreen(t.x2, t.y2, rect, 30, v)) {
          // A long segment can cross the viewport with both ends outside.
          const a = w2s(t.x1, t.y1, v), b = w2s(t.x2, t.y2, v);
          if (Math.max(a.x, b.x) < -30 || Math.min(a.x, b.x) > rect.width + 30 ||
              Math.max(a.y, b.y) < -30 || Math.min(a.y, b.y) > rect.height + 30) continue;
        }
        const key = `${t.layer || 'TOP'}|${Math.round((t.width || 0.2) * 1000)}`;
        if (!byLayer.has(key)) byLayer.set(key, []);
        byLayer.get(key).push(t);
      }
      for (const [layer, list] of byLayer) {
        const c = layerColor(baseLayer(layer.split('|')[0]));
        ctx.strokeStyle = c;
        ctx.lineCap = 'round';
        const normal = [];
        const highlighted = [];
        for (const t of list) (t.net && t.net === activeNet ? highlighted : normal).push(t);
        for (const group of [normal, highlighted]) {
          if (!group.length) continue;
          const hot = group === highlighted;
          ctx.strokeStyle = hot ? theme.highlight : c;
          ctx.globalAlpha = hot ? 1 : (activeNet ? 0.16 : 0.82);
          const baseWidth = Math.max(0.7, Math.min(10, (group[0]?.width || 0.2) * v.scale));
          ctx.lineWidth = hot ? Math.max(2.5, baseWidth * 1.8) : baseWidth;
          ctx.beginPath();
          for (const t of group) {
            const a = w2s(t.x1, t.y1, v), b = w2s(t.x2, t.y2, v);
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }

    // A .brd usually has no copper at all: show the selected net as a bright
    // ratsnest so pin-to-pin relationships remain visible and clickable.
    if (activeNet && showCopper) {
      const hasNetTracks = tracks.some(t => t.net === activeNet);
      if (!hasNetTracks) {
        const netPins = pins.filter(p => pinVisible(p) && p.net === activeNet);
        if (netPins.length > 1) {
          const pts = netPins.slice(0, 500)
            .map(p => w2s(p.x, p.y, v))
            .sort((a, b) => a.x - b.x || a.y - b.y);
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = theme.highlight;
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Board edge / silkscreen / legacy line artwork.
    if (showLines) {
      const grouped = new Map();
      for (const l of lines) {
        if (!layerAllowed(l.layer)) continue;
        if (!onScreen(l.x1, l.y1, rect, 30, v) && !onScreen(l.x2, l.y2, rect, 30, v)) continue;
        const meta = baseLayer(l.layer) || deriveLayer(l.layer);
        if (meta.kind === 'copper' && tracks.length) continue;
        if (meta.kind === 'copper' && !showCopper) continue;
        const key = l.layer || 'TOP';
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(l);
      }
      for (const [layer, list] of grouped) {
        const meta = baseLayer(layer) || deriveLayer(layer);
        ctx.strokeStyle = meta.kind === 'board' ? theme.board : layerColor(meta);
        ctx.lineWidth = meta.kind === 'board' ? 1.6 : 0.8;
        ctx.globalAlpha = meta.kind === 'board' ? 0.9 : 0.65;
        ctx.beginPath();
        for (const l of list) {
          const a = w2s(l.x1, l.y1, v), b = w2s(l.x2, l.y2, v);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Components as boxes; the polygon-rich formats still benefit from a clear
    // clickable outline, and tiny parts stay visible at low zoom.
    if (showComponents) {
      for (const c of components) {
        if (!compVisible(c)) continue;
        if (c.bounds_x2 < bounds.minX || c.bounds_x1 > bounds.maxX || c.bounds_y2 < bounds.minY || c.bounds_y1 > bounds.maxY) continue;
        const a = w2s(c.bounds_x1, c.bounds_y1, v);
        const b = w2s(c.bounds_x2, c.bounds_y2, v);
        const w = Math.max(1, b.x - a.x), h = Math.max(1, b.y - a.y);
        if (a.x > rect.width + 30 || a.y > rect.height + 30 || b.x < -30 || b.y < -30) continue;
        const bottom = isBottomLayer(c.layer);
        const isSel = selectedRef && c.ref_name === selectedRef;
        const focus = !!(activeNet || selectedRef);
        ctx.globalAlpha = isSel ? 1 : (focus ? 0.22 : 0.7);
        ctx.fillStyle = bottom ? 'rgba(251,113,133,0.055)' : 'rgba(56,189,248,0.045)';
        ctx.fillRect(a.x, a.y, w, h);
        ctx.strokeStyle = isSel ? theme.highlight : (bottom ? theme.bottom : theme.top);
        ctx.lineWidth = isSel ? 2 : (w < 5 || h < 5 ? 0.7 : 1);
        ctx.strokeRect(a.x, a.y, w, h);
        ctx.globalAlpha = 1;
      }
    }

    // Real pad outlines, when the parser provides them.
    if (showPins) {
      for (const p of pads) {
        if (!layerAllowed(p.layer)) continue;
        const a = w2s(p.x1, p.y1, v);
        const b = w2s(p.x2, p.y2, v);
        const w = Math.max(1, b.x - a.x), h = Math.max(1, b.y - a.y);
        if (a.x > rect.width + 20 || a.y > rect.height + 20 || b.x < -20 || b.y < -20) continue;
        const shape = String(p.shape || '').toUpperCase();
        const c = (isBottomLayer(p.layer) ? theme.padBottom : theme.pad);
        ctx.fillStyle = c;
        ctx.globalAlpha = activeNet ? 0.14 : 0.86;
        if (shape === 'CIRCLE' || shape === 'ROUND' || shape === 'ROUNDED' || shape === 'OVAL') {
          ctx.beginPath();
          ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(0.7, w / 2), Math.max(0.7, h / 2), 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(a.x, a.y, w, h);
        }
        ctx.globalAlpha = 1;
      }
    }

    // Vias: ring, not a solid dot — the hole is the point.
    if (showPins) {
      for (const via of vias) {
        if (sideMode === 'top' && via.layer_from === 'BOTTOM') continue;
        if (sideMode === 'bottom' && via.layer_from !== 'BOTTOM') continue;
        const p = w2s(via.x, via.y, v);
        if (p.x < -15 || p.x > rect.width + 15 || p.y < -15 || p.y > rect.height + 15) continue;
        const r = Math.max(2, Math.min(8, (via.radius || 0.3) * v.scale));
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = theme.via;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r * 0.45), 0, Math.PI * 2);
        ctx.fillStyle = theme.bg;
        ctx.fill();
      }
    }

    // Pins / test points. When real pads exist, the pin is a small centre dot.
    if (showPins) {
      for (const pin of pins) {
        if (!pinVisible(pin)) continue;
        const p = w2s(pin.x, pin.y, v);
        if (p.x < -12 || p.x > rect.width + 12 || p.y < -12 || p.y > rect.height + 12) continue;
        const isSel = selectedPin && selectedPin.name === pin.name;
        const isHit = !!(activeNet && pin.net === activeNet);
        if (activeNet && !isHit && !isSel) ctx.globalAlpha = 0.18;
        const r = isSel ? 5.5 : (isHit ? 4.8 : 2.3);
        // Dark halo keeps the pin readable over both copper and silkscreen.
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 2, 0, Math.PI * 2);
        ctx.fillStyle = theme.bg;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = isSel || isHit ? theme.highlight : (pin.side === 'bottom' ? theme.bottom : theme.pad);
        ctx.fill();
        ctx.strokeStyle = isSel ? '#ff3b30' : (isHit ? '#111827' : 'rgba(0,0,0,0.45)');
        ctx.lineWidth = isSel ? 2 : 1;
        ctx.stroke();
        if (isSel) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
          ctx.strokeStyle = '#ff3b30';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }

    // Component references, only when there is room for them.
    if (showLabels && components.length) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let count = 0;
      const maxLabels = 400;
      for (const c of components) {
        if (count >= maxLabels) break;
        if (!compVisible(c)) continue;
        const cx = c.x ?? (c.bounds_x1 + c.bounds_x2) / 2;
        const cy = c.y ?? (c.bounds_y1 + c.bounds_y2) / 2;
        const p = w2s(cx, cy, v);
        if (p.x < 0 || p.x > rect.width || p.y < 0 || p.y > rect.height) continue;
        const isSel = selectedRef && c.ref_name === selectedRef;
        const size = isSel ? 13 : 10;
        if (!isSel && v.scale < 0.18) continue;
        ctx.font = `${isSel ? '700' : '600'} ${size}px ui-monospace, monospace`;
        const text = c.ref_name;
        const tw = ctx.measureText(text).width;
        ctx.fillStyle = theme.labelBg;
        ctx.fillRect(p.x - tw / 2 - 3, p.y - size / 2 - 2, tw + 6, size + 4);
        ctx.fillStyle = isSel ? theme.highlight : theme.text;
        ctx.fillText(text, p.x, p.y);
        count++;
      }
    }

    // Hover ring.
    if (hoverPin && pinVisible(hoverPin)) {
      const p = w2s(hoverPin.x, hoverPin.y, v);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.strokeStyle = theme.top;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawGrid(rect) {
    const step = 24;
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < rect.width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, rect.height); }
    for (let y = 0; y < rect.height; y += step) { ctx.moveTo(0, y); ctx.lineTo(rect.width, y); }
    ctx.stroke();
  }

  function onWheel(e) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    zoomBy(e.deltaY > 0 ? 0.88 : 1.12, mx, my);
  }

  function onMouseDown(e) {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const pin = findPinAt(mx, my);
    const comp = pin ? null : findComponentAt(mx, my);
    pendingPin = pin;
    pendingComp = comp;
    isPanning = true;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const v = getView(rect);
    const w = s2w(mx, my, v);
    cursor = { x: w.x, y: w.y, inside: true };
    if (isPanning) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        moved = true;
        pendingPin = null;
        pendingComp = null;
      }
      panX += dx;
      panY += dy;
      lastX = e.clientX;
      lastY = e.clientY;
      requestDraw();
      return;
    }
    const pin = findPinAt(mx, my);
    if (pin !== hoverPin) {
      hoverPin = pin;
      requestDraw();
    }
  }

  function onMouseUp() {
    if (!moved) {
      if (pendingPin) selectPin(pendingPin);
      else if (pendingComp) selectComponent(pendingComp);
    }
    pendingPin = null;
    pendingComp = null;
    isPanning = false;
    requestDraw();
  }

  function onMouseLeave() {
    isPanning = false;
    pendingPin = null;
    pendingComp = null;
    hoverPin = null;
    cursor = { ...cursor, inside: false };
    requestDraw();
  }

  function onTouchStart(e) {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      touchStartPanX = panX;
      touchStartPanY = panY;
      touchMoved = false;
      lastTouch = { x: t.clientX, y: t.clientY };
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchStartDist = Math.hypot(dx, dy);
      touchLastDist = touchStartDist;
    }
  }

  function onTouchMove(e) {
    e.preventDefault();
    if (e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      if (Math.abs(dx) + Math.abs(dy) > 8) touchMoved = true;
      panX = touchStartPanX + dx;
      panY = touchStartPanY + dy;
      lastTouch = { x: t.clientX, y: t.clientY };
      requestDraw();
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (touchLastDist > 0 && dist > 0 && canvas) {
        const rect = canvas.getBoundingClientRect();
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
        zoomBy(dist / touchLastDist, midX, midY);
        touchLastDist = dist;
      }
    }
  }

  function onTouchEnd() {
    if (!touchMoved && lastTouch && canvas) {
      const rect = canvas.getBoundingClientRect();
      const pin = findPinAt(lastTouch.x - rect.left, lastTouch.y - rect.top);
      if (pin) selectPin(pin);
    }
    touchStartDist = 0;
    lastTouch = null;
  }

  function toggleFullscreen() {
    isFullscreen = !isFullscreen;
    setTimeout(() => requestDraw(), 80);
  }

  let resizeObserver = null;
  onMount(async () => {
    await tick();
    if (canvas) ctx = canvas.getContext('2d');
    if (canvas?.parentElement) {
      resizeObserver = new ResizeObserver(() => requestDraw());
      resizeObserver.observe(canvas.parentElement);
    }
    if (externalData) applyData(externalData, 'external');
    else if (path) loadFile();
    else loading = false;
  });

  $effect(() => {
    if (path && path !== loadedPath) loadFile();
  });

  $effect(() => {
    if (externalData && preparedKey !== 'external') applyData(externalData, 'external');
  });

  $effect(() => {
    if (!manualTheme && themeName !== autoTheme) {
      themeName = autoTheme;
      requestDraw();
    }
  });

  // Any visual state change redraws; the list is explicit so it is obvious
  // which switches affect the canvas.
  $effect(() => {
    zoom; panX; panY; sideMode; showCopper; showLines; showComponents; showPins;
    showLabels; layerVis; selectedPin; selectedRef; activeNet;
    hoverPin; themeName; bounds; tracks; layers;
    requestDraw();
  });

  onDestroy(() => {
    resizeObserver?.disconnect();
    resizeObserver = null;
  });
</script>

<svelte:window onkeydown={(e) => {
  if (e.key === 'Escape') {
    if (isFullscreen) toggleFullscreen();
    else clearSelection();
  }
}} />

<div class="board-viewer" class:fullscreen={isFullscreen}>
  <div class="bv-toolbar">
    <div class="side-group" title={S('side', 'Side')}>
      <button class="chip" class:active={sideMode === 'top'} onclick={() => (sideMode = 'top', requestDraw())}>TOP</button>
      <button class="chip" class:active={sideMode === 'bottom'} onclick={() => (sideMode = 'bottom', requestDraw())}>BOT</button>
      <button class="chip" class:active={sideMode === 'both'} onclick={() => (sideMode = 'both', requestDraw())}>{S('both', 'Both')}</button>
    </div>

    <button class="chip icon-chip" class:active={layersOpen} onclick={() => (layersOpen = !layersOpen)} title={S('layers', 'Layers')}>
      <Layers size={14} /> <span class="desktop-only">{S('layers', 'Layers')}</span>
    </button>

    <button class="chip" class:active={showCopper} onclick={() => (showCopper = !showCopper, requestDraw())} title={S('showCopper', 'Copper')}>
      <span class="desktop-only">{S('showCopper', 'Copper')}</span><span class="mobile-only">Cu</span>
    </button>
    <button class="chip" class:active={showLines} onclick={() => (showLines = !showLines, requestDraw())} title={S('showLines', 'Lines')}>
      <span class="desktop-only">{S('showLines', 'Lines')}</span><span class="mobile-only">L</span>
    </button>
    <button class="chip" class:active={showPins} onclick={() => (showPins = !showPins, requestDraw())} title={S('showPins', 'Pins')}>
      <span class="desktop-only">{S('showPins', 'Pins')}</span><span class="mobile-only">P</span>
    </button>
    <button class="chip" class:active={showComponents} onclick={() => (showComponents = !showComponents, requestDraw())} title={S('showComponents', 'Components')}>
      <span class="desktop-only">{S('showComponents', 'Components')}</span><span class="mobile-only">C</span>
    </button>
    <button class="chip" class:active={showLabels} onclick={() => (showLabels = !showLabels, requestDraw())} title={S('showLabels', 'Labels')}>
      <span class="desktop-only">{S('showLabels', 'Labels')}</span><span class="mobile-only">A</span>
    </button>

    <div class="spacer"></div>

    <button class="icon-btn" onclick={fitView} title={S('fit', 'Fit board')}><Scan size={16} /></button>
    <button class="icon-btn" onclick={() => zoomBy(1.25)} title={S('zoomIn', 'Zoom in')}><ZoomIn size={16} /></button>
    <button class="icon-btn" onclick={() => zoomBy(0.8)} title={S('zoomOut', 'Zoom out')}><ZoomOut size={16} /></button>

    <div class="search-box">
      <Search size={14} />
      <input
        type="text"
        value={searchQuery}
        oninput={(e) => runSearch(e.currentTarget.value)}
        placeholder={S('searchPlaceholder', 'Ref, net, pin...')}
        aria-label={S('search', 'Search')}
      />
      {#if searchQuery}
        <button class="clear-search" onclick={() => runSearch('')} aria-label="Clear"><X size={12} /></button>
      {/if}
    </div>

    <button class="icon-btn" onclick={toggleTheme} title={S('theme', 'Theme')}><Palette size={16} /></button>
    <button class="icon-btn" onclick={toggleFullscreen} title={S('fullscreen', 'Fullscreen')}>
      {#if isFullscreen}<Minimize2 size={16} />{:else}<Maximize2 size={16} />{/if}
    </button>
  </div>

  <div class="canvas-wrap">
    {#if loading}
      <div class="center-note">{S('loading', 'Loading...')}</div>
    {:else if error}
      <div class="center-note error">{S('error', 'Loading error')}: {error}</div>
    {:else if data}
      <canvas
        bind:this={canvas}
        onwheel={onWheel}
        onmousedown={onMouseDown}
        onmousemove={onMouseMove}
        onmouseup={onMouseUp}
        onmouseleave={onMouseLeave}
        ontouchstart={onTouchStart}
        ontouchmove={onTouchMove}
        ontouchend={onTouchEnd}
      ></canvas>

      {#if layersOpen}
        <aside class="layers-panel">
          <div class="layers-head">
            <strong>{S('layers', 'Layers')}</strong>
            <button class="icon-btn small" onclick={() => (layersOpen = false)} aria-label="Close"><X size={14} /></button>
          </div>
          <div class="layers-actions">
            <button onclick={() => setAllLayers(true)}>{S('showAll', 'All')}</button>
            <button onclick={() => setAllLayers(false)}>{S('hideAll', 'None')}</button>
          </div>
          <div class="layers-list">
            {#each layers as layer (layer.name)}
              <button class="layer-row" class:off={!layerChecked(layer)} onclick={() => toggleLayer(layer.name)}>
                <span class="layer-dot" style={`background:${layerColor(layer)}`}></span>
                <span class="layer-name">{layer.name}</span>
                <span class="layer-kind">{layer.kind}</span>
                {#if layerChecked(layer)}<Eye size={13} />{:else}<EyeOff size={13} />{/if}
              </button>
            {/each}
          </div>
        </aside>
      {/if}

      <div class="hud">
        {#if data.format}<span class="fmt-badge">{data.format.toUpperCase()}</span>{/if}
        <span>{pins.length} {S('pinsCount', 'pins')}</span>
        <span>{components.length} {S('componentsCount', 'components')}</span>
        {#if tracks.length}<span>{tracks.length} {S('tracksCount', 'tracks')}</span>{/if}
        <span>{Math.round(zoom * 100)}%</span>
        {#if cursor.inside}
          <span class="mono">{cursor.x.toFixed(1)}, {cursor.y.toFixed(1)} mm</span>
        {/if}
      </div>

      {#if selectedPin || selectedRef || activeNet}
        <div class="selection-card">
          <div class="selection-title">
            {#if selectedPin}{selectedPin.name}{:else if selectedRef}{selectedRef}{:else}{S('net', 'Net')}: {activeNet}{/if}
            <button class="icon-btn small" onclick={clearSelection} aria-label="Close"><X size={13} /></button>
          </div>
          {#if selectedPin}
            <div class="selection-sub">{S('net', 'Net')}: <b>{selectedPin.net || '—'}</b> · {S('connections', 'connections')}: {netCount(selectedPin.net)}</div>
          {:else if selectedRef}
            <div class="selection-sub">{S('pinsCount', 'Pins')}: <b>{pins.filter(p => p.name.startsWith(selectedRef + '.')).length}</b> · {S('net', 'Net')}: <b>{activeNet || '—'}</b></div>
          {:else}
            <div class="selection-sub">{S('connections', 'connections')}: {netCount(activeNet)}</div>
          {/if}
        </div>
      {/if}

      {#if searchMessage}
        <div class="search-toast">{searchMessage}</div>
      {/if}
    {:else}
      <div class="center-note">{S('noFile', 'No file open')}</div>
    {/if}
  </div>
</div>

<style>
  .board-viewer {
    position: relative; width: 100%; height: 70vh; min-height: 320px;
    background: #101418; border-radius: var(--radius-md); overflow: hidden;
    display: flex; flex-direction: column;
  }
  .board-viewer.fullscreen {
    position: fixed; inset: 0; z-index: 9999; height: 100vh; border-radius: 0;
  }
  .bv-toolbar {
    display: flex; align-items: center; gap: 4px; padding: 6px 8px;
    background: rgba(15, 23, 42, 0.96); border-bottom: 1px solid var(--border-subtle);
    flex-wrap: nowrap; overflow-x: auto; flex-shrink: 0; scrollbar-width: none;
  }
  .bv-toolbar::-webkit-scrollbar { display: none; }
  .side-group { display: flex; gap: 2px; flex-shrink: 0; }
  .spacer { flex: 1; min-width: 8px; }
  .chip {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 4px 8px; background: rgba(255,255,255,0.06); color: var(--text-muted);
    border: 1px solid transparent; border-radius: 5px; font-size: 11px; font-weight: 650;
    cursor: pointer; white-space: nowrap; flex-shrink: 0; transition: all .15s;
  }
  .chip:hover { background: rgba(255,255,255,0.12); color: var(--text-primary); }
  .chip.active { background: var(--accent, #ffaa00); color: #111; border-color: var(--accent, #ffaa00); }
  .icon-chip { padding: 4px 6px; }
  .search-box {
    display: flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.08);
    border: 1px solid var(--border-subtle); border-radius: 5px; padding: 3px 7px;
    color: var(--text-muted); min-width: 145px; max-width: 240px; flex-shrink: 1;
  }
  .search-box input {
    background: transparent; border: none; outline: none; color: var(--text-primary);
    font-size: 12px; width: 100%; min-width: 60px;
  }
  .search-box input::placeholder { color: var(--text-muted); }
  .clear-search { color: var(--text-muted); display: flex; }
  .icon-btn {
    width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;
    background: rgba(255,255,255,0.08); color: var(--text-muted);
    border: 1px solid var(--border-subtle); border-radius: 5px; cursor: pointer;
    flex-shrink: 0; transition: all .15s;
  }
  .icon-btn:hover { background: rgba(255,255,255,0.15); color: var(--text-primary); }
  .icon-btn.small { width: 22px; height: 22px; }
  .canvas-wrap { position: relative; flex: 1; min-height: 0; }
  canvas { width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; }
  canvas:active { cursor: grabbing; }
  .center-note {
    position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
    color: var(--text-muted); font-size: 0.95rem; padding: 24px; text-align: center;
  }
  .center-note.error { color: #fb7185; overflow-wrap: anywhere; }
  .hud {
    position: absolute; left: 10px; bottom: 10px; display: flex; align-items: center;
    gap: 8px; flex-wrap: wrap; max-width: calc(100% - 20px);
    background: rgba(2,6,23,0.78); color: #cbd5e1; border: 1px solid rgba(148,163,184,0.16);
    border-radius: 6px; padding: 5px 9px; font-size: 11px; pointer-events: none;
  }
  .fmt-badge { background: #ffaa00; color: #111; padding: 1px 6px; border-radius: 4px; font-weight: 800; font-size: 10px; }
  .mono { font-family: ui-monospace, monospace; color: #94a3b8; }
  .selection-card {
    position: absolute; left: 10px; bottom: 48px; min-width: 190px; max-width: calc(100% - 20px);
    background: rgba(2,6,23,0.92); border: 1px solid rgba(255,212,0,0.5);
    border-radius: 7px; padding: 7px 9px; color: #e2e8f0; font-size: 11px;
  }
  .selection-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-weight: 800; color: #ffd400; }
  .selection-sub { color: #94a3b8; margin-top: 3px; }
  .selection-sub b { color: #e2e8f0; }
  .search-toast {
    position: absolute; right: 14px; bottom: 14px; background: rgba(2,6,23,0.9);
    color: #e2e8f0; border: 1px solid rgba(148,163,184,0.2); border-radius: 6px;
    padding: 6px 10px; font-size: 12px;
  }
  .layers-panel {
    position: absolute; top: 8px; left: 8px; width: 245px; max-height: calc(100% - 16px);
    background: rgba(2,6,23,0.95); border: 1px solid rgba(148,163,184,0.25);
    border-radius: 8px; box-shadow: 0 12px 36px rgba(0,0,0,0.35);
    display: flex; flex-direction: column; z-index: 5; overflow: hidden;
  }
  .layers-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 9px; color: #e2e8f0; border-bottom: 1px solid rgba(148,163,184,0.15); }
  .layers-actions { display: flex; gap: 6px; padding: 6px 8px; }
  .layers-actions button { flex: 1; padding: 4px 6px; border-radius: 4px; background: rgba(255,255,255,0.07); color: #cbd5e1; font-size: 11px; }
  .layers-list { overflow-y: auto; padding: 3px 6px 8px; }
  .layer-row {
    width: 100%; display: flex; align-items: center; gap: 6px; padding: 5px 5px;
    border-radius: 4px; color: #cbd5e1; font-size: 11px; text-align: left;
  }
  .layer-row:hover { background: rgba(255,255,255,0.07); }
  .layer-row.off { opacity: 0.45; }
  .layer-dot { width: 9px; height: 9px; border-radius: 2px; flex-shrink: 0; }
  .layer-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, monospace; }
  .layer-kind { color: #64748b; font-size: 9px; text-transform: uppercase; }
  .desktop-only { display: inline; }
  .mobile-only { display: none; }

  @media (max-width: 768px) {
    .board-viewer { height: 64vh; min-height: 300px; }
    .bv-toolbar { padding: 4px 6px; gap: 3px; flex-wrap: wrap; overflow: visible; }
    .chip { padding: 3px 6px; font-size: 10px; }
    .spacer { display: none; }
    .search-box { flex: 1 1 100%; width: 100%; max-width: none; min-width: 0; padding: 3px 7px; order: 20; }
    .search-box input { font-size: 11px; }
    .icon-btn { width: 25px; height: 25px; }
    .desktop-only { display: none; }
    .mobile-only { display: inline; }
    .layers-panel {
      top: auto; bottom: 0; left: 0; right: 0; width: auto; max-height: 55%;
      border-radius: 12px 12px 0 0;
    }
    .hud { font-size: 10px; gap: 6px; padding: 4px 7px; }
    .selection-card { bottom: 44px; font-size: 10px; }
  }
</style>
