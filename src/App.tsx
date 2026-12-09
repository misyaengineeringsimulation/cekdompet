import { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  FileUp,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Mail,
  Menu,
  Plus,
  Settings,
  Tags,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandLogo } from './components/BrandLogo';
import { GoogleSignInScreen } from './components/GoogleSignInScreen';
import { MonthlyCharts } from './components/MonthlyCharts';
import { TransactionTable } from './components/TransactionTable';
import { ModalEntryMode, TransactionModal } from './components/TransactionModal';
import { EmailReportModal } from './components/EmailReportModal';
import { BudgetModal } from './components/BudgetModal';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { AccountsDebtsView } from './components/AccountsDebtsView';
import { AccountModal } from './components/AccountModal';
import { DebtModal } from './components/DebtModal';
import { PayDebtModal } from './components/PayDebtModal';
import { ExcelImportView } from './components/ExcelImportView';
import { CategorySettingsView } from './components/CategorySettingsView';
import { googleSignIn, initAuth, logout } from './lib/firebase';
import {
  addCustomCategory,
  addCustomSource,
  addDebtAccount,
  addFinanceAccount,
  addTransaction,
  addTransactionsBulk,
  createEmailLog,
  deleteCustomCategory,
  deleteCustomSource,
  deleteDebtAccount,
  deleteFinanceAccount,
  deleteTransaction,
  deleteTransfer,
  ensureUserProfile,
  executeTransfer,
  markAutoEmailSent,
  recordDebtPayment,
  subscribeCategoryBudgets,
  subscribeCustomCategories,
  subscribeCustomSources,
  subscribeDebtAccounts,
  subscribeEmailLogs,
  subscribeFinanceAccounts,
  subscribeTransactions,
  subscribeTransfers,
  subscribeUserProfile,
  toggleFinanceAccountHidden,
  updateAutoEmailSettings,
  updateCategoryIcons,
  updateDebtAccount,
  updateFinanceAccount,
  updateHiddenCategories,
  updateProfileSettings,
  updateTransaction,
  upsertCategoryBudget,
} from './lib/financeService';
import { CategoryIconId } from './lib/categoryIcons';
import { computeMonthlySummary, downloadMonthlyExcel } from './lib/excelExport';
import {
  CategoryBudgetRecord,
  computeAccountBalance,
  CurrencyCode,
  CustomCategoryRecord,
  CustomSourceRecord,
  DebtAccountInput,
  DebtAccountRecord,
  EmailLogRecord,
  EmailMode,
  EXPENSE_CATEGORIES,
  FinanceAccountInput,
  FinanceAccountRecord,
  formatCurrency,
  formatMonthLabel,
  getCurrentMonthKey,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  shiftMonthKey,
  TransactionInput,
  TransactionRecord,
  TransactionType,
  TransferKind,
  TransferRecord,
  UserProfile,
} from './types/finance';

type ActiveTab =
  | 'overview'
  | 'transactions'
  | 'accounts'
  | 'reports'
  | 'import'
  | 'settings'
  | 'categories';

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [accounts, setAccounts] = useState<FinanceAccountRecord[]>([]);
  const [debts, setDebts] = useState<DebtAccountRecord[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategoryRecord[]>([]);
  const [customSources, setCustomSources] = useState<CustomSourceRecord[]>([]);
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudgetRecord[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogRecord[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalInitialMode, setTxModalInitialMode] = useState<ModalEntryMode>('expense');
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [deletingTx, setDeletingTx] = useState<TransactionRecord | null>(null);
  const [deletingTransfer, setDeletingTransfer] = useState<TransferRecord | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinanceAccountRecord | null>(null);
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtAccountRecord | null>(null);
  const [payingDebt, setPayingDebt] = useState<DebtAccountRecord | null>(null);

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailModalMonth, setEmailModalMonth] = useState<string>(getCurrentMonthKey());
  const [emailModalMode, setEmailModalMode] = useState<EmailMode>('manual');

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = initAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setTransactions([]);
        setAccounts([]);
        setDebts([]);
        setTransfers([]);
        setCustomCategories([]);
        setCustomSources([]);
        setCategoryBudgets([]);
        setEmailLogs([]);
        setIsLoadingData(false);
      }
    });
    return unsubscribe;
  }, []);

  // Gate Firestore subscriptions strictly on authReady & authUser
  useEffect(() => {
    if (!authReady || !authUser) return;
    let active = true;
    let unsubProfile: (() => void) | undefined;
    let unsubTx: (() => void) | undefined;
    let unsubAccounts: (() => void) | undefined;
    let unsubDebts: (() => void) | undefined;
    let unsubTransfers: (() => void) | undefined;
    let unsubCats: (() => void) | undefined;
    let unsubSources: (() => void) | undefined;
    let unsubBudgets: (() => void) | undefined;
    let unsubLogs: (() => void) | undefined;

    setIsLoadingData(true);

    ensureUserProfile(authUser)
      .then((initialProfile) => {
        if (!active) return;
        setProfile(initialProfile);

        unsubProfile = subscribeUserProfile(authUser.uid, (p) => {
          setProfile(p);
        });
        unsubTx = subscribeTransactions(authUser.uid, (items) => {
          setTransactions(items);
          setIsLoadingData(false);
        });
        unsubAccounts = subscribeFinanceAccounts(authUser.uid, (items) => {
          setAccounts(items);
        });
        unsubDebts = subscribeDebtAccounts(authUser.uid, (items) => {
          setDebts(items);
        });
        unsubTransfers = subscribeTransfers(authUser.uid, (items) => {
          setTransfers(items);
        });
        unsubCats = subscribeCustomCategories(authUser.uid, (items) => {
          setCustomCategories(items);
        });
        unsubSources = subscribeCustomSources(authUser.uid, (items) => {
          setCustomSources(items);
        });
        unsubBudgets = subscribeCategoryBudgets(authUser.uid, (items) => {
          setCategoryBudgets(items);
        });
        unsubLogs = subscribeEmailLogs(authUser.uid, (items) => {
          setEmailLogs(items);
        });
      })
      .catch((err) => {
        console.error('Failed to initialize user workspace:', err);
        setIsLoadingData(false);
      });

    return () => {
      active = false;
      unsubProfile?.();
      unsubTx?.();
      unsubAccounts?.();
      unsubDebts?.();
      unsubTransfers?.();
      unsubCats?.();
      unsubSources?.();
      unsubBudgets?.();
      unsubLogs?.();
    };
  }, [authReady, authUser]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await googleSignIn();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan akun Google. Pastikan pop-up browser tidak diblokir.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
  };

  const currency: CurrencyCode = profile?.currency || 'IDR';

  const summary = useMemo(
    () => computeMonthlySummary(selectedMonth, transactions, categoryBudgets),
    [selectedMonth, transactions, categoryBudgets]
  );

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.isHidden),
    [accounts]
  );
  const hiddenAccountsCount = accounts.length - activeAccounts.length;

  const totalAccountBalance = useMemo(
    () =>
      activeAccounts.reduce(
        (sum, a) => sum + computeAccountBalance(a, transactions, transfers),
        0
      ),
    [activeAccounts, transactions, transfers]
  );

  const totalDebtBalance = useMemo(
    () => debts.reduce((sum, d) => sum + d.currentBalance, 0),
    [debts]
  );

  const netWorthBalance = totalAccountBalance - totalDebtBalance;

  // Check if auto-email monthly schedule is due for the previous month
  const now = new Date();
  const currentMonthKey = getCurrentMonthKey(now);
  const previousMonthKey = shiftMonthKey(currentMonthKey, -1);
  const isAutoEmailDue = useMemo(() => {
    if (!profile || !profile.autoEmailEnabled) return false;
    if (now.getDate() < profile.autoEmailDay) return false;
    return profile.lastAutoSentMonth !== previousMonthKey;
  }, [profile, previousMonthKey, now]);

  const handleSaveTransaction = async (input: TransactionInput, editingId?: string) => {
    if (!authUser) return;
    if (editingId) {
      await updateTransaction(authUser.uid, editingId, input);
      showToast('Catatan transaksi diperbarui.');
    } else {
      await addTransaction(authUser.uid, input);
      showToast('Transaksi berhasil dicatat.');
      setSelectedMonth(input.date.slice(0, 7));
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!authUser) return;
    await deleteTransaction(authUser.uid, id);
    showToast('Catatan transaksi dihapus.');
  };

  const handleSaveAccount = async (input: FinanceAccountInput, editingId?: string) => {
    if (!authUser) return;
    if (editingId) {
      await updateFinanceAccount(authUser.uid, editingId, input);
      showToast('Akun & dompet diperbarui.');
    } else {
      await addFinanceAccount(authUser.uid, input);
      showToast('Akun & dompet ditambahkan.');
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (!authUser) return;
    await deleteFinanceAccount(authUser.uid, id);
    showToast('Akun dihapus.');
  };

  const handleToggleAccountHidden = async (
    acc: FinanceAccountRecord,
    nextHidden: boolean
  ) => {
    if (!authUser) return;
    await toggleFinanceAccountHidden(authUser.uid, acc.id, nextHidden);
    showToast(
      nextHidden
        ? `Akun "${acc.name}" disembunyikan dari daftar aktif.`
        : `Akun "${acc.name}" ditampilkan kembali.`
    );
  };

  const handleSaveDebt = async (input: DebtAccountInput, editingId?: string) => {
    if (!authUser) return;
    if (editingId) {
      await updateDebtAccount(authUser.uid, editingId, input);
      showToast('Kartu hutang diperbarui.');
    } else {
      await addDebtAccount(authUser.uid, input);
      showToast('Kartu hutang ditambahkan.');
    }
  };

  const handleDeleteDebt = async (id: string) => {
    if (!authUser) return;
    await deleteDebtAccount(authUser.uid, id);
    showToast('Kartu hutang dihapus.');
  };

  const handleConfirmDebtPayment = async (params: {
    debt: DebtAccountRecord;
    payAmount: number;
    date: string;
    sourceAccount: FinanceAccountRecord | null;
    recordExpenseTransaction: boolean;
    incrementTenor: boolean;
  }) => {
    if (!authUser) return;
    await recordDebtPayment({
      uid: authUser.uid,
      ...params,
    });
    showToast(`Pembayaran ${params.debt.name} berhasil dicatat.`);
  };

  const handleExecuteTransfer = async (params: {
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
  }) => {
    if (!authUser) return;
    await executeTransfer({
      uid: authUser.uid,
      ...params,
    });
    const targetName =
      params.transferKind === 'account_to_account'
        ? params.toAccount?.name
        : params.toDebt?.name;
    showToast(
      params.transferKind === 'account_to_account'
        ? `Transfer dari ${params.fromAccount.name} ke ${targetName} berhasil dicatat.`
        : `Pembayaran ${targetName} dari ${params.fromAccount.name} berhasil dicatat.`
    );
    setSelectedMonth(params.date.slice(0, 7));
  };

  const handleDeleteTransfer = async (transfer: TransferRecord) => {
    if (!authUser) return;
    await deleteTransfer(authUser.uid, transfer);
    showToast('Transfer dibatalkan dan saldo dikembalikan.');
  };

  const handleSaveCategoryBudget = async (category: string, limitAmount: number) => {
    if (!authUser) return;
    await upsertCategoryBudget(authUser.uid, category, selectedMonth, limitAmount);
    showToast(`Anggaran ${category} tersimpan.`);
  };

  const hiddenCategories = profile?.hiddenCategories || [];
  const categoryIcons = profile?.categoryIcons || {};

  const handleSetCategoryIcon = async (
    type: TransactionType,
    name: string,
    iconId: CategoryIconId
  ) => {
    if (!authUser) return;
    const key = `${type}:${name}`;
    await updateCategoryIcons(authUser.uid, {
      ...categoryIcons,
      [key]: iconId,
    });
    showToast(`Logo kategori "${name}" diperbarui.`);
  };

  const handleAddCustomCategory = async (
    name: string,
    type: TransactionType,
    iconId?: CategoryIconId
  ) => {
    if (!authUser) return;
    const hiddenKey = `${type}:${name}`;
    if (hiddenCategories.includes(hiddenKey)) {
      await updateHiddenCategories(
        authUser.uid,
        hiddenCategories.filter((x) => x !== hiddenKey)
      );
    } else {
      await addCustomCategory(authUser.uid, name, type);
    }
    if (iconId) {
      await updateCategoryIcons(authUser.uid, {
        ...categoryIcons,
        [hiddenKey]: iconId,
      });
    }
    showToast(`Kategori "${name}" ditambahkan.`);
  };

  const handleDeleteCustomCategory = async (id: string) => {
    if (!authUser) return;
    await deleteCustomCategory(authUser.uid, id);
    showToast('Kategori dikurangi dari daftar.');
  };

  const handleUpdateHiddenCategories = async (nextHidden: string[]) => {
    if (!authUser) return;
    await updateHiddenCategories(authUser.uid, nextHidden);
    showToast('Daftar kategori diperbarui.');
  };

  const handleAddCustomSource = async (name: string) => {
    if (!authUser) return;
    await addCustomSource(authUser.uid, name);
    showToast(`Sumber dana "${name}" ditambahkan.`);
  };

  const handleDeleteCustomSource = async (id: string) => {
    if (!authUser) return;
    await deleteCustomSource(authUser.uid, id);
    showToast('Sumber dana kustom dihapus.');
  };

  const handleAddQuickAccount = async (input: FinanceAccountInput): Promise<string> => {
    if (!authUser) throw new Error('Belum masuk akun.');
    const id = await addFinanceAccount(authUser.uid, input);
    showToast(`Akun "${input.name}" ditambahkan.`);
    return id;
  };

  const handleBulkImportTransactions = async (params: {
    inputs: TransactionInput[];
    autoRegisterMetadata: boolean;
  }): Promise<{ savedCount: number; latestMonthKey: string | null }> => {
    if (!authUser) throw new Error('Belum masuk akun.');
    const savedCount = await addTransactionsBulk(authUser.uid, params.inputs);

    if (params.autoRegisterMetadata && savedCount > 0) {
      const existingExpenseSet = new Set<string>([
        ...EXPENSE_CATEGORIES,
        ...customCategories.filter((c) => c.type === 'expense').map((c) => c.name),
      ]);
      const existingIncomeSet = new Set<string>([
        ...INCOME_CATEGORIES,
        ...customCategories.filter((c) => c.type === 'income').map((c) => c.name),
      ]);
      const existingSourceSet = new Set<string>([
        ...PAYMENT_METHODS,
        ...accounts.map((a) => a.name),
        ...customSources.map((s) => s.name),
      ]);

      const pendingCategoryAdds: Array<{ name: string; type: TransactionType }> = [];
      const pendingSourceAdds: string[] = [];

      for (const item of params.inputs) {
        if (item.type === 'expense' && !existingExpenseSet.has(item.category)) {
          existingExpenseSet.add(item.category);
          pendingCategoryAdds.push({ name: item.category, type: 'expense' });
        } else if (item.type === 'income' && !existingIncomeSet.has(item.category)) {
          existingIncomeSet.add(item.category);
          pendingCategoryAdds.push({ name: item.category, type: 'income' });
        }
        if (item.paymentMethod && !existingSourceSet.has(item.paymentMethod)) {
          existingSourceSet.add(item.paymentMethod);
          pendingSourceAdds.push(item.paymentMethod);
        }
      }

      await Promise.all([
        ...pendingCategoryAdds.map((c) => addCustomCategory(authUser.uid, c.name, c.type)),
        ...pendingSourceAdds.map((s) => addCustomSource(authUser.uid, s)),
      ]);
    }

    const monthKeys = params.inputs.map((i) => i.date.slice(0, 7)).sort();
    const latestMonthKey = monthKeys.length > 0 ? monthKeys[monthKeys.length - 1] : null;
    showToast(`${savedCount} transaksi hasil analisa Excel berhasil disimpan.`);
    return { savedCount, latestMonthKey };
  };

  const handleDownloadExcel = () => {
    if (!profile) return;
    const filename = downloadMonthlyExcel({
      monthKey: selectedMonth,
      transactions,
      categoryBudgets,
      accounts: activeAccounts,
      debts,
      transfers,
      currency,
      userName: profile.displayName,
      userEmail: profile.email,
    });
    showToast(`File Excel diunduh: ${filename}`);
  };

  const openEmailModalFor = (monthKey: string, mode: EmailMode) => {
    setEmailModalMonth(monthKey);
    setEmailModalMode(mode);
    setEmailModalOpen(true);
  };

  const handleEmailSentSuccess = async (payload: {
    monthKey: string;
    recipientEmail: string;
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
    transactionCount: number;
    mode: EmailMode;
  }) => {
    if (!authUser) return;
    await createEmailLog(authUser.uid, payload);
    if (payload.mode === 'auto' || payload.monthKey === previousMonthKey) {
      await markAutoEmailSent(authUser.uid, payload.monthKey);
    }
    showToast(`Laporan ${formatMonthLabel(payload.monthKey)} terkirim ke ${payload.recipientEmail}.`);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f6f8fa] flex items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-sm text-slate-600 font-medium">
          <BrandLogo size={28} />
          <span>Memuat Cek Dompetku...</span>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <GoogleSignInScreen
        onSignIn={handleGoogleLogin}
        isLoading={isSigningIn}
        errorMessage={authError}
      />
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'transactions', label: 'Transaksi', icon: ListOrdered },
    { id: 'accounts', label: 'Akun', icon: Wallet },
    { id: 'categories', label: 'Pengaturan Kategori', icon: Tags },
    { id: 'reports', label: 'Laporan Bulanan', icon: BarChart3 },
    { id: 'import', label: 'Impor Excel', icon: FileUp },
    { id: 'settings', label: 'Pengaturan & Email', icon: Settings },
  ];

  const tabTitles: Record<ActiveTab, string> = {
    overview: 'Ringkasan',
    transactions: 'Transaksi',
    accounts: 'Akun',
    categories: 'Pengaturan Kategori',
    reports: 'Laporan Bulanan',
    import: 'Impor Excel',
    settings: 'Pengaturan & Email',
  };

  const activeTitle = tabTitles[activeTab] || 'Ringkasan';

  return (
    <div className="min-h-screen bg-[#f6f8fa] text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka menu navigasi"
            className="p-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <BrandLogo size={28} />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Cek Dompetku
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingTx(null);
            setTxModalInitialMode('expense');
            setTxModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Catat
        </button>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (260px desktop) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-auto h-screen w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrandLogo size={32} />
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
                Cek Dompetku
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-4 space-y-1" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 font-semibold border border-teal-200/70'
                      : 'border border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-500'}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Profile Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {profile?.displayName || authUser.displayName || 'Pengguna'}
            </p>
            <p className="text-xs text-slate-500 truncate">{authUser.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop & Mobile Top Workspace Header */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <h1 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
              {activeTitle}
            </h1>
            <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
              /
            </span>
            {/* Month Stepper */}
            <div className="inline-flex items-center gap-1 border border-slate-200 rounded-lg bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                aria-label="Bulan sebelumnya"
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-md transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 sm:px-3 text-xs font-semibold text-slate-800 min-w-[116px] sm:min-w-[130px] text-center whitespace-nowrap">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                aria-label="Bulan berikutnya"
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-md transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadExcel}
              title="Ekspor Excel"
              aria-label="Ekspor Excel"
              className="p-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-teal-700 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openEmailModalFor(selectedMonth, 'manual')}
              title="Kirim Email"
              aria-label="Kirim Email"
              className="p-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-teal-700 transition-colors cursor-pointer"
            >
              <Mail className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-teal-700" />
              Ekspor Excel
            </button>
            <button
              type="button"
              onClick={() => openEmailModalFor(selectedMonth, 'manual')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mail className="w-4 h-4 text-teal-700" />
              Kirim Email
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setTxModalInitialMode('expense');
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Transaksi
            </button>
          </div>
        </div>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
          {/* Toast Feedback */}
          {toastMsg && (
            <div
              role="status"
              className="p-3.5 bg-teal-50 border border-teal-200 rounded-lg flex items-center gap-2.5 text-sm text-teal-900"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* Auto-Email Monthly Schedule Banner */}
          {isAutoEmailDue && profile && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-teal-700 mb-1">
                  Jadwal Laporan Bulanan Otomatis
                </p>
                <p className="text-sm text-slate-800">
                  Rekap keuangan periode{' '}
                  <strong>{formatMonthLabel(previousMonthKey)}</strong> siap dikirim ke{' '}
                  <span className="font-medium">{profile.autoEmailRecipient}</span>.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEmailModalFor(previousMonthKey, 'auto')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  Tinjau &amp; Kirim Sekarang
                </button>
              </div>
            </div>
          )}

          {/* Unified 5-Card KPI Strip (Visible & identical across all menus) */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className="bg-white border border-slate-200 hover:border-slate-300 hover:shadow-xs rounded-xl p-3 sm:p-4 text-left transition-all cursor-pointer min-w-0"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                  Total Pemasukan
                </p>
                <span className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                </span>
              </div>
              <p className="font-mono text-sm sm:text-base xl:text-lg font-bold text-emerald-700 tabular-nums truncate">
                +{formatCurrency(summary.totalIncome, currency)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate">
                {formatMonthLabel(selectedMonth)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className="bg-white border border-slate-200 hover:border-slate-300 hover:shadow-xs rounded-xl p-3 sm:p-4 text-left transition-all cursor-pointer min-w-0"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                  Total Pengeluaran
                </p>
                <span className="w-6 h-6 rounded-md bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
              <p className="font-mono text-sm sm:text-base xl:text-lg font-bold text-rose-700 tabular-nums truncate">
                -{formatCurrency(summary.totalExpense, currency)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate">
                {summary.byCategory.length} kategori pengeluaran
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className="bg-white border border-slate-200 hover:border-slate-300 hover:shadow-xs rounded-xl p-3 sm:p-4 text-left transition-all cursor-pointer min-w-0"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                  Saldo di Akun
                </p>
                <span className="w-6 h-6 rounded-md bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Wallet className="w-3.5 h-3.5" />
                </span>
              </div>
              <p className="font-mono text-sm sm:text-base xl:text-lg font-bold text-slate-900 tabular-nums truncate">
                {formatCurrency(totalAccountBalance, currency)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate">
                <span className="font-mono tabular-nums">{activeAccounts.length}</span> akun aktif
                {hiddenAccountsCount > 0 ? ` · ${hiddenAccountsCount} disembunyikan` : ''}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className="bg-white border border-slate-200 hover:border-slate-300 hover:shadow-xs rounded-xl p-3 sm:p-4 text-left transition-all cursor-pointer min-w-0"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                  Saldo Hutang
                </p>
                <span className="w-6 h-6 rounded-md bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <CreditCard className="w-3.5 h-3.5" />
                </span>
              </div>
              <p
                className={`font-mono text-sm sm:text-base xl:text-lg font-bold tabular-nums truncate ${
                  totalDebtBalance > 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {formatCurrency(totalDebtBalance, currency)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate">
                <span className="font-mono tabular-nums">{debts.length}</span> kartu / cicilan
              </p>
            </button>

            <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-xl p-3 sm:p-4 min-w-0 flex items-center justify-between lg:block">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-0.5 lg:mb-1">
                  <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                    Saldo Bersih
                  </p>
                  <span className="hidden lg:flex w-6 h-6 rounded-md bg-sky-50 text-sky-700 items-center justify-center shrink-0">
                    <TrendingUp className="w-3.5 h-3.5" />
                  </span>
                </div>
                <p
                  className={`font-mono text-sm sm:text-base xl:text-lg font-bold tabular-nums truncate ${
                    netWorthBalance >= 0 ? 'text-teal-700' : 'text-rose-700'
                  }`}
                >
                  {formatCurrency(netWorthBalance, currency)}
                </p>
              </div>
              <p className="text-[11px] text-slate-500 lg:mt-1 truncate text-right lg:text-left shrink-0 ml-3 lg:ml-0">
                Arus bln ini:{' '}
                <span
                  className={`font-mono tabular-nums font-medium ${
                    summary.netBalance >= 0 ? 'text-slate-700' : 'text-rose-700'
                  }`}
                >
                  {summary.netBalance >= 0 ? '+' : ''}
                  {formatCurrency(summary.netBalance, currency)}
                </span>
              </p>
            </div>
          </div>

          {/* Tab Views */}
          {activeTab === 'overview' && (
            <>
              <MonthlyCharts
                selectedMonth={selectedMonth}
                transactions={transactions}
                summary={summary}
                currency={currency}
                monthlyBudgetTarget={profile?.monthlyBudgetTarget || 0}
              />
              <TransactionTable
                transactions={transactions}
                transfers={transfers}
                categoryIcons={categoryIcons}
                selectedMonth={selectedMonth}
                currency={currency}
                isLoading={isLoadingData}
                compact
                onAddNew={() => {
                  setEditingTx(null);
                  setTxModalInitialMode('expense');
                  setTxModalOpen(true);
                }}
                onEdit={(tx) => {
                  setEditingTx(tx);
                  setTxModalOpen(true);
                }}
                onDelete={(tx) => setDeletingTx(tx)}
                onDeleteTransfer={(tr) => setDeletingTransfer(tr)}
                onViewAll={() => setActiveTab('transactions')}
              />
            </>
          )}

          {activeTab === 'transactions' && (
            <TransactionTable
              transactions={transactions}
              transfers={transfers}
              categoryIcons={categoryIcons}
              selectedMonth={selectedMonth}
              currency={currency}
              isLoading={isLoadingData}
              onAddNew={() => {
                setEditingTx(null);
                setTxModalInitialMode('expense');
                setTxModalOpen(true);
              }}
              onEdit={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
              onDelete={(tx) => setDeletingTx(tx)}
              onDeleteTransfer={(tr) => setDeletingTransfer(tr)}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsDebtsView
              accounts={accounts}
              debts={debts}
              transactions={transactions}
              transfers={transfers}
              currency={currency}
              isLoading={isLoadingData}
              onAddAccount={() => {
                setEditingAccount(null);
                setAccountModalOpen(true);
              }}
              onEditAccount={(acc) => {
                setEditingAccount(acc);
                setAccountModalOpen(true);
              }}
              onToggleAccountHidden={handleToggleAccountHidden}
              onDeleteAccount={handleDeleteAccount}
              onAddDebt={() => {
                setEditingDebt(null);
                setDebtModalOpen(true);
              }}
              onEditDebt={(debt) => {
                setEditingDebt(debt);
                setDebtModalOpen(true);
              }}
              onDeleteDebt={handleDeleteDebt}
              onPayDebt={(debt) => setPayingDebt(debt)}
              onOpenTransfer={() => {
                setEditingTx(null);
                setTxModalInitialMode('transfer');
                setTxModalOpen(true);
              }}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              selectedMonth={selectedMonth}
              transactions={transactions}
              categoryBudgets={categoryBudgets}
              summary={summary}
              currency={currency}
              monthlyBudgetTarget={profile?.monthlyBudgetTarget || 0}
              onDownloadExcel={handleDownloadExcel}
              onOpenEmailModal={() => openEmailModalFor(selectedMonth, 'manual')}
              onOpenBudgetModal={() => setBudgetModalOpen(true)}
              onSelectMonth={(mk) => setSelectedMonth(mk)}
            />
          )}

          {activeTab === 'import' && (
            <ExcelImportView
              currency={currency}
              accounts={activeAccounts}
              customCategories={customCategories}
              hiddenCategories={hiddenCategories}
              customSources={customSources}
              existingTransactions={transactions}
              onImportTransactions={handleBulkImportTransactions}
              onNavigateAfterImport={(monthKey) => {
                if (monthKey) setSelectedMonth(monthKey);
                setActiveTab('transactions');
              }}
            />
          )}

          {activeTab === 'settings' && profile && (
            <SettingsView
              profile={profile}
              emailLogs={emailLogs}
              customCategories={customCategories}
              customSources={customSources}
              onSaveProfile={async (input) => {
                await updateProfileSettings(authUser.uid, input);
              }}
              onSaveAutoEmail={async (input) => {
                await updateAutoEmailSettings(authUser.uid, input);
              }}
              onOpenCategorySettings={() => setActiveTab('categories')}
              onAddCustomSource={handleAddCustomSource}
              onDeleteCustomSource={handleDeleteCustomSource}
            />
          )}

          {activeTab === 'categories' && (
            <CategorySettingsView
              customCategories={customCategories}
              hiddenCategories={hiddenCategories}
              categoryIcons={categoryIcons}
              transactions={transactions}
              onAddCategory={handleAddCustomCategory}
              onRemoveCustomCategory={handleDeleteCustomCategory}
              onUpdateHiddenCategories={handleUpdateHiddenCategories}
              onSetCategoryIcon={handleSetCategoryIcon}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <TransactionModal
        isOpen={txModalOpen}
        initialMode={txModalInitialMode}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        onExecuteTransfer={handleExecuteTransfer}
        onGoToAccounts={() => setActiveTab('accounts')}
        editingTransaction={editingTx}
        currency={currency}
        defaultMonthKey={selectedMonth}
        accounts={accounts}
        debts={debts}
        transactions={transactions}
        transfers={transfers}
        customCategories={customCategories}
        hiddenCategories={hiddenCategories}
        categoryIcons={categoryIcons}
        customSources={customSources}
        onAddCustomCategory={handleAddCustomCategory}
        onSetCategoryIcon={handleSetCategoryIcon}
        onAddCustomSource={handleAddCustomSource}
        onAddQuickAccount={handleAddQuickAccount}
      />

      <DeleteConfirmModal
        transaction={deletingTx}
        transfer={deletingTransfer}
        currency={currency}
        onCancel={() => {
          setDeletingTx(null);
          setDeletingTransfer(null);
        }}
        onConfirm={handleDeleteTransaction}
        onConfirmTransfer={handleDeleteTransfer}
      />

      <AccountModal
        isOpen={accountModalOpen}
        onClose={() => {
          setAccountModalOpen(false);
          setEditingAccount(null);
        }}
        onSave={handleSaveAccount}
        editingAccount={editingAccount}
        currency={currency}
      />

      <DebtModal
        isOpen={debtModalOpen}
        onClose={() => {
          setDebtModalOpen(false);
          setEditingDebt(null);
        }}
        onSave={handleSaveDebt}
        editingDebt={editingDebt}
        currency={currency}
      />

      <PayDebtModal
        debt={payingDebt}
        accounts={activeAccounts}
        currency={currency}
        onClose={() => setPayingDebt(null)}
        onConfirmPayment={handleConfirmDebtPayment}
      />

      <BudgetModal
        isOpen={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        monthKey={selectedMonth}
        currency={currency}
        categoryBudgets={categoryBudgets}
        customCategories={customCategories}
        hiddenCategories={hiddenCategories}
        onSaveCategoryBudget={handleSaveCategoryBudget}
      />

      {profile && (
        <EmailReportModal
          isOpen={emailModalOpen}
          onClose={() => setEmailModalOpen(false)}
          monthKey={emailModalMonth}
          defaultRecipient={profile.autoEmailRecipient || profile.email}
          transactions={transactions}
          categoryBudgets={categoryBudgets}
          accounts={activeAccounts}
          debts={debts}
          transfers={transfers}
          currency={currency}
          userName={profile.displayName}
          userEmail={profile.email}
          mode={emailModalMode}
          onEmailSentSuccess={handleEmailSentSuccess}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
