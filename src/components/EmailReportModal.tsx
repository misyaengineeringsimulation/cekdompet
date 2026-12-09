import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Mail, Send, X } from 'lucide-react';
import {
  CategoryBudgetRecord,
  CurrencyCode,
  DebtAccountRecord,
  EmailMode,
  FIELD_LIMITS,
  FinanceAccountRecord,
  formatCurrency,
  formatMonthLabel,
  TransactionRecord,
  TransferRecord,
} from '../types/finance';
import { computeMonthlySummary, getExcelFilename } from '../lib/excelExport';
import { getAccessToken, reauthorizeGmail } from '../lib/firebase';
import { sendMonthlyReportEmail } from '../lib/gmailService';

interface EmailReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  monthKey: string;
  defaultRecipient: string;
  transactions: TransactionRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  accounts: FinanceAccountRecord[];
  debts: DebtAccountRecord[];
  transfers: TransferRecord[];
  currency: CurrencyCode;
  userName: string;
  userEmail: string;
  mode: EmailMode;
  onEmailSentSuccess: (payload: {
    monthKey: string;
    recipientEmail: string;
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
    transactionCount: number;
    mode: EmailMode;
  }) => Promise<void>;
}

export const EmailReportModal: React.FC<EmailReportModalProps> = ({
  isOpen,
  onClose,
  monthKey,
  defaultRecipient,
  transactions,
  categoryBudgets,
  accounts,
  debts,
  transfers,
  currency,
  userName,
  userEmail,
  mode,
  onEmailSentSuccess,
}) => {
  const [recipientEmail, setRecipientEmail] = useState(defaultRecipient);
  const [customNote, setCustomNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRecipientEmail(defaultRecipient || userEmail);
    setCustomNote('');
    setError(null);
  }, [isOpen, defaultRecipient, userEmail]);

  if (!isOpen) return null;

  const summary = computeMonthlySummary(monthKey, transactions, categoryBudgets);
  const filename = getExcelFilename(monthKey);
  const monthLabel = formatMonthLabel(monthKey);

  const handleConfirmSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = recipientEmail.trim();
    if (!trimmedEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      setError('Masukkan alamat email penerima yang valid.');
      return;
    }

    setIsSending(true);
    try {
      let token = getAccessToken();
      if (!token) {
        token = await reauthorizeGmail();
      }

      try {
        await sendMonthlyReportEmail({
          accessToken: token,
          recipientEmail: trimmedEmail,
          monthKey,
          transactions,
          categoryBudgets,
          accounts,
          debts,
          transfers,
          currency,
          userName,
          userEmail,
          customNote,
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
          const freshToken = await reauthorizeGmail();
          await sendMonthlyReportEmail({
            accessToken: freshToken,
            recipientEmail: trimmedEmail,
            monthKey,
            transactions,
            categoryBudgets,
            accounts,
            debts,
            transfers,
            currency,
            userName,
            userEmail,
            customNote,
          });
        } else {
          throw err;
        }
      }

      await onEmailSentSuccess({
        monthKey,
        recipientEmail: trimmedEmail,
        totalIncome: summary.totalIncome,
        totalExpense: summary.totalExpense,
        netBalance: summary.netBalance,
        transactionCount: summary.transactionCount,
        mode,
      });

      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim laporan ke Gmail. Silakan coba lagi.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-teal-700" />
            <h2 id="email-modal-title" className="font-display text-lg font-semibold text-slate-900">
              Konfirmasi Kirim Laporan via Gmail
            </h2>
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

        <form onSubmit={handleConfirmSend} className="p-6 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            Anda akan mengirim email berisi ringkasan keuangan periode{' '}
            <strong className="text-slate-900">{monthLabel}</strong> beserta lampiran file Excel melalui akun Gmail Anda ({userEmail}).
          </p>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Summary Preview Table */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Total Pemasukan</span>
              <span className="font-mono font-semibold text-green-700 tabular-nums">
                +{formatCurrency(summary.totalIncome, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Total Pengeluaran</span>
              <span className="font-mono font-semibold text-red-700 tabular-nums">
                -{formatCurrency(summary.totalExpense, currency)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Saldo Bersih ({summary.transactionCount} transaksi)</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatCurrency(summary.netBalance, currency)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-600">
              <FileSpreadsheet className="w-4 h-4 text-teal-700 shrink-0" />
              <span className="truncate font-mono">{filename}</span>
            </div>
          </div>

          <div>
            <label htmlFor="email-recipient" className="block text-xs font-medium text-slate-600 mb-1.5">
              Alamat Email Penerima
            </label>
            <input
              id="email-recipient"
              type="email"
              required
              maxLength={FIELD_LIMITS.EMAIL_MAX}
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div>
            <label htmlFor="email-note" className="block text-xs font-medium text-slate-600 mb-1.5">
              Catatan Email (Opsional)
            </label>
            <textarea
              id="email-note"
              rows={2}
              maxLength={300}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Contoh: Arsip laporan pengeluaran bulan ini."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSending}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSending}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {isSending ? 'Mengirim ke Gmail...' : 'Konfirmasi & Kirim Email'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
