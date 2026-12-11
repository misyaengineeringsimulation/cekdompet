import React, { useState } from 'react';
import {
  Baby,
  Briefcase,
  Car,
  Coffee,
  Coins,
  Film,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartHandshake,
  Home,
  Landmark,
  Laptop,
  LucideIcon,
  PiggyBank,
  Pill,
  Pizza,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Stethoscope,
  Store,
  Tag,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';

export type TransactionType = 'income' | 'expense';

export type CategoryIconId =
  | 'utensils'
  | 'coffee'
  | 'pizza'
  | 'shopping-bag'
  | 'shopping-cart'
  | 'home'
  | 'zap'
  | 'wifi'
  | 'car'
  | 'plane'
  | 'stethoscope'
  | 'pill'
  | 'heart-handshake'
  | 'users'
  | 'baby'
  | 'graduation-cap'
  | 'briefcase'
  | 'store'
  | 'laptop'
  | 'gamepad'
  | 'film'
  | 'shirt'
  | 'gift'
  | 'receipt'
  | 'landmark'
  | 'piggy-bank'
  | 'trending-up'
  | 'wallet'
  | 'coins'
  | 'tag';

export interface CategoryIconOption {
  id: CategoryIconId;
  label: string;
  icon: LucideIcon;
  toneClass: string;
}

export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { id: 'utensils', label: 'Makan', icon: Utensils, toneClass: 'bg-amber-50 text-amber-700' },
  { id: 'coffee', label: 'Kopi', icon: Coffee, toneClass: 'bg-amber-50 text-amber-800' },
  { id: 'pizza', label: 'Jajan', icon: Pizza, toneClass: 'bg-orange-50 text-orange-700' },
  { id: 'shopping-bag', label: 'Belanja', icon: ShoppingBag, toneClass: 'bg-pink-50 text-pink-700' },
  { id: 'shopping-cart', label: 'Bulanan', icon: ShoppingCart, toneClass: 'bg-rose-50 text-rose-700' },
  { id: 'home', label: 'Rumah', icon: Home, toneClass: 'bg-sky-50 text-sky-700' },
  { id: 'zap', label: 'Listrik', icon: Zap, toneClass: 'bg-yellow-50 text-yellow-700' },
  { id: 'wifi', label: 'Internet', icon: Wifi, toneClass: 'bg-cyan-50 text-cyan-700' },
  { id: 'car', label: 'Transport', icon: Car, toneClass: 'bg-blue-50 text-blue-700' },
  { id: 'plane', label: 'Travel', icon: Plane, toneClass: 'bg-sky-50 text-sky-700' },
  { id: 'stethoscope', label: 'Kesehatan', icon: Stethoscope, toneClass: 'bg-red-50 text-red-700' },
  { id: 'pill', label: 'Obat', icon: Pill, toneClass: 'bg-rose-50 text-rose-700' },
  { id: 'heart-handshake', label: 'Sedekah', icon: HeartHandshake, toneClass: 'bg-emerald-50 text-emerald-700' },
  { id: 'users', label: 'Keluarga', icon: Users, toneClass: 'bg-indigo-50 text-indigo-700' },
  { id: 'baby', label: 'Anak', icon: Baby, toneClass: 'bg-violet-50 text-violet-700' },
  { id: 'graduation-cap', label: 'Pendidikan', icon: GraduationCap, toneClass: 'bg-indigo-50 text-indigo-700' },
  { id: 'briefcase', label: 'Kerja', icon: Briefcase, toneClass: 'bg-slate-100 text-slate-700' },
  { id: 'store', label: 'Usaha', icon: Store, toneClass: 'bg-teal-50 text-teal-700' },
  { id: 'laptop', label: 'Elektronik', icon: Laptop, toneClass: 'bg-slate-100 text-slate-700' },
  { id: 'gamepad', label: 'Hiburan', icon: Gamepad2, toneClass: 'bg-violet-50 text-violet-700' },
  { id: 'film', label: 'Nonton', icon: Film, toneClass: 'bg-fuchsia-50 text-fuchsia-700' },
  { id: 'shirt', label: 'Pakaian', icon: Shirt, toneClass: 'bg-pink-50 text-pink-700' },
  { id: 'gift', label: 'Hadiah', icon: Gift, toneClass: 'bg-rose-50 text-rose-700' },
  { id: 'receipt', label: 'Tagihan', icon: Receipt, toneClass: 'bg-orange-50 text-orange-700' },
  { id: 'landmark', label: 'Bank', icon: Landmark, toneClass: 'bg-teal-50 text-teal-700' },
  { id: 'piggy-bank', label: 'Tabungan', icon: PiggyBank, toneClass: 'bg-emerald-50 text-emerald-700' },
  { id: 'trending-up', label: 'Investasi', icon: TrendingUp, toneClass: 'bg-teal-50 text-teal-700' },
  { id: 'wallet', label: 'Gaji', icon: Wallet, toneClass: 'bg-emerald-50 text-emerald-700' },
  { id: 'coins', label: 'Bonus', icon: Coins, toneClass: 'bg-amber-50 text-amber-700' },
  { id: 'tag', label: 'Lainnya', icon: Tag, toneClass: 'bg-slate-100 text-slate-700' },
];

const ICON_MAP = new Map<CategoryIconId, CategoryIconOption>(
  CATEGORY_ICON_OPTIONS.map((opt) => [opt.id, opt])
);

const DEFAULT_EXACT_ICONS: Record<string, CategoryIconId> = {
  'income:Gaji': 'wallet',
  'income:Bonus & Tunjangan': 'coins',
  'income:Usaha & Freelance': 'briefcase',
  'income:Investasi & Dividen': 'trending-up',
  'income:Penyesuaian': 'landmark',
  'income:Hadiah & Lainnya': 'gift',
  'expense:Makanan & Minuman': 'utensils',
  'expense:Tempat Tinggal & Utilitas': 'home',
  'expense:Transportasi': 'car',
  'expense:Belanja Harian': 'shopping-bag',
  'expense:Kesehatan': 'stethoscope',
  'expense:Hiburan & Gaya Hidup': 'gamepad',
  'expense:Pendidikan': 'graduation-cap',
  'expense:Tagihan & Cicilan': 'receipt',
  'expense:Tabungan & Investasi': 'piggy-bank',
  'expense:Penyesuaian': 'receipt',
  'expense:Lainnya': 'tag',
};

export function isValidCategoryIconId(value: string): value is CategoryIconId {
  return ICON_MAP.has(value as CategoryIconId);
}

export function resolveCategoryIconId(
  type: TransactionType,
  categoryName: string,
  categoryIcons: Record<string, string> = {}
): CategoryIconId {
  const key = `${type}:${categoryName}`;
  const custom = categoryIcons[key];
  if (custom && isValidCategoryIconId(custom)) {
    return custom;
  }
  const exact = DEFAULT_EXACT_ICONS[key];
  if (exact) return exact;

  const lower = categoryName.toLowerCase();
  if (lower.includes('makan') || lower.includes('dimsum') || lower.includes('resto')) return 'utensils';
  if (lower.includes('kopi') || lower.includes('cafe')) return 'coffee';
  if (lower.includes('jajan') || lower.includes('pizza') || lower.includes('cemilan')) return 'pizza';
  if (lower.includes('belanja') || lower.includes('bulanan')) return 'shopping-bag';
  if (lower.includes('rumah') || lower.includes('kost') || lower.includes('sewa')) return 'home';
  if (lower.includes('listrik') || lower.includes('air') || lower.includes('utilitas')) return 'zap';
  if (lower.includes('internet') || lower.includes('wifi') || lower.includes('pulsa')) return 'wifi';
  if (lower.includes('transport') || lower.includes('bensin') || lower.includes('parkir') || lower.includes('ojek')) return 'car';
  if (lower.includes('travel') || lower.includes('tiket') || lower.includes('liburan')) return 'plane';
  if (lower.includes('sehat') || lower.includes('dokter') || lower.includes('klinik')) return 'stethoscope';
  if (lower.includes('obat') || lower.includes('apotek')) return 'pill';
  if (lower.includes('sedekah') || lower.includes('zakat') || lower.includes('donasi') || lower.includes('infaq')) return 'heart-handshake';
  if (lower.includes('orang tua') || lower.includes('keluarga') || lower.includes('ortu')) return 'users';
  if (lower.includes('anak') || lower.includes('bayi') || lower.includes('popok')) return 'baby';
  if (lower.includes('didik') || lower.includes('sekolah') || lower.includes('kuliah') || lower.includes('kursus')) return 'graduation-cap';
  if (lower.includes('gaji') || lower.includes('upah')) return 'wallet';
  if (lower.includes('bonus') || lower.includes('thr') || lower.includes('cashback')) return 'coins';
  if (lower.includes('usaha') || lower.includes('freelance') || lower.includes('toko') || lower.includes('bahan')) return 'store';
  if (lower.includes('tabung')) return 'piggy-bank';
  if (lower.includes('invest') || lower.includes('saham') || lower.includes('reksa')) return 'trending-up';
  if (lower.includes('hadiah') || lower.includes('kado')) return 'gift';
  if (lower.includes('tagihan') || lower.includes('cicilan') || lower.includes('kredit')) return 'receipt';
  if (lower.includes('baju') || lower.includes('fashion') || lower.includes('pakaian')) return 'shirt';
  if (lower.includes('hibur') || lower.includes('game')) return 'gamepad';
  if (lower.includes('film') || lower.includes('nonton') || lower.includes('netflix')) return 'film';
  if (lower.includes('sesuai') || lower.includes('koreksi') || lower.includes('rekonsiliasi')) {
    return type === 'income' ? 'landmark' : 'receipt';
  }

  return type === 'income' ? 'wallet' : 'tag';
}

export function getCategoryIconOption(iconId: CategoryIconId): CategoryIconOption {
  return ICON_MAP.get(iconId) || ICON_MAP.get('tag')!;
}

export function getCategoryIconTone(iconId: CategoryIconId): string {
  return getCategoryIconOption(iconId).toneClass;
}

export const CategoryIconGlyph: React.FC<{
  iconId: CategoryIconId;
  className?: string;
}> = ({ iconId, className = 'w-4 h-4' }) => {
  const IconComp = getCategoryIconOption(iconId).icon;
  return <IconComp className={className} />;
};

interface CategoryLogoPickerProps {
  selectedIconId: CategoryIconId;
  onSelect: (iconId: CategoryIconId) => void;
  compact?: boolean;
}

export const CategoryLogoPicker: React.FC<CategoryLogoPickerProps> = ({
  selectedIconId,
  onSelect,
  compact = false,
}) => {
  return (
    <div
      className={`grid gap-2 ${
        compact ? 'grid-cols-5 sm:grid-cols-6' : 'grid-cols-5 sm:grid-cols-6 md:grid-cols-10'
      }`}
    >
      {CATEGORY_ICON_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const isSelected = opt.id === selectedIconId;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            title={opt.label}
            aria-label={`Pilih logo ${opt.label}`}
            aria-pressed={isSelected}
            className={`flex flex-col items-center justify-center gap-1 p-1.5 rounded-xl border transition-colors cursor-pointer ${
              isSelected
                ? 'bg-teal-50 border-teal-700 text-teal-900'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                isSelected ? 'bg-teal-700 text-white' : opt.toneClass
              }`}
            >
              <Icon className="w-4 h-4" />
            </span>
            <span className="text-[10px] leading-tight truncate max-w-full font-medium">
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export function App() {
  const [selectedIconId, setSelectedIconId] = useState<CategoryIconId>('utensils');
  const [categoryName, setCategoryName] = useState<string>('Makanan & Minuman');
  const [transactionType, setTransactionType] = useState<TransactionType>('expense');

  const resolvedIconId = resolveCategoryIconId(transactionType, categoryName);
  const activeOption = getCategoryIconOption(selectedIconId);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">CekDompet — Ikon Kategori</h1>
            <p className="text-sm text-slate-500">
              Pilih ikon kategori atau uji deteksi otomatis berdasarkan nama kategori.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setTransactionType('expense')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                transactionType === 'expense'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setTransactionType('income')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                transactionType === 'income'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pemasukan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-slate-50 p-4 rounded-xl border border-slate-200/70">
          <div>
            <label htmlFor="category-name-input" className="block text-xs font-medium text-slate-600 mb-1">
              Nama Kategori (Deteksi Otomatis)
            </label>
            <input
              id="category-name-input"
              type="text"
              value={categoryName}
              onChange={(e) => {
                const val = e.target.value;
                setCategoryName(val);
                setSelectedIconId(resolveCategoryIconId(transactionType, val));
              }}
              placeholder="Contoh: Makan siang, Gaji, Listrik..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className={`w-11 h-11 rounded-full flex items-center justify-center ${getCategoryIconTone(selectedIconId)}`}>
              <CategoryIconGlyph iconId={selectedIconId} className="w-5 h-5" />
            </span>
            <div className="text-sm">
              <div className="font-medium text-slate-900">
                Terpilih: {activeOption.label} <span className="text-slate-400">({selectedIconId})</span>
              </div>
              <div className="text-xs text-slate-500">
                Rekomendasi otomatis: <span className="font-medium text-slate-700">{resolvedIconId}</span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-medium text-slate-700 mb-3">
            Daftar Ikon ({CATEGORY_ICON_OPTIONS.length})
          </h2>
          <CategoryLogoPicker selectedIconId={selectedIconId} onSelect={setSelectedIconId} />
        </div>
      </div>
    </div>
  );
}

export default App;
