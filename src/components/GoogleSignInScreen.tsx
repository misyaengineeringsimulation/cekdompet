import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  FileUp,
  LayoutDashboard,
  ListOrdered,
  Mail,
  ShieldCheck,
  Tags,
  Wallet,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import {
  CategoryIconGlyph,
  getCategoryIconTone,
} from '../lib/categoryIcons';

interface GoogleSignInScreenProps {
  onSignIn: () => Promise<void>;
  isLoading: boolean;
  errorMessage: string | null;
}

const GoogleGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 48 48"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

export const GoogleSignInScreen: React.FC<GoogleSignInScreenProps> = ({
  onSignIn,
  isLoading,
  errorMessage,
}) => {
  return (
    <div id="top" className="min-h-screen bg-[#f6f8fa] text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <BrandLogo size={32} />
            <span>Cek Dompetku</span>
          </a>

          <nav
            aria-label="Navigasi halaman utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#fitur"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Fitur
            </a>
            <a
              href="#cara-kerja"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Cara Kerja
            </a>
            <a
              href="#analitik"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Analitik
            </a>
            <a
              href="#ekspor"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Impor &amp; Ekspor
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isLoading}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isLoading ? 'Memproses...' : 'Mulai Gratis'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section (Inspired by mockup: crisp white/mint split + laptop & phone showcase) */}
        <section className="relative overflow-hidden bg-gradient-to-br from-white via-[#f9fcfc] to-[#ebf7f4] border-b border-slate-200">
          {/* Soft geometric backdrop wave */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 w-[620px] h-[620px] rounded-full bg-teal-100/45 blur-3xl"
          />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Hero Copy & CTA */}
              <div className="lg:col-span-5 flex flex-col justify-center">
                <h1 className="font-display text-[2.25rem] sm:text-[2.75rem] lg:text-[3.1rem] font-bold tracking-tight text-slate-900 leading-[1.12] text-balance mb-5">
                  Cek Dompetku: Catat Keuangan Pribadi Tanpa Ribet.
                </h1>
                <p className="text-base text-slate-600 leading-relaxed max-w-lg mb-7">
                  Pantau pemasukan, pengeluaran, transfer antar rekening, hingga cicilan dan hutang dalam satu aplikasi yang aman. Lengkap dengan grafik analitik, 30 logo kategori, impor &amp; ekspor Excel, dan laporan otomatis ke Gmail.
                </p>

                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 mb-5">
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                      <GoogleGlyph className="w-3.5 h-3.5" />
                    </span>
                    {isLoading ? 'Menghubungkan ke Google...' : 'Coba Gratis dengan Google'}
                  </button>

                  <a
                    href="#cara-kerja"
                    className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    Lihat Cara Kerja
                  </a>
                </div>

                <p className="inline-flex items-center gap-2 text-xs text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>
                    Sinkron otomatis lintas perangkat &amp; terikat aman pada akun Google Anda.
                  </span>
                </p>
              </div>

              {/* Right Visual: Laptop + Mobile Preview Composite */}
              <div className="lg:col-span-7 relative pb-6 sm:pb-10 lg:pb-8">
                {/* Laptop Shell */}
                <div className="bg-[#182738] rounded-2xl p-2 sm:p-3 shadow-xl border border-slate-800/80 lg:mr-8">
                  <div className="bg-[#f6f8fa] rounded-xl overflow-hidden grid grid-cols-12 min-h-[300px] sm:min-h-[330px]">
                    {/* Mini Dark Sidebar */}
                    <div className="hidden sm:flex col-span-4 bg-[#14202e] text-slate-200 p-3.5 flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 pb-2.5 border-b border-slate-700/70">
                          <BrandLogo size={22} />
                          <span className="font-display text-xs font-bold text-white whitespace-nowrap">
                            Cek Dompetku
                          </span>
                        </div>
                        <div className="space-y-1 text-[11px]">
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-teal-700 text-white font-semibold">
                            <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                            <span>Ringkasan</span>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-slate-300">
                            <ListOrdered className="w-3.5 h-3.5 shrink-0" />
                            <span>Transaksi</span>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-slate-300">
                            <Wallet className="w-3.5 h-3.5 shrink-0" />
                            <span>Akun</span>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-slate-300">
                            <Tags className="w-3.5 h-3.5 shrink-0" />
                            <span>Kategori</span>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-slate-300">
                            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                            <span>Laporan Bulanan</span>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-slate-300">
                            <FileUp className="w-3.5 h-3.5 shrink-0" />
                            <span>Impor Excel</span>
                          </div>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate">
                        Desember 2026 · IDR
                      </p>
                    </div>

                    {/* Mini Workspace Area */}
                    <div className="col-span-12 sm:col-span-8 p-3.5 sm:p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xs sm:text-sm font-bold text-slate-900">
                          Analitik &amp; Ringkasan Saldo
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                          Des 2026
                        </span>
                      </div>

                      {/* Mini 3 KPI row */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-white border border-slate-200 rounded-lg p-2">
                          <p className="text-[10px] text-slate-500 truncate">Pemasukan</p>
                          <p className="font-mono text-[11px] sm:text-xs font-bold text-emerald-700 tabular-nums truncate">
                            +Rp 14,5 jt
                          </p>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-lg p-2">
                          <p className="text-[10px] text-slate-500 truncate">Pengeluaran</p>
                          <p className="font-mono text-[11px] sm:text-xs font-bold text-rose-700 tabular-nums truncate">
                            -Rp 6,82 jt
                          </p>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-lg p-2">
                          <p className="text-[10px] text-slate-500 truncate">Saldo Bersih</p>
                          <p className="font-mono text-[11px] sm:text-xs font-bold text-teal-700 tabular-nums truncate">
                            Rp 12,4 jt
                          </p>
                        </div>
                      </div>

                      {/* Charts preview row */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {/* Donut Preview Card */}
                        <div className="bg-white border border-slate-200 rounded-lg p-3">
                          <p className="text-[11px] font-semibold text-slate-800 mb-2">
                            Porsi Pengeluaran
                          </p>
                          <div className="flex items-center gap-3">
                            <svg
                              viewBox="0 0 80 80"
                              className="w-16 h-16 shrink-0 -rotate-90"
                              aria-hidden="true"
                            >
                              <circle
                                cx="40"
                                cy="40"
                                r="28"
                                fill="none"
                                stroke="#0f766e"
                                strokeWidth="14"
                                strokeDasharray="68 176"
                                strokeDashoffset="0"
                              />
                              <circle
                                cx="40"
                                cy="40"
                                r="28"
                                fill="none"
                                stroke="#0284c7"
                                strokeWidth="14"
                                strokeDasharray="46 176"
                                strokeDashoffset="-68"
                              />
                              <circle
                                cx="40"
                                cy="40"
                                r="28"
                                fill="none"
                                stroke="#f59e0b"
                                strokeWidth="14"
                                strokeDasharray="36 176"
                                strokeDashoffset="-114"
                              />
                              <circle
                                cx="40"
                                cy="40"
                                r="28"
                                fill="none"
                                stroke="#e11d48"
                                strokeWidth="14"
                                strokeDasharray="26 176"
                                strokeDashoffset="-150"
                              />
                            </svg>
                            <div className="space-y-1 text-[10px] text-slate-600 min-w-0">
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="w-2 h-2 rounded-xs bg-teal-700 shrink-0" />
                                <span className="truncate">Bulanan 39%</span>
                              </div>
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="w-2 h-2 rounded-xs bg-sky-600 shrink-0" />
                                <span className="truncate">Makan 26%</span>
                              </div>
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="w-2 h-2 rounded-xs bg-amber-500 shrink-0" />
                                <span className="truncate">Transport 20%</span>
                              </div>
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="w-2 h-2 rounded-xs bg-rose-600 shrink-0" />
                                <span className="truncate">Cicilan 15%</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Bar Chart Preview Card */}
                        <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col justify-between">
                          <p className="text-[11px] font-semibold text-slate-800 mb-2">
                            Arus Kas 6 Bulan
                          </p>
                          <div className="flex items-end justify-between gap-1.5 h-16 pt-1">
                            {[
                              { m: 'Jul', inc: 68, exp: 48 },
                              { m: 'Agu', inc: 74, exp: 52 },
                              { m: 'Sep', inc: 64, exp: 42 },
                              { m: 'Okt', inc: 82, exp: 55 },
                              { m: 'Nov', inc: 78, exp: 46 },
                              { m: 'Des', inc: 94, exp: 50 },
                            ].map((bar) => (
                              <div key={bar.m} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                                <div className="w-full flex items-end justify-center gap-0.5 h-12">
                                  <span
                                    className="w-1.5 rounded-t-xs bg-teal-600"
                                    style={{ height: `${bar.inc}%` }}
                                  />
                                  <span
                                    className="w-1.5 rounded-t-xs bg-rose-400"
                                    style={{ height: `${bar.exp}%` }}
                                  />
                                </div>
                                <span className="text-[9px] text-slate-500">{bar.m}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom-left compact callout card (matching mockup's budget card) */}
                <div className="hidden sm:block absolute left-0 bottom-0 bg-white border border-slate-200 rounded-xl p-3 shadow-md w-56 z-10">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-800">Anggaran Bulan Ini</span>
                    <span className="font-mono font-bold text-teal-700 tabular-nums">68%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-600 rounded-full w-[68%]" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums">
                    Terpakai Rp 6.820.000 / 10 jt
                  </p>
                </div>

                {/* Overlapping Smartphone Frame (matching mockup's bottom-right phone) */}
                <div className="mt-4 sm:mt-0 sm:absolute sm:right-0 sm:bottom-0 w-full sm:w-52 bg-[#182738] rounded-[24px] p-2 shadow-xl border border-slate-700 z-20">
                  <div className="bg-white rounded-[18px] p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <BrandLogo size={18} />
                        <span className="font-display text-[11px] font-bold text-slate-900">
                          Cek Dompetku
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">IDR</span>
                    </div>

                    <div className="bg-gradient-to-br from-teal-700 to-teal-800 text-white rounded-xl p-2.5">
                      <p className="text-[10px] text-teal-100">Saldo di Akun</p>
                      <p className="font-mono text-sm font-bold tabular-nums mt-0.5">
                        Rp 14.850.000
                      </p>
                    </div>

                    {/* 4-column category icons mini preview */}
                    <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                      {(
                        [
                          { icon: 'utensils', label: 'Makan' },
                          { icon: 'car', label: 'Transport' },
                          { icon: 'shopping-bag', label: 'Belanja' },
                          { icon: 'wallet', label: 'Transfer' },
                        ] as const
                      ).map((item) => (
                        <div key={item.label} className="flex flex-col items-center gap-1">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center ${getCategoryIconTone(item.icon)}`}
                          >
                            <CategoryIconGlyph iconId={item.icon} className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-[9px] text-slate-600 truncate w-full text-center">
                            {item.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-1.5 border-t border-slate-100 space-y-1.5 text-[10px]">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-700 font-medium truncate">Gaji Bulanan</span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums shrink-0">
                          +12.000.000
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-700 font-medium truncate">Bayar Cicilan</span>
                        <span className="font-mono font-semibold text-rose-700 tabular-nums shrink-0">
                          -1.250.000
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: 4 Feature Cards directly below hero (matching mockup's bottom feature row) */}
        <section id="fitur" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Fitur Lengkap untuk Keuangan Harian
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1.5">
              Semua alat pencatatan, analitik, manajemen akun, dan laporan dalam satu tempat.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                <Tags className="w-5 h-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Catat &amp; Transfer Cepat
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Catat pemasukan, pengeluaran, transfer antar kartu, atau bayar cicilan dengan 30 pilihan logo kategori interaktif.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Analitik &amp; Arus Kas
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Lihat komposisi kategori, tren pemasukan vs pengeluaran 6–12 bulan, dan rasio tabungan dalam grafik yang mudah dibaca.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Akun, Hutang &amp; Privasi
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pisahkan rekening bank, e-wallet, dan kartu cicilan. Sembunyikan akun sementara seperti dana THR kapan saja.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Impor, Ekspor &amp; Gmail
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Impor data lewat template Excel resmi atau pemetaan kolom manual, unduh rekap 5 sheet <span className="font-mono">.xlsx</span>, atau kirim ke Gmail.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Cara Kerja */}
        <section id="cara-kerja" className="bg-white border-y border-slate-200 py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Cara Kerja Cek Dompetku
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1.5">
                Mulai mencatat dalam hitungan detik tanpa perlu formulir pendaftaran panjang.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-2.5">
                <p className="font-mono text-sm font-bold text-teal-700 tabular-nums">01.</p>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Masuk dengan Akun Google
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Seluruh catatan keuangan terikat aman pada akun Google Anda dan langsung tersinkron saat dibuka dari laptop maupun ponsel.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="font-mono text-sm font-bold text-teal-700 tabular-nums">02.</p>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Atur Akun, Hutang &amp; Logo Kategori
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Tambahkan rekening bank, e-wallet, kartu cicilan, serta pilih logo untuk tiap kategori agar pencatatan transaksi lebih cepat.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="font-mono text-sm font-bold text-teal-700 tabular-nums">03.</p>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Pantau Grafik &amp; Kirim Laporan
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Evaluasi kondisi keuangan lewat grafik analitik bulanan, ekspor workbook Excel 5 sheet, atau kirim rekap otomatis ke Gmail.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Analitik & Ekspor Showcase */}
        <section id="analitik" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: Unified Balances & Transfer Showcase */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 mb-2">
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>Saldo Terpadu &amp; Transfer Antar Akun</span>
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                  5 Ringkasan Saldo Jelas di Setiap Menu
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Total Pemasukan, Total Pengeluaran, Saldo di Akun, Saldo Hutang, dan Saldo Bersih selalu tampil rapi di bagian atas. Pindahkan saldo antar rekening atau bayar cicilan langsung dari formulir transaksi.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-[11px] text-slate-500">Total Pemasukan</p>
                  <p className="font-mono text-xs font-bold text-emerald-700 tabular-nums mt-0.5">
                    +Rp 14.500.000
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-[11px] text-slate-500">Total Pengeluaran</p>
                  <p className="font-mono text-xs font-bold text-rose-700 tabular-nums mt-0.5">
                    -Rp 6.820.000
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg col-span-2 sm:col-span-1">
                  <p className="text-[11px] text-slate-500">Saldo Bersih</p>
                  <p className="font-mono text-xs font-bold text-teal-700 tabular-nums mt-0.5">
                    Rp 12.400.000
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Excel AI Import & Gmail Reporting */}
            <div
              id="ekspor"
              className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6"
            >
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 mb-2">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Template Excel Resmi &amp; Laporan Gmail</span>
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                  Bawa Data Lama &amp; Kirim Rekap Excel Otomatis
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Gunakan template Excel resmi atau petakan kolom file mutasi Anda secara langsung. Saat tutup bulan, kirim laporan 5 lembar kerja Excel langsung ke Gmail Anda.
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs text-slate-700">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Ekspor Excel 5 sheet lengkap (Ringkasan, Detail, Pemasukan, Akun, 1 Tahun)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Pengiriman laporan bulanan langsung ke Gmail dengan lampiran `.xlsx`</span>
                </div>
              </div>
            </div>
          </div>

          {/* Closing Conversion Banner */}
          <div className="bg-[#182738] text-white rounded-2xl p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-balance">
                Siap merapikan catatan dompet dan rekening Anda?
              </h2>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                Masuk dengan akun Google Anda sekarang dan mulai pantau pemasukan, pengeluaran, serta saldo bersih secara real-time.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <GoogleGlyph className="w-4 h-4" />
              {isLoading ? 'Memproses...' : 'Masuk dengan Google'}
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2.5 text-slate-800 font-medium">
            <BrandLogo size={24} />
            <span>Cek Dompetku · Catatan Keuangan Pribadi</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#fitur" className="hover:text-slate-800 transition-colors">
              Fitur
            </a>
            <a href="#cara-kerja" className="hover:text-slate-800 transition-colors">
              Cara Kerja
            </a>
            <a href="#ekspor" className="hover:text-slate-800 transition-colors">
              Impor &amp; Ekspor
            </a>
          </div>
          <span className="inline-flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5" />
            Sinkronisasi Google &amp; Laporan Gmail
          </span>
        </div>
      </footer>
    </div>
  );
};
