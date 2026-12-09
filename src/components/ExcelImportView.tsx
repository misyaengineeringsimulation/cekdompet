import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AnalyzedImportRow,
  ColumnMappingConfig,
  detectColumnMapping,
  downloadImportTemplateExcel,
  parseExcelFile,
  ParsedWorkbookResult,
  parseSheetWithMapping,
} from '../lib/excelImportService';
import {
  CurrencyCode,
  CustomCategoryRecord,
  CustomSourceRecord,
  FIELD_LIMITS,
  FinanceAccountRecord,
  formatCurrency,
  getActiveCategories,
  PAYMENT_METHODS,
  TransactionInput,
  TransactionRecord,
  TransactionType,
} from '../types/finance';

interface ExcelImportViewProps {
  currency: CurrencyCode;
  accounts: FinanceAccountRecord[];
  customCategories: CustomCategoryRecord[];
  hiddenCategories?: string[];
  customSources: CustomSourceRecord[];
  existingTransactions: TransactionRecord[];
  onImportTransactions: (params: {
    inputs: TransactionInput[];
    autoRegisterMetadata: boolean;
  }) => Promise<{ savedCount: number; latestMonthKey: string | null }>;
  onNavigateAfterImport: (monthKey: string | null) => void;
}

function getColumnLetter(index: number): string {
  let col = '';
  let n = index;
  while (n >= 0) {
    col = String.fromCharCode((n % 26) + 65) + col;
    n = Math.floor(n / 26) - 1;
  }
  return col;
}

export const ExcelImportView: React.FC<ExcelImportViewProps> = ({
  currency,
  accounts,
  customCategories,
  hiddenCategories = [],
  customSources,
  existingTransactions,
  onImportTransactions,
  onNavigateAfterImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showFormatGuide, setShowFormatGuide] = useState(true);
  const [workbook, setWorkbook] = useState<ParsedWorkbookResult | null>(null);
  const [selectedSheetName, setSelectedSheetName] = useState<string>('');
  const [mapping, setMapping] = useState<ColumnMappingConfig | null>(null);
  const [defaultSource, setDefaultSource] = useState<string>(
    accounts[0]?.name || customSources[0]?.name || PAYMENT_METHODS[0]
  );

  const [isParsingFile, setIsParsingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [detectedSummary, setDetectedSummary] = useState<string>('');
  const [analyzedRows, setAnalyzedRows] = useState<AnalyzedImportRow[]>([]);
  const [autoRegisterMetadata, setAutoRegisterMetadata] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [importDoneResult, setImportDoneResult] = useState<{
    savedCount: number;
    latestMonthKey: string | null;
  } | null>(null);

  const activeSheet = useMemo(() => {
    if (!workbook) return null;
    return workbook.sheets.find((s) => s.name === selectedSheetName) || workbook.sheets[0] || null;
  }, [workbook, selectedSheetName]);

  const maxColCount = useMemo(() => {
    if (!activeSheet) return 0;
    return activeSheet.rows.slice(0, 20).reduce((max, r) => Math.max(max, r.length), 0);
  }, [activeSheet]);

  const columnOptions = useMemo(() => {
    if (!activeSheet || maxColCount === 0) return [];
    const headerRow =
      mapping && mapping.headerRowIndex >= 0
        ? activeSheet.rows[mapping.headerRowIndex] || []
        : [];
    return Array.from({ length: maxColCount }, (_, idx) => {
      const sample = headerRow[idx] || activeSheet.rows[0]?.[idx] || '';
      const trimmed = sample.length > 26 ? `${sample.slice(0, 26)}...` : sample;
      return {
        index: idx,
        label: trimmed ? `Kolom ${getColumnLetter(idx)} (${trimmed})` : `Kolom ${getColumnLetter(idx)}`,
      };
    });
  }, [activeSheet, maxColCount, mapping]);

  const allSourceOptions = useMemo(() => {
    const names = [
      ...accounts.map((a) => a.name),
      ...customSources.map((s) => s.name),
      ...PAYMENT_METHODS,
    ];
    return Array.from(new Set(names));
  }, [accounts, customSources]);

  const expenseCategoryOptions = useMemo(
    () => getActiveCategories('expense', customCategories, hiddenCategories),
    [customCategories, hiddenCategories]
  );

  const incomeCategoryOptions = useMemo(
    () => getActiveCategories('income', customCategories, hiddenCategories),
    [customCategories, hiddenCategories]
  );

  const applySheetSelection = (sheetName: string, sheets = workbook?.sheets || []) => {
    setSelectedSheetName(sheetName);
    const target = sheets.find((s) => s.name === sheetName);
    if (target && target.rows.length > 0) {
      setMapping(detectColumnMapping(target.rows));
    } else {
      setMapping(null);
    }
    setAnalyzedRows([]);
    setDetectedSummary('');
    setErrorMsg(null);
  };

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file) return;
    setErrorMsg(null);
    setImportDoneResult(null);
    setAnalyzedRows([]);
    setDetectedSummary('');
    setIsParsingFile(true);
    try {
      const parsed = await parseExcelFile(file);
      setWorkbook(parsed);
      const firstNonEmpty =
        parsed.sheets.find((s) => s.rows.length > 0) || parsed.sheets[0];
      const nextName = firstNonEmpty?.name || '';
      setSelectedSheetName(nextName);
      if (firstNonEmpty && firstNonEmpty.rows.length > 0) {
        setMapping(detectColumnMapping(firstNonEmpty.rows));
      } else {
        setMapping(null);
      }
      setShowFormatGuide(false);
    } catch (err) {
      setWorkbook(null);
      setMapping(null);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleRunManualParse = () => {
    if (!activeSheet || activeSheet.rows.length === 0 || !mapping) {
      setErrorMsg('Pilih sheet yang memiliki baris data terlebih dahulu.');
      return;
    }

    setErrorMsg(null);
    setImportDoneResult(null);

    const result = parseSheetWithMapping({
      sheetName: activeSheet.name,
      rows: activeSheet.rows,
      mapping,
      defaultSource,
      activeExpenseCategories: expenseCategoryOptions,
      activeIncomeCategories: incomeCategoryOptions,
      accountAndSourceNames: [
        ...accounts.map((a) => a.name),
        ...customSources.map((s) => s.name),
      ],
      existingTransactions,
    });

    setDetectedSummary(result.detectedSummary);
    setAnalyzedRows(result.items);

    if (result.items.length === 0) {
      setErrorMsg(
        'Tidak ada baris transaksi valid yang terbaca. Periksa pemetaan kolom Tanggal, Jenis, dan Nominal di atas lalu coba proses lagi.'
      );
    }
  };

  const updateRowField = <K extends keyof AnalyzedImportRow>(
    rowId: string,
    key: K,
    value: AnalyzedImportRow[K]
  ) => {
    setAnalyzedRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, [key]: value } : r))
    );
  };

  const selectedRows = useMemo(
    () => analyzedRows.filter((r) => r.selected && r.amount > 0 && r.description.trim()),
    [analyzedRows]
  );

  const reviewTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let duplicates = 0;
    for (const r of analyzedRows) {
      if (r.isPotentialDuplicate) duplicates++;
      if (!r.selected) continue;
      if (r.type === 'income') income += r.amount;
      else expense += r.amount;
    }
    return { income, expense, duplicates };
  }, [analyzedRows]);

  const handleToggleAll = (checked: boolean) => {
    setAnalyzedRows((prev) => prev.map((r) => ({ ...r, selected: checked })));
  };

  const handleUncheckDuplicates = () => {
    setAnalyzedRows((prev) =>
      prev.map((r) => (r.isPotentialDuplicate ? { ...r, selected: false } : r))
    );
  };

  const handleReset = () => {
    setWorkbook(null);
    setSelectedSheetName('');
    setMapping(null);
    setAnalyzedRows([]);
    setDetectedSummary('');
    setErrorMsg(null);
    setImportDoneResult(null);
    setShowFormatGuide(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDownloadTemplate = () => {
    downloadImportTemplateExcel({
      expenseCategories: expenseCategoryOptions,
      incomeCategories: incomeCategoryOptions,
      accountNames: accounts.map((a) => a.name),
    });
  };

  const handleSaveToLedger = async () => {
    if (selectedRows.length === 0) return;
    setErrorMsg(null);
    setIsImporting(true);
    try {
      const inputs: TransactionInput[] = selectedRows.map((r) => {
        const matchedAccount = accounts.find(
          (a) => a.name.trim().toLowerCase() === r.paymentMethod.trim().toLowerCase()
        );
        return {
          type: r.type,
          amount: r.amount,
          category: r.category.trim().slice(0, FIELD_LIMITS.CATEGORY_MAX) || 'Lainnya',
          description: r.description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
          date: r.date,
          paymentMethod:
            r.paymentMethod.trim().slice(0, FIELD_LIMITS.PAYMENT_METHOD_MAX) || defaultSource,
          notes: r.notes.trim().slice(0, FIELD_LIMITS.NOTES_MAX),
          accountId: matchedAccount?.id || '',
          debtId: '',
        };
      });

      const res = await onImportTransactions({
        inputs,
        autoRegisterMetadata,
      });
      setImportDoneResult(res);
      setAnalyzedRows([]);
      setDetectedSummary('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan hasil impor ke catatan.'
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Formal Format Guide Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Petunjuk Format Resmi File Excel Cek Dompetku
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Susun kolom tabel Anda sesuai format standar di bawah ini atau unduh template resmi agar langsung terbaca akurat.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Template Excel (.xlsx)
            </button>
            {workbook && (
              <button
                type="button"
                onClick={() => setShowFormatGuide((v) => !v)}
                className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
              >
                {showFormatGuide ? 'Sembunyikan Panduan' : 'Lihat Panduan'}
              </button>
            )}
          </div>
        </div>

        {showFormatGuide && (
          <div className="p-6 space-y-5">
            {/* Formal Column Spec Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                    <th className="py-2.5 px-4">Nama Kolom Header</th>
                    <th className="py-2.5 px-4">Sifat</th>
                    <th className="py-2.5 px-4">Format &amp; Ketentuan Resmi</th>
                    <th className="py-2.5 px-4">Contoh Isi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">Tanggal</td>
                    <td className="py-2.5 px-4 font-medium text-teal-700">Wajib</td>
                    <td className="py-2.5 px-4">
                      Format <span className="font-mono">YYYY-MM-DD</span>, <span className="font-mono">DD/MM/YYYY</span>, atau tanggal Excel standar.
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                      2026-12-09 / 09/12/2026
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">Jenis</td>
                    <td className="py-2.5 px-4 font-medium text-teal-700">Wajib*</td>
                    <td className="py-2.5 px-4">
                      Isi <span className="font-mono">Pemasukan</span> (<span className="font-mono">Masuk</span> / <span className="font-mono">Kredit</span>) atau <span className="font-mono">Pengeluaran</span> (<span className="font-mono">Keluar</span> / <span className="font-mono">Debit</span>).
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">Pengeluaran</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">Keterangan</td>
                    <td className="py-2.5 px-4 font-medium text-teal-700">Wajib</td>
                    <td className="py-2.5 px-4">Uraian singkat transaksi (maks. 160 karakter).</td>
                    <td className="py-2.5 px-4 text-slate-600">Makan siang kantor</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">Nominal</td>
                    <td className="py-2.5 px-4 font-medium text-teal-700">Wajib</td>
                    <td className="py-2.5 px-4">
                      Angka positif tanpa kata. Boleh polos (<span className="font-mono">50000</span>) atau bertitik ribuan (<span className="font-mono">50.000</span>).
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">50000</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">Kategori</td>
                    <td className="py-2.5 px-4 text-slate-500">Opsional</td>
                    <td className="py-2.5 px-4">
                      Nama kategori Anda (mis. Makanan &amp; Minuman, Transportasi, Gaji).
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">Makanan &amp; Minuman</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">Sumber Dana</td>
                    <td className="py-2.5 px-4 text-slate-500">Opsional</td>
                    <td className="py-2.5 px-4">
                      Nama akun bank / e-wallet / tunai. Jika kosong memakai Sumber Dana Bawaan.
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">BCA / GoPay</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">Catatan</td>
                    <td className="py-2.5 px-4 text-slate-500">Opsional</td>
                    <td className="py-2.5 px-4">Keterangan tambahan atau nomor referensi.</td>
                    <td className="py-2.5 px-4 text-slate-600">Struk #1024</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">
                *Catatan untuk file mutasi bank / format 2 kolom:
              </p>
              <p>
                Jika file Excel Anda memakai dua kolom terpisah seperti <strong>Masuk / Kredit</strong> dan <strong>Keluar / Debit</strong> (tanpa kolom Jenis), Anda tetap bisa langsung mengunggahnya — pilih mode <strong>2 Kolom (Masuk &amp; Keluar)</strong> pada menu pemetaan kolom di bawah.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Upload & Column Mapping Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Unggah File Excel &amp; Pemetaan Kolom
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Pilih file <span className="font-mono">.xlsx</span>, <span className="font-mono">.xls</span>, atau <span className="font-mono">.csv</span> lalu cocokkan kolomnya sebelum dimasukkan ke Cek Dompetku.
            </p>
          </div>
          {workbook && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 border border-slate-200 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Ganti File
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-800">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {importDoneResult && (
          <div className="p-4 bg-teal-50 border border-teal-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-teal-900">
                  {importDoneResult.savedCount} transaksi berhasil dimasukkan ke catatan Cek Dompetku
                </p>
                <p className="text-xs text-teal-800 mt-0.5">
                  Semua data sudah tersinkron ke akun Google Anda dan langsung masuk ke saldo akun serta laporan bulanan.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateAfterImport(importDoneResult.latestMonthKey)}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat Daftar Transaksi
            </button>
          </div>
        )}

        {/* Dropzone */}
        {!workbook ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-teal-700 rounded-xl p-10 text-center bg-slate-50/70 hover:bg-teal-50/30 transition-colors cursor-pointer"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            />
            <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center mx-auto mb-3 text-teal-700">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              {isParsingFile
                ? 'Membaca isi file Excel...'
                : 'Klik untuk memilih atau seret file Excel (.xlsx, .xls, .csv)'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Mendukung template resmi Cek Dompetku maupun ekspor mutasi bank / CSV hingga 2.000 baris per sheet
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Loaded File & Sheet Selector */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-teal-700 shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {workbook.fileName}
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {workbook.sheets.length} sheet · {(workbook.fileSize / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-600">Pilih Sheet:</span>
                {workbook.sheets.map((sheet) => (
                  <button
                    key={sheet.name}
                    type="button"
                    onClick={() => applySheetSelection(sheet.name)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      sheet.name === activeSheet?.name
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {sheet.name} ({sheet.rows.length})
                  </button>
                ))}
              </div>
            </div>

            {/* Raw Preview Table */}
            {activeSheet && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Pratinjau Isi Sheet &ldquo;{activeSheet.name}&rdquo; ({activeSheet.rows.length} baris terisi)
                  </p>
                  {activeSheet.rows.length > 2000 && (
                    <span className="text-xs text-amber-700">
                      Memproses maksimal 2.000 baris pertama per impor
                    </span>
                  )}
                </div>

                {activeSheet.rows.length === 0 ? (
                  <div className="p-6 border border-slate-200 rounded-lg text-center text-xs text-slate-500">
                    Sheet ini kosong. Silakan pilih sheet lain di atas.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-56">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-mono text-slate-500">
                          <th className="py-1.5 px-3 w-10 border-r border-slate-200">#</th>
                          {Array.from({ length: Math.min(maxColCount, 10) }, (_, cIdx) => (
                            <th key={cIdx} className="py-1.5 px-3 font-medium">
                              Kolom {getColumnLetter(cIdx)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeSheet.rows.slice(0, 6).map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className={
                              mapping && rIdx === mapping.headerRowIndex
                                ? 'bg-teal-50/60 font-semibold text-teal-900'
                                : 'bg-white text-slate-600'
                            }
                          >
                            <td className="py-2 px-3 font-mono text-slate-400 w-10 border-r border-slate-100">
                              {rIdx + 1}
                            </td>
                            {Array.from({ length: Math.min(maxColCount, 10) }, (_, cIdx) => (
                              <td key={cIdx} className="py-2 px-3 max-w-[180px] truncate">
                                {row[cIdx] || '-'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Deterministic Column Mapping Controls */}
            {activeSheet && activeSheet.rows.length > 0 && mapping && (
              <div className="p-4 sm:p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Table2 className="w-4 h-4 text-teal-700" />
                    <h3 className="text-xs font-semibold text-slate-900">
                      Pemetaan Kolom Excel
                    </h3>
                  </div>

                  <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setMapping({ ...mapping, amountMode: 'single' })}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        mapping.amountMode === 'single'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      1 Kolom Jenis + Nominal
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapping({ ...mapping, amountMode: 'split' })}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        mapping.amountMode === 'split'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      2 Kolom (Masuk &amp; Keluar)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="map-header-row" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Baris Judul Kolom (Header)
                    </label>
                    <select
                      id="map-header-row"
                      value={mapping.headerRowIndex}
                      onChange={(e) =>
                        setMapping({ ...mapping, headerRowIndex: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    >
                      <option value={-1}>Tanpa Baris Header (Mulai Baris 1)</option>
                      {activeSheet.rows.slice(0, 10).map((_, idx) => (
                        <option key={idx} value={idx}>
                          Baris {idx + 1} adalah Header
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="map-date-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Kolom Tanggal *
                    </label>
                    <select
                      id="map-date-col"
                      value={mapping.dateCol}
                      onChange={(e) =>
                        setMapping({ ...mapping, dateCol: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    >
                      {columnOptions.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="map-desc-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Kolom Keterangan *
                    </label>
                    <select
                      id="map-desc-col"
                      value={mapping.descriptionCol}
                      onChange={(e) =>
                        setMapping({ ...mapping, descriptionCol: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    >
                      {columnOptions.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {mapping.amountMode === 'single' ? (
                    <>
                      <div>
                        <label htmlFor="map-type-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                          Kolom Jenis (Masuk / Keluar)
                        </label>
                        <select
                          id="map-type-col"
                          value={mapping.typeCol}
                          onChange={(e) =>
                            setMapping({ ...mapping, typeCol: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        >
                          <option value={-1}>Deteksi Otomatis dari Tanda (+/-)</option>
                          {columnOptions.map((c) => (
                            <option key={c.index} value={c.index}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="map-amount-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                          Kolom Nominal *
                        </label>
                        <select
                          id="map-amount-col"
                          value={mapping.amountCol}
                          onChange={(e) =>
                            setMapping({ ...mapping, amountCol: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        >
                          {columnOptions.map((c) => (
                            <option key={c.index} value={c.index}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label htmlFor="map-income-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                          Kolom Nominal Masuk / Kredit *
                        </label>
                        <select
                          id="map-income-col"
                          value={mapping.incomeCol}
                          onChange={(e) =>
                            setMapping({ ...mapping, incomeCol: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        >
                          {columnOptions.map((c) => (
                            <option key={c.index} value={c.index}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="map-expense-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                          Kolom Nominal Keluar / Debit *
                        </label>
                        <select
                          id="map-expense-col"
                          value={mapping.expenseCol}
                          onChange={(e) =>
                            setMapping({ ...mapping, expenseCol: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                        >
                          {columnOptions.map((c) => (
                            <option key={c.index} value={c.index}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  <div>
                    <label htmlFor="map-cat-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Kolom Kategori (Opsional)
                    </label>
                    <select
                      id="map-cat-col"
                      value={mapping.categoryCol}
                      onChange={(e) =>
                        setMapping({ ...mapping, categoryCol: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    >
                      <option value={-1}>Tidak Ada (Pakai Kategori Bawaan)</option>
                      {columnOptions.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="map-src-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Kolom Sumber Dana (Opsional)
                    </label>
                    <select
                      id="map-src-col"
                      value={mapping.sourceCol}
                      onChange={(e) =>
                        setMapping({ ...mapping, sourceCol: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    >
                      <option value={-1}>Tidak Ada (Pakai Sumber Bawaan)</option>
                      {columnOptions.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="imp-default-source" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Sumber Dana Bawaan
                    </label>
                    <select
                      id="imp-default-source"
                      value={defaultSource}
                      onChange={(e) => setDefaultSource(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    >
                      {allSourceOptions.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="map-notes-col" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Kolom Catatan (Opsional)
                    </label>
                    <select
                      id="map-notes-col"
                      value={mapping.notesCol}
                      onChange={(e) =>
                        setMapping({ ...mapping, notesCol: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    >
                      <option value={-1}>Tidak Ada</option>
                      {columnOptions.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Pemrosesan berjalan langsung di peramban Anda tanpa batas kuota.
                  </p>
                  <button
                    type="button"
                    onClick={handleRunManualParse}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Proses &amp; Pratinjau Data
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Step 2: Review & Edit Extracted Transactions */}
      {analyzedRows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Hasil Pembacaan Excel ({analyzedRows.length} Transaksi Ditemukan)
                </h3>
                <p className="text-xs text-slate-600 mt-1">{detectedSummary}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleAll(true)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleAll(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Batal Semua
                </button>
                {reviewTotals.duplicates > 0 && (
                  <button
                    type="button"
                    onClick={handleUncheckDuplicates}
                    className="px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg cursor-pointer"
                  >
                    Lewati {reviewTotals.duplicates} Duplikat
                  </button>
                )}
              </div>
            </div>

            {/* Selected Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <div>
                <p className="text-slate-500">Baris Dipilih</p>
                <p className="font-mono text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                  {selectedRows.length} dari {analyzedRows.length}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Pemasukan Terpilih</p>
                <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums mt-0.5">
                  +{formatCurrency(reviewTotals.income, currency)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Pengeluaran Terpilih</p>
                <p className="font-mono text-sm font-bold text-rose-700 tabular-nums mt-0.5">
                  -{formatCurrency(reviewTotals.expense, currency)}
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRegisterMetadata}
                onChange={(e) => setAutoRegisterMetadata(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <span>
                Otomatis daftarkan kategori atau sumber dana baru dari file Excel ke daftar mandiri Cek Dompetku
              </span>
            </label>
          </div>

          {/* Editable Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-10 text-center">Pilih</th>
                  <th className="py-3 px-3">Tanggal</th>
                  <th className="py-3 px-3">Jenis</th>
                  <th className="py-3 px-3">Keterangan</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3">Sumber Dana</th>
                  <th className="py-3 px-4 text-right">Nominal ({currency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {analyzedRows.map((row) => {
                  const catOptions =
                    row.type === 'income'
                      ? Array.from(new Set([...incomeCategoryOptions, row.category]))
                      : Array.from(new Set([...expenseCategoryOptions, row.category]));
                  const srcOptions = Array.from(
                    new Set([...allSourceOptions, row.paymentMethod].filter(Boolean))
                  );

                  return (
                    <tr
                      key={row.rowId}
                      className={`transition-colors ${
                        !row.selected
                          ? 'bg-slate-50/70 opacity-60'
                          : row.isPotentialDuplicate
                            ? 'bg-amber-50/40'
                            : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-2.5 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) => updateRowField(row.rowId, 'selected', e.target.checked)}
                          aria-label={`Pilih ${row.description}`}
                          className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) => updateRowField(row.rowId, 'date', e.target.value)}
                          className="px-2 py-1 font-mono tabular-nums bg-white border border-slate-200 rounded-md w-[132px]"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={row.type}
                          onChange={(e) => {
                            const nextType = e.target.value as TransactionType;
                            updateRowField(row.rowId, 'type', nextType);
                          }}
                          className={`px-2 py-1 bg-white border border-slate-200 rounded-md font-medium ${
                            row.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          <option value="expense">Keluar</option>
                          <option value="income">Masuk</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3 min-w-[200px]">
                        <input
                          type="text"
                          maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                          value={row.description}
                          onChange={(e) =>
                            updateRowField(row.rowId, 'description', e.target.value)
                          }
                          className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-900"
                        />
                        {(row.isPotentialDuplicate || row.confidence === 'low') && (
                          <div className="mt-1 flex items-center gap-2 text-[11px]">
                            {row.isPotentialDuplicate && (
                              <span className="text-amber-700 font-medium">
                                Kemungkinan sudah tercatat di tanggal &amp; nominal yang sama
                              </span>
                            )}
                            {row.confidence === 'low' && (
                              <span className="text-slate-500">Periksa tanggal/keterangan</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={row.category}
                          onChange={(e) =>
                            updateRowField(row.rowId, 'category', e.target.value)
                          }
                          className="px-2 py-1 bg-white border border-slate-200 rounded-md max-w-[175px]"
                        >
                          {catOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={row.paymentMethod}
                          onChange={(e) =>
                            updateRowField(row.rowId, 'paymentMethod', e.target.value)
                          }
                          className="px-2 py-1 bg-white border border-slate-200 rounded-md max-w-[160px]"
                        >
                          {srcOptions.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <input
                          type="number"
                          min="1"
                          step="any"
                          value={row.amount}
                          onChange={(e) =>
                            updateRowField(
                              row.rowId,
                              'amount',
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="px-2 py-1 font-mono tabular-nums text-right bg-white border border-slate-200 rounded-md w-[130px]"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Save Bar */}
          <div className="p-6 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-600">
              Anda masih dapat mengubah atau menghapus transaksi kapan saja setelah masuk ke daftar catatan.
            </p>
            <button
              type="button"
              onClick={handleSaveToLedger}
              disabled={isImporting || selectedRows.length === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isImporting
                ? 'Menyimpan ke Catatan...'
                : `Masukkan ${selectedRows.length} Transaksi ke Catatan`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
