import type { PartKind, PartSpec, PlacedPart } from './types.js';

export interface PartArtOptions {
  selected: boolean;
  lit: boolean;
  fault: boolean;
  accent: string;
  liveColor: string;
}

const STEP_X = 34;
const STEP_Y = 28;

function bodyColors(opt: PartArtOptions) {
  return {
    stroke: opt.fault ? '#ef4444' : opt.selected ? opt.accent : opt.lit ? opt.liveColor : '#64748b',
    fill: opt.fault ? '#3b1116' : '#1b1917'
  };
}

function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 4, w, h, r);
  ctx.fill();
}

/**
 * Реалистичная (насколько позволяет canvas) отрисовка деталей.
 * Возвращает true, если для kind есть собственный рисунок.
 */
export function drawPartArt(
  ctx: CanvasRenderingContext2D,
  part: PlacedPart,
  spec: PartSpec,
  anchor: { x: number; y: number },
  opt: PartArtOptions
): boolean {
  const w = spec.spanCols * STEP_X;
  const h = spec.spanRows * STEP_Y;
  const cx = anchor.x + w / 2;
  const cy = anchor.y + h / 2;
  const colors = bodyColors(opt);
  const kind = part.kind as PartKind;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (kind) {
    case 'led': {
      const radius = 14;
      if (opt.lit && !opt.fault) {
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 38);
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.9)');
        grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.38)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.fill();
      }
      // Прозрачный корпус светодиода с плоским основанием.
      ctx.fillStyle = opt.fault ? '#7f1d1d' : opt.lit ? '#f59e0b' : '#7c2d12';
      ctx.strokeStyle = opt.selected ? opt.accent : '#e2e8f0';
      ctx.lineWidth = opt.selected ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, radius, Math.PI, 0);
      ctx.lineTo(cx + radius, cy + 7);
      ctx.lineTo(cx - radius, cy + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Внутренние электроды.
      ctx.strokeStyle = 'rgba(248,250,252,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 8);
      ctx.lineTo(cx - 5, cy + 4);
      ctx.moveTo(cx + 3, cy - 10);
      ctx.lineTo(cx + 3, cy + 4);
      ctx.stroke();
      // Отражение на куполе.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 4, 7, Math.PI * 1.05, Math.PI * 1.55);
      ctx.stroke();
      break;
    }

    case 'capacitor': {
      const x = anchor.x + 10;
      const y = anchor.y - 14;
      const bw = w - 20;
      const bh = 28;
      drawShadow(ctx, x, y, bw, bh, 7);
      ctx.fillStyle = '#1e3a5f';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 7);
      ctx.fill();
      ctx.stroke();
      // Серебристая полоса и плюс.
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 4, y + 2, 5, bh - 4);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('+', x + 16, y + 18);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 26, y + 4, bw - 34, 3);
      break;
    }

    case 'diode':
    case 'zener': {
      const x = anchor.x + 11;
      const y = anchor.y - 9;
      const bw = w - 22;
      const bh = 18;
      drawShadow(ctx, x, y, bw, bh, 5);
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 5);
      ctx.fill();
      ctx.stroke();
      // Серебристое кольцо катода.
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + bw - 8, y + 1, 5, bh - 2);
      // Мини-символ диода.
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 8, y + 4);
      ctx.lineTo(cx + 6, cy);
      ctx.lineTo(cx - 8, y + bh - 4);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 6, y + 4);
      ctx.lineTo(cx + 6, y + bh - 4);
      if (kind === 'zener') {
        ctx.lineTo(cx + 10, y + bh - 2);
        ctx.moveTo(cx + 6, y + 4);
        ctx.lineTo(cx + 2, y + 2);
      }
      ctx.stroke();
      break;
    }

    case 'npn':
    case 'pnp': {
      // TO-92: чёрный корпус с плоской передней гранью.
      drawShadow(ctx, cx - 17, cy - 15, 34, 30, 16);
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 17, Math.PI, 0);
      ctx.lineTo(cx + 17, cy + 12);
      ctx.lineTo(cx - 17, cy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6, 11, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5e7eb';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(kind === 'npn' ? 'NPN' : 'PNP', cx, cy + 9);
      ctx.textAlign = 'start';
      break;
    }

    case 'mosfet_n':
    case 'mosfet_p': {
      // TO-220: металлический радиатор + чёрный корпус.
      const bw = Math.min(48, w - 10);
      const x = cx - bw / 2;
      const y = anchor.y - 10;
      drawShadow(ctx, x, y, bw, 32, 4);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(x + 7, y - 8, bw - 14, 9);
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y + 1, bw, 30, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e5e7eb';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(kind === 'mosfet_n' ? 'N-MOS' : 'P-MOS', cx, y + 20);
      ctx.textAlign = 'start';
      break;
    }

    case 'inductor': {
      // Катушка на ферритовом стержне.
      const y = anchor.y;
      const x0 = anchor.x + 14;
      const x1 = anchor.x + w - 14;
      const coils = 4;
      const span = (x1 - x0) / coils;
      ctx.fillStyle = '#374151';
      ctx.fillRect(x0, y - 3, x1 - x0, 6);
      ctx.strokeStyle = opt.fault ? '#ef4444' : opt.selected ? opt.accent : '#d97706';
      ctx.lineWidth = opt.selected || opt.fault ? 3.4 : 2.6;
      for (let i = 0; i < coils; i++) {
        ctx.beginPath();
        ctx.arc(x0 + span * (i + 0.5), y, span * 0.52, Math.PI, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y - 5);
      ctx.lineTo(x1, y - 5);
      ctx.stroke();
      break;
    }

    case 'fuse': {
      const y = anchor.y;
      const x = anchor.x + 12;
      const bw = w - 24;
      drawShadow(ctx, x, y - 9, bw, 18, 8);
      ctx.fillStyle = opt.fault ? 'rgba(239,68,68,0.25)' : 'rgba(219,234,254,0.24)';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y - 9, bw, 18, 8);
      ctx.fill();
      ctx.stroke();
      // Металлические колпачки.
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, y - 9, 7, 18);
      ctx.fillRect(x + bw - 7, y - 9, 7, 18);
      // Нить.
      ctx.strokeStyle = opt.fault ? '#ef4444' : '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (opt.fault) {
        ctx.moveTo(x + 8, y);
        ctx.lineTo(cx - 4, y);
        ctx.moveTo(cx + 4, y);
        ctx.lineTo(x + bw - 8, y);
      } else {
        ctx.moveTo(x + 8, y);
        ctx.lineTo(x + bw - 8, y);
      }
      ctx.stroke();
      break;
    }

    case 'potentiometer': {
      const x = cx - 22;
      const y = anchor.y - 13;
      drawShadow(ctx, x, y, 44, 26, 5);
      ctx.fillStyle = '#1e40af';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, 44, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.arc(cx, y + 11, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.arc(cx, y + 11, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Стрелка движка к выводу W.
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, y + 19);
      ctx.lineTo(cx, anchor.y + 28);
      ctx.stroke();
      break;
    }

    case 'switch': {
      const y = anchor.y;
      const x = anchor.x + 12;
      const bw = w - 24;
      drawShadow(ctx, x, y - 10, bw, 20, 5);
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y - 10, bw, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(x + 5, y - 4, 6, 8);
      ctx.fillRect(x + bw - 11, y - 4, 6, 8);
      ctx.strokeStyle = part.state?.closed ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (part.state?.closed) {
        ctx.moveTo(x + 11, y);
        ctx.lineTo(x + bw - 11, y);
      } else {
        ctx.moveTo(x + 11, y);
        ctx.lineTo(x + bw - 14, y - 8);
      }
      ctx.stroke();
      break;
    }

    case 'relay': {
      const x = anchor.x + 8;
      const y = anchor.y - 4;
      const bw = w - 16;
      const bh = h + 8;
      // Выводы катушки и контактов.
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(x + 8, anchor.y);
      ctx.moveTo(anchor.x, anchor.y + 2 * STEP_Y);
      ctx.lineTo(x + 8, anchor.y + 2 * STEP_Y);
      ctx.moveTo(anchor.x + 4 * STEP_X, anchor.y);
      ctx.lineTo(x + bw - 8, anchor.y);
      ctx.moveTo(anchor.x + 4 * STEP_X, anchor.y + STEP_Y);
      ctx.lineTo(x + bw - 8, anchor.y + STEP_Y);
      ctx.moveTo(anchor.x + 4 * STEP_X, anchor.y + 2 * STEP_Y);
      ctx.lineTo(x + bw - 8, anchor.y + 2 * STEP_Y);
      ctx.stroke();
      drawShadow(ctx, x, y, bw, bh, 6);
      ctx.fillStyle = 'rgba(30,64,175,0.55)';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 6);
      ctx.fill();
      ctx.stroke();
      // Катушка.
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x + 18 + i * 8, cy, 4, Math.PI, 0);
        ctx.stroke();
      }
      // Контактная группа: при срабатывании — к NO, иначе к NC.
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + bw - 26, cy);
      const closedToNo = opt.lit;
      ctx.lineTo(x + bw - 9, cy + (closedToNo ? -10 : 10));
      ctx.stroke();
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '7px monospace';
      ctx.fillText('K', x + 5, y + 10);
      break;
    }

    case 'transformer': {
      const x = cx - 26;
      const y = anchor.y - 2;
      const bw = 52;
      const bh = h + 4;
      const topY = anchor.y;
      const botY = anchor.y + 2 * STEP_Y;
      // Выводы первичной и вторичной обмоток.
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(anchor.x, topY);
      ctx.lineTo(cx - 14, topY + 14);
      ctx.moveTo(anchor.x, botY);
      ctx.lineTo(cx - 14, botY - 14);
      ctx.moveTo(anchor.x + 4 * STEP_X, topY);
      ctx.lineTo(cx + 14, topY + 14);
      ctx.moveTo(anchor.x + 4 * STEP_X, botY);
      ctx.lineTo(cx + 14, botY - 14);
      ctx.stroke();
      // Сердечник.
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 7, y, 14, bh);
      ctx.strokeStyle = 'rgba(15,23,42,0.8)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - 7, y + 6 + i * 10);
        ctx.lineTo(cx + 7, y + 6 + i * 10);
        ctx.stroke();
      }
      // Обмотки.
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(cx + side * 14, y + 14 + i * 12, 5, Math.PI / 2, Math.PI * 1.5);
          ctx.stroke();
        }
      }
      break;
    }

    case 'triac': {
      const bw = Math.min(50, w - 8);
      const x = cx - bw / 2;
      const y = anchor.y - 8;
      drawShadow(ctx, x, y, bw, 28, 4);
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = opt.selected || opt.fault ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, 28, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(x + 8, y - 7, bw - 16, 8);
      // Симисторный символ.
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 12, y + 9);
      ctx.lineTo(cx, y + 15);
      ctx.lineTo(cx - 12, y + 21);
      ctx.moveTo(cx + 12, y + 9);
      ctx.lineTo(cx, y + 15);
      ctx.lineTo(cx + 12, y + 21);
      ctx.stroke();
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TRIAC', cx, y + 25);
      ctx.textAlign = 'start';
      break;
    }

    default:
      ctx.restore();
      return false;
  }

  ctx.restore();
  return true;
}
