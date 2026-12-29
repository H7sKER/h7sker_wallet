import { useMemo, useState } from 'react';
import type { TransactionDoc } from '../types/wallet';
import { buildBalanceSeries, formatHHX } from '../utils/walletLogic';
import { playTap } from '../utils/sound';

interface BalanceChartProps {
  transactions: TransactionDoc[];
  currentUid: string;
  currentBalanceUnits: number;
}

export function BalanceChart({
  transactions,
  currentUid,
  currentBalanceUnits,
}: BalanceChartProps) {
  const [windowDays, setWindowDays] = useState<7 | 30 | 365>(30);

  const series = useMemo(
    () => buildBalanceSeries(transactions, currentUid, currentBalanceUnits, windowDays),
    [transactions, currentUid, currentBalanceUnits, windowDays]
  );

  const width = 560;
  const height = 128;
  const padX = 12;
  const padY = 14;

  const maxVal = Math.max(100, ...series.map((p) => p.balanceUnits));
  const minVal = Math.min(0, ...series.map((p) => p.balanceUnits));
  const span = Math.max(1, maxVal - minVal);

  const coords = series.map((pt, i) => {
    const x =
      series.length === 1
        ? width / 2
        : padX + (i / (series.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (pt.balanceUnits - minVal) / span) * (height - padY * 2);
    return { x, y, pt };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  const netDelta =
    series.length >= 2
      ? series[series.length - 1].balanceUnits - series[0].balanceUnits
      : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium text-neutral-500">
          Net Change{' '}
          <span
            className={`font-mono font-bold ml-1.5 tabular-nums ${
              netDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {netDelta >= 0 ? '+' : ''}Ħ {formatHHX(netDelta)}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-neutral-100 p-0.5 rounded-xl">
          {([
            [7, '7D'],
            [30, '30D'],
            [365, 'ALL'],
          ] as [7 | 30 | 365, string][]).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                playTap();
                setWindowDays(val);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                windowDays === val
                  ? 'bg-black text-white'
                  : 'text-neutral-500 hover:text-black'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-28 sm:h-32 overflow-visible"
          role="img"
          aria-label="HHX wallet balance chart"
        >
          <defs>
            <linearGradient id="hhxMonoFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#000000" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1={padX} y1={height - 1} x2={width - padX} y2={height - 1} stroke="#E5E5E5" strokeWidth="1" />
          <path d={areaPath} fill="url(#hhxMonoFill)" />
          <path
            d={linePath}
            fill="none"
            stroke="#000000"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {coords.length > 0 && (
            <circle
              cx={coords[coords.length - 1].x}
              cy={coords[coords.length - 1].y}
              r="4.2"
              fill="#000000"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          )}
        </svg>
        <div className="flex items-center justify-between text-[10px] font-medium text-neutral-400 mt-1">
          <span>{series[0]?.label}</span>
          <span>{series[series.length - 1]?.label}</span>
        </div>
      </div>
    </div>
  );
}
