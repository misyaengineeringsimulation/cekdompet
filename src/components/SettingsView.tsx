import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, Plus, Tags, Trash2 } from 'lucide-react';
import {
  CurrencyCode,
  CustomCategoryRecord,
  CustomSourceRecord,
  EmailLogRecord,
  FIELD_LIMITS,
  formatCurrency,
  formatMonthLabel,
  getActiveCategories,
  PAYMENT_METHODS,
  UserProfile,
} from '../types/finance';

interface SettingsViewProps {
  profile: UserProfile;
  emailLogs: EmailLogRecord[];
  customCategories: CustomCategoryRecord[];
  customSources: CustomSourceRecord[];
  onSaveProfile: (input: {
    displayName: string;
    currency: CurrencyCode;
    monthlyBudgetTarget: number;
  }) => Promise<void>;
  onSaveAutoEmail: (input: {
    autoEmailEnabled: boolean;
    autoEmailDay: number;
    autoEmailRecipient: string;
  }) => Promise<void>;
  onOpenCategorySettings: () => void;
  onAddCustomSource: (name: string) => Promise<void>;
  onDeleteCustomSource: (id: string) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  emailLogs,
  customCategories,
  customSources,
  onSaveProfile,
  onSaveAutoEmail,
  onOpenCategorySettings,
  onAddCustomSource,
  onDeleteCustomSource,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [budgetTargetStr, setBudgetTargetStr] = useState(
    profile.monthlyBudgetTarget > 0 ? String(profile.monthlyBudgetTarget) : ''
  );

  const [autoEmailEnabled, setAutoEmailEnabled] = useState(profile.autoEmailEnabled);
  const [autoEmailDay, setAutoEmailDay] = useState(profile.autoEmailDay);
  const [autoEmailRecipient, setAutoEmailRecipient] = useState(profile.autoEmailRecipient);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newSourceInput, setNewSourceInput] = useState('');
  const [addingSource, setAddingSource] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setCurrency(profile.currency);
    setBudgetTargetStr(
      profile.monthlyBudgetTarget > 0 ? String(profile.monthlyBudgetTarget) : ''
    );
    setAutoEmailEnabled(profile.autoEmailEnabled);
    setAutoEmailDay(profile.autoEmailDay);
    setAutoEmailRecipient(profile.autoEmailRecipient);
  }, [profile]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setProfileNotice(null);
    setSavingProfile(true);
    try {
      await onSaveProfile({
        displayName,
        currency,
        monthlyBudgetTarget: Number(budgetTargetStr || '0'),
      });
      setProfileNotice('Pengaturan akun & mata uang tersimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setEmailNotice(null);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(autoEmailRecipient.trim())) {
      setErrorMsg('Alamat email tujuan tidak valid.');
      return;
    }
    setSavingEmail(true);
    try {
      await onSaveAutoEmail({
        autoEmailEnabled,
        autoEmailDay,
        autoEmailRecipient: autoEmailRecipient.trim(),
      });
      setEmailNotice('Jadwal laporan email bulanan diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan jadwal email.');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleCreateSource = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSourceInput.trim();
    if (!clean) return;
    setErrorMsg(null);
    setAddingSource(true);
    try {
      await onAddCustomSource(clean);
      setNewSourceInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah sumber dana.');
    } finally {
      setAddingSource(false);
    }
  };

  const activeExpenseCount = getActiveCategories(
    'expense',
    customCategories,
    profile.hiddenCategories || []
  ).length;
  const activeIncomeCount = getActiveCategories(
    'income',
    customCategories,
    profile.hiddenCategories || []
  ).length;

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Category Sub-Menu Shortcut & Funding Sources Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Shortcut Pengaturan Kategori */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <Tags className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Pengaturan Kategori
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tambah kategori baru atau kurangi kategori bawaan maupun mandiri sesuai kebutuhan pencatatan Anda.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="text-xs text-slate-500">Kategori Pengeluaran</p>
                <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {activeExpenseCount}
                </p>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="text-xs text-slate-500">Kategori Pemasukan</p>
                <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {activeIncomeCount}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCategorySettings}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
          >
            Buka Pengaturan Kategori
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Kelola Sumber Dana Mandiri */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Sumber Dana Mandiri
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tambahkan label sumber dana cepat (misalnya Rekening Bersama, PayPal, Dana Kantor). Untuk rekening dengan pelacakan saldo otomatis, kelola di menu Akun.
            </p>
          </div>

          <form onSubmit={handleCreateSource} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={FIELD_LIMITS.PAYMENT_METHOD_MAX}
              value={newSourceInput}
              onChange={(e) => setNewSourceInput(e.target.value)}
              placeholder="Tambah sumber dana baru (mis. PayPal, Kas Kantor)..."
              className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            <button
              type="submit"
              disabled={addingSource || !newSourceInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {addingSource ? 'Menambah...' : 'Tambah'}
            </button>
          </form>

          <div className="border-t border-slate-100 pt-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">
              Sumber Dana Buatan Anda ({customSources.length})
            </p>
            {customSources.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                Belum ada sumber dana kustom yang ditambahkan.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {customSources.map((src) => (
                  <div
                    key={src.id}
                    className="px-3.5 py-2 flex items-center justify-between text-sm"
                  >
                    <span className="text-slate-800 font-medium">{src.name}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomSource(src.id)}
                      aria-label={`Hapus sumber dana ${src.name}`}
                      className="p-1 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-slate-500 pt-1">
              Metode bawaan: {PAYMENT_METHODS.join(' · ')}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Account & Currency Preferences */}
        <form
          onSubmit={handleProfileSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Akun Google &amp; Preferensi Buku Kas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Masuk dengan email <span className="font-medium text-slate-700">{profile.email}</span> di perangkat mana pun untuk mengakses catatan yang sama.
            </p>
          </div>

          <div>
            <label htmlFor="pref-name" className="block text-xs font-medium text-slate-600 mb-1.5">
              Nama Tampilan
            </label>
            <input
              id="pref-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-currency" className="block text-xs font-medium text-slate-600 mb-1.5">
                Mata Uang Utama
              </label>
              <select
                id="pref-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="IDR">IDR (Rupiah)</option>
                <option value="USD">USD (Dolar AS)</option>
                <option value="SGD">SGD (Dolar Singapura)</option>
              </select>
            </div>

            <div>
              <label htmlFor="pref-budget" className="block text-xs font-medium text-slate-600 mb-1.5">
                Target Batas Belanja Bulanan
              </label>
              <input
                id="pref-budget"
                type="number"
                min="0"
                step="any"
                value={budgetTargetStr}
                onChange={(e) => setBudgetTargetStr(e.target.value)}
                placeholder="Opsional (contoh: 5000000)"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          {profileNotice && (
            <div className="flex items-center gap-2 text-xs text-green-700 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              {profileNotice}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Preferensi'}
            </button>
          </div>
        </form>

        {/* Auto-Send Monthly Report to Email */}
        <form
          onSubmit={handleEmailSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Pengiriman Otomatis Laporan Bulanan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Siapkan laporan bulan sebelumnya dan lampiran Excel (.xlsx) untuk dikirim ke Gmail setiap awal bulan.
              </p>
            </div>
            <Mail className="w-5 h-5 text-teal-700 shrink-0" />
          </div>

          <label className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-slate-900">
                Aktifkan Pengiriman Otomatis Bulanan
              </span>
              <span className="block text-xs text-slate-500">
                Saat jadwal tiba, aplikasi menyiapkan rekap bulan lalu untuk Anda konfirmasi kirim dalam 1 klik.
              </span>
            </div>
            <input
              type="checkbox"
              checked={autoEmailEnabled}
              onChange={(e) => setAutoEmailEnabled(e.target.checked)}
              className="w-4 h-4 accent-teal-700 ml-4 shrink-0"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="auto-day" className="block text-xs font-medium text-slate-600 mb-1.5">
                Tanggal Pengiriman (Setiap Bulan)
              </label>
              <select
                id="auto-day"
                value={autoEmailDay}
                onChange={(e) => setAutoEmailDay(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    Tanggal {day}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="auto-recipient" className="block text-xs font-medium text-slate-600 mb-1.5">
                Email Tujuan
              </label>
              <input
                id="auto-recipient"
                type="email"
                required
                maxLength={FIELD_LIMITS.EMAIL_MAX}
                value={autoEmailRecipient}
                onChange={(e) => setAutoEmailRecipient(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          {emailNotice && (
            <div className="flex items-center gap-2 text-xs text-green-700 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              {emailNotice}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingEmail}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingEmail ? 'Menyimpan...' : 'Simpan Jadwal Email'}
            </button>
          </div>
        </form>
      </div>

      {/* Email History Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Riwayat Pengiriman Email
            </h3>
            <p className="text-xs text-slate-500">
              Catatan laporan bulanan yang telah dikirim ke Gmail beserta lampiran Excel
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {emailLogs.length} riwayat
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-6">Periode</th>
                <th className="py-3 px-4">Email Tujuan</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4 text-right">Saldo Bersih</th>
                <th className="py-3 px-6 text-right">Waktu Terkirim</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {emailLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-6 text-center text-slate-500">
                    Belum ada laporan yang dikirim ke email.
                  </td>
                </tr>
              ) : (
                emailLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-6 font-medium text-slate-900">
                      {formatMonthLabel(log.monthKey)}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{log.recipientEmail}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {log.mode === 'auto' ? 'Otomatis' : 'Manual'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(log.netBalance, profile.currency)}
                    </td>
                    <td className="py-3 px-6 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {log.sentAtMs
                        ? new Intl.DateTimeFormat('id-ID', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          }).format(new Date(log.sentAtMs))
                        : 'Baru saja'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
