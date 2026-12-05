import { AlertCircle, Download, Printer, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BUSINESS_INFO } from '../data/businessData';
import {
  downloadPrintablePayslipHtml,
  formatInr,
  formatMonthLabel,
} from '../utils/payslipDocument';
import type { StaffPayslipRecord } from '../utils/shopWorkspaceApi';

const STUDIO_STAMP_IMAGE =
  '/assets/aistudio/WhatsApp_Image_2026-12-02_at_6.26.48_PM_9801871e.jpeg';

interface PayslipPrintModalProps {
  payslip: StaffPayslipRecord | null;
  onClose: () => void;
}

export function PayslipPrintModal({ payslip, onClose }: PayslipPrintModalProps) {
  const [printBlocked, setPrintBlocked] = useState(false);

  useEffect(() => {
    if (!payslip) return;
    setPrintBlocked(false);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [payslip, onClose]);

  useEffect(() => {
    return () => {
      document.body.classList.remove('printing-payslip');
    };
  }, []);

  if (!payslip) return null;

  const handlePrintNow = () => {
    setPrintBlocked(false);
    document.body.classList.add('printing-payslip');

    let printStarted = false;
    const onBeforePrint = () => {
      printStarted = true;
    };
    const cleanupAfterPrint = () => {
      document.body.classList.remove('printing-payslip');
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', cleanupAfterPrint);
    };

    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', cleanupAfterPrint);

    try {
      window.print();
    } catch {
      setPrintBlocked(true);
    }

    window.setTimeout(() => {
      if (!printStarted) {
        setPrintBlocked(true);
      }
      window.setTimeout(() => {
        document.body.classList.remove('printing-payslip');
      }, 4000);
    }, 600);
  };

  const grossSalary = payslip.basicSalary + payslip.bonusAllowance;

  return (
    <div
      id="printable-payslip-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payslip-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs print:static print:inset-auto print:block print:overflow-visible print:bg-white print:p-0"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl print:max-w-none print:rounded-none print:border-none print:shadow-none">
        {/* Modal Action Toolbar (hidden in print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 print:hidden">
          <h3 id="payslip-preview-title" className="font-display text-base font-bold text-slate-900">
            Salary Pay Slip · {formatMonthLabel(payslip.month)}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadPrintablePayslipHtml(payslip)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Payslip</span>
            </button>
            <button
              type="button"
              onClick={handlePrintNow}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Pay Slip</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close payslip preview"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {printBlocked && (
          <div className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 print:hidden">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                Browser preview blocked direct printing. Use <strong>Download Payslip</strong>{' '}
                to open &amp; print or save as PDF.
              </span>
            </div>
            <button
              type="button"
              onClick={() => downloadPrintablePayslipHtml(payslip)}
              className="rounded-md bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800"
            >
              Download Now
            </button>
          </div>
        )}

        {/* Printable A4 Payslip Sheet */}
        <div id="printable-payslip-sheet" className="p-5 sm:p-7 print:p-0">
          <div className="overflow-hidden rounded-xl border border-slate-300 bg-white print:rounded-none print:border-slate-400">
            <div className="flex flex-wrap items-start justify-between gap-4 bg-slate-900 px-6 py-5 text-white">
              <div>
                <p className="font-display text-lg font-bold">{BUSINESS_INFO.name}</p>
                <p className="mt-0.5 text-xs text-slate-300">
                  {BUSINESS_INFO.location} · {BUSINESS_INFO.phones[0].display}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs font-bold tracking-wider text-amber-300">
                  SALARY PAY SLIP
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-slate-200">
                  {formatMonthLabel(payslip.month)} · #{payslip.payslipNo}
                </p>
              </div>
            </div>

            <div className="space-y-5 p-6">
              {/* Employee & Attendance Metadata Grid */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="block text-[11px] text-slate-500">Staff Name</span>
                  <span className="font-bold text-slate-900">{payslip.staffName}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">
                    Staff ID / Username
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {payslip.staffUsername}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">Designation</span>
                  <span className="font-semibold text-slate-900">
                    {payslip.designation || 'Counter Staff'}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">
                    Attendance Summary
                  </span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {payslip.workedDays} Present · {payslip.halfDays} Half ·{' '}
                    {payslip.leaveDays} Leave (of {payslip.totalWorkingDays} days)
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">
                    Payment Mode &amp; Status
                  </span>
                  <span className="font-semibold text-slate-900">
                    {payslip.paymentMode} · {payslip.paymentStatus}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">Payment Date</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {payslip.paymentDate}
                  </span>
                </div>
              </div>

              {/* Earnings & Deductions Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border border-slate-200 bg-slate-100 text-slate-700">
                      <th className="px-3.5 py-2.5 text-left font-bold">
                        Earnings &amp; Deductions
                      </th>
                      <th className="px-3.5 py-2.5 text-right font-bold">Amount (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr className="border-x border-slate-200">
                      <td className="px-3.5 py-2.5 text-slate-800">
                        Basic Monthly Salary
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                        ₹{formatInr(payslip.basicSalary)}
                      </td>
                    </tr>
                    <tr className="border-x border-slate-200">
                      <td className="px-3.5 py-2.5 text-slate-800">
                        Allowance / Overtime / Bonus
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                        ₹{formatInr(payslip.bonusAllowance)}
                      </td>
                    </tr>
                    <tr className="border-x border-slate-200 bg-slate-50/60">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                        Gross Earnings
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-slate-900">
                        ₹{formatInr(grossSalary)}
                      </td>
                    </tr>
                    <tr className="border-x border-b border-slate-200">
                      <td className="px-3.5 py-2.5 text-slate-800">
                        Deductions / Salary Advance
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-rose-700">
                        - ₹{formatInr(payslip.deductions)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Net Payable Callout */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5">
                <span className="text-sm font-bold text-emerald-950">
                  Net Salary Payable
                </span>
                <span className="font-mono text-xl font-extrabold tabular-nums text-emerald-900">
                  ₹{formatInr(payslip.netSalary)}
                </span>
              </div>

              {payslip.remarks && (
                <p className="text-xs text-slate-600">
                  <strong className="text-slate-900">Remarks:</strong> {payslip.remarks}
                </p>
              )}

              {/* Signatory & Official Stamp */}
              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4 text-xs text-slate-600">
                <div>
                  <p>
                    Issued By: <strong className="text-slate-900">{payslip.issuedBy || 'Admin'}</strong>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    AM Designs Staff Attendance &amp; Payroll System
                  </p>
                </div>
                <div className="text-right">
                  <img
                    src={STUDIO_STAMP_IMAGE}
                    alt="AM Designs & Online Service Centre official stamp"
                    referrerPolicy="no-referrer"
                    className="ml-auto h-14 w-auto object-contain print:mix-blend-normal"
                  />
                  <p className="mt-1 font-semibold text-slate-900">
                    Authorized Signatory
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
