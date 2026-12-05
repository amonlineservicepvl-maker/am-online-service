import { BUSINESS_INFO } from '../data/businessData';
import type { StaffPayslipRecord } from './shopWorkspaceApi';

const STUDIO_STAMP_IMAGE =
  '/assets/aistudio/WhatsApp_Image_2026-12-02_at_6.26.48_PM_9801871e.jpeg';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toSafeAssetUrl(src: string): string {
  if (src.startsWith('data:image/')) return src;
  if (typeof window !== 'undefined' && src.startsWith('/')) {
    return new URL(src, window.location.origin).href;
  }
  return src;
}

export function formatMonthLabel(monthStr: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthStr.trim());
  if (!match) return monthStr;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const date = new Date(Date.UTC(year, monthIdx, 1));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function downloadPrintablePayslipHtml(payslip: StaffPayslipRecord): void {
  const safePayslipNo = escapeHtml(payslip.payslipNo);
  const safeMonthLabel = escapeHtml(formatMonthLabel(payslip.month));
  const safeStaffName = escapeHtml(payslip.staffName);
  const safeStaffUser = escapeHtml(payslip.staffUsername);
  const safeDesignation = escapeHtml(payslip.designation || 'Counter Staff');
  const safeStatus = escapeHtml(payslip.paymentStatus);
  const safeMode = escapeHtml(payslip.paymentMode);
  const safePayDate = escapeHtml(payslip.paymentDate);
  const safeIssuedBy = escapeHtml(payslip.issuedBy || 'Admin');
  const safeRemarks = escapeHtml(payslip.remarks || '');
  const stampUrl = escapeHtml(toSafeAssetUrl(STUDIO_STAMP_IMAGE));

  const grossSalary = payslip.basicSalary + payslip.bonusAllowance;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pay Slip ${safePayslipNo} - ${safeStaffName}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #0f172a;
      background: #f8fafc;
    }
    .toolbar {
      max-width: 760px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .print-btn {
      border: none;
      border-radius: 8px;
      background: #0f172a;
      color: #ffffff;
      padding: 9px 18px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .sheet {
      max-width: 760px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      overflow: hidden;
    }
    .header {
      background: #0f172a;
      color: #ffffff;
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .brand { font-size: 18px; font-weight: 700; margin: 0; }
    .sub { font-size: 12px; color: #cbd5e1; margin: 4px 0 0; }
    .slip-tag { text-align: right; }
    .slip-title { font-size: 15px; font-weight: 700; color: #fbbf24; margin: 0; }
    .slip-meta { font-size: 12px; color: #e2e8f0; margin: 4px 0 0; font-variant-numeric: tabular-nums; }
    .body { padding: 22px 24px; }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px 20px;
      padding: 14px 16px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      font-size: 13px;
    }
    .label { color: #64748b; font-size: 11px; display: block; margin-bottom: 2px; }
    .val { font-weight: 600; color: #0f172a; font-variant-numeric: tabular-nums; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
      font-size: 13px;
    }
    th, td {
      border: 1px solid #e2e8f0;
      padding: 10px 12px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      font-size: 12px;
      color: #334155;
      font-weight: 700;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
    .net-box {
      margin-top: 16px;
      padding: 14px 18px;
      border: 1px solid #bbf7d0;
      background: #f0fdf4;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .net-label { font-size: 13px; font-weight: 700; color: #14532d; }
    .net-amount { font-size: 20px; font-weight: 800; color: #14532d; font-variant-numeric: tabular-nums; }
    .footer {
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      font-size: 12px;
      color: #475569;
    }
    .stamp { max-height: 68px; width: auto; object-fit: contain; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { border: 1px solid #94a3b8; border-radius: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" class="print-btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="brand">${escapeHtml(BUSINESS_INFO.name)}</h1>
        <p class="sub">${escapeHtml(BUSINESS_INFO.location)} · ${escapeHtml(BUSINESS_INFO.phones[0].display)}</p>
      </div>
      <div class="slip-tag">
        <p class="slip-title">SALARY PAY SLIP</p>
        <p class="slip-meta">${safeMonthLabel} · #${safePayslipNo}</p>
      </div>
    </div>

    <div class="body">
      <div class="grid-2">
        <div>
          <span class="label">Staff Name</span>
          <span class="val">${safeStaffName}</span>
        </div>
        <div>
          <span class="label">Staff ID / Username</span>
          <span class="val">${safeStaffUser}</span>
        </div>
        <div>
          <span class="label">Designation</span>
          <span class="val">${safeDesignation}</span>
        </div>
        <div>
          <span class="label">Attendance Summary</span>
          <span class="val">${payslip.workedDays} Present · ${payslip.halfDays} Half · ${payslip.leaveDays} Leave (of ${payslip.totalWorkingDays} days)</span>
        </div>
        <div>
          <span class="label">Payment Mode &amp; Status</span>
          <span class="val">${safeMode} · ${safeStatus}</span>
        </div>
        <div>
          <span class="label">Payment Date</span>
          <span class="val">${safePayDate}</span>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Earnings &amp; Deductions</th>
            <th class="num">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Basic Monthly Salary</td>
            <td class="num">₹${formatInr(payslip.basicSalary)}</td>
          </tr>
          <tr>
            <td>Allowance / Overtime / Bonus</td>
            <td class="num">₹${formatInr(payslip.bonusAllowance)}</td>
          </tr>
          <tr>
            <td>Gross Earnings</td>
            <td class="num">₹${formatInr(grossSalary)}</td>
          </tr>
          <tr>
            <td>Deductions / Salary Advance</td>
            <td class="num">- ₹${formatInr(payslip.deductions)}</td>
          </tr>
        </tbody>
      </table>

      <div class="net-box">
        <span class="net-label">Net Salary Payable</span>
        <span class="net-amount">₹${formatInr(payslip.netSalary)}</span>
      </div>

      ${
        safeRemarks
          ? `<p style="margin-top:12px;font-size:12px;color:#475569;"><strong>Remarks:</strong> ${safeRemarks}</p>`
          : ''
      }

      <div class="footer">
        <div>
          <p style="margin:0;">Issued By: <strong>${safeIssuedBy}</strong></p>
          <p style="margin:4px 0 0;">Generated from AM Designs Staff Payroll Register</p>
        </div>
        <div style="text-align:right;">
          <img src="${stampUrl}" alt="AM Designs Seal" class="stamp" />
          <p style="margin:4px 0 0;font-weight:600;color:#0f172a;">Authorized Signatory</p>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `AM-Payslip-${payslip.month}-${payslip.staffUsername}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
