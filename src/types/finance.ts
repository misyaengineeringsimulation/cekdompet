export type CurrencyCode = 'IDR' | 'USD' | 'SGD';
export type TransactionType = 'income' | 'expense';
export type EmailMode = 'manual' | 'auto';
export type AccountType = 'bank' | 'ewallet' | 'cash';
export type DebtType = 'credit_card' | 'installment';
export type TransferKind = 'account_to_account' | 'account_to_debt';

export const FIELD_LIMITS = {
  UID_MAX: 128,
  EMAIL_MAX: 254,
  DISPLAY_NAME_MAX: 100,
  CATEGORY_MAX: 60,
  DESCRIPTION_MAX: 200,
  PAYMENT_METHOD_MAX: 60,
  NOTES_MAX: 500,
  ACCOUNT_NAME_MAX: 60,
  INSTITUTION_MAX: 60,
  ACCOUNT_NOTES_MAX: 200,
  AMOUNT_MAX: 1_000_000_000_000,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  MONTH_PATTERN: /^\d{4}-\d{2}$/,
  LAST4_PATTERN: /^\d{4}$/,
} as const;

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: 'Kartu ATM / Bank',
  ewallet: 'Dompet Digital (E-Wallet)',
  cash: 'Dompet Tunai',
};

export const DEBT_TYPE_LABELS: Record<DebtType, string> = {
  credit_card: 'Kartu Kredit',
  installment: 'Cicilan / PayLater',
};

export const INCOME_CATEGORIES = [
  'Gaji',
  'Bonus & Tunjangan',
  'Usaha & Freelance',
  'Investasi & Dividen',
  'Penyesuaian',
  'Hadiah & Lainnya',
] as const;

export const EXPENSE_CATEGORIES = [
  'Makanan & Minuman',
  'Tempat Tinggal & Utilitas',
  'Transportasi',
  'Belanja Harian',
  'Kesehatan',
  'Hiburan & Gaya Hidup',
  'Pendidikan',
  'Tagihan & Cicilan',
  'Tabungan & Investasi',
  'Penyesuaian',
  'Lainnya',
] as const;

export const PAYMENT_METHODS = [
  'Transfer Bank',
  'QRIS / E-Wallet',
  'Tunai',
  'Kartu Debit',
  'Kartu Kredit',
] as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  currency: CurrencyCode;
  monthlyBudgetTarget: number;
  autoEmailEnabled: boolean;
  autoEmailDay: number;
  autoEmailRecipient: string;
  lastAutoSentMonth: string;
  hiddenCategories?: string[];
  categoryIcons?: Record<string, string>;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  paymentMethod: string;
  notes: string;
  accountId?: string;
  debtId?: string;
  createdAtMs?: number;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string;
  paymentMethod: string;
  notes: string;
  accountId?: string;
  debtId?: string;
}

export interface FinanceAccountRecord {
  id: string;
  ownerId: string;
  name: string;
  accountType: AccountType;
  institution: string;
  lastFourDigits: string;
  initialBalance: number;
  notes: string;
  isHidden?: boolean;
  sortOrder?: number;
  createdAtMs?: number;
}

export interface FinanceAccountInput {
  name: string;
  accountType: AccountType;
  institution: string;
  lastFourDigits: string;
  initialBalance: number;
  notes: string;
  isHidden?: boolean;
  sortOrder?: number;
}

export interface DebtAccountRecord {
  id: string;
  ownerId: string;
  name: string;
  debtType: DebtType;
  lender: string;
  lastFourDigits: string;
  creditLimit: number;
  currentBalance: number;
  monthlyInstallment: number;
  totalTenor: number;
  paidTenor: number;
  dueDay: number;
  notes: string;
  sortOrder?: number;
  createdAtMs?: number;
}

export interface DebtAccountInput {
  name: string;
  debtType: DebtType;
  lender: string;
  lastFourDigits: string;
  creditLimit: number;
  currentBalance: number;
  monthlyInstallment: number;
  totalTenor: number;
  paidTenor: number;
  dueDay: number;
  notes: string;
  sortOrder?: number;
}

export interface CategoryBudgetRecord {
  id: string;
  ownerId: string;
  category: string;
  monthKey: string;
  limitAmount: number;
}

export interface EmailLogRecord {
  id: string;
  ownerId: string;
  monthKey: string;
  recipientEmail: string;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  transactionCount: number;
  mode: EmailMode;
  sentAtMs?: number;
}

export interface CustomCategoryRecord {
  id: string;
  ownerId: string;
  name: string;
  type: TransactionType;
  createdAtMs?: number;
}

export interface CustomSourceRecord {
  id: string;
  ownerId: string;
  name: string;
  createdAtMs?: number;
}

export interface TransferRecord {
  id: string;
  ownerId: string;
  transferKind: TransferKind;
  fromAccountId: string;
  fromAccountName: string;
  toAccountId: string;
  toDebtId: string;
  toTargetName: string;
  amount: number;
  fee: number;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  notes: string;
  incrementTenor: boolean;
  linkedTransactionId: string;
  createdAtMs?: number;
}

export interface MonthlySummary {
  monthKey: string;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsRate: number;
  transactionCount: number;
  byCategory: Array<{
    category: string;
    total: number;
    percentage: number;
    budgetLimit: number | null;
  }>;
}

export function computeAccountBalance(
  account: FinanceAccountRecord,
  transactions: TransactionRecord[],
  transfers: TransferRecord[] = []
): number {
  let balance = account.initialBalance;
  for (const t of transactions) {
    if (t.accountId === account.id) {
      if (t.type === 'income') balance += t.amount;
      else balance -= t.amount;
    }
  }
  for (const tr of transfers) {
    if (tr.fromAccountId === account.id) {
      balance -= tr.amount + (tr.fee || 0);
    }
    if (tr.transferKind === 'account_to_account' && tr.toAccountId === account.id) {
      balance += tr.amount;
    }
  }
  return balance;
}

export function getActiveCategories(
  type: TransactionType,
  customCategories: CustomCategoryRecord[],
  hiddenCategories: string[] = []
): string[] {
  const hiddenSet = new Set(hiddenCategories);
  const defaults = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const result: string[] = [];
  const seen = new Set<string>();

  for (const cat of defaults) {
    if (!hiddenSet.has(`${type}:${cat}`)) {
      seen.add(cat);
      result.push(cat);
    }
  }
  for (const c of customCategories) {
    if (c.type === type && !seen.has(c.name)) {
      seen.add(c.name);
      result.push(c.name);
    }
  }
  return result;
}

export function getHiddenDefaultCategories(
  type: TransactionType,
  hiddenCategories: string[] = []
): string[] {
  const hiddenSet = new Set(hiddenCategories);
  const defaults = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  return defaults.filter((cat) => hiddenSet.has(`${type}:${cat}`));
}

export function getCurrentMonthKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayDateStr(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  return getCurrentMonthKey(d);
}

export function getMonthDateRange(monthKey: string): { start: string; end: string } {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return {
    start: `${monthKey}-01`,
    end: `${monthKey}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function formatMonthLabel(monthKey: string): string {
  if (!FIELD_LIMITS.MONTH_PATTERN.test(monthKey)) return monthKey;
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatShortMonthLabel(monthKey: string): string {
  if (!FIELD_LIMITS.MONTH_PATTERN.test(monthKey)) return monthKey;
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    year: '2-digit',
  }).format(d);
}

export function formatDateLabel(dateStr: string): string {
  if (!FIELD_LIMITS.DATE_PATTERN.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'IDR'): string {
  const locale = currency === 'IDR' ? 'id-ID' : currency === 'SGD' ? 'en-SG' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'IDR' ? 0 : 2,
  }).format(amount);
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode = 'IDR'): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (currency === 'IDR') {
    if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)} M`;
    if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)} jt`;
    if (abs >= 1_000) return `${sign}Rp ${(abs / 1_000).toFixed(0)} rb`;
    return `${sign}Rp ${abs}`;
  }
  if (abs >= 1_000_000) return `${sign}${currency} ${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${currency} ${(abs / 1_000).toFixed(1)}K`;
  return formatCurrency(amount, currency);
}
