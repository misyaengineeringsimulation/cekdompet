import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const FIREBASE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface FirebaseConfigFile {
  projectId: string;
}

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(
  fs.readFileSync(firebaseConfigPath, 'utf-8')
) as FirebaseConfigFile;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface JwkKey {
  kid: string;
  kty: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

let cachedJwks: { keys: JwkKey[]; expiresAt: number } | null = null;

async function getFirebasePublicJwks(): Promise<JwkKey[]> {
  const now = Date.now();
  if (cachedJwks && now < cachedJwks.expiresAt) {
    return cachedJwks.keys;
  }

  const response = await fetch(FIREBASE_JWK_URL);
  if (!response.ok) {
    throw new Error('Gagal memverifikasi sertifikat autentikasi.');
  }

  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  const body = (await response.json()) as { keys?: JwkKey[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  cachedJwks = {
    keys,
    expiresAt: now + maxAgeSec * 1000,
  };
  return keys;
}

function decodeBase64Url(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Token autentikasi tidak valid.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf-8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Algoritma token tidak didukung.');
  }

  const keys = await getFirebasePublicJwks();
  const matchingKey = keys.find((k) => k.kid === header.kid);
  if (!matchingKey) {
    throw new Error('Kunci verifikasi token tidak ditemukan.');
  }

  const publicKey = crypto.createPublicKey({
    key: matchingKey as unknown as crypto.JsonWebKey,
    format: 'jwk',
  });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf-8');
  const signature = decodeBase64Url(signatureB64);

  const isSignatureValid = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
  if (!isSignatureValid) {
    throw new Error('Tanda tangan token tidak valid.');
  }

  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf-8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${firebaseConfig.projectId}`;
  if (payload.aud !== firebaseConfig.projectId || payload.iss !== expectedIss) {
    throw new Error('Token tidak cocok dengan proyek aplikasi.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Identitas pengguna pada token tidak valid.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Sesi masuk telah kedaluwarsa. Silakan muat ulang halaman.');
  }
  if (!payload.iat || payload.iat > nowSec + 120) {
    throw new Error('Waktu token belum berlaku.');
  }
  if (payload.email_verified !== true) {
    throw new Error('Email akun Google harus terverifikasi.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
  };
}

interface AuthenticatedRequest extends Request {
  authUser?: VerifiedFirebaseUser;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Silakan masuk dengan akun Google terlebih dahulu.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({ error: 'Format token autentikasi tidak valid.' });
    return;
  }

  try {
    req.authUser = await verifyFirebaseIdToken(token);
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Autentikasi gagal.',
    });
  }
}

interface AnalyzeRequestBody {
  sheetName?: unknown;
  rows?: unknown;
  availableExpenseCategories?: unknown;
  availableIncomeCategories?: unknown;
  availableSources?: unknown;
  currency?: unknown;
  userHint?: unknown;
  defaultDate?: unknown;
}

interface AnalyzedTransactionItem {
  date: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  paymentMethod: string;
  notes: string;
  confidence: 'high' | 'medium' | 'low';
}

function sanitizeStringList(input: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input.slice(0, maxItems)) {
    if (typeof item === 'string') {
      const clean = item.trim().slice(0, maxLen);
      if (clean) out.push(clean);
    }
  }
  return out;
}

function sanitizeSheetRows(input: unknown): string[][] {
  if (!Array.isArray(input)) return [];
  const maxRows = 250;
  const maxCols = 30;
  const out: string[][] = [];
  for (const row of input.slice(0, maxRows)) {
    if (!Array.isArray(row)) continue;
    const cells = row
      .slice(0, maxCols)
      .map((cell) => {
        if (cell === null || cell === undefined) return '';
        return String(cell).replace(/\s+/g, ' ').trim().slice(0, 240);
      });
    if (cells.some((c) => c.length > 0)) {
      out.push(cells);
    }
  }
  return out;
}

function normalizeDateStr(value: unknown, fallbackDate: string): string {
  if (typeof value === 'string') {
    const clean = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      const [y, m, d] = clean.split('-').map(Number);
      if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return clean;
      }
    }
  }
  return fallbackDate;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post(
    '/api/import/analyze',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'Kunci API Gemini belum tersedia di server. Periksa panel Settings > Secrets.',
        });
        return;
      }

      const body = (req.body || {}) as AnalyzeRequestBody;
      const sheetName =
        typeof body.sheetName === 'string' && body.sheetName.trim()
          ? body.sheetName.trim().slice(0, 120)
          : 'Sheet1';
      const rows = sanitizeSheetRows(body.rows);
      if (rows.length === 0) {
        res.status(400).json({
          error: 'Sheet tidak memiliki baris data yang dapat dianalisa.',
        });
        return;
      }

      const currency =
        body.currency === 'USD' || body.currency === 'SGD' ? body.currency : 'IDR';
      const defaultDate =
        typeof body.defaultDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.defaultDate)
          ? body.defaultDate
          : new Date().toISOString().slice(0, 10);
      const userHint =
        typeof body.userHint === 'string' ? body.userHint.trim().slice(0, 300) : '';

      const expenseCats = sanitizeStringList(body.availableExpenseCategories, 100, 60);
      const incomeCats = sanitizeStringList(body.availableIncomeCategories, 100, 60);
      const sources = sanitizeStringList(body.availableSources, 100, 60);

      const serializedRows = rows
        .map((r, idx) => `${idx + 1}: ${JSON.stringify(r)}`)
        .join('\n');

      const systemInstruction = `Anda adalah analis data keuangan pribadi untuk aplikasi KasKu.
Tugas Anda: mengekstrak seluruh transaksi keuangan nyata dari baris mentah spreadsheet Excel/CSV aplikasi keuangan lain atau mutasi rekening bank.

Aturan penting:
1. Abaikan baris judul dokumen, header kolom, baris kosong, saldo awal/akhir saja, dan baris "TOTAL"/"SUBTOTAL"/"JUMLAH".
2. Pastikan setiap transaksi memiliki:
   - date: format wajib YYYY-MM-DD. Ubah format tanggal Indonesia (mis. "12 Nov 2026", "12/11/2026", "05-10-2026") atau serial Excel jika masih tersisa. Jika tahun tidak disebut, gunakan tahun dari ${defaultDate}.
   - type: "income" (pemasukan/kredit/masuk) atau "expense" (pengeluaran/debit/keluar). Perhatikan kolom terpisah (Debit vs Kredit / Masuk vs Keluar) atau tanda +/- atau kurung (50.000).
   - amount: angka positif (> 0) tanpa simbol mata uang/pemisah ribuan salah. Untuk Rupiah (IDR), "50.000" berarti 50000.
   - description: keterangan transaksi singkat, rapi, maksimal 160 karakter.
   - category: sangat diutamakan memilih dari daftar kategori pengguna. Jika type="expense", cocokkan ke: ${JSON.stringify(expenseCats)}. Jika type="income", cocokkan ke: ${JSON.stringify(incomeCats)}. Hanya buat nama kategori singkat baru (maks 40 karakter) jika benar-benar tidak ada kategori yang cocok.
   - paymentMethod: jika sheet menyebut sumber dana/akun/bank/e-wallet (mis. BCA, Mandiri, GoPay, OVO, QRIS, Tunai), cocokkan dengan daftar sumber pengguna: ${JSON.stringify(sources)} atau tulis nama sumber yang bersih (maks 50 karakter). Jika tidak disebut di sheet, isi string kosong "".
   - notes: detail tambahan/nomor referensi jika ada (maks 200 karakter), atau "".
   - confidence: "high" jika tanggal, jenis, dan nominal jelas; "medium" jika ada asumsi; "low" jika meragukan.
3. Berikan detectedSummary (1-2 kalimat bahasa Indonesia) yang menjelaskan struktur kolom yang terdeteksi dari sheet tersebut.`;

      const userPrompt = `Nama Sheet: "${sheetName}"
Mata Uang Utama: ${currency}
Tanggal Default Referensi: ${defaultDate}
${userHint ? `Catatan Tambahan Pengguna: "${userHint}"\n` : ''}
Data Baris Sheet (${rows.length} baris):
${serializedRows}`;

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedSummary: {
                  type: Type.STRING,
                  description:
                    'Ringkasan singkat (1-2 kalimat bahasa Indonesia) tentang format tabel dan kolom yang terdeteksi.',
                },
                transactions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      date: { type: Type.STRING },
                      type: { type: Type.STRING },
                      amount: { type: Type.NUMBER },
                      category: { type: Type.STRING },
                      description: { type: Type.STRING },
                      paymentMethod: { type: Type.STRING },
                      notes: { type: Type.STRING },
                      confidence: { type: Type.STRING },
                    },
                    required: [
                      'date',
                      'type',
                      'amount',
                      'category',
                      'description',
                      'paymentMethod',
                      'notes',
                      'confidence',
                    ],
                  },
                },
              },
              required: ['detectedSummary', 'transactions'],
            },
          },
        });

        const rawJson = (response.text ?? '{}').trim();
        const parsed = JSON.parse(rawJson) as {
          detectedSummary?: unknown;
          transactions?: unknown[];
        };

        const detectedSummary =
          typeof parsed.detectedSummary === 'string' && parsed.detectedSummary.trim()
            ? parsed.detectedSummary.trim().slice(0, 400)
            : `Berhasil menganalisa sheet "${sheetName}".`;

        const rawList = Array.isArray(parsed.transactions) ? parsed.transactions : [];
        const cleanTransactions: AnalyzedTransactionItem[] = [];

        for (const item of rawList.slice(0, 250)) {
          if (!item || typeof item !== 'object') continue;
          const obj = item as Record<string, unknown>;
          const amount = Number(obj.amount);
          if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000) {
            continue;
          }
          const txType: 'income' | 'expense' =
            obj.type === 'income' ? 'income' : 'expense';
          const description =
            typeof obj.description === 'string'
              ? obj.description.trim().slice(0, 200)
              : '';
          if (!description) continue;

          const fallbackCat =
            txType === 'income'
              ? incomeCats[0] || 'Hadiah & Lainnya'
              : expenseCats[expenseCats.length - 1] || 'Lainnya';
          const category =
            typeof obj.category === 'string' && obj.category.trim()
              ? obj.category.trim().slice(0, 60)
              : fallbackCat;

          const paymentMethod =
            typeof obj.paymentMethod === 'string'
              ? obj.paymentMethod.trim().slice(0, 60)
              : '';
          const notes =
            typeof obj.notes === 'string' ? obj.notes.trim().slice(0, 500) : '';
          const confidence: 'high' | 'medium' | 'low' =
            obj.confidence === 'low' || obj.confidence === 'medium'
              ? obj.confidence
              : 'high';

          cleanTransactions.push({
            date: normalizeDateStr(obj.date, defaultDate),
            type: txType,
            amount: Math.round(amount * 100) / 100,
            category,
            description,
            paymentMethod,
            notes,
            confidence,
          });
        }

        res.json({
          detectedSummary,
          transactions: cleanTransactions,
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal menganalisa file Excel.';
        if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
          res.status(429).json({
            error:
              'Kuota API Gemini sedang penuh. Coba lagi beberapa saat lagi atau bagi jumlah baris.',
          });
          return;
        }
        if (
          message.includes('PERMISSION_DENIED') ||
          message.includes('API_KEY_INVALID') ||
          message.includes('403')
        ) {
          res.status(403).json({
            error:
              'Akses kunci API Gemini ditolak. Periksa pengaturan API key di Settings > Secrets.',
          });
          return;
        }
        res.status(500).json({
          error: 'Terjadi kendala saat AI menganalisa sheet Excel. Silakan coba ulang.',
        });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KasKu server listening on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
