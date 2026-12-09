import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CurrencyCode,
  DebtAccountRecord,
  FinanceAccountRecord,
  formatCurrency,
  getTodayDateStr,
} from '../types/finance';

interface PayDebtModalProps {
  debt: DebtAccountRecord | null;
  accounts: FinanceAccountRecord[];
  currency: CurrencyCode;
  onClose: () => void;
  onConfirmPayment: (params: {
    debt: DebtAccountRecord;
    payAmount: number;
    date: string;
    sourceAccount: FinanceAccountRecord | null;
    recordExpenseTransaction: boolean;
    incrementTenor: boolean;
  }) => Promise<void>;
}

export const PayDebtModal: React.FC<PayDebtModalProps> = ({
  debt,
  accounts,
  currency,
  onClose,
  onConfirmPayment,
}) => {
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [recordExpense, setRecordExpense] = useState(true);
  const [incrementTenor, setIncrementTenor] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleAccounts = accounts.filter((a) => !a.isHidden);

  useEffect(() => {
    if (!debt) return;
    setError(null);
    const defaultAmt =
      debt.debtType === 'installment' && debt.monthlyInstallment > 0
        ? debt.monthlyInstallment
        : debt.currentBalance;
    setAmountStr(defaultAmt > 0 ? String(defaultAmt) : '');
    setDate(getTodayDateStr());
    setSourceAccountId(visibleAccounts[0]?.id || '');
    setRecordExpense(true);
    setIncrementTenor(debt.debtType === 'installment');
  }, [debt, accounts]);

  if (!debt) return null;

  const payAmount = Number(amountStr || '0');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      setError('Nominal pembayaran harus lebih dari 0.');
      return;
    }

    setIsSubmitting(true);
    try {
      const sourceAccount = accounts.find((a) => a.id === sourceAccountId) || null;
      await onConfirmPayment({
        debt,
        payAmount,
        date,
        sourceAccount,
        recordExpenseTransaction: recordExpense,
        incrementTenor,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses pembayaran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pay-debt-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="pay-debt-title" className="font-display text-lg font-semibold text-slate-900">
              {debt.debtType === 'credit_card' ? 'Bayar Tagihan Kartu Kredit' : 'Bayar Cicilan'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{debt.name}</p>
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

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
            <span className="text-slate-600">Sisa Tagihan / Hutang Saat Ini</span>
            <span className="font-mono font-semibold text-red-700 tabular-nums">
              {formatCurrency(debt.currentBalance, currency)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-600 mb-1.5">
                Nominal Pembayaran ({currency})
              </label>
              <input
                id="pay-amount"
                type="number"
                min="1"
                step="any"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              {payAmount > 0 && (
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  {formatCurrency(payAmount, currency)}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="pay-date" className="block text-xs font-medium text-slate-600 mb-1.5">
                Tanggal Bayar
              </label>
              <input
                id="pay-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          {visibleAccounts.length > 0 && (
            <div>
              <label htmlFor="pay-source" className="block text-xs font-medium text-slate-600 mb-1.5">
                Sumber Dana Pembayar
              </label>
              <select
                id="pay-source"
                value={sourceAccountId}
                onChange={(e) => setSourceAccountId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="">Tidak ditautkan ke akun tertentu</option>
                {visibleAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} {acc.institution ? `(${acc.institution})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={recordExpense}
              onChange={(e) => setRecordExpense(e.target.checked)}
              className="w-4 h-4 accent-teal-700 mt-0.5 shrink-0"
            />
            <span>
              Catat otomatis sebagai transaksi pengeluaran (kategori Tagihan &amp; Cicilan) di buku kas bulan ini
            </span>
          </label>

          {debt.debtType === 'installment' && debt.totalTenor > 0 && (
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={incrementTenor}
                onChange={(e) => setIncrementTenor(e.target.checked)}
                className="w-4 h-4 accent-teal-700 mt-0.5 shrink-0"
              />
              <span>
                Tambah progres tenor terbayar ({debt.paidTenor}/{debt.totalTenor} menjadi{' '}
                {Math.min(debt.totalTenor, debt.paidTenor + 1)}/{debt.totalTenor} bulan)
              </span>
            </label>
          )}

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
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Memproses...' : 'Konfirmasi Pembayaran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
