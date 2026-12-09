import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CurrencyCode,
  DebtAccountInput,
  DebtAccountRecord,
  DebtType,
  FIELD_LIMITS,
  formatCurrency,
} from '../types/finance';

interface DebtModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: DebtAccountInput, editingId?: string) => Promise<void>;
  editingDebt: DebtAccountRecord | null;
  currency: CurrencyCode;
}

export const DebtModal: React.FC<DebtModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingDebt,
  currency,
}) => {
  const [debtType, setDebtType] = useState<DebtType>('credit_card');
  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [lastFourDigits, setLastFourDigits] = useState('');
  const [creditLimitStr, setCreditLimitStr] = useState('');
  const [currentBalanceStr, setCurrentBalanceStr] = useState('');
  const [monthlyInstallmentStr, setMonthlyInstallmentStr] = useState('');
  const [totalTenorStr, setTotalTenorStr] = useState('12');
  const [paidTenorStr, setPaidTenorStr] = useState('0');
  const [dueDay, setDueDay] = useState(15);
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingDebt) {
      setDebtType(editingDebt.debtType);
      setName(editingDebt.name);
      setLender(editingDebt.lender);
      setLastFourDigits(editingDebt.lastFourDigits);
      setCreditLimitStr(String(editingDebt.creditLimit));
      setCurrentBalanceStr(String(editingDebt.currentBalance));
      setMonthlyInstallmentStr(String(editingDebt.monthlyInstallment));
      setTotalTenorStr(String(editingDebt.totalTenor));
      setPaidTenorStr(String(editingDebt.paidTenor));
      setDueDay(editingDebt.dueDay || 15);
      setNotes(editingDebt.notes);
    } else {
      setDebtType('credit_card');
      setName('');
      setLender('');
      setLastFourDigits('');
      setCreditLimitStr('');
      setCurrentBalanceStr('0');
      setMonthlyInstallmentStr('0');
      setTotalTenorStr('12');
      setPaidTenorStr('0');
      setDueDay(15);
      setNotes('');
    }
  }, [isOpen, editingDebt]);

  if (!isOpen) return null;

  const creditLimit = Number(creditLimitStr || '0');
  const currentBalance = Number(currentBalanceStr || '0');
  const monthlyInstallment = Number(monthlyInstallmentStr || '0');
  const totalTenor = debtType === 'installment' ? Math.max(0, Math.trunc(Number(totalTenorStr || '0'))) : 0;
  const paidTenor = debtType === 'installment' ? Math.max(0, Math.trunc(Number(paidTenorStr || '0'))) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Nama kartu kredit atau cicilan wajib diisi.');
      return;
    }
    if (creditLimit < 0 || currentBalance < 0 || monthlyInstallment < 0) {
      setError('Nominal plafon, hutang, dan cicilan tidak boleh negatif.');
      return;
    }
    const cleanDigits = lastFourDigits.replace(/\D/g, '');
    if (cleanDigits.length > 0 && cleanDigits.length !== 4) {
      setError('Jika diisi, masukkan tepat 4 digit terakhir kartu.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          debtType,
          lender: lender.trim(),
          lastFourDigits: cleanDigits,
          creditLimit,
          currentBalance,
          monthlyInstallment: debtType === 'installment' ? monthlyInstallment : 0,
          totalTenor,
          paidTenor: Math.min(paidTenor, totalTenor),
          dueDay,
          notes: notes.trim(),
        },
        editingDebt?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kartu hutang.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debt-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 id="debt-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {editingDebt ? 'Ubah Kartu Hutang / Cicilan' : 'Tambah Kartu Hutang / Cicilan'}
          </h2>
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
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Jenis Kewajiban
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setDebtType('credit_card')}
                className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  debtType === 'credit_card'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kartu Kredit
              </button>
              <button
                type="button"
                onClick={() => setDebtType('installment')}
                className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  debtType === 'installment'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cicilan / PayLater
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="debt-name" className="block text-xs font-medium text-slate-600 mb-1.5">
                {debtType === 'credit_card' ? 'Nama Kartu Kredit' : 'Nama Cicilan / Pinjaman'}
              </label>
              <input
                id="debt-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.ACCOUNT_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  debtType === 'credit_card'
                    ? 'Contoh: Kartu Kredit BCA Visa'
                    : 'Contoh: Cicilan Motor / SPayLater'
                }
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="debt-lender" className="block text-xs font-medium text-slate-600 mb-1.5">
                Bank / Lembaga Penyedia
              </label>
              <input
                id="debt-lender"
                type="text"
                maxLength={FIELD_LIMITS.INSTITUTION_MAX}
                value={lender}
                onChange={(e) => setLender(e.target.value)}
                placeholder="Contoh: Bank Mandiri, Kredivo"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="debt-limit" className="block text-xs font-medium text-slate-600 mb-1.5">
                {debtType === 'credit_card' ? `Plafon / Limit (${currency})` : `Total Pokok Hutang (${currency})`}
              </label>
              <input
                id="debt-limit"
                type="number"
                min="0"
                step="any"
                required
                value={creditLimitStr}
                onChange={(e) => setCreditLimitStr(e.target.value)}
                placeholder="Contoh: 15000000"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              {creditLimit > 0 && (
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  {formatCurrency(creditLimit, currency)}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="debt-balance" className="block text-xs font-medium text-slate-600 mb-1.5">
                {debtType === 'credit_card' ? `Tagihan Berjalan (${currency})` : `Sisa Hutang Saat Ini (${currency})`}
              </label>
              <input
                id="debt-balance"
                type="number"
                min="0"
                step="any"
                required
                value={currentBalanceStr}
                onChange={(e) => setCurrentBalanceStr(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              {currentBalance > 0 && (
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  {formatCurrency(currentBalance, currency)}
                </p>
              )}
            </div>
          </div>

          {debtType === 'installment' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="debt-installment" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Cicilan / Bulan
                </label>
                <input
                  id="debt-installment"
                  type="number"
                  min="0"
                  step="any"
                  value={monthlyInstallmentStr}
                  onChange={(e) => setMonthlyInstallmentStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="debt-total-tenor" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Total Tenor (Bulan)
                </label>
                <input
                  id="debt-total-tenor"
                  type="number"
                  min="1"
                  max="600"
                  value={totalTenorStr}
                  onChange={(e) => setTotalTenorStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="debt-paid-tenor" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Sudah Dibayar
                </label>
                <input
                  id="debt-paid-tenor"
                  type="number"
                  min="0"
                  max="600"
                  value={paidTenorStr}
                  onChange={(e) => setPaidTenorStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="debt-due" className="block text-xs font-medium text-slate-600 mb-1.5">
                Tanggal Jatuh Tempo (Setiap Bulan)
              </label>
              <select
                id="debt-due"
                value={dueDay}
                onChange={(e) => setDueDay(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Tanggal {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="debt-last4" className="block text-xs font-medium text-slate-600 mb-1.5">
                4 Digit Terakhir Kartu (Opsional)
              </label>
              <input
                id="debt-last4"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={lastFourDigits}
                onChange={(e) => setLastFourDigits(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Contoh: 9012"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="debt-notes" className="block text-xs font-medium text-slate-600 mb-1.5">
              Catatan (Opsional)
            </label>
            <input
              id="debt-notes"
              type="text"
              maxLength={FIELD_LIMITS.ACCOUNT_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bunga, keterangan cicilan, atau pengingat"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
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
              disabled={isSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Kartu Hutang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
