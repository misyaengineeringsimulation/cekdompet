import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Banknote,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  computeAccountBalance,
  CurrencyCode,
  DEBT_TYPE_LABELS,
  DebtAccountRecord,
  FinanceAccountRecord,
  formatCurrency,
  TransactionRecord,
  TransferRecord,
} from '../types/finance';

interface AccountsDebtsViewProps {
  accounts: FinanceAccountRecord[];
  debts: DebtAccountRecord[];
  transactions: TransactionRecord[];
  transfers: TransferRecord[];
  currency: CurrencyCode;
  isLoading: boolean;
  compactView?: boolean;
  onAddAccount: () => void;
  onEditAccount: (acc: FinanceAccountRecord) => void;
  onToggleAccountHidden: (acc: FinanceAccountRecord, nextHidden: boolean) => Promise<void>;
  onMoveAccount: (accountId: string, direction: 'up' | 'down') => Promise<void>;
  onAdjustAccount?: (acc: FinanceAccountRecord) => void;
  onDeleteAccount: (id: string) => Promise<void>;
  onAddDebt: () => void;
  onEditDebt: (debt: DebtAccountRecord) => void;
  onMoveDebt: (debtId: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
  onPayDebt: (debt: DebtAccountRecord) => void;
  onOpenTransfer?: () => void;
}

export const AccountsDebtsView: React.FC<AccountsDebtsViewProps> = ({
  accounts,
  debts,
  transactions,
  transfers,
  currency,
  isLoading,
  compactView = false,
  onAddAccount,
  onEditAccount,
  onToggleAccountHidden,
  onMoveAccount,
  onAdjustAccount,
  onDeleteAccount,
  onAddDebt,
  onEditDebt,
  onMoveDebt,
  onDeleteDebt,
  onPayDebt,
  onOpenTransfer,
}) => {
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<{
    kind: 'account' | 'debt';
    id: string;
    name: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showHiddenAccounts, setShowHiddenAccounts] = useState(false);
  const [togglingAccountId, setTogglingAccountId] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const activeAccounts = useMemo(() => accounts.filter((a) => !a.isHidden), [accounts]);
  const hiddenAccounts = useMemo(() => accounts.filter((a) => a.isHidden), [accounts]);

  const accountBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const acc of accounts) {
      map.set(acc.id, computeAccountBalance(acc, transactions, transfers));
    }
    return map;
  }, [accounts, transactions, transfers]);

  const handleToggleHidden = async (acc: FinanceAccountRecord, nextHidden: boolean) => {
    setTogglingAccountId(acc.id);
    try {
      await onToggleAccountHidden(acc, nextHidden);
    } finally {
      setTogglingAccountId(null);
    }
  };

  const handleMoveItem = async (
    kind: 'account' | 'debt',
    id: string,
    direction: 'up' | 'down'
  ) => {
    setReorderingId(id);
    try {
      if (kind === 'account') {
        await onMoveAccount(id, direction);
      } else {
        await onMoveDebt(id, direction);
      }
    } finally {
      setReorderingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setIsDeleting(true);
    try {
      if (confirmDeleteItem.kind === 'account') {
        await onDeleteAccount(confirmDeleteItem.id);
      } else {
        await onDeleteDebt(confirmDeleteItem.id);
      }
      setConfirmDeleteItem(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const renderAccountIcon = (type: FinanceAccountRecord['accountType']) => {
    if (type === 'bank') return <Landmark className="w-4 h-4 text-teal-700" />;
    if (type === 'ewallet') return <Wallet className="w-4 h-4 text-sky-700" />;
    return <Banknote className="w-4 h-4 text-emerald-700" />;
  };

  const getAccountIconSurface = (type: FinanceAccountRecord['accountType']) => {
    if (type === 'bank') return 'bg-teal-50';
    if (type === 'ewallet') return 'bg-sky-50';
    return 'bg-emerald-50';
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Akun, Kartu ATM & Dompet */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Akun, Kartu ATM &amp; Dompet
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Saldo otomatis diperbarui tiap transaksi. Gunakan panah naik/turun untuk memprioritaskan urutan dompet di menu Akun dan pilihan transaksi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onAdjustAccount && activeAccounts.length > 0 && (
              <button
                type="button"
                onClick={() => onAdjustAccount(activeAccounts[0])}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-teal-700" />
                Sesuaikan Saldo
              </button>
            )}
            {onOpenTransfer && activeAccounts.length > 0 && (
              <button
                type="button"
                onClick={onOpenTransfer}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4 text-teal-700" />
                Transfer Saldo
              </button>
            )}
            <button
              type="button"
              onClick={onAddAccount}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Akun / Dompet
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={compactView ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">
              Belum ada akun ATM atau dompet yang ditambahkan
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-5">
              Tambahkan rekening bank, kartu ATM, e-wallet (GoPay, OVO, DANA), atau dompet tunai Anda agar saldo tiap sumber dana terpantau otomatis.
            </p>
            <button
              type="button"
              onClick={onAddAccount}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Akun Pertama
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {activeAccounts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                <p className="text-sm font-medium text-slate-900 mb-1">
                  Semua akun sedang disembunyikan
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
                  Anda memiliki {hiddenAccounts.length} akun tersembunyi di bawah. Tampilkan kembali kapan saja atau tambah akun baru.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowHiddenAccounts(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Eye className="w-4 h-4 text-teal-700" />
                    Lihat Akun Disembunyikan ({hiddenAccounts.length})
                  </button>
                  <button
                    type="button"
                    onClick={onAddAccount}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Akun Baru
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={
                  compactView
                    ? 'grid grid-cols-1 gap-3.5'
                    : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
                }
              >
                {activeAccounts.map((acc, index) => {
                  const liveBalance = accountBalances.get(acc.id) ?? acc.initialBalance;
                  const isFirst = index === 0;
                  const isLast = index === activeAccounts.length - 1;
                  return (
                    <div
                      key={acc.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                    >
                      <div>
                        {/* Top Toolbar: Priority & Type on left, Actions on right */}
                        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-100">
                          <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-medium text-slate-500">
                            <span className="font-mono font-semibold text-slate-400 tabular-nums shrink-0">
                              #{index + 1}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="truncate">{ACCOUNT_TYPE_LABELS[acc.accountType]}</span>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {activeAccounts.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleMoveItem('account', acc.id, 'up')}
                                  disabled={isFirst || reorderingId !== null}
                                  title="Naikkan posisi"
                                  aria-label={`Naikkan posisi ${acc.name}`}
                                  className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleMoveItem('account', acc.id, 'down')}
                                  disabled={isLast || reorderingId !== null}
                                  title="Turunkan posisi"
                                  aria-label={`Turunkan posisi ${acc.name}`}
                                  className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <span aria-hidden="true" className="w-px h-3.5 bg-slate-200 mx-0.5" />
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleToggleHidden(acc, true)}
                              disabled={togglingAccountId === acc.id}
                              title="Sembunyikan akun"
                              aria-label={`Sembunyikan ${acc.name}`}
                              className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <EyeOff className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditAccount(acc)}
                              title="Ubah akun"
                              aria-label={`Ubah ${acc.name}`}
                              className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteItem({ kind: 'account', id: acc.id, name: acc.name })
                              }
                              title="Hapus akun"
                              aria-label={`Hapus ${acc.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Full-Width Account Name & Institution */}
                        <div className="flex items-start gap-3 mb-3">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${getAccountIconSurface(
                              acc.accountType
                            )}`}
                          >
                            {renderAccountIcon(acc.accountType)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display text-sm sm:text-[15px] font-semibold text-slate-900 leading-snug break-words">
                              {acc.name}
                            </h3>
                            {(acc.institution || acc.lastFourDigits) && (
                              <p className="text-xs text-slate-500 mt-0.5 break-words">
                                {acc.institution}
                                {acc.institution && acc.lastFourDigits ? ' · ' : ''}
                                {acc.lastFourDigits ? `•••• ${acc.lastFourDigits}` : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="pt-1 flex items-end justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] text-slate-500 mb-0.5">Saldo Saat Ini</p>
                            <p
                              className={`font-mono text-lg font-bold tabular-nums ${
                                liveBalance >= 0 ? 'text-slate-900' : 'text-red-700'
                              }`}
                            >
                              {formatCurrency(liveBalance, currency)}
                            </p>
                          </div>
                          {onAdjustAccount && (
                            <button
                              type="button"
                              onClick={() => onAdjustAccount(acc)}
                              title={`Sesuaikan saldo ${acc.name}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              Sesuaikan
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <span className="truncate">{acc.notes || 'Saldo awal'}</span>
                        <span className="font-mono tabular-nums shrink-0 ml-2">
                          {formatCurrency(acc.initialBalance, currency)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Hidden / Archived Temporary Accounts Section */}
            {hiddenAccounts.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowHiddenAccounts((v) => !v)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EyeOff className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="text-xs font-semibold text-slate-800">
                      Akun Disembunyikan ({hiddenAccounts.length})
                    </span>
                    <span className="text-xs text-slate-500 hidden sm:inline">
                      · Akun sementara (mis. THR Lebaran) tidak dihitung ke saldo aktif &amp; pilihan transaksi baru
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 whitespace-nowrap shrink-0">
                    {showHiddenAccounts ? 'Tutup' : 'Kelola'}
                    {showHiddenAccounts ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </button>

                {showHiddenAccounts && (
                  <div
                    className={`p-5 pt-4 border-t border-slate-100 grid gap-4 bg-slate-50/60 ${
                      compactView ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {hiddenAccounts.map((acc) => {
                      const liveBalance = accountBalances.get(acc.id) ?? acc.initialBalance;
                      return (
                        <div
                          key={acc.id}
                          className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-100">
                              <span className="text-[11px] font-medium text-slate-500 truncate">
                                {ACCOUNT_TYPE_LABELS[acc.accountType]}
                              </span>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onEditAccount(acc)}
                                  aria-label={`Ubah ${acc.name}`}
                                  className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteItem({ kind: 'account', id: acc.id, name: acc.name })
                                  }
                                  aria-label={`Hapus ${acc.name}`}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-start gap-2.5 mb-3">
                              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 opacity-75">
                                {renderAccountIcon(acc.accountType)}
                              </div>
                              <div className="min-w-0 flex-1">
                                <h3 className="font-display text-sm font-semibold text-slate-700 leading-snug break-words">
                                  {acc.name}
                                </h3>
                                {acc.institution && (
                                  <p className="text-[11px] text-slate-500 mt-0.5 break-words">
                                    {acc.institution}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-end justify-between gap-2 pt-1">
                              <div>
                                <p className="text-[11px] text-slate-500">Saldo Terakhir</p>
                                <p className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
                                  {formatCurrency(liveBalance, currency)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleToggleHidden(acc, false)}
                                disabled={togglingAccountId === acc.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Tampilkan
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Kartu Kredit & Cicilan */}
      <section className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Kartu Kredit &amp; Cicilan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau limit, tagihan berjalan, jatuh tempo, dan atur prioritas urutan dengan panah naik/turun.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddDebt}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-teal-700" />
            Tambah Kartu Hutang / Cicilan
          </button>
        </div>

        {isLoading ? (
          <div className={compactView ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 gap-4'}>
            {[1, 2].map((i) => (
              <div key={i} className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : debts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">
              Belum ada kartu kredit atau cicilan yang dicatat
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-5">
              Catat kartu kredit, PayLater, KPR, atau cicilan kendaraan untuk memantau sisa limit, jadwal jatuh tempo, dan mencatat pembayaran bulanan.
            </p>
            <button
              type="button"
              onClick={onAddDebt}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-teal-700" />
              Tambah Kartu Hutang
            </button>
          </div>
        ) : (
          <div className={compactView ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 gap-4'}>
            {debts.map((debt, index) => {
              const isCC = debt.debtType === 'credit_card';
              const ratio =
                debt.creditLimit > 0
                  ? Math.min(100, Math.round((debt.currentBalance / debt.creditLimit) * 100))
                  : 0;
              const remainingLimit = Math.max(0, debt.creditLimit - debt.currentBalance);
              const isSettled = debt.currentBalance === 0;
              const isFirst = index === 0;
              const isLast = index === debts.length - 1;

              return (
                <div
                  key={debt.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                >
                  <div>
                    {/* Top Toolbar: Priority & Debt Type on left, Actions on right */}
                    <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-100">
                      <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-medium text-slate-500">
                        <span className="font-mono font-semibold text-slate-400 tabular-nums shrink-0">
                          #{index + 1}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="truncate">{DEBT_TYPE_LABELS[debt.debtType]}</span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {debts.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleMoveItem('debt', debt.id, 'up')}
                              disabled={isFirst || reorderingId !== null}
                              title="Naikkan posisi"
                              aria-label={`Naikkan posisi ${debt.name}`}
                              className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleMoveItem('debt', debt.id, 'down')}
                              disabled={isLast || reorderingId !== null}
                              title="Turunkan posisi"
                              aria-label={`Turunkan posisi ${debt.name}`}
                              className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <span aria-hidden="true" className="w-px h-3.5 bg-slate-200 mx-0.5" />
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditDebt(debt)}
                          aria-label={`Ubah ${debt.name}`}
                          className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteItem({ kind: 'debt', id: debt.id, name: debt.name })
                          }
                          aria-label={`Hapus ${debt.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Full-Width Debt Name & Lender */}
                    <div className="flex items-start gap-3 mb-4">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          isCC ? 'bg-rose-50' : 'bg-amber-50'
                        }`}
                      >
                        {isCC ? (
                          <CreditCard className="w-4 h-4 text-rose-700" />
                        ) : (
                          <CalendarClock className="w-4 h-4 text-amber-700" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-sm sm:text-[15px] font-semibold text-slate-900 leading-snug break-words">
                          {debt.name}
                        </h3>
                        {(debt.lender || debt.lastFourDigits) && (
                          <p className="text-xs text-slate-500 mt-0.5 break-words">
                            {debt.lender}
                            {debt.lender && debt.lastFourDigits ? ' · ' : ''}
                            {debt.lastFourDigits ? `•••• ${debt.lastFourDigits}` : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-3">
                      <div>
                        <p className="text-[11px] text-slate-500 mb-0.5">
                          {isCC ? 'Tagihan Terpakai' : 'Sisa Hutang'}
                        </p>
                        <p
                          className={`font-mono text-base font-bold tabular-nums ${
                            isSettled ? 'text-green-700' : 'text-red-700'
                          }`}
                        >
                          {formatCurrency(debt.currentBalance, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 mb-0.5">
                          {isCC ? 'Sisa Limit Tersedia' : 'Cicilan / Bulan'}
                        </p>
                        <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                          {isCC
                            ? formatCurrency(remainingLimit, currency)
                            : formatCurrency(debt.monthlyInstallment, currency)}
                        </p>
                      </div>
                    </div>

                    {/* Utilization / Remaining Progress Bar */}
                    {debt.creditLimit > 0 && (
                      <div className="mb-3">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                          <span>
                            {isCC ? `Pemakaian Limit (${ratio}%)` : `Sisa Pokok (${ratio}%)`}
                          </span>
                          <span className="font-mono tabular-nums">
                            {isCC ? 'Limit' : 'Pokok'}: {formatCurrency(debt.creditLimit, currency)}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              ratio >= 80 ? 'bg-red-600' : ratio >= 50 ? 'bg-amber-600' : 'bg-slate-700'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-500">
                      <span>Jatuh tempo tgl {debt.dueDay}</span>
                      {!isCC && debt.totalTenor > 0 && (
                        <span>
                          {' '}
                          · Tenor <span className="font-mono tabular-nums">{debt.paidTenor}/{debt.totalTenor}</span> bln
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onPayDebt(debt)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isCC ? 'Bayar Tagihan' : 'Bayar Cicilan'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Delete Confirmation Dialog */}
      {confirmDeleteItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-6 shadow-lg">
            <h3 className="font-display text-base font-semibold text-slate-900 mb-2">
              Hapus {confirmDeleteItem.kind === 'account' ? 'Akun' : 'Kartu Hutang'}?
            </h3>
            <p className="text-sm text-slate-600 mb-5">
              Anda yakin ingin menghapus <strong>{confirmDeleteItem.name}</strong>? Riwayat transaksi yang sudah tercatat tidak akan ikut terhapus.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteItem(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
