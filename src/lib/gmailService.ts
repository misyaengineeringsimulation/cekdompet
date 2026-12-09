import {
  CategoryBudgetRecord,
  CurrencyCode,
  DebtAccountRecord,
  FinanceAccountRecord,
  formatCurrency,
  formatMonthLabel,
  TransactionRecord,
  TransferRecord,
} from '../types/finance';
import { computeMonthlySummary, generateMonthlyExcelBase64 } from './excelExport';

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBase64Url(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function wrapBase64Lines(b64: string): string {
  return b64.replace(/(.{76})/g, '$1\r\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendMonthlyReportEmail(params: {
  accessToken: string;
  recipientEmail: string;
  monthKey: string;
  transactions: TransactionRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  accounts?: FinanceAccountRecord[];
  debts?: DebtAccountRecord[];
  transfers?: TransferRecord[];
  currency: CurrencyCode;
  userName: string;
  userEmail: string;
  customNote?: string;
}): Promise<{ messageId: string; filename: string }> {
  const {
    accessToken,
    recipientEmail,
    monthKey,
    transactions,
    categoryBudgets,
    accounts = [],
    debts = [],
    transfers = [],
    currency,
    userName,
    userEmail,
    customNote,
  } = params;

  const summary = computeMonthlySummary(monthKey, transactions, categoryBudgets);
  const monthLabel = formatMonthLabel(monthKey);
  const { base64: excelBase64, filename } = generateMonthlyExcelBase64({
    monthKey,
    transactions,
    categoryBudgets,
    accounts,
    debts,
    transfers,
    currency,
    userName,
    userEmail,
  });

  const topCategoriesHtml = summary.byCategory
    .slice(0, 8)
    .map(
      (cat) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;">${escapeHtml(cat.category)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;text-align:right;font-family:monospace;">${escapeHtml(formatCurrency(cat.total, currency))}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;text-align:right;font-family:monospace;">${cat.percentage}%</td>
      </tr>`
    )
    .join('');

  const noteBlock = customNote?.trim()
    ? `<p style="margin:0 0 16px;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;color:#334155;font-size:13px;">${escapeHtml(customNote.trim())}</p>`
    : '';

  const htmlBody = `
<!DOCTYPE html>
<html lang="id">
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <div style="padding:24px 28px;border-bottom:1px solid #e2e8f0;">
      <div style="font-size:12px;color:#0f766e;font-weight:600;margin-bottom:4px;">Cek Dompetku · Laporan Keuangan Bulanan</div>
      <h1 style="margin:0;font-size:20px;color:#0f172a;">Rekap Periode ${escapeHtml(monthLabel)}</h1>
      <p style="margin:6px 0 0;font-size:13px;color:#64748b;">Akun: ${escapeHtml(userName)} (${escapeHtml(userEmail)})</p>
    </div>
    <div style="padding:24px 28px;">
      ${noteBlock}
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        <tr>
          <td style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;width:33%;">
            <div style="font-size:11px;color:#64748b;margin-bottom:4px;">Total Pemasukan</div>
            <div style="font-size:15px;font-weight:700;color:#15803d;font-family:monospace;">${escapeHtml(formatCurrency(summary.totalIncome, currency))}</div>
          </td>
          <td style="width:8px;"></td>
          <td style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;width:33%;">
            <div style="font-size:11px;color:#64748b;margin-bottom:4px;">Total Pengeluaran</div>
            <div style="font-size:15px;font-weight:700;color:#b91c1c;font-family:monospace;">${escapeHtml(formatCurrency(summary.totalExpense, currency))}</div>
          </td>
          <td style="width:8px;"></td>
          <td style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;width:33%;">
            <div style="font-size:11px;color:#64748b;margin-bottom:4px;">Saldo Bersih</div>
            <div style="font-size:15px;font-weight:700;color:#0f172a;font-family:monospace;">${escapeHtml(formatCurrency(summary.netBalance, currency))}</div>
          </td>
        </tr>
      </table>

      <div style="font-size:13px;font-weight:600;color:#0f172a;margin-bottom:8px;">Rincian Pengeluaran per Kategori (${summary.transactionCount} total transaksi)</div>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:8px 12px;text-align:left;font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;">Kategori</th>
            <th style="padding:8px 12px;text-align:right;font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;">Nominal</th>
            <th style="padding:8px 12px;text-align:right;font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;">Porsi</th>
          </tr>
        </thead>
        <tbody>
          ${
            topCategoriesHtml ||
            '<tr><td colspan="3" style="padding:12px;text-align:center;color:#64748b;font-size:13px;">Belum ada pengeluaran pada bulan ini.</td></tr>'
          }
        </tbody>
      </table>

      <p style="margin:20px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
        File Excel lengkap berisi detail seluruh transaksi terlampir pada email ini (<strong>${escapeHtml(filename)}</strong>).
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const subjectText = `Laporan Keuangan Cek Dompetku - ${monthLabel}`;
  const encodedSubject = `=?UTF-8?B?${utf8ToBase64(subjectText)}?=`;
  const boundary = `cekdompetku_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  const mimeMessage = [
    `To: ${recipientEmail}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64Lines(utf8ToBase64(htmlBody)),
    '',
    `--${boundary}`,
    `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; name="${filename}"`,
    `Content-Disposition: attachment; filename="${filename}"`,
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64Lines(excelBase64),
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const raw = base64ToBase64Url(utf8ToBase64(mimeMessage));

  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    if (response.status === 401 || response.status === 403) {
      throw new Error('AUTH_EXPIRED');
    }
    throw new Error(`Gagal mengirim email (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as { id: string };
  return { messageId: data.id, filename };
}
