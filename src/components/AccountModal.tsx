import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  AccountType,
  CurrencyCode,
  FIELD_LIMITS,
  FinanceAccountInput,
  FinanceAccountRecord,
  formatCurrency,
} from '../types/finance';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: FinanceAccountInput, editingId?: string) => Promise<void>;
  editingAccount: FinanceAccountRecord | null;
  currency: CurrencyCode;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingAccount,
  currency,
}) => {
  const [accountType, setAccountType] = useState<AccountType>('bank');
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [lastFourDigits, setLastFourDigits] = useState('');
  const [initialBalanceStr, setInitialBalanceStr] = useState('');
  const [notes, setNotes] = useState('');
  const [isHidden, setIsHidden] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingAccount) {
      setAccountType(editingAccount.accountType);
      setName(editingAccount.name);
      setInstitution(editingAccount.institution);
      setLastFourDigits(editingAccount.lastFourDigits);
      setInitialBalanceStr(String(editingAccount.initialBalance));
      setNotes(editingAccount.notes);
      setIsHidden(Boolean(editingAccount.isHidden));
    } else {
      setAccountType('bank');
      setName('');
      setInstitution('');
      setLastFourDigits('');
      setInitialBalanceStr('0');
      setNotes('');
      setIsHidden(false);
    }
  }, [isOpen, editingAccount]);

  if (!isOpen) return null;

  const parsedBalance = Number(initialBalanceStr || '0');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Nama akun atau dompet wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedBalance) || parsedBalance < 0) {
      setError('Saldo awal tidak boleh negatif.');
      return;
    }
    const cleanDigits = lastFourDigits.replace(/\D/g, '');
    if (cleanDigits.length > 0 && cleanDigits.length !== 4) {
      setError('Jika diisi, masukkan tepat 4 digit terakhir kartu/rekening.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          accountType,
          institution: institution.trim(),
          lastFourDigits: cleanDigits,
          initialBalance: parsedBalance,
          notes: notes.trim(),
          isHidden,
        },
        editingAccount?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="acc-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="acc-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {editingAccount ? 'Ubah Akun & Dompet' : 'Tambah Akun / Dompet'}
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
              Jenis Akun
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['bank', 'ewallet', 'cash'] as AccountType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setAccountType(t)}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    accountType === t
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'bank' ? 'Kartu ATM / Bank' : t === 'ewallet' ? 'E-Wallet' : 'Dompet Tunai'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="acc-name" className="block text-xs font-medium text-slate-600 mb-1.5">
                Nama Akun
              </label>
              <input
                id="acc-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.ACCOUNT_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  accountType === 'bank'
                    ? 'Contoh: ATM BCA Utama'
                    : accountType === 'ewallet'
                      ? 'Contoh: GoPay Harian'
                      : 'Contoh: Dompet Tunai'
                }
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="acc-inst" className="block text-xs font-medium text-slate-600 mb-1.5">
                {accountType === 'bank' ? 'Nama Bank' : accountType === 'ewallet' ? 'Penyedia E-Wallet' : 'Lokasi / Keterangan'}
              </label>
              <input
                id="acc-inst"
                type="text"
                maxLength={FIELD_LIMITS.INSTITUTION_MAX}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder={
                  accountType === 'bank'
                    ? 'BCA, Mandiri, BRI...'
                    : accountType === 'ewallet'
                      ? 'GoPay, OVO, DANA...'
                      : 'Dompet saku / brankas'
                }
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="acc-balance" className="block text-xs font-medium text-slate-600 mb-1.5">
                Saldo Awal ({currency})
              </label>
              <input
                id="acc-balance"
                type="number"
                min="0"
                step="any"
                required
                value={initialBalanceStr}
                onChange={(e) => setInitialBalanceStr(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              {Number.isFinite(parsedBalance) && parsedBalance >= 0 && (
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  {formatCurrency(parsedBalance, currency)}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="acc-last4" className="block text-xs font-medium text-slate-600 mb-1.5">
                4 Digit Terakhir Kartu (Opsional)
              </label>
              <input
                id="acc-last4"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={lastFourDigits}
                onChange={(e) => setLastFourDigits(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Contoh: 4821"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="acc-notes" className="block text-xs font-medium text-slate-600 mb-1.5">
              Catatan (Opsional)
            </label>
            <input
              id="acc-notes"
              type="text"
              maxLength={FIELD_LIMITS.ACCOUNT_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={`Keterangan ${ACCOUNT_TYPE_LABELS[accountType].toLowerCase()}`}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isHidden}
              onChange={(e) => setIsHidden(e.target.checked)}
              className="w-4 h-4 accent-teal-700 mt-0.5 shrink-0"
            />
            <span>
              <span className="font-medium text-slate-900 block">
                Sembunyikan akun ini dari daftar aktif
              </span>
              <span className="text-slate-500">
                Cocok untuk akun atau kantong sementara seperti THR Lebaran yang sudah tidak dipakai agar tampilan tetap rapi tanpa menghapus riwayatnya.
              </span>
            </span>
          </label>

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
              {isSaving ? 'Menyimpan...' : 'Simpan Akun'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
