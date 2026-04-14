import type { SimulationResult } from './simulation';

const COLORS = {
  bar: '#4cc9f0',
  barHighlight: '#7209b7',
  axis: '#aaa',
  grid: '#333',
  text: '#ccc',
  label: '#e0e0e0',
  p50: '#4cc9f0',
  p90: '#f72585',
};

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function drawHistogram(canvas: HTMLCanvasElement, result: SimulationResult): void {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;

  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);

  const width = rect.width;
  const height = rect.height;

  const padding = { top: 30, right: 20, bottom: 60, left: 60 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  // Clear
  ctx.clearRect(0, 0, width, height);

  const { histogram, percentiles, startDate } = result;
  if (histogram.length === 0) return;

  const maxCount = Math.max(...histogram.map(h => h.count));
  const barW = chartW / histogram.length;

  // Grid lines
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 0.5;
  const yTicks = 5;
  for (let i = 0; i <= yTicks; i++) {
    const y = padding.top + (chartH / yTicks) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + chartW, y);
    ctx.stroke();
  }

  // Bars
  const p50Days = percentiles[50];
  const p90Days = percentiles[90];

  for (let i = 0; i < histogram.length; i++) {
    const { bucket, count } = histogram[i];
    const barH = (count / maxCount) * chartH;
    const x = padding.left + i * barW;
    const y = padding.top + chartH - barH;

    // Color bars past P90 differently
    if (Math.round(bucket) >= p90Days) {
      ctx.fillStyle = COLORS.barHighlight;
    } else {
      ctx.fillStyle = COLORS.bar;
    }

    ctx.fillRect(x + 1, y, barW - 2, barH);
  }

  // Axes
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + chartH);
  ctx.lineTo(padding.left + chartW, padding.top + chartH);
  ctx.stroke();

  // Y-axis labels (count)
  ctx.fillStyle = COLORS.text;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= yTicks; i++) {
    const val = Math.round(maxCount * (1 - i / yTicks));
    const y = padding.top + (chartH / yTicks) * i;
    ctx.fillText(String(val), padding.left - 8, y);
  }

  // X-axis labels (dates) — show ~6 labels evenly spaced
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const xLabelCount = Math.min(histogram.length, 6);
  const step = Math.max(1, Math.floor(histogram.length / xLabelCount));
  for (let i = 0; i < histogram.length; i += step) {
    const days = Math.round(histogram[i].bucket);
    const date = addDays(startDate, days);
    const x = padding.left + (i + 0.5) * barW;
    ctx.fillText(formatDate(date), x, padding.top + chartH + 8);
    // Secondary label: day count
    ctx.fillStyle = COLORS.grid;
    ctx.fillText(`(${days}d)`, x, padding.top + chartH + 24);
    ctx.fillStyle = COLORS.text;
  }

  // P50 line
  drawPercentileLine(ctx, 'P50', p50Days, histogram, padding, barW, chartH, COLORS.p50);
  // P90 line
  drawPercentileLine(ctx, 'P90', p90Days, histogram, padding, barW, chartH, COLORS.p90);

  // Y-axis title
  ctx.save();
  ctx.translate(14, padding.top + chartH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = COLORS.label;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Simulations', 0, 0);
  ctx.restore();

  // X-axis title
  ctx.fillStyle = COLORS.label;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Ship date', padding.left + chartW / 2, height - 6);
}

function drawPercentileLine(
  ctx: CanvasRenderingContext2D,
  label: string,
  days: number,
  histogram: { bucket: number; count: number }[],
  padding: { top: number; right: number; bottom: number; left: number },
  barW: number,
  chartH: number,
  color: string,
): void {
  // Find the bar index closest to this day count
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < histogram.length; i++) {
    const dist = Math.abs(histogram[i].bucket - days);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }

  const x = padding.left + (bestIdx + 0.5) * barW;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 3]);
  ctx.beginPath();
  ctx.moveTo(x, padding.top);
  ctx.lineTo(x, padding.top + chartH);
  ctx.stroke();
  ctx.setLineDash([]);

  // Label
  ctx.fillStyle = color;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, padding.top - 10);
  ctx.restore();
}
