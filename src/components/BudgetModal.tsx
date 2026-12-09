import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  CategoryBudgetRecord,
  CurrencyCode,
  CustomCategoryRecord,
  EXPENSE_CATEGORIES,
  formatCurrency,
  formatMonthLabel,
  getActiveCategories,
} from '../types/finance';

interface BudgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  monthKey: string;
  currency: CurrencyCode;
  categoryBudgets: CategoryBudgetRecord[];
  customCategories: CustomCategoryRecord[];
  hiddenCategories?: string[];
  onSaveCategoryBudget: (category: string, limitAmount: number) => Promise<void>;
}

export const BudgetModal: React.FC<BudgetModalProps> = ({
  isOpen,
  onClose,
  monthKey,
  currency,
  categoryBudgets,
  customCategories,
  hiddenCategories = [],
  onSaveCategoryBudget,
}) => {
  const expenseCategories = useMemo(
    () => getActiveCategories('expense', customCategories, hiddenCategories),
    [customCategories, hiddenCategories]
  );

  const [selectedCategory, setSelectedCategory] = useState<string>(
    expenseCategories[0] || EXPENSE_CATEGORIES[0]
  );
  const [limitStr, setLimitStr] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (expenseCategories.length > 0 && !expenseCategories.includes(selectedCategory)) {
      setSelectedCategory(expenseCategories[0]);
    }
  }, [expenseCategories, selectedCategory]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const existing = categoryBudgets.find(
      (b) => b.monthKey === monthKey && b.category === selectedCategory
    );
    setLimitStr(existing ? String(existing.limitAmount) : '');
  }, [isOpen, monthKey, selectedCategory, categoryBudgets]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const val = Number(limitStr || '0');
    if (!Number.isFinite(val) || val < 0) {
      setError('Batas anggaran tidak boleh negatif.');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveCategoryBudget(selectedCategory, val);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan anggaran.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="budget-modal-title" className="font-display text-lg font-semibold text-slate-900">
              Atur Anggaran Kategori
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{formatMonthLabel(monthKey)}</p>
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
            <label htmlFor="budget-cat" className="block text-xs font-medium text-slate-600 mb-1.5">
              Kategori Pengeluaran
            </label>
            <select
              id="budget-cat"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {expenseCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="budget-limit" className="block text-xs font-medium text-slate-600 mb-1.5">
              Batas Maksimal ({currency})
            </label>
            <input
              id="budget-limit"
              type="number"
              min="0"
              step="any"
              value={limitStr}
              onChange={(e) => setLimitStr(e.target.value)}
              placeholder="0 untuk tanpa batas"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            {Number(limitStr) > 0 && (
              <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                {formatCurrency(Number(limitStr), currency)}
              </p>
            )}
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
              {isSaving ? 'Menyimpan...' : 'Simpan Anggaran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
