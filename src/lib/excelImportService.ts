import * as XLSX from 'xlsx';
import {
  CurrencyCode,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  getTodayDateStr,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  TransactionRecord,
  TransactionType,
} from '../types/finance';

export interface ParsedSheetData {
  name: string;
  rows: string[][];
}

export interface ParsedWorkbookResult {
  fileName: string;
  fileSize: number;
  sheets: ParsedSheetData[];
}

export interface AnalyzedImportRow {
  rowId: string;
  selected: boolean;
  date: string;
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  paymentMethod: string;
  notes: string;
  confidence: 'high' | 'medium' | 'low';
  isPotentialDuplicate: boolean;
}

export type AmountMappingMode = 'single' | 'split';

export interface ColumnMappingConfig {
  headerRowIndex: number; // -1 means no header row
  amountMode: AmountMappingMode;
  dateCol: number;
  typeCol: number; // -1 if inferred from sign or split mode
  amountCol: number;
  incomeCol: number;
  expenseCol: number;
  descriptionCol: number;
  categoryCol: number; // -1 if none
  sourceCol: number; // -1 if none
  notesCol: number; // -1 if none
}

export interface ManualParseResult {
  detectedSummary: string;
  items: AnalyzedImportRow[];
  skippedCount: number;
}

function formatLocalDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function parseExcelFile(file: File): Promise<ParsedWorkbookResult> {
  const maxBytes = 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Ukuran file maksimal 10 MB.');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    raw: false,
  });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const sheets: ParsedSheetData[] = [];
  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    if (!ws) continue;
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      raw: false,
      dateNF: 'yyyy-mm-dd',
    });

    const cleanedRows: string[][] = [];
    for (const row of rawRows) {
      if (!Array.isArray(row)) continue;
      const strCells = row.map((cell) => {
        if (cell === null || cell === undefined) return '';
        if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
          return formatLocalDate(cell);
        }
        return String(cell).replace(/\s+/g, ' ').trim();
      });
      while (strCells.length > 0 && strCells[strCells.length - 1] === '') {
        strCells.pop();
      }
      if (strCells.some((c) => c.length > 0)) {
        cleanedRows.push(strCells);
      }
    }

    sheets.push({
      name: sheetName,
      rows: cleanedRows,
    });
  }

  if (sheets.every((s) => s.rows.length === 0)) {
    throw new Error('Semua sheet pada file ini kosong.');
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    sheets,
  };
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  nop: 11,
  november: 11,
  nopember: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

function isValidYmd(y: number, m: number, d: number): boolean {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(y, m - 1, d);
  return check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d;
}

function toYmd(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function parseFlexibleDate(
  raw: string,
  fallbackYear: number
): { date: string; ok: boolean } {
  const s = raw.trim();
  if (!s) return { date: '', ok: false };

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidYmd(y, m, d)) {
      return { date: toYmd(y, m, d), ok: true };
    }
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (or 2-digit year)
  const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:\s.*)?$/.exec(s);
  if (dmyMatch) {
    let first = Number(dmyMatch[1]);
    let second = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y += 2000;
    // Handle MM/DD/YYYY if second > 12 and first <= 12
    if (second > 12 && first <= 12) {
      const tmp = first;
      first = second;
      second = tmp;
    }
    if (isValidYmd(y, second, first)) {
      return { date: toYmd(y, second, first), ok: true };
    }
  }

  // 3. DD MMM YYYY or DD MMM (e.g. "09 Des 2026", "9 Desember", "12-Nov-26")
  const wordMatch = /^(\d{1,2})[\s-]+([a-zA-Z]+)(?:[\s,-]+(\d{2,4}))?$/.exec(s);
  if (wordMatch) {
    const d = Number(wordMatch[1]);
    const monthNum = MONTH_NAME_MAP[wordMatch[2].toLowerCase()];
    let y = wordMatch[3] ? Number(wordMatch[3]) : fallbackYear;
    if (y < 100) y += 2000;
    if (monthNum && isValidYmd(y, monthNum, d)) {
      return { date: toYmd(y, monthNum, d), ok: true };
    }
  }

  // 4. Excel numeric serial date (approx 20000 - 70000)
  if (/^\d{5}(?:\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    if (serial >= 30000 && serial <= 70000) {
      const utcEpoch = Date.UTC(1899, 11, 30) + serial * 86400000;
      const dt = new Date(utcEpoch);
      return {
        date: toYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()),
        ok: true,
      };
    }
  }

  return { date: '', ok: false };
}

export function parseFlexibleAmount(raw: string): {
  value: number;
  sign: 'positive' | 'negative';
} {
  let s = raw.trim();
  if (!s) return { value: 0, sign: 'positive' };

  let sign: 'positive' | 'negative' = 'positive';
  if (/^\(.*\)$/.test(s)) {
    sign = 'negative';
    s = s.slice(1, -1).trim();
  }
  if (s.startsWith('-') || s.includes('DB') || /\bdr\b/i.test(s)) {
    sign = 'negative';
  }

  // Strip currency codes/symbols and whitespace
  let cleaned = s.replace(/[^\d.,]/g, '');
  if (!cleaned) return { value: 0, sign };

  const commaCount = (cleaned.match(/,/g) || []).length;
  const dotCount = (cleaned.match(/\./g) || []).length;

  if (dotCount > 0 && commaCount > 0) {
    // Whichever appears last is the decimal separator
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Indonesian: 1.250.000,50
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // English: 1,250,000.50
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (dotCount > 1) {
    // Multiple dots: 1.250.000 -> 1250000
    cleaned = cleaned.replace(/\./g, '');
  } else if (commaCount > 1) {
    // Multiple commas: 1,250,000 -> 1250000
    cleaned = cleaned.replace(/,/g, '');
  } else if (dotCount === 1) {
    const afterDot = cleaned.split('.')[1] || '';
    if (afterDot.length === 3) {
      // Indonesian thousands e.g. 50.000 -> 50000
      cleaned = cleaned.replace('.', '');
    }
  } else if (commaCount === 1) {
    const afterComma = cleaned.split(',')[1] || '';
    if (afterComma.length === 3) {
      // English thousands e.g. 50,000 -> 50000
      cleaned = cleaned.replace(',', '');
    } else {
      // Decimal comma e.g. 50,5 -> 50.5
      cleaned = cleaned.replace(',', '.');
    }
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) {
    return { value: 0, sign };
  }
  return { value: Math.round(num * 100) / 100, sign };
}

function normalizeHeaderText(val: string): string {
  return val
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectColumnMapping(rows: string[][]): ColumnMappingConfig {
  const maxScan = Math.min(rows.length, 12);
  let bestHeaderRow = 0;
  let bestScore = -1;

  for (let r = 0; r < maxScan; r++) {
    const cells = rows[r].map(normalizeHeaderText);
    let score = 0;
    for (const c of cells) {
      if (!c) continue;
      if (/\b(tanggal|tgl|date|waktu)\b/.test(c)) score += 3;
      if (/\b(keterangan|deskripsi|uraian|berita|description|memo|catatan transaksi)\b/.test(c)) score += 3;
      if (/\b(nominal|jumlah|amount|nilai|mutasi|total)\b/.test(c)) score += 3;
      if (/\b(jenis|tipe|type)\b/.test(c)) score += 2;
      if (/\b(kategori|category)\b/.test(c)) score += 2;
      if (/\b(sumber|akun|rekening|metode|account|payment|dompet)\b/.test(c)) score += 2;
      if (/\b(debit|db|keluar|pengeluaran|kredit|cr|masuk|pemasukan)\b/.test(c)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestHeaderRow = r;
    }
  }

  const headerRowIndex = bestScore >= 4 ? bestHeaderRow : 0;
  const headerCells = (rows[headerRowIndex] || []).map(normalizeHeaderText);

  const findCol = (patterns: RegExp[], exclude: number[] = []): number => {
    for (const pattern of patterns) {
      const idx = headerCells.findIndex(
        (c, i) => !exclude.includes(i) && pattern.test(c)
      );
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const dateCol = findCol([/\b(tanggal|tgl|date|waktu)\b/]);
  const typeCol = findCol([/\b(jenis|tipe|type)\b/]);
  const incomeCol = findCol([
    /\b(pemasukan|masuk|kredit|credit|cr)\b/,
  ]);
  const expenseCol = findCol([
    /\b(pengeluaran|keluar|debit|db)\b/,
  ]);
  const amountCol = findCol(
    [/\b(nominal|jumlah|amount|nilai|mutasi)\b/],
    [incomeCol, expenseCol].filter((x) => x >= 0)
  );
  const descriptionCol = findCol([
    /\b(keterangan|deskripsi|uraian|berita|description|memo)\b/,
  ]);
  const categoryCol = findCol([/\b(kategori|category)\b/]);
  const sourceCol = findCol([
    /\b(sumber dana|sumber|metode|akun|rekening|account|dompet|payment)\b/,
  ]);
  const notesCol = findCol(
    [/\b(catatan|notes|note|referensi|ref)\b/],
    [descriptionCol].filter((x) => x >= 0)
  );

  const useSplitMode =
    incomeCol !== -1 &&
    expenseCol !== -1 &&
    incomeCol !== expenseCol &&
    amountCol === -1;

  const fallbackCols = rows[headerRowIndex]?.length || 1;
  const safeDateCol = dateCol !== -1 ? dateCol : 0;
  const safeDescCol =
    descriptionCol !== -1
      ? descriptionCol
      : Math.min(fallbackCols - 1, safeDateCol === 0 ? 1 : 0);
  const safeAmountCol =
    amountCol !== -1
      ? amountCol
      : Math.min(fallbackCols - 1, fallbackCols >= 4 ? 3 : fallbackCols - 1);

  return {
    headerRowIndex: bestScore >= 4 ? headerRowIndex : -1,
    amountMode: useSplitMode ? 'split' : 'single',
    dateCol: safeDateCol,
    typeCol,
    amountCol: safeAmountCol,
    incomeCol: incomeCol !== -1 ? incomeCol : Math.min(fallbackCols - 1, 2),
    expenseCol: expenseCol !== -1 ? expenseCol : Math.min(fallbackCols - 1, 3),
    descriptionCol: safeDescCol,
    categoryCol,
    sourceCol,
    notesCol,
  };
}

function parseTypeText(raw: string): TransactionType | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (
    /^(pemasukan|masuk|income|kredit|credit|cr|\+)$/.test(s) ||
    s.includes('pemasukan') ||
    s.includes('income') ||
    s.includes('kredit')
  ) {
    return 'income';
  }
  if (
    /^(pengeluaran|keluar|expense|debit|debet|db|-)$/.test(s) ||
    s.includes('pengeluaran') ||
    s.includes('expense') ||
    s.includes('debit') ||
    s.includes('debet')
  ) {
    return 'expense';
  }
  return null;
}

function matchFromList(raw: string, list: string[]): string | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  const exact = list.find((item) => item.toLowerCase() === clean);
  if (exact) return exact;
  const partial = list.find(
    (item) =>
      item.toLowerCase().includes(clean) || clean.includes(item.toLowerCase())
  );
  return partial || null;
}

const SKIP_SUMMARY_REGEX =
  /^(total|subtotal|jumlah|grand total|saldo awal|saldo akhir|opening balance|closing balance)$/i;

export function parseSheetWithMapping(params: {
  sheetName: string;
  rows: string[][];
  mapping: ColumnMappingConfig;
  defaultSource: string;
  activeExpenseCategories: string[];
  activeIncomeCategories: string[];
  accountAndSourceNames: string[];
  existingTransactions: TransactionRecord[];
}): ManualParseResult {
  const todayStr = getTodayDateStr();
  const fallbackYear = Number(todayStr.slice(0, 4)) || new Date().getFullYear();

  const expenseCats =
    params.activeExpenseCategories.length > 0
      ? params.activeExpenseCategories
      : [...EXPENSE_CATEGORIES];
  const incomeCats =
    params.activeIncomeCategories.length > 0
      ? params.activeIncomeCategories
      : [...INCOME_CATEGORIES];
  const sourceList = Array.from(
    new Set([...params.accountAndSourceNames, ...PAYMENT_METHODS])
  );

  const startRow =
    params.mapping.headerRowIndex >= 0 ? params.mapping.headerRowIndex + 1 : 0;
  const maxRows = 2000;
  const slice = params.rows.slice(startRow, startRow + maxRows);

  const items: AnalyzedImportRow[] = [];
  let skippedCount = 0;

  for (let i = 0; i < slice.length; i++) {
    const row = slice[i];
    const getCell = (colIdx: number): string =>
      colIdx >= 0 && colIdx < row.length ? row[colIdx].trim() : '';

    const rawDate = getCell(params.mapping.dateCol);
    const rawDesc = getCell(params.mapping.descriptionCol);

    if (
      SKIP_SUMMARY_REGEX.test(rawDate) ||
      SKIP_SUMMARY_REGEX.test(rawDesc) ||
      SKIP_SUMMARY_REGEX.test(row[0] || '')
    ) {
      skippedCount++;
      continue;
    }

    let txType: TransactionType = 'expense';
    let amount = 0;

    if (params.mapping.amountMode === 'split') {
      const incParsed = parseFlexibleAmount(getCell(params.mapping.incomeCol));
      const expParsed = parseFlexibleAmount(getCell(params.mapping.expenseCol));
      if (incParsed.value > 0 && expParsed.value === 0) {
        txType = 'income';
        amount = incParsed.value;
      } else if (expParsed.value > 0) {
        txType = 'expense';
        amount = expParsed.value;
      } else if (incParsed.value > 0) {
        txType = 'income';
        amount = incParsed.value;
      }
    } else {
      const rawAmt = getCell(params.mapping.amountCol);
      const amtParsed = parseFlexibleAmount(rawAmt);
      amount = amtParsed.value;
      const explicitType =
        params.mapping.typeCol >= 0
          ? parseTypeText(getCell(params.mapping.typeCol))
          : null;
      if (explicitType) {
        txType = explicitType;
      } else if (amtParsed.sign === 'negative') {
        txType = 'expense';
      } else if (rawAmt.trim().startsWith('+')) {
        txType = 'income';
      } else {
        txType = 'expense';
      }
    }

    if (amount <= 0 || amount > 1_000_000_000_000) {
      skippedCount++;
      continue;
    }

    const parsedDate = parseFlexibleDate(rawDate, fallbackYear);
    const finalDate = parsedDate.ok ? parsedDate.date : todayStr;

    const description = (rawDesc || 'Transaksi Impor Excel').slice(
      0,
      FIELD_LIMITS.DESCRIPTION_MAX
    );

    const rawCategory = getCell(params.mapping.categoryCol);
    const targetCatPool = txType === 'income' ? incomeCats : expenseCats;
    const defaultCat =
      txType === 'income'
        ? incomeCats[0] || 'Hadiah & Lainnya'
        : expenseCats[expenseCats.length - 1] || 'Lainnya';

    let category = defaultCat;
    if (rawCategory) {
      const matched = matchFromList(rawCategory, targetCatPool);
      category = matched || rawCategory.slice(0, FIELD_LIMITS.CATEGORY_MAX);
    }

    const rawSource = getCell(params.mapping.sourceCol);
    let paymentMethod = params.defaultSource || PAYMENT_METHODS[0];
    if (rawSource) {
      const matchedSource = matchFromList(rawSource, sourceList);
      paymentMethod =
        matchedSource || rawSource.slice(0, FIELD_LIMITS.PAYMENT_METHOD_MAX);
    }

    const notes = getCell(params.mapping.notesCol).slice(
      0,
      FIELD_LIMITS.NOTES_MAX
    );

    const isDup = params.existingTransactions.some(
      (existing) =>
        existing.date === finalDate &&
        existing.type === txType &&
        Math.abs(existing.amount - amount) < 0.01
    );

    const confidence: 'high' | 'medium' | 'low' =
      !parsedDate.ok || !rawDesc ? 'low' : 'high';

    items.push({
      rowId: `man_${i}_${Math.random().toString(36).slice(2, 7)}`,
      selected: !isDup,
      date: finalDate,
      type: txType,
      amount,
      category,
      description,
      paymentMethod,
      notes,
      confidence,
      isPotentialDuplicate: isDup,
    });
  }

  return {
    detectedSummary: `Berhasil membaca ${items.length} baris transaksi dari sheet "${params.sheetName}"${skippedCount > 0 ? ` (${skippedCount} baris kosong/total dilewati)` : ''}.`,
    items,
    skippedCount,
  };
}

export function downloadImportTemplateExcel(params: {
  expenseCategories: string[];
  incomeCategories: string[];
  accountNames: string[];
}): void {
  const sampleAccount = params.accountNames[0] || 'BCA';
  const sampleWallet = params.accountNames[1] || 'GoPay';
  const sampleIncomeCat = params.incomeCategories[0] || 'Gaji';
  const sampleExpenseCat1 = params.expenseCategories[0] || 'Makanan & Minuman';
  const sampleExpenseCat2 = params.expenseCategories[1] || 'Transportasi';

  const templateRows: Array<Array<string | number>> = [
    [
      'Tanggal',
      'Jenis',
      'Keterangan',
      'Kategori',
      'Sumber Dana',
      'Nominal',
      'Catatan',
    ],
    [
      '2026-12-01',
      'Pemasukan',
      'Gaji Bulanan',
      sampleIncomeCat,
      sampleAccount,
      12000000,
      'Transfer payroll',
    ],
    [
      '2026-12-02',
      'Pengeluaran',
      'Belanja Bahan Makanan',
      sampleExpenseCat1,
      sampleWallet,
      185000,
      'Belanja mingguan',
    ],
    [
      '2026-12-03',
      'Pengeluaran',
      'Isi BBM & Parkir',
      sampleExpenseCat2,
      sampleAccount,
      120000,
      '',
    ],
  ];

  const wsData = XLSX.utils.aoa_to_sheet(templateRows);
  wsData['!cols'] = [
    { wch: 14 },
    { wch: 15 },
    { wch: 28 },
    { wch: 22 },
    { wch: 18 },
    { wch: 16 },
    { wch: 24 },
  ];

  const guideRows: Array<Array<string>> = [
    ['Kolom', 'Status', 'Format yang Didukung', 'Contoh'],
    [
      'Tanggal',
      'Wajib',
      'YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, atau format sel tanggal Excel',
      '2026-12-09 atau 09/12/2026',
    ],
    [
      'Jenis',
      'Wajib*',
      'Pemasukan / Masuk / Kredit / Income ATAU Pengeluaran / Keluar / Debit / Expense',
      'Pengeluaran',
    ],
    [
      'Keterangan',
      'Wajib',
      'Teks uraian singkat transaksi (maksimal 160 karakter)',
      'Makan siang kantor',
    ],
    [
      'Nominal',
      'Wajib',
      'Angka positif tanpa huruf. Boleh angka polos atau format ribuan (mis. 50000 atau 50.000)',
      '50000',
    ],
    [
      'Kategori',
      'Opsional',
      'Nama kategori pengeluaran/pemasukan Anda. Jika kosong akan diisi kategori bawaan.',
      sampleExpenseCat1,
    ],
    [
      'Sumber Dana',
      'Opsional',
      'Nama akun bank, e-wallet, atau tunai Anda. Jika kosong memakai Sumber Dana Bawaan.',
      sampleAccount,
    ],
    [
      'Catatan',
      'Opsional',
      'Detail tambahan atau nomor referensi transaksi',
      'Struk #1024',
    ],
    ['', '', '', ''],
    ['Daftar Kategori Pengeluaran Aktif Anda:', params.expenseCategories.join(', '), '', ''],
    ['Daftar Kategori Pemasukan Aktif Anda:', params.incomeCategories.join(', '), '', ''],
    [
      'Daftar Akun / Sumber Dana Anda:',
      (params.accountNames.length > 0 ? params.accountNames : PAYMENT_METHODS).join(', '),
      '',
      '',
    ],
  ];

  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 22 }, { wch: 16 }, { wch: 56 }, { wch: 26 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, 'Data Transaksi');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Format');

  XLSX.writeFile(wb, 'Template-Impor-Cek-Dompetku.xlsx');
}
