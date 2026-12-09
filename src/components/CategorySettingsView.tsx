import React, { useMemo, useState } from 'react';
import { MinusCircle, Pencil, Plus, RotateCcw, Tags, X } from 'lucide-react';
import {
  CATEGORY_ICON_OPTIONS,
  CategoryIconGlyph,
  CategoryIconId,
  CategoryLogoPicker,
  getCategoryIconOption,
  getCategoryIconTone,
  resolveCategoryIconId,
} from '../lib/categoryIcons';
import {
  CustomCategoryRecord,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  getActiveCategories,
  getHiddenDefaultCategories,
  INCOME_CATEGORIES,
  TransactionRecord,
  TransactionType,
} from '../types/finance';

interface CategorySettingsViewProps {
  customCategories: CustomCategoryRecord[];
  hiddenCategories: string[];
  categoryIcons: Record<string, string>;
  transactions: TransactionRecord[];
  onAddCategory: (name: string, type: TransactionType, iconId?: CategoryIconId) => Promise<void>;
  onRemoveCustomCategory: (id: string) => Promise<void>;
  onUpdateHiddenCategories: (nextHidden: string[]) => Promise<void>;
  onSetCategoryIcon: (type: TransactionType, name: string, iconId: CategoryIconId) => Promise<void>;
}

export const CategorySettingsView: React.FC<CategorySettingsViewProps> = ({
  customCategories,
  hiddenCategories,
  categoryIcons,
  transactions,
  onAddCategory,
  onRemoveCustomCategory,
  onUpdateHiddenCategories,
  onSetCategoryIcon,
}) => {
  const [activeType, setActiveType] = useState<TransactionType>('expense');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState<CategoryIconId>('utensils');
  const [showNewIconPicker, setShowNewIconPicker] = useState(false);
  const [editingIconTarget, setEditingIconTarget] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeExpenseCats = useMemo(
    () => getActiveCategories('expense', customCategories, hiddenCategories),
    [customCategories, hiddenCategories]
  );
  const activeIncomeCats = useMemo(
    () => getActiveCategories('income', customCategories, hiddenCategories),
    [customCategories, hiddenCategories]
  );

  const activeList = activeType === 'expense' ? activeExpenseCats : activeIncomeCats;
  const hiddenDefaults = useMemo(
    () => getHiddenDefaultCategories(activeType, hiddenCategories),
    [activeType, hiddenCategories]
  );

  const defaultSet = useMemo(
    () =>
      new Set<string>(
        activeType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
      ),
    [activeType]
  );

  const customByNameMap = useMemo(() => {
    const map = new Map<string, CustomCategoryRecord>();
    for (const c of customCategories) {
      if (c.type === activeType) {
        map.set(c.name.toLowerCase(), c);
      }
    }
    return map;
  }, [customCategories, activeType]);

  const txCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transactions) {
      if (t.type === activeType) {
        map.set(t.category, (map.get(t.category) || 0) + 1);
      }
    }
    return map;
  }, [transactions, activeType]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim().slice(0, FIELD_LIMITS.CATEGORY_MAX);
    if (!clean) return;

    setErrorMsg(null);
    const alreadyActive = activeList.some(
      (c) => c.toLowerCase() === clean.toLowerCase()
    );
    if (alreadyActive) {
      setErrorMsg(`Kategori "${clean}" sudah ada di daftar aktif.`);
      return;
    }

    const matchedHiddenDefault = hiddenDefaults.find(
      (h) => h.toLowerCase() === clean.toLowerCase()
    );

    setIsAdding(true);
    try {
      if (matchedHiddenDefault) {
        const key = `${activeType}:${matchedHiddenDefault}`;
        await onUpdateHiddenCategories(hiddenCategories.filter((x) => x !== key));
        await onSetCategoryIcon(activeType, matchedHiddenDefault, newCategoryIcon);
      } else {
        await onAddCategory(clean, activeType, newCategoryIcon);
      }
      setNewCategoryName('');
      setShowNewIconPicker(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambahkan kategori.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveCategory = async (name: string) => {
    if (activeList.length <= 1) {
      setErrorMsg('Minimal harus tersisa 1 kategori aktif untuk setiap jenis transaksi.');
      return;
    }

    setErrorMsg(null);
    setBusyKey(name);
    try {
      const customRecord = customByNameMap.get(name.toLowerCase());
      if (customRecord) {
        await onRemoveCustomCategory(customRecord.id);
      } else if (defaultSet.has(name)) {
        const key = `${activeType}:${name}`;
        if (!hiddenCategories.includes(key)) {
          await onUpdateHiddenCategories([...hiddenCategories, key]);
        }
      }
      if (editingIconTarget === name) {
        setEditingIconTarget(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengurangi kategori.');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePickIconForExisting = async (categoryName: string, iconId: CategoryIconId) => {
    setErrorMsg(null);
    setBusyKey(`icon:${categoryName}`);
    try {
      await onSetCategoryIcon(activeType, categoryName, iconId);
      setEditingIconTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengganti logo kategori.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRestoreDefault = async (name: string) => {
    setErrorMsg(null);
    setBusyKey(`restore:${name}`);
    try {
      const key = `${activeType}:${name}`;
      await onUpdateHiddenCategories(hiddenCategories.filter((x) => x !== key));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memulihkan kategori.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRestoreAllDefaults = async () => {
    setErrorMsg(null);
    setBusyKey('restore-all');
    try {
      const prefix = `${activeType}:`;
      await onUpdateHiddenCategories(
        hiddenCategories.filter((x) => !x.startsWith(prefix))
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memulihkan kategori bawaan.');
    } finally {
      setBusyKey(null);
    }
  };

  const editingTargetIconId = editingIconTarget
    ? resolveCategoryIconId(activeType, editingIconTarget, categoryIcons)
    : 'tag';

  return (
    <div className="space-y-6">
      {/* Header & Type Switch */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <Tags className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Pengaturan Kategori &amp; Logo
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Tambah kategori, atur daftar aktif, dan pilih logo ikon untuk tiap kategori agar transaksi lebih cepat dikenali.
            </p>
          </div>
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0 self-start md:self-auto"
          role="tablist"
          aria-label="Jenis kategori"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeType === 'expense'}
            onClick={() => {
              setActiveType('expense');
              setNewCategoryIcon('utensils');
              setEditingIconTarget(null);
              setErrorMsg(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeType === 'expense'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pengeluaran ({activeExpenseCats.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeType === 'income'}
            onClick={() => {
              setActiveType('income');
              setNewCategoryIcon('wallet');
              setEditingIconTarget(null);
              setErrorMsg(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeType === 'income'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pemasukan ({activeIncomeCats.length})
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Add Category Card with Logo Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Tambah Kategori {activeType === 'income' ? 'Pemasukan' : 'Pengeluaran'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Klik lingkaran logo di kiri untuk memilih dari {CATEGORY_ICON_OPTIONS.length} opsi ikon sebelum menyimpan.
          </p>
        </div>

        <form onSubmit={handleAddSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex items-center gap-2.5 flex-1">
            <button
              type="button"
              onClick={() => setShowNewIconPicker((v) => !v)}
              title="Pilih logo kategori baru"
              aria-label="Pilih logo kategori baru"
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                showNewIconPicker
                  ? 'bg-teal-700 text-white border-teal-700'
                  : `${getCategoryIconTone(newCategoryIcon)} border-slate-200 hover:ring-2 hover:ring-teal-700/20`
              }`}
            >
              <CategoryIconGlyph iconId={newCategoryIcon} className="w-5 h-5" />
            </button>

            <input
              type="text"
              maxLength={FIELD_LIMITS.CATEGORY_MAX}
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder={
                activeType === 'income'
                  ? 'Contoh: Royalty, Sewa Properti, Cashback...'
                  : 'Contoh: Bahan Dimsum, Sedekah, Orang Tua...'
              }
              className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewIconPicker((v) => !v)}
              className="px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {showNewIconPicker
                ? 'Tutup Pilihan Logo'
                : `Logo: ${getCategoryIconOption(newCategoryIcon).label}`}
            </button>
            <button
              type="submit"
              disabled={isAdding || !newCategoryName.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {isAdding ? 'Menambahkan...' : 'Tambah'}
            </button>
          </div>
        </form>

        {showNewIconPicker && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="text-xs font-medium text-slate-600">
              Pilih Logo Kategori ({CATEGORY_ICON_OPTIONS.length} Opsi):
            </p>
            <CategoryLogoPicker
              selectedIconId={newCategoryIcon}
              onSelect={(iconId) => {
                setNewCategoryIcon(iconId);
                setShowNewIconPicker(false);
              }}
            />
          </div>
        )}
      </div>

      {/* Active Categories Interactive Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Kategori {activeType === 'income' ? 'Pemasukan' : 'Pengeluaran'} Aktif
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik lingkaran logo atau tombol &ldquo;Ganti Logo&rdquo; untuk memilih dari {CATEGORY_ICON_OPTIONS.length} logo yang tersedia.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {activeList.length} kategori
          </span>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {activeList.map((name) => {
            const isCustom = customByNameMap.has(name.toLowerCase());
            const usageCount = txCountByCategory.get(name) || 0;
            const isOnlyOneLeft = activeList.length <= 1;
            const isBusy = busyKey === name || busyKey === `icon:${name}`;
            const iconId = resolveCategoryIconId(activeType, name, categoryIcons);
            const iconLabel = getCategoryIconOption(iconId).label;

            return (
              <div
                key={name}
                className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors bg-white"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingIconTarget(name)}
                    title={`Ganti logo ${name}`}
                    aria-label={`Ganti logo ${name}`}
                    className={`w-12 h-12 rounded-full ${getCategoryIconTone(iconId)} border border-slate-200/80 hover:ring-2 hover:ring-teal-700/20 flex items-center justify-center shrink-0 transition-all cursor-pointer relative group`}
                  >
                    <CategoryIconGlyph iconId={iconId} className="w-5 h-5" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 truncate">{name}</p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {isCustom ? 'Mandiri' : 'Bawaan'} · Logo {iconLabel}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                      {usageCount} transaksi tercatat
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingIconTarget(name)}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <Pencil className="w-3 h-3" />
                    Ganti Logo
                  </button>

                  <button
                    type="button"
                    disabled={isOnlyOneLeft || isBusy}
                    onClick={() => handleRemoveCategory(name)}
                    title={
                      isOnlyOneLeft
                        ? 'Minimal harus ada 1 kategori aktif'
                        : `Kurangi kategori ${name}`
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-slate-200 hover:border-red-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <MinusCircle className="w-3.5 h-3.5" />
                    {busyKey === name ? '...' : 'Kurangi'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hidden / Removed Default Categories Recovery Panel */}
      {hiddenDefaults.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Kategori Bawaan yang Dikurangi ({hiddenDefaults.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Anda dapat mengembalikan kategori bawaan kapan saja jika dibutuhkan kembali.
              </p>
            </div>
            <button
              type="button"
              disabled={busyKey === 'restore-all'}
              onClick={handleRestoreAllDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Pulihkan Semua
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {hiddenDefaults.map((name) => (
              <div
                key={name}
                className="px-6 py-3 flex items-center justify-between gap-4 text-sm"
              >
                <span className="text-slate-600">{name}</span>
                <button
                  type="button"
                  disabled={busyKey === `restore:${name}`}
                  onClick={() => handleRestoreDefault(name)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Tambahkan Kembali
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 30-Logo Picker Modal Dialog */}
      {editingIconTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logo-picker-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl shadow-lg overflow-hidden max-h-[88vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 id="logo-picker-title" className="font-display text-base font-semibold text-slate-900">
                  Pilih Logo untuk &ldquo;{editingIconTarget}&rdquo;
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tersedia {CATEGORY_ICON_OPTIONS.length} opsi logo. Klik salah satu untuk langsung menyimpan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingIconTarget(null)}
                aria-label="Tutup pilihan logo"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              <CategoryLogoPicker
                selectedIconId={editingTargetIconId}
                onSelect={(iconId) => void handlePickIconForExisting(editingIconTarget, iconId)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
