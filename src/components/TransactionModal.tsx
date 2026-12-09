import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight, CreditCard, Palette, Plus, Wallet, X } from 'lucide-react';
import {
  CATEGORY_ICON_OPTIONS,
  CategoryIconGlyph,
  CategoryIconId,
  CategoryLogoPicker,
  getCategoryIconTone,
  resolveCategoryIconId,
} from '../lib/categoryIcons';
import {
  AccountType,
  computeAccountBalance,
  CurrencyCode,
  CustomCategoryRecord,
  CustomSourceRecord,
  DebtAccountRecord,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  FinanceAccountInput,
  FinanceAccountRecord,
  formatCurrency,
  getActiveCategories,
  getTodayDateStr,
  PAYMENT_METHODS,
  TransactionInput,
  TransactionRecord,
  TransactionType,
  TransferKind,
  TransferRecord,
} from '../types/finance';

export type ModalEntryMode = 'expense' | 'income' | 'transfer';

interface TransactionModalProps {
  isOpen: boolean;
  initialMode?: ModalEntryMode;
  onClose: () => void;
  onSave: (input: TransactionInput, editingId?: string) => Promise<void>;
  onExecuteTransfer: (params: {
    transferKind: TransferKind;
    fromAccount: FinanceAccountRecord;
    toAccount?: FinanceAccountRecord | null;
    toDebt?: DebtAccountRecord | null;
    amount: number;
    fee: number;
    date: string;
    notes: string;
    incrementTenor: boolean;
    recordAsExpense: boolean;
  }) => Promise<void>;
  onGoToAccounts?: () => void;
  editingTransaction: TransactionRecord | null;
  currency: CurrencyCode;
  defaultMonthKey: string;
  accounts: FinanceAccountRecord[];
  debts: DebtAccountRecord[];
  transactions: TransactionRecord[];
  transfers: TransferRecord[];
  customCategories: CustomCategoryRecord[];
  hiddenCategories?: string[];
  categoryIcons?: Record<string, string>;
  customSources: CustomSourceRecord[];
  onAddCustomCategory: (name: string, type: TransactionType, iconId?: CategoryIconId) => Promise<void>;
  onSetCategoryIcon?: (type: TransactionType, name: string, iconId: CategoryIconId) => Promise<void>;
  onAddCustomSource: (name: string) => Promise<void>;
  onAddQuickAccount: (input: FinanceAccountInput) => Promise<string>;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  initialMode = 'expense',
  onClose,
  onSave,
  onExecuteTransfer,
  onGoToAccounts,
  editingTransaction,
  currency,
  defaultMonthKey,
  accounts,
  debts,
  transactions,
  transfers,
  customCategories,
  hiddenCategories = [],
  categoryIcons = {},
  customSources,
  onAddCustomCategory,
  onSetCategoryIcon,
  onAddCustomSource,
  onAddQuickAccount,
}) => {
  const [entryMode, setEntryMode] = useState<ModalEntryMode>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [sourceSelection, setSourceSelection] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Transfer-specific fields
  const [transferKind, setTransferKind] = useState<TransferKind>('account_to_account');
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [toDebtId, setToDebtId] = useState('');
  const [feeStr, setFeeStr] = useState('0');
  const [incrementTenor, setIncrementTenor] = useState(true);
  const [recordAsExpense, setRecordAsExpense] = useState(false);

  // Inline quick-add category & logo switcher state
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState<CategoryIconId>('utensils');
  const [showNewCatIconGrid, setShowNewCatIconGrid] = useState(false);
  const [showChangeLogoGrid, setShowChangeLogoGrid] = useState(false);
  const [savingNewCat, setSavingNewCat] = useState(false);

  // Inline quick-add funding source state
  const [showNewSource, setShowNewSource] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceKind, setNewSourceKind] = useState<'label' | AccountType>('bank');
  const [newSourceBalance, setNewSourceBalance] = useState('0');
  const [savingNewSource, setSavingNewSource] = useState(false);

  const creditCards = debts.filter((d) => d.debtType === 'credit_card');
  const txType: TransactionType = entryMode === 'income' ? 'income' : 'expense';
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.isHidden), [accounts]);
  const hiddenEditingAccount = useMemo(() => {
    if (!editingTransaction?.accountId) return null;
    return accounts.find((a) => a.id === editingTransaction.accountId && a.isHidden) || null;
  }, [accounts, editingTransaction]);

  const accountBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const acc of accounts) {
      map.set(acc.id, computeAccountBalance(acc, transactions, transfers));
    }
    return map;
  }, [accounts, transactions, transfers]);

  const mergedCategories = useMemo(() => {
    const active = getActiveCategories(txType, customCategories, hiddenCategories);
    if (
      editingTransaction &&
      editingTransaction.type === txType &&
      editingTransaction.category &&
      !active.includes(editingTransaction.category)
    ) {
      return [...active, editingTransaction.category];
    }
    return active.length > 0 ? active : [EXPENSE_CATEGORIES[0]];
  }, [txType, customCategories, hiddenCategories, editingTransaction]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setShowNewCat(false);
    setNewCatName('');
    setNewCatIcon(initialMode === 'income' ? 'wallet' : 'utensils');
    setShowNewCatIconGrid(false);
    setShowChangeLogoGrid(false);
    setShowNewSource(false);
    setNewSourceName('');
    setNewSourceBalance('0');

    if (editingTransaction) {
      setEntryMode(editingTransaction.type);
      setAmountStr(String(editingTransaction.amount));
      setCategory(editingTransaction.category);
      setDescription(editingTransaction.description);
      setDate(editingTransaction.date);
      setPaymentMethod(editingTransaction.paymentMethod);
      setNotes(editingTransaction.notes || '');
      if (editingTransaction.accountId) {
        setSourceSelection(`acc:${editingTransaction.accountId}`);
      } else if (editingTransaction.debtId) {
        setSourceSelection(`debt:${editingTransaction.debtId}`);
      } else {
        setSourceSelection(`std:${editingTransaction.paymentMethod}`);
      }
    } else {
      const today = getTodayDateStr();
      const initialDate = today.startsWith(defaultMonthKey)
        ? today
        : `${defaultMonthKey}-01`;
      const targetMode: ModalEntryMode = initialMode || 'expense';
      const defaultCats = getActiveCategories(
        targetMode === 'income' ? 'income' : 'expense',
        customCategories,
        hiddenCategories
      );
      setEntryMode(targetMode);
      setAmountStr('');
      setCategory(defaultCats[0] || EXPENSE_CATEGORIES[0]);
      setDescription('');
      setDate(initialDate);
      setNotes('');
      setFeeStr('0');
      setTransferKind(activeAccounts.length >= 2 ? 'account_to_account' : debts.length > 0 ? 'account_to_debt' : 'account_to_account');
      setFromAccountId(activeAccounts[0]?.id || '');
      setToAccountId(activeAccounts[1]?.id || '');
      setToDebtId(debts[0]?.id || '');
      if (debts[0]) {
        setIncrementTenor(debts[0].debtType === 'installment');
        setRecordAsExpense(debts[0].debtType === 'installment');
      }
      if (activeAccounts.length > 0) {
        setSourceSelection(`acc:${activeAccounts[0].id}`);
        setPaymentMethod(activeAccounts[0].name);
      } else if (customSources.length > 0) {
        setSourceSelection(`std:${customSources[0].name}`);
        setPaymentMethod(customSources[0].name);
      } else {
        setSourceSelection(`std:${PAYMENT_METHODS[0]}`);
        setPaymentMethod(PAYMENT_METHODS[0]);
      }
    }
  }, [
    isOpen,
    initialMode,
    editingTransaction,
    defaultMonthKey,
    activeAccounts,
    debts,
    customSources,
    customCategories,
    hiddenCategories,
  ]);

  const selectedFrom = activeAccounts.find((a) => a.id === fromAccountId) || null;
  const selectedToAccount = activeAccounts.find((a) => a.id === toAccountId) || null;
  const selectedToDebt = debts.find((d) => d.id === toDebtId) || null;

  useEffect(() => {
    if (transferKind === 'account_to_debt' && selectedToDebt) {
      setIncrementTenor(selectedToDebt.debtType === 'installment');
      setRecordAsExpense(selectedToDebt.debtType === 'installment');
    }
  }, [transferKind, selectedToDebt?.id, selectedToDebt?.debtType]);

  if (!isOpen) return null;

  const handleModeChange = (nextMode: ModalEntryMode) => {
    setEntryMode(nextMode);
    setError(null);
    setShowNewCat(false);
    setShowNewCatIconGrid(false);
    setShowChangeLogoGrid(false);
    setShowNewSource(false);
    if (nextMode !== 'transfer') {
      setNewCatIcon(nextMode === 'income' ? 'wallet' : 'utensils');
      const nextCats = getActiveCategories(nextMode, customCategories, hiddenCategories);
      if (!nextCats.includes(category)) {
        setCategory(nextCats[0] || EXPENSE_CATEGORIES[0]);
      }
      if (nextMode === 'income' && sourceSelection.startsWith('debt:')) {
        if (activeAccounts.length > 0) {
          setSourceSelection(`acc:${activeAccounts[0].id}`);
          setPaymentMethod(activeAccounts[0].name);
        } else {
          setSourceSelection(`std:${PAYMENT_METHODS[0]}`);
          setPaymentMethod(PAYMENT_METHODS[0]);
        }
      }
    }
  };

  const handleSourceChange = (val: string) => {
    setSourceSelection(val);
    if (val.startsWith('acc:')) {
      const id = val.slice(4);
      const found = accounts.find((a) => a.id === id);
      if (found) setPaymentMethod(found.name);
    } else if (val.startsWith('debt:')) {
      const id = val.slice(5);
      const found = creditCards.find((d) => d.id === id);
      if (found) setPaymentMethod(found.name);
    } else if (val.startsWith('std:')) {
      setPaymentMethod(val.slice(4));
    }
  };

  const handleSwapTransferAccounts = () => {
    if (!selectedFrom || !selectedToAccount) return;
    setFromAccountId(selectedToAccount.id);
    setToAccountId(selectedFrom.id);
  };

  const handleQuickAddCategory = async () => {
    const clean = newCatName.trim().slice(0, FIELD_LIMITS.CATEGORY_MAX);
    if (!clean) return;
    setSavingNewCat(true);
    setError(null);
    try {
      await onAddCustomCategory(clean, txType, newCatIcon);
      setCategory(clean);
      setNewCatName('');
      setShowNewCat(false);
      setShowNewCatIconGrid(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    } finally {
      setSavingNewCat(false);
    }
  };

  const handleQuickAddSource = async () => {
    const clean = newSourceName.trim().slice(0, FIELD_LIMITS.PAYMENT_METHOD_MAX);
    if (!clean) return;
    setSavingNewSource(true);
    setError(null);
    try {
      if (newSourceKind === 'label') {
        await onAddCustomSource(clean);
        setSourceSelection(`std:${clean}`);
        setPaymentMethod(clean);
      } else {
        const initBal = Math.max(0, Number(newSourceBalance || '0') || 0);
        const newAccId = await onAddQuickAccount({
          name: clean,
          accountType: newSourceKind,
          institution: '',
          lastFourDigits: '',
          initialBalance: initBal,
          notes: '',
        });
        setSourceSelection(`acc:${newAccId}`);
        setPaymentMethod(clean);
      }
      setNewSourceName('');
      setNewSourceBalance('0');
      setShowNewSource(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah sumber dana.');
    } finally {
      setSavingNewSource(false);
    }
  };

  const parsedAmount = Number(amountStr.replace(/[^0-9.]/g, ''));
  const parsedFee = Math.max(0, Number(feeStr.replace(/[^0-9.]/g, '')) || 0);
  const totalOutflow =
    (Number.isFinite(parsedAmount) ? parsedAmount : 0) +
    (Number.isFinite(parsedFee) ? parsedFee : 0);
  const fromBalance = selectedFrom ? accountBalances.get(selectedFrom.id) ?? 0 : 0;
  const toBalance = selectedToAccount ? accountBalances.get(selectedToAccount.id) ?? 0 : 0;

  const canAccountToAccount = activeAccounts.length >= 2;
  const canAccountToDebt = activeAccounts.length >= 1 && debts.length >= 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Masukkan nominal lebih dari 0.');
      return;
    }
    if (!FIELD_LIMITS.DATE_PATTERN.test(date)) {
      setError('Tanggal tidak valid.');
      return;
    }

    if (entryMode === 'transfer') {
      if (!selectedFrom) {
        setError('Pilih kartu atau akun sumber terlebih dahulu.');
        return;
      }
      if (transferKind === 'account_to_account') {
        if (!selectedToAccount) {
          setError('Pilih kartu atau akun tujuan transfer.');
          return;
        }
        if (selectedToAccount.id === selectedFrom.id) {
          setError('Akun pengirim dan akun tujuan tidak boleh sama.');
          return;
        }
      } else if (!selectedToDebt) {
        setError('Pilih kartu kredit atau cicilan tujuan.');
        return;
      }

      setIsSaving(true);
      try {
        await onExecuteTransfer({
          transferKind,
          fromAccount: selectedFrom,
          toAccount: transferKind === 'account_to_account' ? selectedToAccount : null,
          toDebt: transferKind === 'account_to_debt' ? selectedToDebt : null,
          amount: parsedAmount,
          fee: parsedFee,
          date,
          notes,
          incrementTenor: transferKind === 'account_to_debt' ? incrementTenor : false,
          recordAsExpense: transferKind === 'account_to_debt' ? recordAsExpense : false,
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memproses transfer.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (!description.trim()) {
      setError('Keterangan transaksi wajib diisi.');
      return;
    }

    const accountId = sourceSelection.startsWith('acc:') ? sourceSelection.slice(4) : '';
    const debtId = sourceSelection.startsWith('debt:') ? sourceSelection.slice(5) : '';

    setIsSaving(true);
    try {
      await onSave(
        {
          type: txType,
          amount: parsedAmount,
          category,
          description: description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
          date,
          paymentMethod,
          notes: notes.trim().slice(0, FIELD_LIMITS.NOTES_MAX),
          accountId,
          debtId,
        },
        editingTransaction?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 id="tx-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {editingTransaction ? 'Ubah Transaksi' : 'Catat Transaksi Baru'}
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

          {/* Segmented Type Selector (3 options for new entries, 2 when editing) */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Jenis Catatan
            </label>
            <div
              className={`grid gap-1 p-1 bg-slate-100 rounded-lg ${
                editingTransaction ? 'grid-cols-2' : 'grid-cols-3'
              }`}
            >
              <button
                type="button"
                onClick={() => handleModeChange('expense')}
                className={`py-2 px-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  entryMode === 'expense'
                    ? 'bg-white text-red-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('income')}
                className={`py-2 px-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  entryMode === 'income'
                    ? 'bg-white text-green-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pemasukan
              </button>
              {!editingTransaction && (
                <button
                  type="button"
                  onClick={() => handleModeChange('transfer')}
                  className={`py-2 px-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    entryMode === 'transfer'
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Transfer
                </button>
              )}
            </div>
          </div>

          {entryMode === 'transfer' ? (
            <>
              {/* Transfer Sub-Mode: Antar Akun vs Bayar Hutang/Cicilan */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-50 border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setTransferKind('account_to_account');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    transferKind === 'account_to_account'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0 text-teal-700" />
                  Antar Kartu / Akun
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTransferKind('account_to_debt');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    transferKind === 'account_to_debt'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5 shrink-0 text-teal-700" />
                  Bayar Hutang / Cicilan
                </button>
              </div>

              {transferKind === 'account_to_account' && !canAccountToAccount ? (
                <div className="py-7 px-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50">
                  <Wallet className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-900 mb-1">
                    Butuh minimal 2 kartu / akun untuk transfer
                  </p>
                  <p className="text-xs text-slate-500 mb-4">
                    {activeAccounts.length === 0
                      ? 'Belum ada kartu ATM, rekening, atau dompet aktif yang tersedia.'
                      : 'Baru ada 1 akun aktif terdaftar. Tambahkan atau tampilkan akun lain di menu Akun agar bisa transfer antar akun.'}
                  </p>
                  {onGoToAccounts && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToAccounts();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Buka Menu Akun
                    </button>
                  )}
                </div>
              ) : transferKind === 'account_to_debt' && !canAccountToDebt ? (
                <div className="py-7 px-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50">
                  <CreditCard className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-900 mb-1">
                    {activeAccounts.length === 0
                      ? 'Belum ada akun sumber dana aktif'
                      : 'Belum ada kartu kredit atau cicilan'}
                  </p>
                  <p className="text-xs text-slate-500 mb-4">
                    Pastikan minimal 1 akun aktif (ATM/Dompet) dan 1 kartu hutang/cicilan tersedia di menu Akun.
                  </p>
                  {onGoToAccounts && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToAccounts();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Buka Menu Akun
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Source Account */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="tx-tr-from" className="text-xs font-medium text-slate-600">
                        Dari Kartu / Akun Sumber
                      </label>
                      {selectedFrom && (
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                          Saldo: {formatCurrency(fromBalance, currency)}
                        </span>
                      )}
                    </div>
                    <select
                      id="tx-tr-from"
                      value={fromAccountId}
                      onChange={(e) => {
                        const nextFrom = e.target.value;
                        setFromAccountId(nextFrom);
                        if (nextFrom === toAccountId) {
                          const alt = activeAccounts.find((a) => a.id !== nextFrom);
                          setToAccountId(alt?.id || '');
                        }
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      {activeAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                          {acc.lastFourDigits ? ` (•••• ${acc.lastFourDigits})` : ''} —{' '}
                          {formatCurrency(accountBalances.get(acc.id) ?? 0, currency)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Destination: Account OR Debt */}
                  {transferKind === 'account_to_account' ? (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="tx-tr-to-acc" className="text-xs font-medium text-slate-600">
                          Ke Kartu / Akun Tujuan
                        </label>
                        <button
                          type="button"
                          onClick={handleSwapTransferAccounts}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3 h-3" />
                          Tukar Posisi
                        </button>
                      </div>
                      <select
                        id="tx-tr-to-acc"
                        value={toAccountId}
                        onChange={(e) => setToAccountId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      >
                        {activeAccounts
                          .filter((acc) => acc.id !== fromAccountId)
                          .map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name}
                              {acc.lastFourDigits ? ` (•••• ${acc.lastFourDigits})` : ''} —{' '}
                              {formatCurrency(accountBalances.get(acc.id) ?? 0, currency)}
                            </option>
                          ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="tx-tr-to-debt" className="text-xs font-medium text-slate-600">
                          Ke Kartu Kredit / Cicilan Tujuan
                        </label>
                        {selectedToDebt && (
                          <span className="text-[11px] font-mono text-red-700 tabular-nums">
                            Tagihan: {formatCurrency(selectedToDebt.currentBalance, currency)}
                          </span>
                        )}
                      </div>
                      <select
                        id="tx-tr-to-debt"
                        value={toDebtId}
                        onChange={(e) => setToDebtId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      >
                        {debts.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                            {d.lender ? ` (${d.lender})` : ''} — Sisa:{' '}
                            {formatCurrency(d.currentBalance, currency)}
                          </option>
                        ))}
                      </select>

                      {selectedToDebt && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {selectedToDebt.debtType === 'installment' &&
                            selectedToDebt.monthlyInstallment > 0 && (
                              <button
                                type="button"
                                onClick={() => setAmountStr(String(selectedToDebt.monthlyInstallment))}
                                className="px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer"
                              >
                                Cicilan/bln: {formatCurrency(selectedToDebt.monthlyInstallment, currency)}
                              </button>
                            )}
                          {selectedToDebt.currentBalance > 0 && (
                            <button
                              type="button"
                              onClick={() => setAmountStr(String(selectedToDebt.currentBalance))}
                              className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                            >
                              Lunasi Semua: {formatCurrency(selectedToDebt.currentBalance, currency)}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Nominal, Biaya Admin, Tanggal */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="tx-tr-amount" className="block text-xs font-medium text-slate-600 mb-1.5">
                        Nominal ({currency})
                      </label>
                      <input
                        id="tx-tr-amount"
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={amountStr}
                        onChange={(e) => setAmountStr(e.target.value)}
                        placeholder="500000"
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label htmlFor="tx-tr-fee" className="block text-xs font-medium text-slate-600 mb-1.5">
                        Biaya Admin
                      </label>
                      <input
                        id="tx-tr-fee"
                        type="number"
                        min="0"
                        step="any"
                        value={feeStr}
                        onChange={(e) => setFeeStr(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label htmlFor="tx-tr-date" className="block text-xs font-medium text-slate-600 mb-1.5">
                        Tanggal
                      </label>
                      <input
                        id="tx-tr-date"
                        type="date"
                        required
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      />
                    </div>
                  </div>

                  {transferKind === 'account_to_debt' && selectedToDebt && (
                    <div className="space-y-2 pt-0.5">
                      {selectedToDebt.debtType === 'installment' && selectedToDebt.totalTenor > 0 && (
                        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={incrementTenor}
                            onChange={(e) => setIncrementTenor(e.target.checked)}
                            className="w-4 h-4 accent-teal-700 mt-0.5 shrink-0"
                          />
                          <span>
                            Tambah progres tenor ({selectedToDebt.paidTenor}/{selectedToDebt.totalTenor}{' '}
                            menjadi {Math.min(selectedToDebt.totalTenor, selectedToDebt.paidTenor + 1)}/
                            {selectedToDebt.totalTenor} bulan)
                          </span>
                        </label>
                      )}
                      <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={recordAsExpense}
                          onChange={(e) => setRecordAsExpense(e.target.checked)}
                          className="w-4 h-4 accent-teal-700 mt-0.5 shrink-0"
                        />
                        <span>
                          Catat juga ke pengeluaran bulanan (Tagihan &amp; Cicilan)
                        </span>
                      </label>
                    </div>
                  )}

                  <div>
                    <label htmlFor="tx-tr-notes" className="block text-xs font-medium text-slate-600 mb-1.5">
                      Catatan (Opsional)
                    </label>
                    <input
                      id="tx-tr-notes"
                      type="text"
                      maxLength={300}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Contoh: Pindah saldo topup e-wallet / bayar tagihan"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>

                  {/* Live Balance Simulation */}
                  {Number.isFinite(parsedAmount) && parsedAmount > 0 && selectedFrom && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600 truncate">{selectedFrom.name}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          <span className="text-slate-400">{formatCurrency(fromBalance, currency)}</span>
                          <ArrowRight className="w-3 h-3 inline text-slate-400 mx-1" />
                          <span
                            className={`font-semibold ${
                              fromBalance - totalOutflow >= 0 ? 'text-slate-900' : 'text-red-700'
                            }`}
                          >
                            {formatCurrency(fromBalance - totalOutflow, currency)}
                          </span>
                        </span>
                      </div>

                      {transferKind === 'account_to_account' && selectedToAccount && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-600 truncate">{selectedToAccount.name}</span>
                          <span className="font-mono tabular-nums shrink-0">
                            <span className="text-slate-400">{formatCurrency(toBalance, currency)}</span>
                            <ArrowRight className="w-3 h-3 inline text-slate-400 mx-1" />
                            <span className="font-semibold text-green-700">
                              {formatCurrency(toBalance + parsedAmount, currency)}
                            </span>
                          </span>
                        </div>
                      )}

                      {transferKind === 'account_to_debt' && selectedToDebt && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-600 truncate">{selectedToDebt.name}</span>
                          <span className="font-mono tabular-nums shrink-0">
                            <span className="text-slate-400">
                              {formatCurrency(selectedToDebt.currentBalance, currency)}
                            </span>
                            <ArrowRight className="w-3 h-3 inline text-slate-400 mx-1" />
                            <span className="font-semibold text-teal-700">
                              {formatCurrency(
                                Math.max(0, selectedToDebt.currentBalance - parsedAmount),
                                currency
                              )}
                            </span>
                          </span>
                        </div>
                      )}
                    </div>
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
                      disabled={isSaving}
                      className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isSaving
                        ? 'Memproses...'
                        : transferKind === 'account_to_account'
                          ? 'Simpan Transfer'
                          : 'Bayar & Catat'}
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-600 mb-1.5">
                    Nominal ({currency})
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    placeholder="Contoh: 150000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                  {Number.isFinite(parsedAmount) && parsedAmount > 0 && (
                    <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                      {formatCurrency(parsedAmount, currency)}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-date" className="block text-xs font-medium text-slate-600 mb-1.5">
                    Tanggal
                  </label>
                  <input
                    id="tx-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tx-desc" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Keterangan
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    txType === 'income'
                      ? 'Contoh: Gaji bulanan atau pembayaran klien'
                      : 'Contoh: Makan siang, listrik bulanan, bensin'
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              {/* Interactive 4-Column Category Icon Grid */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-600">
                    Pilih Kategori
                  </span>
                  {onSetCategoryIcon && category && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowChangeLogoGrid((v) => !v);
                        setShowNewCat(false);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                    >
                      <Palette className="w-3.5 h-3.5" />
                      {showChangeLogoGrid ? 'Tutup Pilihan Logo' : `Ganti Logo "${category}"`}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {mergedCategories.map((cat) => {
                    const isSelected = category === cat;
                    const iconId = resolveCategoryIconId(txType, cat, categoryIcons);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        aria-pressed={isSelected}
                        className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-teal-50/70 border-teal-700 text-teal-900'
                            : 'bg-white border-transparent hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span
                          className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                            isSelected
                              ? 'bg-teal-700 text-white shadow-xs'
                              : getCategoryIconTone(iconId)
                          }`}
                        >
                          <CategoryIconGlyph iconId={iconId} className="w-5 h-5" />
                        </span>
                        <span className="text-[11px] leading-tight text-center font-medium line-clamp-2 w-full">
                          {cat}
                        </span>
                      </button>
                    );
                  })}

                  {/* Quick Add Category Tile */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewCat((v) => !v);
                      setShowChangeLogoGrid(false);
                    }}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-colors cursor-pointer ${
                      showNewCat
                        ? 'bg-teal-50/70 border-teal-700 text-teal-900'
                        : 'bg-white border-transparent hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <span className="w-11 h-11 rounded-full border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-600">
                      <Plus className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] leading-tight text-center font-medium">
                      Tambah
                    </span>
                  </button>
                </div>

                {/* Change Logo Grid for Selected Category (30 options) */}
                {showChangeLogoGrid && onSetCategoryIcon && category && (
                  <div className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-800">
                        Pilih Logo untuk &ldquo;{category}&rdquo; ({CATEGORY_ICON_OPTIONS.length} opsi)
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowChangeLogoGrid(false)}
                        className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Tutup
                      </button>
                    </div>
                    <CategoryLogoPicker
                      compact
                      selectedIconId={resolveCategoryIconId(txType, category, categoryIcons)}
                      onSelect={(iconId) => {
                        void onSetCategoryIcon(txType, category, iconId);
                        setShowChangeLogoGrid(false);
                      }}
                    />
                  </div>
                )}

                {/* Inline New Category Creator with Logo Selection */}
                {showNewCat && (
                  <div className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewCatIconGrid((v) => !v)}
                        title="Pilih logo kategori baru"
                        aria-label="Pilih logo kategori baru"
                        className={`w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center shrink-0 hover:ring-2 hover:ring-teal-700/20 transition-all cursor-pointer ${getCategoryIconTone(newCatIcon)}`}
                      >
                        <CategoryIconGlyph iconId={newCatIcon} className="w-4 h-4" />
                      </button>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.CATEGORY_MAX}
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder={`Kategori ${txType === 'income' ? 'pemasukan' : 'pengeluaran'} baru...`}
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                      />
                      <button
                        type="button"
                        onClick={handleQuickAddCategory}
                        disabled={savingNewCat || !newCatName.trim()}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {savingNewCat ? '...' : 'Simpan'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Klik ikon di kiri untuk memilih logo ({CATEGORY_ICON_OPTIONS.length} opsi)</span>
                      <button
                        type="button"
                        onClick={() => setShowNewCatIconGrid((v) => !v)}
                        className="font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                      >
                        {showNewCatIconGrid ? 'Sembunyikan Logo' : 'Pilih Logo'}
                      </button>
                    </div>

                    {showNewCatIconGrid && (
                      <CategoryLogoPicker
                        compact
                        selectedIconId={newCatIcon}
                        onSelect={(iconId) => {
                          setNewCatIcon(iconId);
                          setShowNewCatIconGrid(false);
                        }}
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Funding Source & Inline Creator */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="tx-method" className="text-xs font-medium text-slate-600">
                    {txType === 'income' ? 'Masuk ke Akun / Sumber Dana' : 'Sumber Dana / Kartu'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewSource((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {showNewSource ? 'Tutup' : 'Tambah Sumber Dana'}
                  </button>
                </div>
                <select
                  id="tx-method"
                  value={sourceSelection}
                  onChange={(e) => handleSourceChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {(activeAccounts.length > 0 || hiddenEditingAccount) && (
                    <optgroup label="Akun & Dompet Anda">
                      {activeAccounts.map((acc) => (
                        <option key={acc.id} value={`acc:${acc.id}`}>
                          {acc.name} {acc.institution ? `(${acc.institution})` : ''}
                        </option>
                      ))}
                      {hiddenEditingAccount && (
                        <option value={`acc:${hiddenEditingAccount.id}`}>
                          {hiddenEditingAccount.name} (Disembunyikan)
                        </option>
                      )}
                    </optgroup>
                  )}
                  {txType === 'expense' && creditCards.length > 0 && (
                    <optgroup label="Kartu Kredit Anda">
                      {creditCards.map((cc) => (
                        <option key={cc.id} value={`debt:${cc.id}`}>
                          {cc.name} {cc.lastFourDigits ? `(•••• ${cc.lastFourDigits})` : ''}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {customSources.length > 0 && (
                    <optgroup label="Sumber Dana Kustom">
                      {customSources.map((src) => (
                        <option key={src.id} value={`std:${src.name}`}>
                          {src.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Metode Umum">
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={`std:${m}`}>
                        {m}
                      </option>
                    ))}
                  </optgroup>
                </select>

                {showNewSource && (
                  <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.PAYMENT_METHOD_MAX}
                        value={newSourceName}
                        onChange={(e) => setNewSourceName(e.target.value)}
                        placeholder="Nama sumber (mis. Bank Jago)"
                        className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                      />
                      <select
                        value={newSourceKind}
                        onChange={(e) => setNewSourceKind(e.target.value as 'label' | AccountType)}
                        className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                      >
                        <option value="bank">Akun Kartu ATM / Bank</option>
                        <option value="ewallet">Dompet Digital (E-Wallet)</option>
                        <option value="cash">Dompet Tunai</option>
                        <option value="label">Sumber Dana Umum (Tanpa Saldo)</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      {newSourceKind !== 'label' ? (
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={newSourceBalance}
                          onChange={(e) => setNewSourceBalance(e.target.value)}
                          placeholder={`Saldo awal (${currency})`}
                          className="flex-1 px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                        />
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          Tersimpan sebagai pilihan sumber dana cepat
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={handleQuickAddSource}
                        disabled={savingNewSource || !newSourceName.trim()}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {savingNewSource ? '...' : 'Tambah Sumber'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="tx-notes" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  id="tx-notes"
                  rows={2}
                  maxLength={FIELD_LIMITS.NOTES_MAX}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Detail tambahan atau nomor referensi"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 resize-none"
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
                  {isSaving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
