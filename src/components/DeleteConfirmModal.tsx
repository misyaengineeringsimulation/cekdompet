import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  CurrencyCode,
  formatCurrency,
  formatDateLabel,
  TransactionRecord,
  TransferRecord,
} from '../types/finance';

interface DeleteConfirmModalProps {
  transaction: TransactionRecord | null;
  transfer?: TransferRecord | null;
  currency: CurrencyCode;
  onCancel: () => void;
  onConfirm: (id: string) => Promise<void>;
  onConfirmTransfer?: (transfer: TransferRecord) => Promise<void>;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  transaction,
  transfer = null,
  currency,
  onCancel,
  onConfirm,
  onConfirmTransfer,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!transaction && !transfer) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      if (transfer && onConfirmTransfer) {
        await onConfirmTransfer(transfer);
      } else if (transaction) {
        await onConfirm(transaction.id);
      }
      onCancel();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-red-700">
            <Trash2 className="w-4 h-4" />
            <h2 id="delete-modal-title" className="font-display text-base font-semibold text-slate-900">
              {transfer ? 'Batalkan & Hapus Transfer?' : 'Hapus Catatan Transaksi?'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-sm text-slate-600 mb-4">
            {transfer
              ? 'Catatan transfer berikut akan dihapus dan saldo akun atau tagihan terkait akan dikembalikan otomatis:'
              : 'Catatan berikut akan dihapus permanen dari akun Anda:'}
          </p>

          {transfer ? (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-sm space-y-1">
              <p className="font-semibold text-slate-900">
                {transfer.fromAccountName} → {transfer.toTargetName}
              </p>
              <p className="text-xs text-slate-500">
                {formatDateLabel(transfer.date)} ·{' '}
                {transfer.transferKind === 'account_to_debt'
                  ? 'Bayar Hutang / Cicilan'
                  : 'Transfer Antar Akun'}
              </p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums pt-1">
                {formatCurrency(transfer.amount, currency)}
                {transfer.fee > 0 && (
                  <span className="text-xs font-normal text-slate-500 ml-2">
                    (+biaya {formatCurrency(transfer.fee, currency)})
                  </span>
                )}
              </p>
            </div>
          ) : transaction ? (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-sm space-y-1">
              <p className="font-semibold text-slate-900">{transaction.description}</p>
              <p className="text-xs text-slate-500">
                {formatDateLabel(transaction.date)} · {transaction.category}
              </p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums pt-1">
                {formatCurrency(transaction.amount, currency)}
              </p>
            </div>
          ) : null}

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isDeleting}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="px-5 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {isDeleting ? 'Menghapus...' : transfer ? 'Hapus & Kembalikan' : 'Hapus'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
