import React, { useMemo, useState } from 'react';
import {
  CurrencyCode,
  formatCompactCurrency,
  formatCurrency,
  formatMonthLabel,
  formatShortMonthLabel,
  MonthlySummary,
  shiftMonthKey,
  TransactionRecord,
} from '../types/finance';

interface MonthlyChartsProps {
  selectedMonth: string;
  transactions: TransactionRecord[];
  summary: MonthlySummary;
  currency: CurrencyCode;
  monthlyBudgetTarget?: number;
  compactView?: boolean;
}

const DONUT_PALETTE = [
  '#0f766e', // teal-700
  '#0284c7', // sky-600
  '#f59e0b', // amber-500
  '#e11d48', // rose-600
  '#10b981', // emerald-500
  '#6366f1', // indigo-500
  '#64748b', // slate-500
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
) {
  const p1 = polarToCartesian(cx, cy, outerR, endAngle);
  const p2 = polarToCartesian(cx, cy, outerR, startAngle);
  const p3 = polarToCartesian(cx, cy, innerR, startAngle);
  const p4 = polarToCartesian(cx, cy, innerR, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 0 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 1 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

export const MonthlyCharts: React.FC<MonthlyChartsProps> = ({
  selectedMonth,
  transactions,
  summary,
  currency,
  monthlyBudgetTarget = 0,
  compactView = false,
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const [rangeMonths, setRangeMonths] = useState<6 | 12>(12);
  const [showNetLine, setShowNetLine] = useState(true);

  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const [dailyMode, setDailyMode] = useState<'daily' | 'cumulative'>('daily');
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  // 1. 12-Month / 6-Month Cashflow Trend
  const trendData = useMemo(() => {
    const months: string[] = [];
    for (let i = -(rangeMonths - 1); i <= 0; i++) {
      months.push(shiftMonthKey(selectedMonth, i));
    }

    return months.map((m) => {
      let income = 0;
      let expense = 0;
      for (const t of transactions) {
        if (t.monthKey === m) {
          if (t.type === 'income') income += t.amount;
          else expense += t.amount;
        }
      }
      const savingsRate =
        income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : 0;
      return {
        monthKey: m,
        label: formatShortMonthLabel(m),
        fullLabel: formatMonthLabel(m),
        income,
        expense,
        net: income - expense,
        savingsRate,
      };
    });
  }, [selectedMonth, transactions, rangeMonths]);

  const periodTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const d of trendData) {
      income += d.income;
      expense += d.expense;
    }
    return {
      income,
      expense,
      net: income - expense,
    };
  }, [trendData]);

  // 2. Donut Chart Slices (top 6 categories + "Lainnya" aggregate if > 6)
  const donutSlices = useMemo(() => {
    const items = summary.byCategory.filter((c) => c.total > 0);
    if (items.length === 0) return [];

    const topItems = items.slice(0, 6);
    const restTotal = items.slice(6).reduce((s, c) => s + c.total, 0);
    const grouped =
      restTotal > 0
        ? [
            ...topItems,
            {
              category: 'Kategori Lainnya',
              total: restTotal,
              percentage:
                summary.totalExpense > 0
                  ? Math.round((restTotal / summary.totalExpense) * 1000) / 10
                  : 0,
              budgetLimit: null,
            },
          ]
        : topItems;

    const total = grouped.reduce((s, i) => s + i.total, 0) || 1;
    let currentAngle = 0;
    return grouped.map((item, idx) => {
      const sweep = (item.total / total) * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sweep;
      currentAngle = endAngle;
      return {
        ...item,
        color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
        startAngle,
        endAngle,
        sweep,
      };
    });
  }, [summary]);

  // 3. Daily & Cumulative Analytics for selectedMonth
  const dailyAnalytics = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const year = Number(yStr) || new Date().getFullYear();
    const monthIdx = (Number(mStr) || 1) - 1;
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

    const buckets = Array.from({ length: daysInMonth }, (_, i) => ({
      day: i + 1,
      income: 0,
      expense: 0,
      cumIncome: 0,
      cumExpense: 0,
      txCount: 0,
    }));

    for (const t of transactions) {
      if (t.monthKey !== selectedMonth) continue;
      const dayNum = Number(t.date.slice(8, 10));
      if (dayNum >= 1 && dayNum <= daysInMonth) {
        const b = buckets[dayNum - 1];
        b.txCount += 1;
        if (t.type === 'income') b.income += t.amount;
        else b.expense += t.amount;
      }
    }

    let runInc = 0;
    let runExp = 0;
    let peakDay = 1;
    let peakExpense = 0;
    let activeDays = 0;
    let expenseDays = 0;

    for (const b of buckets) {
      runInc += b.income;
      runExp += b.expense;
      b.cumIncome = runInc;
      b.cumExpense = runExp;
      if (b.txCount > 0) activeDays++;
      if (b.expense > 0) expenseDays++;
      if (b.expense > peakExpense) {
        peakExpense = b.expense;
        peakDay = b.day;
      }
    }

    const avgDailyExpense = daysInMonth > 0 ? runExp / daysInMonth : 0;
    const avgActiveDayExpense = expenseDays > 0 ? runExp / expenseDays : 0;

    return {
      daysInMonth,
      buckets,
      peakDay,
      peakExpense,
      activeDays,
      avgDailyExpense,
      avgActiveDayExpense,
      hasData: runInc > 0 || runExp > 0,
    };
  }, [selectedMonth, transactions]);

  // 4. Funding Source Breakdown for selectedMonth
  const sourceBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; income: number; expense: number; count: number }>();
    for (const t of transactions) {
      if (t.monthKey !== selectedMonth) continue;
      const key = t.paymentMethod || 'Lainnya';
      const entry = map.get(key) || { name: key, income: 0, expense: 0, count: 0 };
      if (t.type === 'income') entry.income += t.amount;
      else entry.expense += t.amount;
      entry.count += 1;
      map.set(key, entry);
    }
    const list = Array.from(map.values()).sort(
      (a, b) => b.expense + b.income - (a.expense + a.income)
    );
    const maxVolume = Math.max(1, ...list.map((s) => Math.max(s.expense, s.income)));
    return { list: list.slice(0, 5), totalCount: list.length, maxVolume };
  }, [selectedMonth, transactions]);

  // Chart 1 geometry
  const maxBarVal = Math.max(1, ...trendData.map((d) => Math.max(d.income, d.expense)));
  const minNet = Math.min(0, ...trendData.map((d) => d.net));
  const maxTrendVal = Math.max(maxBarVal, ...trendData.map((d) => d.net));
  const trendSpan = Math.max(1, maxTrendVal - minNet);

  const chartHeight = 220;
  const chartWidth = rangeMonths === 12 ? 720 : 540;
  const padLeft = 68;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 36;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const groupW = plotW / trendData.length;

  const valToY = (v: number) => {
    if (!showNetLine || minNet >= 0) {
      return padTop + plotH * (1 - Math.max(0, v) / maxBarVal);
    }
    return padTop + plotH * (1 - (v - minNet) / trendSpan);
  };
  const zeroY = valToY(0);

  const netLinePoints = trendData
    .map((d, idx) => {
      const x = padLeft + groupW * idx + groupW / 2;
      const y = valToY(d.net);
      return `${x},${y}`;
    })
    .join(' ');

  const activeHover = hoveredMonth
    ? trendData.find((d) => d.monthKey === hoveredMonth)
    : null;

  const activeDonutSlice = hoveredCategory
    ? donutSlices.find((s) => s.category === hoveredCategory) || null
    : null;

  // Chart 3 geometry (Daily / Cumulative)
  const dWidth = 700;
  const dHeight = 205;
  const dPadL = 64;
  const dPadR = 16;
  const dPadT = 16;
  const dPadB = 30;
  const dPlotW = dWidth - dPadL - dPadR;
  const dPlotH = dHeight - dPadT - dPadB;
  const dayStepW = dPlotW / dailyAnalytics.daysInMonth;

  const dailyMax = Math.max(
    1,
    ...(dailyMode === 'daily'
      ? dailyAnalytics.buckets.map((b) => b.expense)
      : dailyAnalytics.buckets.map((b) => Math.max(b.cumIncome, b.cumExpense)))
  );

  const cumIncomePath = dailyAnalytics.buckets
    .map((b, idx) => {
      const x = dPadL + dayStepW * idx + dayStepW / 2;
      const y = dPadT + dPlotH * (1 - b.cumIncome / dailyMax);
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  const cumExpensePath = dailyAnalytics.buckets
    .map((b, idx) => {
      const x = dPadL + dayStepW * idx + dayStepW / 2;
      const y = dPadT + dPlotH * (1 - b.cumExpense / dailyMax);
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  const cumExpenseArea =
    dailyAnalytics.buckets.length > 0
      ? `${cumExpensePath} L ${
          dPadL + dayStepW * (dailyAnalytics.buckets.length - 1) + dayStepW / 2
        } ${dPadT + dPlotH} L ${dPadL + dayStepW / 2} ${dPadT + dPlotH} Z`
      : '';

  const cumIncomeArea =
    dailyAnalytics.buckets.length > 0
      ? `${cumIncomePath} L ${
          dPadL + dayStepW * (dailyAnalytics.buckets.length - 1) + dayStepW / 2
        } ${dPadT + dPlotH} L ${dPadL + dayStepW / 2} ${dPadT + dPlotH} Z`
      : '';

  const activeDayBucket =
    hoveredDay !== null ? dailyAnalytics.buckets[hoveredDay - 1] || null : null;

  const expenseToIncomePct =
    summary.totalIncome > 0
      ? Math.round((summary.totalExpense / summary.totalIncome) * 1000) / 10
      : null;

  const budgetTargetPct =
    monthlyBudgetTarget > 0
      ? Math.round((summary.totalExpense / monthlyBudgetTarget) * 1000) / 10
      : null;

  return (
    <div className="space-y-6">
      {/* Row 1: 12-Month Cashflow Comparison + Donut Category Composition */}
      <div className={compactView ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-6'}>
        {/* Chart 1: 12-Month / 6-Month Cashflow & Net Trend */}
        <div className={`${compactView ? '' : 'lg:col-span-7 '}bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between`}>
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Arus Kas {rangeMonths === 12 ? '1 Tahun Terakhir' : '6 Bulan Terakhir'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Perbandingan pemasukan, pengeluaran, dan garis tren saldo bersih bulanan
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNetLine((v) => !v)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    showNetLine
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Garis Bersih
                </button>
                <div
                  className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg"
                  role="group"
                  aria-label="Rentang grafik perbandingan"
                >
                  <button
                    type="button"
                    onClick={() => setRangeMonths(6)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      rangeMonths === 6
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    6 Bln
                  </button>
                  <button
                    type="button"
                    onClick={() => setRangeMonths(12)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      rangeMonths === 12
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    1 Tahun
                  </button>
                </div>
              </div>
            </div>

            {/* Hover Summary + Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 min-h-[28px] mb-2 text-xs text-slate-600">
              {activeHover ? (
                <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                  <span className="font-sans font-semibold text-slate-900">
                    {activeHover.fullLabel}:
                  </span>
                  <span className="text-green-700">
                    +{formatCurrency(activeHover.income, currency)}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-red-700">
                    -{formatCurrency(activeHover.expense, currency)}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span
                    className={
                      activeHover.net >= 0
                        ? 'text-slate-900 font-semibold'
                        : 'text-red-700 font-semibold'
                    }
                  >
                    Bersih {formatCurrency(activeHover.net, currency)}
                  </span>
                </div>
              ) : (
                <span className="text-slate-400">
                  Arahkan kursor ke batang grafik untuk rincian per bulan
                </span>
              )}

              <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                  Masuk
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-400 inline-block" />
                  Keluar
                </span>
                {showNetLine && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-amber-600 inline-block" />
                    Bersih
                  </span>
                )}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className={`w-full h-auto ${rangeMonths === 12 ? 'min-w-[540px]' : 'min-w-[420px]'}`}
                role="img"
                aria-label={`Grafik perbandingan arus kas ${rangeMonths} bulan`}
              >
                {[0, 0.5, 1].map((tick) => {
                  const val =
                    showNetLine && minNet < 0
                      ? minNet + trendSpan * tick
                      : maxBarVal * tick;
                  const y = valToY(val);
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={chartWidth - padRight}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeDasharray={tick === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono tabular-nums"
                      >
                        {Math.abs(val) < 1 ? '0' : formatCompactCurrency(val, currency)}
                      </text>
                    </g>
                  );
                })}

                {showNetLine && minNet < 0 && (
                  <line
                    x1={padLeft}
                    y1={zeroY}
                    x2={chartWidth - padRight}
                    y2={zeroY}
                    stroke="#cbd5e1"
                    strokeWidth={1}
                  />
                )}

                {trendData.map((d, idx) => {
                  const xCenter = padLeft + groupW * idx + groupW / 2;
                  const barW = Math.min(rangeMonths === 12 ? 13 : 19, groupW * 0.3);
                  const gap = rangeMonths === 12 ? 1.5 : 2;
                  const incY = valToY(d.income);
                  const expY = valToY(d.expense);
                  const incH = Math.max(zeroY - incY, d.income > 0 ? 2 : 0);
                  const expH = Math.max(zeroY - expY, d.expense > 0 ? 2 : 0);
                  const isSelected = d.monthKey === selectedMonth;
                  const isHovered = d.monthKey === hoveredMonth;
                  const shortLabel =
                    rangeMonths === 12 ? d.label.split(' ')[0] : d.label;

                  return (
                    <g
                      key={d.monthKey}
                      onMouseEnter={() => setHoveredMonth(d.monthKey)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={padLeft + groupW * idx + 1.5}
                        y={padTop}
                        width={groupW - 3}
                        height={plotH + 28}
                        fill={isHovered || isSelected ? '#f8fafc' : 'transparent'}
                        rx={6}
                      />
                      <rect
                        x={xCenter - barW - gap}
                        y={zeroY - incH}
                        width={barW}
                        height={incH}
                        fill={isSelected ? '#0f766e' : '#14b8a6'}
                        rx={2.5}
                      />
                      <rect
                        x={xCenter + gap}
                        y={zeroY - expH}
                        width={barW}
                        height={expH}
                        fill={isSelected ? '#e11d48' : '#fb7185'}
                        rx={2.5}
                      />
                      <text
                        x={xCenter}
                        y={padTop + plotH + 17}
                        textAnchor="middle"
                        className={`text-[10.5px] ${
                          isSelected
                            ? 'fill-slate-900 font-semibold'
                            : 'fill-slate-500 font-normal'
                        }`}
                      >
                        {shortLabel}
                      </text>
                      {rangeMonths === 12 &&
                        (idx === 0 || d.monthKey.endsWith('-01') || isSelected) && (
                          <text
                            x={xCenter}
                            y={padTop + plotH + 28}
                            textAnchor="middle"
                            className="fill-slate-400 text-[9px] font-mono tabular-nums"
                          >
                            {d.monthKey.slice(2, 4)}
                          </text>
                        )}
                    </g>
                  );
                })}

                {showNetLine && trendData.length > 1 && (
                  <g className="pointer-events-none">
                    <polyline
                      fill="none"
                      stroke="#d97706"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={netLinePoints}
                    />
                    {trendData.map((d, idx) => {
                      const cx = padLeft + groupW * idx + groupW / 2;
                      const cy = valToY(d.net);
                      const active = d.monthKey === hoveredMonth || d.monthKey === selectedMonth;
                      return (
                        <circle
                          key={d.monthKey}
                          cx={cx}
                          cy={cy}
                          r={active ? 4 : 2.5}
                          fill={d.net >= 0 ? '#d97706' : '#dc2626'}
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                      );
                    })}
                  </g>
                )}
              </svg>
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
            <div>
              <p className="text-slate-500">Masuk ({rangeMonths} Bln)</p>
              <p className="font-mono font-semibold text-green-700 tabular-nums mt-0.5 truncate">
                +{formatCurrency(periodTotals.income, currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Keluar ({rangeMonths} Bln)</p>
              <p className="font-mono font-semibold text-red-700 tabular-nums mt-0.5 truncate">
                -{formatCurrency(periodTotals.expense, currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Akumulasi Bersih</p>
              <p
                className={`font-mono font-semibold tabular-nums mt-0.5 truncate ${
                  periodTotals.net >= 0 ? 'text-slate-900' : 'text-red-700'
                }`}
              >
                {formatCurrency(periodTotals.net, currency)}
              </p>
            </div>
          </div>
        </div>

        {/* Chart 2: Interactive Category Donut Chart */}
        <div className={`${compactView ? '' : 'lg:col-span-5 '}bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between`}>
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Komposisi Pengeluaran Kategori
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Proporsi belanja {formatMonthLabel(selectedMonth)}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {summary.byCategory.length} kategori
              </span>
            </div>

            {donutSlices.length === 0 ? (
              <div className="py-14 text-center">
                <p className="text-sm text-slate-500 max-w-xs mx-auto">
                  Belum ada pengeluaran pada bulan ini. Catat pengeluaran untuk melihat grafik proporsi kategori.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Donut Graphic */}
                <div className="flex items-center justify-center">
                  <div className="relative w-48 h-48">
                    <svg viewBox="0 0 200 200" className="w-full h-full" role="img" aria-label="Diagram donat pengeluaran per kategori">
                      {donutSlices.map((slice) => {
                        const isHovered = hoveredCategory === slice.category;
                        const outerR = isHovered ? 88 : 84;
                        const innerR = 54;

                        if (slice.sweep >= 359.8) {
                          return (
                            <circle
                              key={slice.category}
                              cx={100}
                              cy={100}
                              r={(outerR + innerR) / 2}
                              fill="none"
                              stroke={slice.color}
                              strokeWidth={outerR - innerR}
                              onMouseEnter={() => setHoveredCategory(slice.category)}
                              onMouseLeave={() => setHoveredCategory(null)}
                              className="cursor-pointer transition-all duration-150"
                            />
                          );
                        }

                        return (
                          <path
                            key={slice.category}
                            d={describeDonutArc(
                              100,
                              100,
                              outerR,
                              innerR,
                              slice.startAngle,
                              slice.endAngle
                            )}
                            fill={slice.color}
                            stroke="#ffffff"
                            strokeWidth={2}
                            opacity={hoveredCategory && !isHovered ? 0.45 : 1}
                            onMouseEnter={() => setHoveredCategory(slice.category)}
                            onMouseLeave={() => setHoveredCategory(null)}
                            className="cursor-pointer transition-opacity duration-150"
                          />
                        );
                      })}
                    </svg>

                    {/* Center Donut Readout */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
                      {activeDonutSlice ? (
                        <>
                          <span className="text-[11px] font-medium text-slate-500 truncate max-w-[100px]">
                            {activeDonutSlice.category}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900 tabular-nums mt-0.5">
                            {formatCompactCurrency(activeDonutSlice.total, currency)}
                          </span>
                          <span className="font-mono text-[11px] text-teal-700 font-semibold tabular-nums">
                            {activeDonutSlice.percentage}%
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[11px] text-slate-500">Total Keluar</span>
                          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                            {formatCompactCurrency(summary.totalExpense, currency)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Category Legend Breakdown */}
                <div className="space-y-2.5">
                  {donutSlices.map((slice) => {
                    const overBudget =
                      slice.budgetLimit !== null &&
                      slice.budgetLimit > 0 &&
                      slice.total > slice.budgetLimit;
                    const isHovered = hoveredCategory === slice.category;

                    return (
                      <div
                        key={slice.category}
                        onMouseEnter={() => setHoveredCategory(slice.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        className={`flex items-center justify-between gap-3 px-2 py-1 rounded-md transition-colors cursor-pointer text-xs ${
                          isHovered ? 'bg-slate-50' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: slice.color }}
                          />
                          <span className="font-medium text-slate-800 truncate">
                            {slice.category}
                          </span>
                          {overBudget && (
                            <span className="text-[11px] text-red-700 font-medium shrink-0">
                              (Over)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(slice.total, currency)}
                          </span>
                          <span className="text-slate-500 w-11 text-right">
                            {slice.percentage}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Daily & Cumulative Cashflow Chart + Funding Source & Ratio Analytics */}
      <div className={compactView ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-6'}>
        {/* Chart 3: Daily Spend & Cumulative Cashflow Curves */}
        <div className={`${compactView ? '' : 'lg:col-span-7 '}bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between`}>
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {dailyMode === 'daily'
                    ? 'Ritme Pengeluaran Harian'
                    : 'Akumulasi Arus Kas Bulan Ini'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {dailyMode === 'daily'
                    ? `Pola belanja harian selama ${formatMonthLabel(selectedMonth)} dengan garis rata-rata`
                    : `Pertumbuhan kumulatif pemasukan vs pengeluaran dari tanggal 1 s/d ${dailyAnalytics.daysInMonth}`}
                </p>
              </div>
              <div
                className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg"
                role="group"
                aria-label="Mode analitik harian"
              >
                <button
                  type="button"
                  onClick={() => setDailyMode('daily')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    dailyMode === 'daily'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Harian
                </button>
                <button
                  type="button"
                  onClick={() => setDailyMode('cumulative')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    dailyMode === 'cumulative'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Kumulatif
                </button>
              </div>
            </div>

            {!dailyAnalytics.hasData ? (
              <div className="py-16 text-center">
                <p className="text-sm text-slate-500">
                  Belum ada aktivitas transaksi pada {formatMonthLabel(selectedMonth)}.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 min-h-[26px] mb-2 text-xs text-slate-600">
                  {activeDayBucket ? (
                    <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                      <span className="font-sans font-semibold text-slate-900">
                        Tgl {activeDayBucket.day} {formatShortMonthLabel(selectedMonth)}:
                      </span>
                      {dailyMode === 'daily' ? (
                        <>
                          <span className="text-red-700">
                            Keluar {formatCurrency(activeDayBucket.expense, currency)}
                          </span>
                          {activeDayBucket.income > 0 && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="text-green-700">
                                Masuk {formatCurrency(activeDayBucket.income, currency)}
                              </span>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="text-teal-700">
                            Kum. Masuk {formatCurrency(activeDayBucket.cumIncome, currency)}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-red-700">
                            Kum. Keluar {formatCurrency(activeDayBucket.cumExpense, currency)}
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <span className="text-slate-400">
                      Arahkan kursor ke tanggal untuk melihat detail harian
                    </span>
                  )}

                  {dailyMode === 'cumulative' ? (
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-teal-700 inline-block" />
                        Akum. Masuk
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-red-600 inline-block" />
                        Akum. Keluar
                      </span>
                    </div>
                  ) : (
                    <span className="text-slate-500 font-mono tabular-nums">
                      Rata-rata/hari: {formatCompactCurrency(dailyAnalytics.avgDailyExpense, currency)}
                    </span>
                  )}
                </div>

                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${dWidth} ${dHeight}`}
                    className="w-full h-auto min-w-[500px]"
                    role="img"
                    aria-label="Grafik analitik transaksi harian bulan terpilih"
                  >
                    {[0, 0.5, 1].map((tick) => {
                      const y = dPadT + dPlotH * (1 - tick);
                      const val = dailyMax * tick;
                      return (
                        <g key={tick}>
                          <line
                            x1={dPadL}
                            y1={y}
                            x2={dWidth - dPadR}
                            y2={y}
                            stroke="#e2e8f0"
                            strokeDasharray={tick === 0 ? undefined : '3 3'}
                          />
                          <text
                            x={dPadL - 8}
                            y={y + 4}
                            textAnchor="end"
                            className="fill-slate-400 text-[10px] font-mono tabular-nums"
                          >
                            {tick === 0 ? '0' : formatCompactCurrency(val, currency)}
                          </text>
                        </g>
                      );
                    })}

                    {dailyMode === 'daily' ? (
                      <>
                        {/* Daily Average Reference Line */}
                        {dailyAnalytics.avgDailyExpense > 0 && (
                          <line
                            x1={dPadL}
                            y1={
                              dPadT +
                              dPlotH * (1 - dailyAnalytics.avgDailyExpense / dailyMax)
                            }
                            x2={dWidth - dPadR}
                            y2={
                              dPadT +
                              dPlotH * (1 - dailyAnalytics.avgDailyExpense / dailyMax)
                            }
                            stroke="#d97706"
                            strokeDasharray="4 4"
                            strokeWidth={1.25}
                          />
                        )}

                        {dailyAnalytics.buckets.map((b, idx) => {
                          const xCenter = dPadL + dayStepW * idx + dayStepW / 2;
                          const barW = Math.max(4, Math.min(13, dayStepW * 0.62));
                          const h = (b.expense / dailyMax) * dPlotH;
                          const isHovered = hoveredDay === b.day;
                          const isPeak = b.day === dailyAnalytics.peakDay && b.expense > 0;
                          const showLabel =
                            b.day === 1 ||
                            b.day === dailyAnalytics.daysInMonth ||
                            b.day % 5 === 0;

                          return (
                            <g
                              key={b.day}
                              onMouseEnter={() => setHoveredDay(b.day)}
                              onMouseLeave={() => setHoveredDay(null)}
                              className="cursor-pointer"
                            >
                              <rect
                                x={dPadL + dayStepW * idx}
                                y={dPadT}
                                width={dayStepW}
                                height={dPlotH + 22}
                                fill={isHovered ? '#f8fafc' : 'transparent'}
                              />
                              <rect
                                x={xCenter - barW / 2}
                                y={dPadT + dPlotH - Math.max(h, b.expense > 0 ? 2 : 0)}
                                width={barW}
                                height={Math.max(h, b.expense > 0 ? 2 : 0)}
                                fill={
                                  isHovered
                                    ? '#0f766e'
                                    : isPeak
                                      ? '#dc2626'
                                      : '#475569'
                                }
                                rx={2}
                              />
                              {showLabel && (
                                <text
                                  x={xCenter}
                                  y={dPadT + dPlotH + 17}
                                  textAnchor="middle"
                                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                                >
                                  {b.day}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </>
                    ) : (
                      <>
                        {cumIncomeArea && (
                          <path d={cumIncomeArea} fill="#0f766e" opacity={0.1} />
                        )}
                        {cumExpenseArea && (
                          <path d={cumExpenseArea} fill="#dc2626" opacity={0.08} />
                        )}
                        {cumIncomePath && (
                          <path
                            d={cumIncomePath}
                            fill="none"
                            stroke="#0f766e"
                            strokeWidth={2.25}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                        {cumExpensePath && (
                          <path
                            d={cumExpensePath}
                            fill="none"
                            stroke="#dc2626"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}

                        {dailyAnalytics.buckets.map((b, idx) => {
                          const xCenter = dPadL + dayStepW * idx + dayStepW / 2;
                          const incY = dPadT + dPlotH * (1 - b.cumIncome / dailyMax);
                          const expY = dPadT + dPlotH * (1 - b.cumExpense / dailyMax);
                          const isHovered = hoveredDay === b.day;
                          const showLabel =
                            b.day === 1 ||
                            b.day === dailyAnalytics.daysInMonth ||
                            b.day % 5 === 0;

                          return (
                            <g
                              key={b.day}
                              onMouseEnter={() => setHoveredDay(b.day)}
                              onMouseLeave={() => setHoveredDay(null)}
                              className="cursor-pointer"
                            >
                              <rect
                                x={dPadL + dayStepW * idx}
                                y={dPadT}
                                width={dayStepW}
                                height={dPlotH + 22}
                                fill="transparent"
                              />
                              {isHovered && (
                                <>
                                  <line
                                    x1={xCenter}
                                    y1={dPadT}
                                    x2={xCenter}
                                    y2={dPadT + dPlotH}
                                    stroke="#cbd5e1"
                                    strokeDasharray="2 2"
                                  />
                                  <circle cx={xCenter} cy={incY} r={4} fill="#0f766e" stroke="#fff" strokeWidth={1.5} />
                                  <circle cx={xCenter} cy={expY} r={4} fill="#dc2626" stroke="#fff" strokeWidth={1.5} />
                                </>
                              )}
                              {showLabel && (
                                <text
                                  x={xCenter}
                                  y={dPadT + dPlotH + 17}
                                  textAnchor="middle"
                                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                                >
                                  {b.day}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </>
                    )}
                  </svg>
                </div>
              </>
            )}
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
            <div>
              <p className="text-slate-500">Pengeluaran Puncak</p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 truncate">
                {dailyAnalytics.peakExpense > 0
                  ? `Tgl ${dailyAnalytics.peakDay} · ${formatCompactCurrency(
                      dailyAnalytics.peakExpense,
                      currency
                    )}`
                  : '-'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Rata-rata / Hari Aktif</p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 truncate">
                {formatCurrency(dailyAnalytics.avgActiveDayExpense, currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Hari Aktif Transaksi</p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {dailyAnalytics.activeDays} / {dailyAnalytics.daysInMonth} hari
              </p>
            </div>
          </div>
        </div>

        {/* Chart 4: Funding Source Usage + Cashflow Health Gauges */}
        <div className={`${compactView ? '' : 'lg:col-span-5 '}bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between space-y-5`}>
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Aktivitas per Sumber Dana
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Perbandingan aliran dana per rekening, dompet, atau kartu
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {sourceBreakdown.totalCount} sumber
              </span>
            </div>

            {sourceBreakdown.list.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-500">
                  Belum ada catatan transaksi per sumber dana bulan ini.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {sourceBreakdown.list.map((src) => {
                  const expW = (src.expense / sourceBreakdown.maxVolume) * 100;
                  const incW = (src.income / sourceBreakdown.maxVolume) * 100;
                  return (
                    <div key={src.name} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800 truncate">
                          {src.name}
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums shrink-0">
                          {src.count} trx
                        </span>
                      </div>
                      <div className="space-y-1">
                        {src.income > 0 && (
                          <div className="flex items-center gap-2 text-[11px]">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-teal-700 rounded-full"
                                style={{ width: `${Math.max(incW, 3)}%` }}
                              />
                            </div>
                            <span className="font-mono text-green-700 tabular-nums w-24 text-right shrink-0">
                              +{formatCompactCurrency(src.income, currency)}
                            </span>
                          </div>
                        )}
                        {src.expense > 0 && (
                          <div className="flex items-center gap-2 text-[11px]">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-slate-600 rounded-full"
                                style={{ width: `${Math.max(expW, 3)}%` }}
                              />
                            </div>
                            <span className="font-mono text-red-700 tabular-nums w-24 text-right shrink-0">
                              -{formatCompactCurrency(src.expense, currency)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cashflow & Budget Health Gauges */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div>
              <div className="flex items-baseline justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">
                  Porsi Pengeluaran dari Pemasukan
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    expenseToIncomePct === null
                      ? 'text-slate-400'
                      : expenseToIncomePct > 100
                        ? 'text-red-700'
                        : expenseToIncomePct >= 80
                          ? 'text-amber-700'
                          : 'text-teal-700'
                  }`}
                >
                  {expenseToIncomePct !== null ? `${expenseToIncomePct}%` : '-'}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    expenseToIncomePct !== null && expenseToIncomePct > 100
                      ? 'bg-red-600'
                      : expenseToIncomePct !== null && expenseToIncomePct >= 80
                        ? 'bg-amber-600'
                        : 'bg-teal-700'
                  }`}
                  style={{
                    width: `${
                      expenseToIncomePct !== null
                        ? Math.min(100, Math.max(expenseToIncomePct, summary.totalExpense > 0 ? 3 : 0))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            {budgetTargetPct !== null && (
              <div>
                <div className="flex items-baseline justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700">
                    Pemakaian Target Belanja Bulanan
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      budgetTargetPct > 100
                        ? 'text-red-700'
                        : budgetTargetPct >= 85
                          ? 'text-amber-700'
                          : 'text-green-700'
                    }`}
                  >
                    {budgetTargetPct}% · {formatCompactCurrency(monthlyBudgetTarget, currency)}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      budgetTargetPct > 100
                        ? 'bg-red-600'
                        : budgetTargetPct >= 85
                          ? 'bg-amber-600'
                          : 'bg-emerald-600'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(budgetTargetPct, summary.totalExpense > 0 ? 3 : 0))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
