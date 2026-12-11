import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  CategoryBudgetRecord,
  CurrencyCode,
  CustomCategoryRecord,
  CustomSourceRecord,
  DebtAccountInput,
  DebtAccountRecord,
  EmailLogRecord,
  EmailMode,
  FIELD_LIMITS,
  FinanceAccountInput,
  FinanceAccountRecord,
  TransactionInput,
  TransactionRecord,
  TransactionType,
  TransferKind,
  TransferRecord,
  UserProfile,
} from '../types/finance';

function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeLast4(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length === 4 ? digits : '';
}

function toMillis(ts: unknown): number | undefined {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  return undefined;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        currency: data.currency,
        monthlyBudgetTarget: Number(data.monthlyBudgetTarget || 0),
        autoEmailEnabled: Boolean(data.autoEmailEnabled),
        autoEmailDay: Number(data.autoEmailDay || 1),
        autoEmailRecipient: data.autoEmailRecipient || user.email || '',
        lastAutoSentMonth: data.lastAutoSentMonth || '',
        hiddenCategories: Array.isArray(data.hiddenCategories)
          ? data.hiddenCategories.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        categoryIcons:
          data.categoryIcons && typeof data.categoryIcons === 'object'
            ? Object.fromEntries(
                Object.entries(data.categoryIcons as Record<string, unknown>).filter(
                  ([, v]) => typeof v === 'string'
                ) as Array<[string, string]>
              )
            : {},
      };
    }

    const email = sanitizeString(user.email || '', FIELD_LIMITS.EMAIL_MAX);
    const fallbackName = email.split('@')[0] || 'Pengguna';
    const displayName = sanitizeString(
      user.displayName || fallbackName,
      FIELD_LIMITS.DISPLAY_NAME_MAX
    );

    const newProfile = {
      uid: user.uid,
      email,
      displayName,
      currency: 'IDR' as CurrencyCode,
      monthlyBudgetTarget: 0,
      autoEmailEnabled: false,
      autoEmailDay: 1,
      autoEmailRecipient: email,
      lastAutoSentMonth: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newProfile);

    return {
      uid: user.uid,
      email,
      displayName,
      currency: 'IDR',
      monthlyBudgetTarget: 0,
      autoEmailEnabled: false,
      autoEmailDay: 1,
      autoEmailRecipient: email,
      lastAutoSentMonth: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile) => void
) {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      onData({
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        currency: data.currency,
        monthlyBudgetTarget: Number(data.monthlyBudgetTarget || 0),
        autoEmailEnabled: Boolean(data.autoEmailEnabled),
        autoEmailDay: Number(data.autoEmailDay || 1),
        autoEmailRecipient: data.autoEmailRecipient || data.email,
        lastAutoSentMonth: data.lastAutoSentMonth || '',
        hiddenCategories: Array.isArray(data.hiddenCategories)
          ? data.hiddenCategories.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        categoryIcons:
          data.categoryIcons && typeof data.categoryIcons === 'object'
            ? Object.fromEntries(
                Object.entries(data.categoryIcons as Record<string, unknown>).filter(
                  ([, v]) => typeof v === 'string'
                ) as Array<[string, string]>
              )
            : {},
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function updateProfileSettings(
  uid: string,
  input: {
    displayName: string;
    currency: CurrencyCode;
    monthlyBudgetTarget: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = sanitizeString(input.displayName, FIELD_LIMITS.DISPLAY_NAME_MAX) || 'Pengguna';
  const cleanBudget = Math.max(
    0,
    Math.min(FIELD_LIMITS.AMOUNT_MAX, Math.round(Number(input.monthlyBudgetTarget) || 0))
  );
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      currency: input.currency,
      monthlyBudgetTarget: cleanBudget,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAutoEmailSettings(
  uid: string,
  input: {
    autoEmailEnabled: boolean;
    autoEmailDay: number;
    autoEmailRecipient: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanDay = Math.max(1, Math.min(28, Math.trunc(Number(input.autoEmailDay) || 1)));
  const cleanRecipient = sanitizeString(input.autoEmailRecipient, FIELD_LIMITS.EMAIL_MAX);
  try {
    await updateDoc(doc(db, 'users', uid), {
      autoEmailEnabled: Boolean(input.autoEmailEnabled),
      autoEmailDay: cleanDay,
      autoEmailRecipient: cleanRecipient,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAutoEmailSent(uid: string, monthKey: string): Promise<void> {
  const path = `users/${uid}`;
  if (!FIELD_LIMITS.MONTH_PATTERN.test(monthKey)) {
    throw new Error('Format bulan tidak valid.');
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      lastAutoSentMonth: monthKey,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateHiddenCategories(
  uid: string,
  hiddenCategories: string[]
): Promise<void> {
  const path = `users/${uid}`;
  const clean = Array.from(
    new Set(
      hiddenCategories
        .map((item) => item.trim().slice(0, 80))
        .filter((item) => /^(income|expense):.+$/.test(item))
    )
  ).slice(0, 50);

  try {
    await updateDoc(doc(db, 'users', uid), {
      hiddenCategories: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCategoryIcons(
  uid: string,
  categoryIcons: Record<string, string>
): Promise<void> {
  const path = `users/${uid}`;
  const entries = Object.entries(categoryIcons)
    .filter(([k, v]) => /^(income|expense):.+$/.test(k) && typeof v === 'string' && v.trim())
    .slice(0, 120)
    .map(([k, v]) => [k.trim().slice(0, 80), v.trim().slice(0, 32)]);

  try {
    await updateDoc(doc(db, 'users', uid), {
      categoryIcons: Object.fromEntries(entries),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeTransactions(
  uid: string,
  onData: (items: TransactionRecord[]) => void
) {
  const path = `users/${uid}/transactions`;
  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('ownerId', '==', uid),
    limit(2000)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TransactionRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          type: data.type,
          amount: Number(data.amount),
          category: data.category,
          description: data.description,
          date: data.date,
          monthKey: data.monthKey,
          paymentMethod: data.paymentMethod,
          notes: data.notes || '',
          accountId: data.accountId || '',
          debtId: data.debtId || '',
          createdAtMs: toMillis(data.createdAt),
        };
      });
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAtMs || 0) - (a.createdAtMs || 0);
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

function validateAndNormalizeTransaction(input: TransactionInput) {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > FIELD_LIMITS.AMOUNT_MAX) {
    throw new Error('Nominal transaksi harus lebih dari 0.');
  }
  if (!FIELD_LIMITS.DATE_PATTERN.test(input.date)) {
    throw new Error('Format tanggal harus YYYY-MM-DD.');
  }
  const description = sanitizeString(input.description, FIELD_LIMITS.DESCRIPTION_MAX);
  if (!description) {
    throw new Error('Keterangan transaksi wajib diisi.');
  }
  const category = sanitizeString(input.category, FIELD_LIMITS.CATEGORY_MAX);
  if (!category) {
    throw new Error('Kategori transaksi wajib dipilih.');
  }
  const paymentMethod =
    sanitizeString(input.paymentMethod, FIELD_LIMITS.PAYMENT_METHOD_MAX) || 'Transfer Bank';
  const notes = sanitizeString(input.notes || '', FIELD_LIMITS.NOTES_MAX);
  const monthKey = input.date.slice(0, 7);
  const accountId =
    input.accountId && FIELD_LIMITS.ID_PATTERN.test(input.accountId)
      ? input.accountId.slice(0, FIELD_LIMITS.UID_MAX)
      : '';
  const debtId =
    input.debtId && FIELD_LIMITS.ID_PATTERN.test(input.debtId)
      ? input.debtId.slice(0, FIELD_LIMITS.UID_MAX)
      : '';

  return {
    type: input.type,
    amount,
    category,
    description,
    date: input.date,
    monthKey,
    paymentMethod,
    notes,
    accountId,
    debtId,
  };
}

export async function addTransaction(
  uid: string,
  input: TransactionInput
): Promise<string> {
  const path = `users/${uid}/transactions`;
  const normalized = validateAndNormalizeTransaction(input);
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'transactions'), {
      ownerId: uid,
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // If expense paid using a credit card debtId, add charge to the card's currentBalance
    if (normalized.type === 'expense' && normalized.debtId) {
      const debtRef = doc(db, 'users', uid, 'debts', normalized.debtId);
      const debtSnap = await getDoc(debtRef);
      if (debtSnap.exists()) {
        const currentBal = Number(debtSnap.data().currentBalance || 0);
        const nextBal = Math.min(FIELD_LIMITS.AMOUNT_MAX, currentBal + normalized.amount);
        await updateDoc(debtRef, {
          currentBalance: nextBal,
          updatedAt: serverTimestamp(),
        });
      }
    }

    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addTransactionsBulk(
  uid: string,
  inputs: TransactionInput[]
): Promise<number> {
  if (inputs.length === 0) return 0;
  const path = `users/${uid}/transactions`;
  const normalizedList = inputs.map((item) => validateAndNormalizeTransaction(item));

  const chunkSize = 400;
  let savedCount = 0;

  try {
    for (let i = 0; i < normalizedList.length; i += chunkSize) {
      const slice = normalizedList.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const normalized of slice) {
        const docRef = doc(collection(db, 'users', uid, 'transactions'));
        batch.set(docRef, {
          ownerId: uid,
          ...normalized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      savedCount += slice.length;
    }
    return savedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  uid: string,
  transactionId: string,
  input: TransactionInput
): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  const normalized = validateAndNormalizeTransaction(input);
  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', transactionId), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(
  uid: string,
  transactionId: string
): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Finance Accounts (Kartu ATM, Dompet Digital, Tunai) ---
export function subscribeFinanceAccounts(
  uid: string,
  onData: (items: FinanceAccountRecord[]) => void
) {
  const path = `users/${uid}/accounts`;
  const q = query(
    collection(db, 'users', uid, 'accounts'),
    where('ownerId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: FinanceAccountRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          name: data.name,
          accountType: data.accountType,
          institution: data.institution || '',
          lastFourDigits: data.lastFourDigits || '',
          initialBalance: Number(data.initialBalance || 0),
          notes: data.notes || '',
          isHidden: Boolean(data.isHidden),
          sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : undefined,
          createdAtMs: toMillis(data.createdAt),
        };
      });
      items.sort((a, b) => {
        const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
        const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return (a.createdAtMs || 0) - (b.createdAtMs || 0);
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

function validateFinanceAccount(input: FinanceAccountInput) {
  const name = sanitizeString(input.name, FIELD_LIMITS.ACCOUNT_NAME_MAX);
  if (!name) {
    throw new Error('Nama akun atau dompet wajib diisi.');
  }
  const initialBalance = Number(input.initialBalance || 0);
  if (!Number.isFinite(initialBalance) || initialBalance < 0 || initialBalance > FIELD_LIMITS.AMOUNT_MAX) {
    throw new Error('Saldo awal tidak boleh negatif.');
  }
  const base = {
    name,
    accountType: input.accountType,
    institution: sanitizeString(input.institution || '', FIELD_LIMITS.INSTITUTION_MAX),
    lastFourDigits: sanitizeLast4(input.lastFourDigits || ''),
    initialBalance,
    notes: sanitizeString(input.notes || '', FIELD_LIMITS.ACCOUNT_NOTES_MAX),
    isHidden: Boolean(input.isHidden),
  };
  if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
    return {
      ...base,
      sortOrder: Math.max(0, Math.min(10000, Math.trunc(input.sortOrder))),
    };
  }
  return base;
}

export async function addFinanceAccount(
  uid: string,
  input: FinanceAccountInput
): Promise<string> {
  const path = `users/${uid}/accounts`;
  const normalized = validateFinanceAccount(input);
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'accounts'), {
      ownerId: uid,
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFinanceAccount(
  uid: string,
  accountId: string,
  input: FinanceAccountInput
): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  const normalized = validateFinanceAccount(input);
  try {
    await updateDoc(doc(db, 'users', uid, 'accounts', accountId), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleFinanceAccountHidden(
  uid: string,
  accountId: string,
  isHidden: boolean
): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'accounts', accountId), {
      isHidden: Boolean(isHidden),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reorderFinanceAccounts(
  uid: string,
  orderedIds: string[]
): Promise<void> {
  if (orderedIds.length === 0) return;
  const path = `users/${uid}/accounts`;
  try {
    const batch = writeBatch(db);
    orderedIds.slice(0, 100).forEach((accountId, index) => {
      batch.update(doc(db, 'users', uid, 'accounts', accountId), {
        sortOrder: index,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adjustAccountBalance(params: {
  uid: string;
  account: FinanceAccountRecord;
  currentBalance: number;
  targetBalance: number;
  date: string;
  notes?: string;
}): Promise<string> {
  const { uid, account, currentBalance, targetBalance, date, notes = '' } = params;
  if (!Number.isFinite(targetBalance)) {
    throw new Error('Nominal saldo baru tidak valid.');
  }
  const diff = Math.round((targetBalance - currentBalance) * 100) / 100;
  if (diff === 0) {
    throw new Error('Saldo baru sama dengan saldo saat ini.');
  }
  const absAmount = Math.abs(diff);
  if (absAmount > FIELD_LIMITS.AMOUNT_MAX) {
    throw new Error('Selisih penyesuaian melebihi batas nominal maksimal.');
  }

  const type: TransactionType = diff > 0 ? 'income' : 'expense';
  const cleanNotes = sanitizeString(
    notes || `Penyesuaian saldo akun ${account.name} (${currentBalance} → ${targetBalance})`,
    FIELD_LIMITS.NOTES_MAX
  );

  return addTransaction(uid, {
    type,
    amount: absAmount,
    category: 'Penyesuaian',
    description: sanitizeString(
      `Penyesuaian Saldo ${account.name}`,
      FIELD_LIMITS.DESCRIPTION_MAX
    ),
    date,
    paymentMethod: sanitizeString(account.name, FIELD_LIMITS.PAYMENT_METHOD_MAX) || 'Transfer Bank',
    notes: cleanNotes,
    accountId: account.id,
    debtId: '',
  });
}

export async function deleteFinanceAccount(
  uid: string,
  accountId: string
): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'accounts', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Debt Cards & Installments (Kartu Kredit & Cicilan) ---
export function subscribeDebtAccounts(
  uid: string,
  onData: (items: DebtAccountRecord[]) => void
) {
  const path = `users/${uid}/debts`;
  const q = query(
    collection(db, 'users', uid, 'debts'),
    where('ownerId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DebtAccountRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          name: data.name,
          debtType: data.debtType,
          lender: data.lender || '',
          lastFourDigits: data.lastFourDigits || '',
          creditLimit: Number(data.creditLimit || 0),
          currentBalance: Number(data.currentBalance || 0),
          monthlyInstallment: Number(data.monthlyInstallment || 0),
          totalTenor: Number(data.totalTenor || 0),
          paidTenor: Number(data.paidTenor || 0),
          dueDay: Number(data.dueDay || 1),
          notes: data.notes || '',
          sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : undefined,
          createdAtMs: toMillis(data.createdAt),
        };
      });
      items.sort((a, b) => {
        const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
        const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return (a.createdAtMs || 0) - (b.createdAtMs || 0);
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

function validateDebtAccount(input: DebtAccountInput) {
  const name = sanitizeString(input.name, FIELD_LIMITS.ACCOUNT_NAME_MAX);
  if (!name) {
    throw new Error('Nama kartu kredit atau cicilan wajib diisi.');
  }
  const creditLimit = Math.max(0, Math.min(FIELD_LIMITS.AMOUNT_MAX, Number(input.creditLimit || 0)));
  const currentBalance = Math.max(0, Math.min(FIELD_LIMITS.AMOUNT_MAX, Number(input.currentBalance || 0)));
  const monthlyInstallment = Math.max(
    0,
    Math.min(FIELD_LIMITS.AMOUNT_MAX, Number(input.monthlyInstallment || 0))
  );
  const totalTenor = Math.max(0, Math.min(600, Math.trunc(Number(input.totalTenor) || 0)));
  const paidTenor = Math.max(0, Math.min(600, Math.trunc(Number(input.paidTenor) || 0)));
  const dueDay = Math.max(1, Math.min(31, Math.trunc(Number(input.dueDay) || 1)));

  const base = {
    name,
    debtType: input.debtType,
    lender: sanitizeString(input.lender || '', FIELD_LIMITS.INSTITUTION_MAX),
    lastFourDigits: sanitizeLast4(input.lastFourDigits || ''),
    creditLimit,
    currentBalance,
    monthlyInstallment,
    totalTenor,
    paidTenor,
    dueDay,
    notes: sanitizeString(input.notes || '', FIELD_LIMITS.ACCOUNT_NOTES_MAX),
  };
  if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
    return {
      ...base,
      sortOrder: Math.max(0, Math.min(10000, Math.trunc(input.sortOrder))),
    };
  }
  return base;
}

export async function addDebtAccount(
  uid: string,
  input: DebtAccountInput
): Promise<string> {
  const path = `users/${uid}/debts`;
  const normalized = validateDebtAccount(input);
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'debts'), {
      ownerId: uid,
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDebtAccount(
  uid: string,
  debtId: string,
  input: DebtAccountInput
): Promise<void> {
  const path = `users/${uid}/debts/${debtId}`;
  const normalized = validateDebtAccount(input);
  try {
    await updateDoc(doc(db, 'users', uid, 'debts', debtId), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reorderDebtAccounts(
  uid: string,
  orderedIds: string[]
): Promise<void> {
  if (orderedIds.length === 0) return;
  const path = `users/${uid}/debts`;
  try {
    const batch = writeBatch(db);
    orderedIds.slice(0, 100).forEach((debtId, index) => {
      batch.update(doc(db, 'users', uid, 'debts', debtId), {
        sortOrder: index,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDebtAccount(
  uid: string,
  debtId: string
): Promise<void> {
  const path = `users/${uid}/debts/${debtId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'debts', debtId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordDebtPayment(params: {
  uid: string;
  debt: DebtAccountRecord;
  payAmount: number;
  date: string;
  sourceAccount?: FinanceAccountRecord | null;
  recordExpenseTransaction: boolean;
  incrementTenor: boolean;
}): Promise<void> {
  const {
    uid,
    debt,
    payAmount,
    date,
    sourceAccount,
    recordExpenseTransaction,
    incrementTenor,
  } = params;

  if (!Number.isFinite(payAmount) || payAmount <= 0 || payAmount > FIELD_LIMITS.AMOUNT_MAX) {
    throw new Error('Nominal pembayaran harus lebih dari 0.');
  }

  const debtPath = `users/${uid}/debts/${debt.id}`;
  const nextBalance = Math.max(0, debt.currentBalance - payAmount);
  const nextPaidTenor =
    incrementTenor && debt.debtType === 'installment' && debt.paidTenor < debt.totalTenor
      ? debt.paidTenor + 1
      : debt.paidTenor;

  try {
    await updateDoc(doc(db, 'users', uid, 'debts', debt.id), {
      currentBalance: nextBalance,
      paidTenor: nextPaidTenor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, debtPath);
  }

  if (recordExpenseTransaction) {
    await addTransaction(uid, {
      type: 'expense',
      amount: payAmount,
      category: 'Tagihan & Cicilan',
      description: `Pembayaran ${debt.name}`,
      date,
      paymentMethod: sourceAccount ? sourceAccount.name : 'Transfer Bank',
      notes: debt.lender ? `Penyedia: ${debt.lender}` : '',
      accountId: sourceAccount?.id || '',
      debtId: '',
    });
  }
}

// --- Category Budgets & Email Logs ---
export function subscribeCategoryBudgets(
  uid: string,
  onData: (items: CategoryBudgetRecord[]) => void
) {
  const path = `users/${uid}/categoryBudgets`;
  const q = query(
    collection(db, 'users', uid, 'categoryBudgets'),
    where('ownerId', '==', uid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CategoryBudgetRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          category: data.category,
          monthKey: data.monthKey,
          limitAmount: Number(data.limitAmount),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertCategoryBudget(
  uid: string,
  category: string,
  monthKey: string,
  limitAmount: number
): Promise<void> {
  const cleanCategory = sanitizeString(category, FIELD_LIMITS.CATEGORY_MAX);
  if (!cleanCategory || !FIELD_LIMITS.MONTH_PATTERN.test(monthKey)) {
    throw new Error('Kategori atau bulan anggaran tidak valid.');
  }
  const cleanAmount = Math.max(0, Math.min(FIELD_LIMITS.AMOUNT_MAX, Number(limitAmount) || 0));
  const safeSlug =
    cleanCategory
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'kat';
  const docId = `${monthKey}_${safeSlug}`;
  const path = `users/${uid}/categoryBudgets/${docId}`;
  const ref = doc(db, 'users', uid, 'categoryBudgets', docId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        limitAmount: cleanAmount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        category: cleanCategory,
        monthKey,
        limitAmount: cleanAmount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCategoryBudget(
  uid: string,
  budgetId: string
): Promise<void> {
  const path = `users/${uid}/categoryBudgets/${budgetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'categoryBudgets', budgetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeEmailLogs(
  uid: string,
  onData: (items: EmailLogRecord[]) => void
) {
  const path = `users/${uid}/emailLogs`;
  const q = query(
    collection(db, 'users', uid, 'emailLogs'),
    where('ownerId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: EmailLogRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          monthKey: data.monthKey,
          recipientEmail: data.recipientEmail,
          totalIncome: Number(data.totalIncome),
          totalExpense: Number(data.totalExpense),
          netBalance: Number(data.netBalance),
          transactionCount: Number(data.transactionCount),
          mode: data.mode,
          sentAtMs: toMillis(data.sentAt),
        };
      });
      items.sort((a, b) => (b.sentAtMs || 0) - (a.sentAtMs || 0));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createEmailLog(
  uid: string,
  input: {
    monthKey: string;
    recipientEmail: string;
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
    transactionCount: number;
    mode: EmailMode;
  }
): Promise<void> {
  const path = `users/${uid}/emailLogs`;
  try {
    await addDoc(collection(db, 'users', uid, 'emailLogs'), {
      ownerId: uid,
      monthKey: input.monthKey,
      recipientEmail: sanitizeString(input.recipientEmail, FIELD_LIMITS.EMAIL_MAX),
      totalIncome: Math.max(0, Number(input.totalIncome)),
      totalExpense: Math.max(0, Number(input.totalExpense)),
      netBalance: Number(input.netBalance),
      transactionCount: Math.max(0, Math.trunc(input.transactionCount)),
      mode: input.mode,
      sentAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Custom Categories & Custom Funding Sources ---
export function subscribeCustomCategories(
  uid: string,
  onData: (items: CustomCategoryRecord[]) => void
) {
  const path = `users/${uid}/customCategories`;
  const q = query(
    collection(db, 'users', uid, 'customCategories'),
    where('ownerId', '==', uid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CustomCategoryRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          name: data.name,
          type: data.type,
          createdAtMs: toMillis(data.createdAt),
        };
      });
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addCustomCategory(
  uid: string,
  name: string,
  type: TransactionType
): Promise<string> {
  const cleanName = sanitizeString(name, FIELD_LIMITS.CATEGORY_MAX);
  if (!cleanName) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'cat';
  const docId = `${type}_${slug}`;
  const path = `users/${uid}/customCategories/${docId}`;
  const ref = doc(db, 'users', uid, 'customCategories', docId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return docId;
    }
    await setDoc(ref, {
      ownerId: uid,
      name: cleanName,
      type,
      createdAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomCategory(
  uid: string,
  categoryId: string
): Promise<void> {
  const path = `users/${uid}/customCategories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customCategories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeCustomSources(
  uid: string,
  onData: (items: CustomSourceRecord[]) => void
) {
  const path = `users/${uid}/customSources`;
  const q = query(
    collection(db, 'users', uid, 'customSources'),
    where('ownerId', '==', uid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CustomSourceRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          name: data.name,
          createdAtMs: toMillis(data.createdAt),
        };
      });
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addCustomSource(
  uid: string,
  name: string
): Promise<string> {
  const cleanName = sanitizeString(name, FIELD_LIMITS.PAYMENT_METHOD_MAX);
  if (!cleanName) {
    throw new Error('Nama sumber dana tidak boleh kosong.');
  }
  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'src';
  const docId = `src_${slug}`;
  const path = `users/${uid}/customSources/${docId}`;
  const ref = doc(db, 'users', uid, 'customSources', docId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return docId;
    }
    await setDoc(ref, {
      ownerId: uid,
      name: cleanName,
      createdAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomSource(
  uid: string,
  sourceId: string
): Promise<void> {
  const path = `users/${uid}/customSources/${sourceId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customSources', sourceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Transfers (Antar Kartu/Akun & Bayar Kartu Hutang/Cicilan) ---
export function subscribeTransfers(
  uid: string,
  onData: (items: TransferRecord[]) => void
) {
  const path = `users/${uid}/transfers`;
  const q = query(
    collection(db, 'users', uid, 'transfers'),
    where('ownerId', '==', uid),
    limit(500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TransferRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          transferKind: data.transferKind,
          fromAccountId: data.fromAccountId,
          fromAccountName: data.fromAccountName,
          toAccountId: data.toAccountId || '',
          toDebtId: data.toDebtId || '',
          toTargetName: data.toTargetName,
          amount: Number(data.amount),
          fee: Number(data.fee || 0),
          date: data.date,
          monthKey: data.monthKey,
          notes: data.notes || '',
          incrementTenor: Boolean(data.incrementTenor),
          linkedTransactionId: data.linkedTransactionId || '',
          createdAtMs: toMillis(data.createdAt),
        };
      });
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAtMs || 0) - (a.createdAtMs || 0);
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function executeTransfer(params: {
  uid: string;
  transferKind: TransferKind;
  fromAccount: FinanceAccountRecord;
  toAccount?: FinanceAccountRecord | null;
  toDebt?: DebtAccountRecord | null;
  amount: number;
  fee?: number;
  date: string;
  notes?: string;
  incrementTenor?: boolean;
  recordAsExpense?: boolean;
}): Promise<string> {
  const {
    uid,
    transferKind,
    fromAccount,
    toAccount,
    toDebt,
    amount,
    fee = 0,
    date,
    notes = '',
    incrementTenor = false,
    recordAsExpense = false,
  } = params;

  const cleanAmount = Number(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > FIELD_LIMITS.AMOUNT_MAX) {
    throw new Error('Nominal transfer harus lebih dari 0.');
  }
  const cleanFee = Math.max(0, Math.min(FIELD_LIMITS.AMOUNT_MAX, Number(fee || 0)));
  if (!FIELD_LIMITS.DATE_PATTERN.test(date)) {
    throw new Error('Format tanggal harus YYYY-MM-DD.');
  }
  if (transferKind === 'account_to_account') {
    if (!toAccount) throw new Error('Pilih kartu atau akun tujuan.');
    if (toAccount.id === fromAccount.id) {
      throw new Error('Akun pengirim dan penerima tidak boleh sama.');
    }
  } else if (!toDebt) {
    throw new Error('Pilih kartu kredit atau cicilan tujuan.');
  }

  const path = `users/${uid}/transfers`;
  const monthKey = date.slice(0, 7);
  const cleanFromName = sanitizeString(fromAccount.name, FIELD_LIMITS.ACCOUNT_NAME_MAX) || 'Akun';
  const targetNameRaw =
    transferKind === 'account_to_account' ? toAccount!.name : toDebt!.name;
  const cleanTargetName = sanitizeString(targetNameRaw, FIELD_LIMITS.ACCOUNT_NAME_MAX) || 'Tujuan';
  const cleanNotes = sanitizeString(notes, 300);

  try {
    const batch = writeBatch(db);
    const transferRef = doc(collection(db, 'users', uid, 'transfers'));
    let linkedTransactionId = '';

    if (transferKind === 'account_to_debt' && toDebt) {
      const debtRef = doc(db, 'users', uid, 'debts', toDebt.id);
      const debtSnap = await getDoc(debtRef);
      if (!debtSnap.exists()) {
        throw new Error('Kartu hutang/cicilan tujuan tidak ditemukan.');
      }
      const debtData = debtSnap.data();
      const currentBal = Number(debtData.currentBalance || 0);
      const curPaidTenor = Number(debtData.paidTenor || 0);
      const curTotalTenor = Number(debtData.totalTenor || 0);
      const nextBalance = Math.max(0, currentBal - cleanAmount);
      const shouldIncrementTenor =
        Boolean(incrementTenor) &&
        debtData.debtType === 'installment' &&
        curPaidTenor < curTotalTenor;
      const nextPaidTenor = shouldIncrementTenor ? curPaidTenor + 1 : curPaidTenor;

      batch.update(debtRef, {
        currentBalance: nextBalance,
        paidTenor: nextPaidTenor,
        updatedAt: serverTimestamp(),
      });

      if (recordAsExpense) {
        const txRef = doc(collection(db, 'users', uid, 'transactions'));
        linkedTransactionId = txRef.id;
        batch.set(txRef, {
          ownerId: uid,
          type: 'expense',
          amount: cleanAmount,
          category: 'Tagihan & Cicilan',
          description: sanitizeString(`Pembayaran ${cleanTargetName}`, FIELD_LIMITS.DESCRIPTION_MAX),
          date,
          monthKey,
          paymentMethod: sanitizeString(cleanFromName, FIELD_LIMITS.PAYMENT_METHOD_MAX),
          notes: sanitizeString(
            cleanNotes ||
              (toDebt.lender
                ? `Transfer dari ${cleanFromName} · ${toDebt.lender}`
                : `Transfer dari ${cleanFromName}`),
            FIELD_LIMITS.NOTES_MAX
          ),
          accountId: '',
          debtId: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    batch.set(transferRef, {
      ownerId: uid,
      transferKind,
      fromAccountId: fromAccount.id,
      fromAccountName: cleanFromName,
      toAccountId: transferKind === 'account_to_account' ? toAccount!.id : '',
      toDebtId: transferKind === 'account_to_debt' ? toDebt!.id : '',
      toTargetName: cleanTargetName,
      amount: cleanAmount,
      fee: cleanFee,
      date,
      monthKey,
      notes: cleanNotes,
      incrementTenor: Boolean(transferKind === 'account_to_debt' && incrementTenor),
      linkedTransactionId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return transferRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTransfer(
  uid: string,
  transfer: TransferRecord
): Promise<void> {
  const path = `users/${uid}/transfers/${transfer.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'transfers', transfer.id));

    if (transfer.linkedTransactionId) {
      const txRef = doc(db, 'users', uid, 'transactions', transfer.linkedTransactionId);
      const txSnap = await getDoc(txRef);
      if (txSnap.exists()) {
        batch.delete(txRef);
      }
    }

    if (transfer.transferKind === 'account_to_debt' && transfer.toDebtId) {
      const debtRef = doc(db, 'users', uid, 'debts', transfer.toDebtId);
      const debtSnap = await getDoc(debtRef);
      if (debtSnap.exists()) {
        const debtData = debtSnap.data();
        const curBal = Number(debtData.currentBalance || 0);
        const curPaid = Number(debtData.paidTenor || 0);
        const restoredBal = Math.min(FIELD_LIMITS.AMOUNT_MAX, curBal + transfer.amount);
        const restoredPaid =
          transfer.incrementTenor && curPaid > 0 ? curPaid - 1 : curPaid;
        batch.update(debtRef, {
          currentBalance: restoredBal,
          paidTenor: restoredPaid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
