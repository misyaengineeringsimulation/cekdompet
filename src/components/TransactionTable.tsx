import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CategoryIconGlyph,
  getCategoryIconTone,
  resolveCategoryIconId,
} from '../lib/categoryIcons';
import {
  CurrencyCode,
  formatCurrency,
  formatDateLabel,
  formatMonthLabel,
  TransactionRecord,
  TransferRecord,
} from '../types/finance';

interface TransactionTableProps {
  transactions: TransactionRecord[];
  transfers?: TransferRecord[];
  categoryIcons?: Record<string, string>;
  selectedMonth: string;
  currency: CurrencyCode;
  isLoading: boolean;
  compact?: boolean;
  onAddNew: () => void;
  onEdit: (tx: TransactionRecord) => void;
  onDelete: (tx: TransactionRecord) => void;
  onDeleteTransfer?: (tr: TransferRecord) => void;
  onViewAll?: () => void;
}

type UnifiedRow =
  | {
      kind: 'tx';
      id: string;
      date: string;
      createdAtMs: number;
      tx: TransactionRecord;
    }
  | {
      kind: 'transfer';
      id: string;
      date: string;
      createdAtMs: number;
      tr: TransferRecord;
    };

export const TransactionTable: React.FC<TransactionTableProps> = ({
  transactions,
  transfers = [],
  categoryIcons = {},
  selectedMonth,
  currency,
  isLoading,
  compact = false,
  onAddNew,
  onEdit,
  onDelete,
  onDeleteTransfer,
  onViewAll,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.monthKey === selectedMonth),
    [transactions, selectedMonth]
  );

  const monthTransfers = useMemo(
    () => transfers.filter((tr) => tr.monthKey === selectedMonth),
    [transfers, selectedMonth]
  );

  const linkedTxIds = useMemo(() => {
    const set = new Set<string>();
    for (const tr of monthTransfers) {
      if (tr.linkedTransactionId) set.add(tr.linkedTransactionId);
    }
    return set;
  }, [monthTransfers]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const t of monthTransactions) {
      set.add(t.category);
    }
    return Array.from(set).sort();
  }, [monthTransactions]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows: UnifiedRow[] = [];

    if (typeFilter !== 'transfer') {
      for (const t of monthTransactions) {
        if (typeFilter === 'all' && linkedTxIds.has(t.id)) {
          continue;
        }
        if (typeFilter !== 'all' && t.type !== typeFilter) continue;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) continue;
        if (
          q &&
          !t.description.toLowerCase().includes(q) &&
          !t.category.toLowerCase().includes(q) &&
          !t.paymentMethod.toLowerCase().includes(q)
        ) {
          continue;
        }
        rows.push({
          kind: 'tx',
          id: `tx_${t.id}`,
          date: t.date,
          createdAtMs: t.createdAtMs || 0,
          tx: t,
        });
      }
    }

    if ((typeFilter === 'all' || typeFilter === 'transfer') && categoryFilter === 'all') {
      for (const tr of monthTransfers) {
        const label =
          tr.transferKind === 'account_to_debt'
            ? 'Bayar Hutang / Cicilan'
            : 'Transfer Antar Akun';
        if (
          q &&
          !tr.fromAccountName.toLowerCase().includes(q) &&
          !tr.toTargetName.toLowerCase().includes(q) &&
          !label.toLowerCase().includes(q) &&
          !(tr.notes || '').toLowerCase().includes(q)
        ) {
          continue;
        }
        rows.push({
          kind: 'transfer',
          id: `tr_${tr.id}`,
          date: tr.date,
          createdAtMs: tr.createdAtMs || 0,
          tr,
        });
      }
    }

    rows.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAtMs - a.createdAtMs;
    });

    return rows;
  }, [monthTransactions, monthTransfers, linkedTxIds, typeFilter, categoryFilter, searchQuery]);

  const displayed = compact ? filtered.slice(0, 8) : filtered;
  const totalInMonth = monthTransactions.length + monthTransfers.length;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            {compact ? 'Transaksi Terbaru Bulan Ini' : 'Daftar Transaksi'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {formatMonthLabel(selectedMonth)} · <span className="font-mono tabular-nums">{filtered.length}</span> catatan ditampilkan
          </p>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="relative w-full sm:w-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari keterangan, akun, kategori..."
              aria-label="Cari transaksi"
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 w-full sm:w-56"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('income')}
              className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === 'income'
                  ? 'bg-white text-green-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pemasukan
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('expense')}
              className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === 'expense'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('transfer');
                setCategoryFilter('all');
              }}
              className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === 'transfer'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Transfer
            </button>
          </div>

          {!compact && typeFilter !== 'transfer' && availableCategories.length > 0 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter kategori"
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="all">Semua Kategori</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}

          {compact && onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Lihat Semua
            </button>
          )}
        </div>
      </div>

      {/* Table Content */}
      {isLoading ? (
        <div className="p-6 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-10 bg-slate-100 rounded-md animate-pulse"
            />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <div className="py-12 px-6 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            {totalInMonth === 0
              ? `Belum ada catatan transaksi untuk ${formatMonthLabel(selectedMonth)}`
              : 'Tidak ada transaksi yang cocok dengan filter pencarian'}
          </p>
          <p className="text-xs text-slate-500 mb-5">
            {totalInMonth === 0
              ? 'Mulai catat pemasukan, pengeluaran, atau transfer antar akun untuk membangun laporan bulanan.'
              : 'Ubah kata kunci pencarian atau pilih filter lain.'}
          </p>
          {totalInMonth === 0 && (
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Transaksi Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-6">Tanggal</th>
                <th className="py-2.5 px-4">Keterangan</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Metode / Sumber</th>
                <th className="py-2.5 px-4 text-right">Nominal</th>
                <th className="py-2.5 px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {displayed.map((row) => {
                if (row.kind === 'transfer') {
                  const tr = row.tr;
                  const isDebt = tr.transferKind === 'account_to_debt';
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/80 transition-colors h-11">
                      <td className="py-2.5 px-6 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDateLabel(tr.date)}
                      </td>
                      <td className="py-2.5 px-4 max-w-xs">
                        <div className="font-medium text-slate-900 flex items-center gap-1.5 truncate">
                          <span className="truncate">{tr.fromAccountName}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{tr.toTargetName}</span>
                        </div>
                        {(tr.notes || tr.fee > 0 || tr.linkedTransactionId) && (
                          <div className="text-xs text-slate-500 truncate">
                            {tr.fee > 0 ? `Admin ${formatCurrency(tr.fee, currency)}` : ''}
                            {tr.fee > 0 && tr.notes ? ' · ' : ''}
                            {tr.notes}
                            {tr.linkedTransactionId
                              ? `${tr.fee > 0 || tr.notes ? ' · ' : ''}Masuk ke pengeluaran`
                              : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                        {isDebt ? 'Bayar Hutang / Cicilan' : 'Transfer Antar Akun'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap text-xs">
                        {tr.fromAccountName}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-teal-700">
                          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                          {formatCurrency(tr.amount, currency)}
                        </span>
                      </td>
                      <td className="py-2.5 px-6 text-right whitespace-nowrap">
                        {onDeleteTransfer && (
                          <button
                            type="button"
                            onClick={() => onDeleteTransfer(tr)}
                            aria-label={`Hapus transfer ${tr.fromAccountName} ke ${tr.toTargetName}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                }

                const tx = row.tx;
                const isIncome = tx.type === 'income';
                const iconId = resolveCategoryIconId(tx.type, tx.category, categoryIcons);
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/80 transition-colors h-11"
                  >
                    <td className="py-2.5 px-6 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateLabel(tx.date)}
                    </td>
                    <td className="py-2.5 px-4 max-w-xs">
                      <div className="font-medium text-slate-900 truncate">
                        {tx.description}
                      </div>
                      {tx.notes && (
                        <div className="text-xs text-slate-500 truncate">
                          {tx.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-full ${getCategoryIconTone(iconId)} flex items-center justify-center shrink-0`}
                        >
                          <CategoryIconGlyph
                            iconId={iconId}
                            className="w-3.5 h-3.5"
                          />
                        </span>
                        <span>{tx.category}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap text-xs">
                      {tx.paymentMethod}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                          isIncome ? 'text-green-700' : 'text-red-700'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                        )}
                        {isIncome ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </td>
                    <td className="py-2.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Ubah ${tx.description}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx)}
                          aria-label={`Hapus ${tx.description}`}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
