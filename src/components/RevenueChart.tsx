import { useState } from 'react';
import { RevenuePoint } from '../types/dashboard';
import { formatCompactRupiah, formatNumber, formatRupiah } from '../utils/format';

interface RevenueChartProps {
  series: RevenuePoint[];
  periodLabel: string;
  comparisonLabel: string;
  growthPct: number;
}

type MetricMode = 'revenue' | 'units';

export function RevenueChart({
  series,
  periodLabel,
  comparisonLabel,
  growthPct,
}: RevenueChartProps) {
  const [mode, setMode] = useState<MetricMode>('revenue');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const values = series.map((item) => (mode === 'revenue' ? item.revenue : item.units));
  const maxVal = Math.max(...values, 1);
  const yCeiling = maxVal * 1.15;

  const width = 720;
  const height = 260;
  const padLeft = 68;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const stepX = series.length > 1 ? plotW / (series.length - 1) : plotW;

  const points = series.map((item, idx) => {
    const val = mode === 'revenue' ? item.revenue : item.units;
    const x = series.length > 1 ? padLeft + idx * stepX : padLeft + plotW / 2;
    const y = padTop + plotH - (val / yCeiling) * plotH;
    return { x, y, val, item };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = yCeiling * ratio;
    const y = padTop + plotH - ratio * plotH;
    return { val, y };
  });

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Tren Penjualan</span>
            <span aria-hidden="true">·</span>
            <span>{periodLabel}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-xl font-semibold text-slate-900 tracking-tight tabular-nums">
              {activePoint
                ? mode === 'revenue'
                  ? formatRupiah(activePoint.item.revenue)
                  : `${formatNumber(activePoint.item.units)} Paket`
                : '-'}
            </h2>
            {activePoint && (
              <span className="text-xs text-slate-500 tabular-nums">
                {activePoint.item.label} · {activePoint.item.orders} transaksi ·{' '}
                <span className={growthPct >= 0 ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                  {growthPct >= 0 ? '+' : ''}
                  {growthPct.toFixed(1).replace('.', ',')}% {comparisonLabel}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setMode('revenue')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
              mode === 'revenue'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pendapatan
          </button>
          <button
            type="button"
            onClick={() => setMode('units')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
              mode === 'units'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Unit Terjual
          </button>
        </div>
      </div>

      <div className="mt-4 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-64 min-w-[480px] select-none"
          role="img"
          aria-label={`Grafik ${mode === 'revenue' ? 'pendapatan' : 'unit terjual'} untuk ${periodLabel}`}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="niagaAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke={idx === 0 ? '#CBD5E1' : '#F1F5F9'}
                strokeWidth={1}
              />
              <text
                x={padLeft - 10}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[11px] font-mono tabular-nums"
              >
                {mode === 'revenue'
                  ? tick.val === 0
                    ? 'Rp 0'
                    : formatCompactRupiah(tick.val)
                  : `${Math.round(tick.val)}`}
              </text>
            </g>
          ))}

          {mode === 'revenue' ? (
            <>
              <path d={areaPath} fill="url(#niagaAreaGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="#1D4ED8"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          ) : (
            points.map((pt, idx) => {
              const barWidth = Math.min(34, Math.max(14, plotW / Math.max(series.length * 1.8, 1)));
              const barH = padTop + plotH - pt.y;
              const isSelected = hoveredIdx === idx || (hoveredIdx === null && idx === points.length - 1);
              return (
                <rect
                  key={pt.item.label}
                  x={pt.x - barWidth / 2}
                  y={pt.y}
                  width={barWidth}
                  height={Math.max(barH, 2)}
                  rx={4}
                  fill={isSelected ? '#1D4ED8' : '#93C5FD'}
                  className="transition-colors duration-150"
                />
              );
            })
          )}

          {points.map((pt, idx) => {
            const isSelected = hoveredIdx === idx || (hoveredIdx === null && idx === points.length - 1);
            const hitW = series.length > 1 ? plotW / series.length : plotW;
            return (
              <g key={pt.item.label}>
                {isSelected && (
                  <line
                    x1={pt.x}
                    y1={padTop}
                    x2={pt.x}
                    y2={padTop + plotH}
                    stroke="#CBD5E1"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                  />
                )}
                {mode === 'revenue' && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5 : 3}
                    fill={isSelected ? '#1D4ED8' : '#FFFFFF'}
                    stroke="#1D4ED8"
                    strokeWidth={2}
                  />
                )}
                <text
                  x={pt.x}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[11px] font-mono ${
                    isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                  }`}
                >
                  {pt.item.label}
                </text>
                <rect
                  x={pt.x - hitW / 2}
                  y={padTop}
                  width={hitW}
                  height={plotH + padBottom}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
