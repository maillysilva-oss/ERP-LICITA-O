import { useMemo, useState } from 'react';
import { ArrowUpRight, TrendingUp } from 'lucide-react';
import { EmpenhoItem } from '../types';
import { formatBRL } from '../utils';

interface MonthlySalesChartProps {
  empenhos: EmpenhoItem[];
}

interface MonthBucket {
  key: string;
  shortLabel: string;
  fullLabel: string;
  sold: number;
  paid: number;
  count: number;
}

const MONTH_ABBR = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function formatCompactBRL(value: number): string {
  if (value <= 0) return 'R$ 0';
  if (value >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (value >= 1_000) {
    return `R$ ${(value / 1_000).toFixed(0)}k`;
  }
  return `R$ ${Math.round(value)}`;
}

export function MonthlySalesChart({ empenhos }: MonthlySalesChartProps) {
  const [monthsCount, setMonthsCount] = useState<6 | 12>(6);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const buckets = useMemo<MonthBucket[]>(() => {
    const now = new Date();
    const result: MonthBucket[] = [];
    const bucketMap = new Map<string, MonthBucket>();

    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;
      const bucket: MonthBucket = {
        key,
        shortLabel: `${MONTH_ABBR[m]}/${String(y).slice(2)}`,
        fullLabel: `${MONTH_ABBR[m]} de ${y}`,
        sold: 0,
        paid: 0,
        count: 0,
      };
      result.push(bucket);
      bucketMap.set(key, bucket);
    }

    const fallbackKey = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}`;

    empenhos.forEach((emp) => {
      const rawDate = emp.dataVenda || emp.prazo || '';
      const match = rawDate.match(/^(\d{4})-(\d{2})/);
      const key = match ? `${match[1]}-${match[2]}` : fallbackKey;
      const target = bucketMap.get(key);
      if (target) {
        const val = Number(emp.valor || 0);
        target.sold += val;
        if (emp.status === 'Pago') {
          target.paid += val;
        }
        target.count += 1;
      }
    });

    return result;
  }, [empenhos, monthsCount]);

  const totalPeriodSold = buckets.reduce((acc, b) => acc + b.sold, 0);
  const currentMonth = buckets[buckets.length - 1];
  const prevMonth = buckets.length > 1 ? buckets[buckets.length - 2] : null;
  const maxVal = Math.max(...buckets.map((b) => b.sold), 10000);

  const growthPct =
    prevMonth && prevMonth.sold > 0
      ? Math.round(((currentMonth.sold - prevMonth.sold) / prevMonth.sold) * 100)
      : null;

  const activeBucket =
    hoveredIdx !== null ? buckets[hoveredIdx] : currentMonth;

  // SVG layout coordinates
  const svgW = 560;
  const svgH = 220;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const colStep = plotW / buckets.length;
  const barWidth = Math.min(34, Math.max(14, colStep * 0.52));

  const trendPoints = buckets
    .map((b, i) => {
      const x = padL + i * colStep + colStep / 2;
      const y = padT + plotH - (b.sold / maxVal) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPoints =
    buckets.length > 0
      ? `${(padL + colStep / 2).toFixed(1)},${padT + plotH} ${trendPoints} ${(
          padL +
          (buckets.length - 1) * colStep +
          colStep / 2
        ).toFixed(1)},${padT + plotH}`
      : '';

  return (
    <div className="bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <TrendingUp className="w-4 h-4 text-orange-400 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-zinc-50">
              Avanço Mensal de Vendas
            </h2>
            <p className="text-xs text-zinc-400">
              Valor vendido por mês em Empenhos & Dispensas
            </p>
          </div>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
          <button
            type="button"
            onClick={() => setMonthsCount(6)}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              monthsCount === 6
                ? 'bg-orange-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            6 meses
          </button>
          <button
            type="button"
            onClick={() => setMonthsCount(12)}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              monthsCount === 12
                ? 'bg-orange-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            12 meses
          </button>
        </div>
      </div>

      {/* Metrics Summary Strip */}
      <div className="px-6 pt-4 pb-2 grid grid-cols-2 sm:grid-cols-3 gap-4 border-b border-zinc-800/40">
        <div>
          <p className="text-[11px] font-medium text-zinc-400">
            Total Vendido ({monthsCount}m)
          </p>
          <p className="text-lg font-bold text-zinc-50 font-mono-num mt-0.5">
            {formatBRL(totalPeriodSold)}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-zinc-400">
            {hoveredIdx !== null ? activeBucket.fullLabel : 'Mês Atual'}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-lg font-bold text-orange-400 font-mono-num">
              {formatBRL(activeBucket.sold)}
            </p>
            {hoveredIdx === null && growthPct !== null && (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-mono-num font-bold ${
                  growthPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                <ArrowUpRight
                  className={`w-3 h-3 ${growthPct < 0 ? 'rotate-90' : ''}`}
                />
                {growthPct >= 0 ? `+${growthPct}%` : `${growthPct}%`}
              </span>
            )}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <p className="text-[11px] font-medium text-zinc-400">
            Pago no Mês Selecionado
          </p>
          <p className="text-sm font-semibold text-emerald-400 font-mono-num mt-1">
            {formatBRL(activeBucket.paid)}{' '}
            <span className="text-zinc-500 font-sans font-normal">
              ({activeBucket.count}{' '}
              {activeBucket.count === 1 ? 'pedido' : 'pedidos'})
            </span>
          </p>
        </div>
      </div>

      {/* Interactive SVG Bar & Trend Chart */}
      <div className="p-4 sm:px-6 sm:pb-5 flex-1 flex flex-col justify-center">
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label="Gráfico de avanço mensal de vendas"
          >
            <defs>
              <linearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f97316" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines + Y-Axis Labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + plotH - ratio * plotH;
              const val = maxVal * ratio;
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke="var(--chart-grid)"
                    strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="var(--chart-axis)"
                    fontSize="10"
                    className="font-mono-num"
                  >
                    {formatCompactBRL(val)}
                  </text>
                </g>
              );
            })}

            {/* Trend Area */}
            {totalPeriodSold > 0 && areaPoints && (
              <polygon points={areaPoints} fill="url(#salesAreaGrad)" />
            )}

            {/* Bars */}
            {buckets.map((bucket, idx) => {
              const cx = padL + idx * colStep + colStep / 2;
              const x = cx - barWidth / 2;
              const barH = Math.max(0, (bucket.sold / maxVal) * plotH);
              const barY = padT + plotH - barH;
              const paidH = Math.max(0, (bucket.paid / maxVal) * plotH);
              const paidY = padT + plotH - paidH;
              const isHovered = hoveredIdx === idx;

              return (
                <g
                  key={bucket.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  {/* Hover column highlight */}
                  <rect
                    x={padL + idx * colStep}
                    y={padT}
                    width={colStep}
                    height={plotH}
                    fill={isHovered ? 'var(--chart-hover-col)' : 'transparent'}
                    rx={4}
                  />

                  {/* Sold Bar */}
                  {barH > 0 ? (
                    <rect
                      x={x}
                      y={barY}
                      width={barWidth}
                      height={barH}
                      rx={4}
                      fill={isHovered ? '#fb923c' : '#f97316'}
                      fillOpacity={0.85}
                    />
                  ) : (
                    <rect
                      x={x}
                      y={padT + plotH - 2}
                      width={barWidth}
                      height={2}
                      rx={1}
                      fill="var(--chart-grid)"
                    />
                  )}

                  {/* Paid Portion Overlay */}
                  {paidH > 0 && (
                    <rect
                      x={x}
                      y={paidY}
                      width={barWidth}
                      height={paidH}
                      rx={4}
                      fill="#10b981"
                      fillOpacity={0.9}
                    />
                  )}

                  {/* Month X Label */}
                  <text
                    x={cx}
                    y={svgH - 10}
                    textAnchor="middle"
                    fill={
                      isHovered
                        ? 'var(--chart-label-active)'
                        : 'var(--chart-label)'
                    }
                    fontSize={monthsCount === 12 ? '9.5' : '10.5'}
                    fontWeight={isHovered ? '700' : '500'}
                    className="font-mono-num"
                  >
                    {bucket.shortLabel}
                  </text>
                </g>
              );
            })}

            {/* Trend Line & Dots */}
            {totalPeriodSold > 0 && (
              <>
                <polyline
                  fill="none"
                  stroke="var(--chart-trend-line)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={trendPoints}
                />
                {buckets.map((bucket, idx) => {
                  const cx = padL + idx * colStep + colStep / 2;
                  const cy = padT + plotH - (bucket.sold / maxVal) * plotH;
                  const isHovered = hoveredIdx === idx;
                  return (
                    <circle
                      key={`pt-${bucket.key}`}
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 4.5 : 3}
                      fill={isHovered ? 'var(--chart-dot-active)' : '#f97316'}
                      stroke="var(--chart-dot-stroke)"
                      strokeWidth="1.5"
                      className="pointer-events-none"
                    />
                  );
                })}
              </>
            )}
          </svg>
        </div>

        {/* Legend Footer */}
        <div className="mt-2 pt-3 border-t border-zinc-800/70 flex flex-wrap items-center justify-between gap-3 text-[11px] text-zinc-400">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-orange-500 inline-block" />
              Vendido (Empenhado)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
              Pago / Liquidado
            </span>
          </div>
          {totalPeriodSold === 0 && (
            <span className="text-zinc-500">
              Cadastre empenhos ou carregue os dados de exemplo para visualizar a evolução.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
