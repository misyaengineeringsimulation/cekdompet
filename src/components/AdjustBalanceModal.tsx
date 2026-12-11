import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import {
  computeAccountBalance,
  CurrencyCode,
  FIELD_LIMITS,
  FinanceAccountRecord,
  formatCurrency,
  getTodayDateStr,
  TransactionRecord,
  TransferRecord,
} from '../types/finance';

interface AdjustBalanceModalProps {
  isOpen: boolean;
  initialAccount: FinanceAccountRecord | null;
  accounts: FinanceAccountRecord[];
  transactions: TransactionRecord[];
  transfers: TransferRecord[];
  currency: CurrencyCode;
  onClose: () => void;
  onConfirmAdjustment: (params: {
    account: FinanceAccountRecord;
    currentBalance: number;
    targetBalance: number;
    date: string;
    notes: string;
  }) => Promise<void>;
}

export const AdjustBalanceModal: React.FC<AdjustBalanceModalProps> = ({
  isOpen,
  initialAccount,
  accounts,
  transactions,
  transfers,
  currency,
  onClose,
  onConfirmAdjustment,
}) => {
  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.isHidden),
    [accounts]
  );

  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [targetBalanceStr, setTargetBalanceStr] = useState('0');
  const [date, setDate] = useState(getTodayDateStr());
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const chosen = initialAccount || activeAccounts[0] || accounts[0] || null;
    setSelectedAccountId(chosen?.id || '');
    setTargetBalanceStr('0');
    setDate(getTodayDateStr());
    setNotes('');
  }, [isOpen, initialAccount, activeAccounts, accounts]);

  const selectedAccount = useMemo(
    () =>
      accounts.find((a) => a.id === selectedAccountId) ||
      initialAccount ||
      activeAccounts[0] ||
      null,
    [accounts, selectedAccountId, initialAccount, activeAccounts]
  );

  const currentBalance = useMemo(() => {
    if (!selectedAccount) return 0;
    return computeAccountBalance(selectedAccount, transactions, transfers);
  }, [selectedAccount, transactions, transfers]);

  if (!isOpen || !selectedAccount) return null;

  const trimmed = targetBalanceStr.trim();
  const parsedTarget =
    trimmed === '' || trimmed === '-' ? Number.NaN : Number(trimmed);
  const hasValidTarget =
    Number.isFinite(parsedTarget) &&
    Math.abs(parsedTarget) <= FIELD_LIMITS.AMOUNT_MAX;
  const diff = hasValidTarget
    ? Math.round((parsedTarget - currentBalance) * 100) / 100
    : 0;
  const adjustmentType = diff > 0 ? 'income' : diff < 0 ? 'expense' : null;
  const absDiff = Math.abs(diff);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!hasValidTarget) {
      setError('Masukkan nominal saldo baru yang valid.');
      return;
    }
    if (diff === 0) {
      setError('Saldo baru sama dengan saldo saat ini. Tidak ada perubahan.');
      return;
    }
    if (absDiff > FIELD_LIMITS.AMOUNT_MAX) {
      setError('Selisih penyesuaian melebihi batas maksimal.');
      return;
    }

    setIsSubmitting(true);
    try {
      const defaultAutoNote = `Penyesuaian saldo ${selectedAccount.name} dari ${formatCurrency(
        currentBalance,
        currency
      )} menjadi ${formatCurrency(parsedTarget, currency)}`;
      await onConfirmAdjustment({
        account: selectedAccount,
        currentBalance,
        targetBalance: parsedTarget,
        date,
        notes: notes.trim() || defaultAutoNote,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan penyesuaian saldo.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectableAccounts =
    activeAccounts.some((a) => a.id === selectedAccount.id)
      ? activeAccounts
      : [selectedAccount, ...activeAccounts];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adjust-balance-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="adjust-balance-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                Sesuaikan Saldo Akun
              </h2>
              <p className="text-xs text-slate-500">
                Ubah saldo menjadi jumlah berapa pun dengan transaksi otomatis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="adjust-account"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Pilih Akun / Dompet
            </label>
            <select
              id="adjust-account"
              value={selectedAccount.id}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {selectableAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} {acc.institution ? `(${acc.institution})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
            <span className="text-slate-600">Saldo Tercatat Saat Ini</span>
            <span
              className={`font-mono text-sm font-bold tabular-nums ${
                currentBalance >= 0 ? 'text-slate-900' : 'text-red-700'
              }`}
            >
              {formatCurrency(currentBalance, currency)}
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="adjust-target"
                className="block text-xs font-medium text-slate-600"
              >
                Ubah Saldo Menjadi ({currency})
              </label>
              <button
                type="button"
                onClick={() => setTargetBalanceStr('0')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline cursor-pointer"
              >
                Atur ke 0
              </button>
            </div>
            <input
              id="adjust-target"
              type="number"
              step="any"
              required
              value={targetBalanceStr}
              onChange={(e) => setTargetBalanceStr(e.target.value)}
              placeholder="Contoh: 0 atau 1500000"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            {hasValidTarget && (
              <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                Target saldo: {formatCurrency(parsedTarget, currency)}
              </p>
            )}
          </div>

          {/* Live Automatic Transaction Preview */}
          {hasValidTarget && diff !== 0 ? (
            <div
              className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
                adjustmentType === 'income'
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  : 'bg-rose-50/70 border-rose-200 text-rose-950'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  Transaksi Penyesuaian Otomatis
                </span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    adjustmentType === 'income' ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {adjustmentType === 'income' ? '+' : '-'}
                  {formatCurrency(absDiff, currency)}
                </span>
              </div>
              <p className="text-[11px] opacity-85">
                Tipe:{' '}
                <strong>
                  {adjustmentType === 'income' ? 'Pemasukan (+)' : 'Pengeluaran (-)'}
                </strong>{' '}
                · Kategori: <strong>Penyesuaian</strong>
              </p>
            </div>
          ) : (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-500">
              {hasValidTarget
                ? 'Saldo baru sama dengan saldo saat ini. Ubah angka di atas untuk membuat penyesuaian.'
                : 'Masukkan nominal saldo baru untuk melihat nominal transaksi penyesuaian.'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="adjust-date"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Tanggal Penyesuaian
              </label>
              <input
                id="adjust-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label
                htmlFor="adjust-notes"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Catatan (Opsional)
              </label>
              <input
                id="adjust-notes"
                type="text"
                maxLength={FIELD_LIMITS.NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mis. Koreksi saldo fisik"
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !hasValidTarget || diff === 0}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Penyesuaian'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
