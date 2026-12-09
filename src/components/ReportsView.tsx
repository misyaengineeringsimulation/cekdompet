import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Mail, SlidersHorizontal } from 'lucide-react';
import {
  CategoryBudgetRecord,
  CurrencyCode,
  formatCurrency,
  formatMonthLabel,
  MonthlySummary,
  shiftMonthKey,
  TransactionRecord,
} from '../types/finance';
import { computeMonthlySummary } from '../lib/excelExport';

interface ReportsViewProps {
  selectedMonth: string;
  transactions: TransactionRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  summary: MonthlySummary;
  currency: CurrencyCode;
  monthlyBudgetTarget: number;
  onDownloadExcel: () => void;
  onOpenEmailModal: () => void;
  onOpenBudgetModal: () => void;
  onSelectMonth?: (monthKey: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  selectedMonth,
  transactions,
  categoryBudgets,
  summary,
  currency,
  monthlyBudgetTarget,
  onDownloadExcel,
  onOpenEmailModal,
  onOpenBudgetModal,
  onSelectMonth,
}) => {
  const [comparisonRange, setComparisonRange] = useState<12 | 6>(12);

  // Compute last 12 (or 6) months summary table ending at selectedMonth
  const comparisonMonths = useMemo(() => {
    const list: MonthlySummary[] = [];
    for (let i = 0; i < comparisonRange; i++) {
      const mk = shiftMonthKey(selectedMonth, -i);
      list.push(computeMonthlySummary(mk, transactions, categoryBudgets));
    }
    return list;
  }, [selectedMonth, transactions, categoryBudgets, comparisonRange]);

  const periodAgg = useMemo(() => {
    let income = 0;
    let expense = 0;
    let txCount = 0;
    let activeMonths = 0;
    for (const m of comparisonMonths) {
      income += m.totalIncome;
      expense += m.totalExpense;
      txCount += m.transactionCount;
      if (m.transactionCount > 0) activeMonths++;
    }
    const net = income - expense;
    const avgExpense = activeMonths > 0 ? expense / activeMonths : 0;
    const avgSavingsRate =
      income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : 0;
    return { income, expense, net, txCount, avgExpense, avgSavingsRate };
  }, [comparisonMonths]);

  const budgetUsagePct =
    monthlyBudgetTarget > 0
      ? Math.round((summary.totalExpense / monthlyBudgetTarget) * 1000) / 10
      : null;

  return (
    <div className="space-y-6">
      {/* Action Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Laporan Periode {formatMonthLabel(selectedMonth)}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Ekspor buku kas bulanan beserta ringkasan perbandingan 1 tahun ke Excel (.xlsx) atau kirim ke Gmail.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenBudgetModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Atur Anggaran
          </button>
          <button
            type="button"
            onClick={onDownloadExcel}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-teal-700" />
            Unduh Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={onOpenEmailModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Mail className="w-4 h-4" />
            Kirim ke Gmail
          </button>
        </div>
      </div>

      {/* Overall Monthly Budget Progress (if set) */}
      {monthlyBudgetTarget > 0 && budgetUsagePct !== null && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Realisasi Target Pengeluaran Bulanan
              </h3>
              <p className="text-xs text-slate-500">
                Terpakai {formatCurrency(summary.totalExpense, currency)} dari batas{' '}
                {formatCurrency(monthlyBudgetTarget, currency)}
              </p>
            </div>
            <span
              className={`font-mono text-sm font-semibold tabular-nums ${
                budgetUsagePct > 100
                  ? 'text-red-700'
                  : budgetUsagePct >= 85
                    ? 'text-amber-700'
                    : 'text-green-700'
              }`}
            >
              {budgetUsagePct}% ·{' '}
              {budgetUsagePct > 100
                ? 'Melebihi Target'
                : budgetUsagePct >= 85
                  ? 'Mendekati Batas'
                  : 'Aman'}
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                budgetUsagePct > 100
                  ? 'bg-red-600'
                  : budgetUsagePct >= 85
                    ? 'bg-amber-600'
                    : 'bg-teal-700'
              }`}
              style={{ width: `${Math.min(100, budgetUsagePct)}%` }}
            />
          </div>
        </div>
      )}

      {/* Category Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Rincian Pengeluaran &amp; Anggaran per Kategori
          </h3>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {summary.byCategory.length} kategori
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-6">Kategori</th>
                <th className="py-3 px-4 text-right">Realisasi</th>
                <th className="py-3 px-4 text-right">Porsi</th>
                <th className="py-3 px-4 text-right">Anggaran</th>
                <th className="py-3 px-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {summary.byCategory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-6 text-center text-slate-500">
                    Belum ada pengeluaran pada bulan {formatMonthLabel(selectedMonth)}.
                  </td>
                </tr>
              ) : (
                summary.byCategory.map((item) => {
                  const hasLimit = item.budgetLimit !== null && item.budgetLimit > 0;
                  const over = hasLimit && item.total > (item.budgetLimit || 0);
                  return (
                    <tr key={item.category} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-6 font-medium text-slate-900">{item.category}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {formatCurrency(item.total, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                        {item.percentage}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {hasLimit ? formatCurrency(item.budgetLimit!, currency) : '-'}
                      </td>
                      <td className="py-3 px-6 text-right text-xs font-medium">
                        {!hasLimit ? (
                          <span className="text-slate-500">Tanpa batas</span>
                        ) : over ? (
                          <span className="text-red-700">Melebihi batas</span>
                        ) : (
                          <span className="text-green-700">Dalam batas</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 1-Year (12-Month) / 6-Month Comparison Ledger */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Perbandingan {comparisonRange === 12 ? '1 Tahun Terakhir (12 Bulan)' : '6 Bulan Terakhir'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik baris bulan untuk membuka rincian periode tersebut
            </p>
          </div>
          <div
            className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg"
            role="group"
            aria-label="Rentang tabel perbandingan"
          >
            <button
              type="button"
              onClick={() => setComparisonRange(6)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                comparisonRange === 6
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              6 Bulan
            </button>
            <button
              type="button"
              onClick={() => setComparisonRange(12)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                comparisonRange === 12
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1 Tahun (12 Bln)
            </button>
          </div>
        </div>

        {/* 12-Month Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 px-6 py-4 bg-slate-50/70 border-b border-slate-200 text-xs">
          <div>
            <p className="text-slate-500">Total Pemasukan ({comparisonRange} Bln)</p>
            <p className="font-mono text-sm font-bold text-green-700 tabular-nums mt-0.5">
              +{formatCurrency(periodAgg.income, currency)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Total Pengeluaran ({comparisonRange} Bln)</p>
            <p className="font-mono text-sm font-bold text-red-700 tabular-nums mt-0.5">
              -{formatCurrency(periodAgg.expense, currency)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Akumulasi Bersih</p>
            <p
              className={`font-mono text-sm font-bold tabular-nums mt-0.5 ${
                periodAgg.net >= 0 ? 'text-slate-900' : 'text-red-700'
              }`}
            >
              {formatCurrency(periodAgg.net, currency)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Rata-rata Keluar / Bulan Aktif</p>
            <p className="font-mono text-sm font-bold text-slate-800 tabular-nums mt-0.5">
              {formatCurrency(periodAgg.avgExpense, currency)}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-6">Bulan</th>
                <th className="py-3 px-4 text-right">Transaksi</th>
                <th className="py-3 px-4 text-right">Pemasukan</th>
                <th className="py-3 px-4 text-right">Pengeluaran</th>
                <th className="py-3 px-4 text-right">Saldo Bersih</th>
                <th className="py-3 px-4 text-right">Rasio Tabungan</th>
                <th className="py-3 px-6 text-right">Tren Pengeluaran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {comparisonMonths.map((m, idx) => {
                const prevMonth = comparisonMonths[idx + 1];
                let deltaText = '-';
                let deltaColor = 'text-slate-400';
                if (prevMonth && prevMonth.totalExpense > 0 && m.totalExpense > 0) {
                  const pct =
                    Math.round(((m.totalExpense - prevMonth.totalExpense) / prevMonth.totalExpense) * 1000) /
                    10;
                  if (pct > 0) {
                    deltaText = `+${pct}%`;
                    deltaColor = 'text-red-700';
                  } else if (pct < 0) {
                    deltaText = `${pct}%`;
                    deltaColor = 'text-green-700';
                  } else {
                    deltaText = '0%';
                    deltaColor = 'text-slate-500';
                  }
                }

                return (
                  <tr
                    key={m.monthKey}
                    onClick={() => onSelectMonth?.(m.monthKey)}
                    className={`hover:bg-slate-50/90 transition-colors ${
                      onSelectMonth ? 'cursor-pointer' : ''
                    } ${m.monthKey === selectedMonth ? 'bg-teal-50/50' : ''}`}
                  >
                    <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">
                      {formatMonthLabel(m.monthKey)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {m.transactionCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-green-700 whitespace-nowrap">
                      +{formatCurrency(m.totalIncome, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700 whitespace-nowrap">
                      -{formatCurrency(m.totalExpense, currency)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        m.netBalance >= 0 ? 'text-slate-900' : 'text-red-700'
                      }`}
                    >
                      {formatCurrency(m.netBalance, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {m.savingsRate}%
                    </td>
                    <td className={`py-3 px-6 text-right font-mono text-xs tabular-nums ${deltaColor}`}>
                      {deltaText}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
                <td className="py-3 px-6">Total {comparisonRange} Bulan</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{periodAgg.txCount}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-green-700">
                  +{formatCurrency(periodAgg.income, currency)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">
                  -{formatCurrency(periodAgg.expense, currency)}
                </td>
                <td
                  className={`py-3 px-4 text-right font-mono tabular-nums ${
                    periodAgg.net >= 0 ? 'text-slate-900' : 'text-red-700'
                  }`}
                >
                  {formatCurrency(periodAgg.net, currency)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {periodAgg.avgSavingsRate}%
                </td>
                <td className="py-3 px-6 text-right text-slate-400">-</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
