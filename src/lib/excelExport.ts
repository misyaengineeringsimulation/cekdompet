import * as XLSX from 'xlsx';
import {
  ACCOUNT_TYPE_LABELS,
  CategoryBudgetRecord,
  computeAccountBalance,
  CurrencyCode,
  DEBT_TYPE_LABELS,
  DebtAccountRecord,
  FinanceAccountRecord,
  formatCurrency,
  formatMonthLabel,
  MonthlySummary,
  shiftMonthKey,
  TransactionRecord,
  TransferRecord,
} from '../types/finance';

export function computeMonthlySummary(
  monthKey: string,
  transactions: TransactionRecord[],
  categoryBudgets: CategoryBudgetRecord[]
): MonthlySummary {
  const monthTx = transactions.filter((t) => t.monthKey === monthKey);
  let totalIncome = 0;
  let totalExpense = 0;
  const expenseMap = new Map<string, number>();

  for (const t of monthTx) {
    if (t.type === 'income') {
      totalIncome += t.amount;
    } else {
      totalExpense += t.amount;
      expenseMap.set(t.category, (expenseMap.get(t.category) || 0) + t.amount);
    }
  }

  const netBalance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10 : 0;

  const budgetMap = new Map<string, number>();
  for (const b of categoryBudgets) {
    if (b.monthKey === monthKey) {
      budgetMap.set(b.category, b.limitAmount);
    }
  }

  const allCategories = new Set<string>([...expenseMap.keys(), ...budgetMap.keys()]);
  const byCategory = Array.from(allCategories)
    .map((category) => {
      const total = expenseMap.get(category) || 0;
      const percentage = totalExpense > 0 ? Math.round((total / totalExpense) * 1000) / 10 : 0;
      const budgetLimit = budgetMap.has(category) ? budgetMap.get(category)! : null;
      return {
        category,
        total,
        percentage,
        budgetLimit,
      };
    })
    .sort((a, b) => b.total - a.total);

  return {
    monthKey,
    totalIncome,
    totalExpense,
    netBalance,
    savingsRate,
    transactionCount: monthTx.length,
    byCategory,
  };
}

export function buildMonthlyWorkbook(params: {
  monthKey: string;
  transactions: TransactionRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  accounts?: FinanceAccountRecord[];
  debts?: DebtAccountRecord[];
  transfers?: TransferRecord[];
  currency: CurrencyCode;
  userName: string;
  userEmail: string;
}): XLSX.WorkBook {
  const {
    monthKey,
    transactions,
    categoryBudgets,
    accounts = [],
    debts = [],
    transfers = [],
    currency,
    userName,
    userEmail,
  } = params;
  const monthTx = transactions
    .filter((t) => t.monthKey === monthKey)
    .sort((a, b) => a.date.localeCompare(b.date));

  const summary = computeMonthlySummary(monthKey, transactions, categoryBudgets);
  const monthLabel = formatMonthLabel(monthKey);

  // Sheet 1: Ringkasan Bulanan
  const summaryRows: Array<Array<string | number>> = [
    ['LAPORAN KEUANGAN BULANAN - KASKU'],
    ['Periode', monthLabel],
    ['Nama Pemilik', userName],
    ['Akun Google', userEmail],
    ['Mata Uang', currency],
    [],
    ['RINGKASAN ARUS KAS', 'Nominal', 'Keterangan'],
    ['Total Pemasukan', summary.totalIncome, formatCurrency(summary.totalIncome, currency)],
    ['Total Pengeluaran', summary.totalExpense, formatCurrency(summary.totalExpense, currency)],
    ['Saldo Bersih', summary.netBalance, formatCurrency(summary.netBalance, currency)],
    ['Rasio Tabungan (%)', summary.savingsRate, `${summary.savingsRate}%`],
    ['Total Transaksi', summary.transactionCount, `${summary.transactionCount} catatan`],
    [],
    ['PENGELUARAN PER KATEGORI', 'Realisasi', 'Porsi (%)', 'Batas Anggaran', 'Selisih', 'Status'],
  ];

  if (summary.byCategory.length === 0) {
    summaryRows.push(['Belum ada pengeluaran di bulan ini', 0, 0, 0, 0, '-']);
  } else {
    for (const item of summary.byCategory) {
      const budget = item.budgetLimit ?? 0;
      const diff = item.budgetLimit !== null ? item.budgetLimit - item.total : 0;
      const status =
        item.budgetLimit === null
          ? 'Tanpa Batas'
          : item.total > item.budgetLimit
            ? 'Melebihi Anggaran'
            : 'Aman';
      summaryRows.push([
        item.category,
        item.total,
        item.percentage,
        budget,
        diff,
        status,
      ]);
    }
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 30 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
  ];

  // Sheet 2: Detail Transaksi
  const txRows: Array<Array<string | number>> = [
    [
      'Tanggal',
      'Jenis',
      'Kategori',
      'Keterangan',
      'Akun / Metode Pembayaran',
      `Nominal (${currency})`,
      'Catatan',
    ],
  ];

  for (const t of monthTx) {
    txRows.push([
      t.date,
      t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      t.category,
      t.description,
      t.paymentMethod,
      t.type === 'income' ? t.amount : -t.amount,
      t.notes || '-',
    ]);
  }

  txRows.push([]);
  txRows.push(['TOTAL PEMASUKAN', '', '', '', '', summary.totalIncome, '']);
  txRows.push(['TOTAL PENGELUARAN', '', '', '', '', -summary.totalExpense, '']);
  txRows.push(['SALDO BERSIH', '', '', '', '', summary.netBalance, '']);

  const wsTransactions = XLSX.utils.aoa_to_sheet(txRows);
  wsTransactions['!cols'] = [
    { wch: 14 },
    { wch: 14 },
    { wch: 24 },
    { wch: 34 },
    { wch: 24 },
    { wch: 18 },
    { wch: 30 },
  ];

  // Sheet 3: Rincian Pemasukan
  const incomeMap = new Map<string, number>();
  for (const t of monthTx) {
    if (t.type === 'income') {
      incomeMap.set(t.category, (incomeMap.get(t.category) || 0) + t.amount);
    }
  }
  const incomeRows: Array<Array<string | number>> = [
    ['Kategori Pemasukan', `Total (${currency})`, 'Porsi (%)'],
  ];
  if (incomeMap.size === 0) {
    incomeRows.push(['Belum ada pemasukan di bulan ini', 0, 0]);
  } else {
    for (const [cat, total] of Array.from(incomeMap.entries()).sort((a, b) => b[1] - a[1])) {
      const pct = summary.totalIncome > 0 ? Math.round((total / summary.totalIncome) * 1000) / 10 : 0;
      incomeRows.push([cat, total, pct]);
    }
  }
  const wsIncome = XLSX.utils.aoa_to_sheet(incomeRows);
  wsIncome['!cols'] = [{ wch: 28 }, { wch: 20 }, { wch: 14 }];

  // Sheet 4: Akun & Kartu Hutang
  const assetRows: Array<Array<string | number>> = [
    ['AKUN, KARTU ATM & DOMPET'],
    ['Nama Akun', 'Jenis', 'Bank / Penyedia', '4 Digit Akhir', `Saldo Awal (${currency})`, `Saldo Saat Ini (${currency})`],
  ];
  let totalCash = 0;
  if (accounts.length === 0) {
    assetRows.push(['Belum ada akun terdaftar', '-', '-', '-', 0, 0]);
  } else {
    for (const acc of accounts) {
      const liveBal = computeAccountBalance(acc, transactions, transfers);
      totalCash += liveBal;
      assetRows.push([
        acc.name,
        ACCOUNT_TYPE_LABELS[acc.accountType],
        acc.institution || '-',
        acc.lastFourDigits || '-',
        acc.initialBalance,
        liveBal,
      ]);
    }
  }
  assetRows.push(['TOTAL SALDO AKUN & DOMPET', '', '', '', '', totalCash]);
  assetRows.push([]);
  assetRows.push(['KARTU KREDIT & CICILAN']);
  assetRows.push([
    'Nama Kartu / Cicilan',
    'Jenis',
    'Penyedia',
    'Jatuh Tempo',
    `Plafon / Pokok (${currency})`,
    `Sisa Tagihan / Hutang (${currency})`,
    'Tenor Terbayar',
  ]);
  let totalDebt = 0;
  if (debts.length === 0) {
    assetRows.push(['Belum ada kartu hutang terdaftar', '-', '-', '-', 0, 0, '-']);
  } else {
    for (const d of debts) {
      totalDebt += d.currentBalance;
      assetRows.push([
        d.name,
        DEBT_TYPE_LABELS[d.debtType],
        d.lender || '-',
        `Tgl ${d.dueDay}`,
        d.creditLimit,
        d.currentBalance,
        d.debtType === 'installment' && d.totalTenor > 0 ? `${d.paidTenor}/${d.totalTenor} bln` : '-',
      ]);
    }
  }
  assetRows.push(['TOTAL KEWAJIBAN HUTANG', '', '', '', '', totalDebt, '']);
  assetRows.push(['POSISI BERSIH (SALDO - HUTANG)', '', '', '', '', totalCash - totalDebt, '']);

  const wsAccounts = XLSX.utils.aoa_to_sheet(assetRows);
  wsAccounts['!cols'] = [
    { wch: 28 },
    { wch: 24 },
    { wch: 20 },
    { wch: 14 },
    { wch: 20 },
    { wch: 24 },
    { wch: 16 },
  ];

  // Sheet 5: Perbandingan 1 Tahun (12 Bulan)
  const yearlyRows: Array<Array<string | number>> = [
    ['PERBANDINGAN ARUS KAS 1 TAHUN TERAKHIR (12 BULAN)'],
    ['Periode', 'Bulan', 'Jumlah Transaksi', `Pemasukan (${currency})`, `Pengeluaran (${currency})`, `Saldo Bersih (${currency})`, 'Rasio Tabungan (%)'],
  ];
  let yearlyIncome = 0;
  let yearlyExpense = 0;
  let yearlyTx = 0;
  for (let i = 11; i >= 0; i--) {
    const mk = shiftMonthKey(monthKey, -i);
    const mSum = computeMonthlySummary(mk, transactions, categoryBudgets);
    yearlyIncome += mSum.totalIncome;
    yearlyExpense += mSum.totalExpense;
    yearlyTx += mSum.transactionCount;
    yearlyRows.push([
      mk,
      formatMonthLabel(mk),
      mSum.transactionCount,
      mSum.totalIncome,
      mSum.totalExpense,
      mSum.netBalance,
      mSum.savingsRate,
    ]);
  }
  yearlyRows.push([]);
  yearlyRows.push([
    'TOTAL',
    '12 Bulan Terakhir',
    yearlyTx,
    yearlyIncome,
    yearlyExpense,
    yearlyIncome - yearlyExpense,
    yearlyIncome > 0 ? Math.round(((yearlyIncome - yearlyExpense) / yearlyIncome) * 1000) / 10 : 0,
  ]);
  const wsYearly = XLSX.utils.aoa_to_sheet(yearlyRows);
  wsYearly['!cols'] = [
    { wch: 12 },
    { wch: 22 },
    { wch: 18 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Bulanan');
  XLSX.utils.book_append_sheet(wb, wsTransactions, 'Detail Transaksi');
  XLSX.utils.book_append_sheet(wb, wsIncome, 'Sumber Pemasukan');
  XLSX.utils.book_append_sheet(wb, wsAccounts, 'Akun & Kartu Hutang');
  XLSX.utils.book_append_sheet(wb, wsYearly, 'Perbandingan 1 Tahun');

  return wb;
}

export function getExcelFilename(monthKey: string): string {
  return `Laporan-Keuangan-Cek-Dompetku-${monthKey}.xlsx`;
}

export function downloadMonthlyExcel(params: {
  monthKey: string;
  transactions: TransactionRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  accounts?: FinanceAccountRecord[];
  debts?: DebtAccountRecord[];
  transfers?: TransferRecord[];
  currency: CurrencyCode;
  userName: string;
  userEmail: string;
}): string {
  const wb = buildMonthlyWorkbook(params);
  const filename = getExcelFilename(params.monthKey);
  XLSX.writeFile(wb, filename);
  return filename;
}

export function generateMonthlyExcelBase64(params: {
  monthKey: string;
  transactions: TransactionRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  accounts?: FinanceAccountRecord[];
  debts?: DebtAccountRecord[];
  transfers?: TransferRecord[];
  currency: CurrencyCode;
  userName: string;
  userEmail: string;
}): { base64: string; filename: string } {
  const wb = buildMonthlyWorkbook(params);
  const filename = getExcelFilename(params.monthKey);
  const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  return { base64, filename };
}
