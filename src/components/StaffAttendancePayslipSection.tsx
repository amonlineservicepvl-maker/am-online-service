import {
  AlertCircle,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Lock,
  LogOut,
  Printer,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import {
  downloadPrintablePayslipHtml,
  formatInr,
  formatMonthLabel,
} from '../utils/payslipDocument';
import {
  fetchStaffPortalData,
  staffMarkCheckIn,
  staffMarkCheckOut,
  type AttendanceStatus,
  type StaffAttendanceRecord,
  type StaffPayslipRecord,
} from '../utils/shopWorkspaceApi';
import { PayslipPrintModal } from './PayslipPrintModal';

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface MonthBoxDay {
  dateStr: string;
  dayNum: number;
  weekdayLabel: string;
}

function buildMonthBoxDays(monthStr: string): MonthBoxDay[] {
  const match = /^(\d{4})-(\d{2})$/.exec(monthStr);
  if (!match) return [];
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const list: MonthBoxDay[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateStr = `${monthStr}-${String(d).padStart(2, '0')}`;
    const weekdayIdx = new Date(year, monthIdx, d).getDay();
    list.push({
      dateStr,
      dayNum: d,
      weekdayLabel: SHORT_WEEKDAYS[weekdayIdx] ?? '',
    });
  }
  return list;
}

function getStatusBadgeClasses(status: AttendanceStatus): string {
  if (status === 'Present') {
    return 'bg-emerald-600 text-white';
  }
  if (status === 'Absent') {
    return 'bg-rose-600 text-white';
  }
  if (status === 'Half Day') {
    return 'bg-amber-500 text-white';
  }
  return 'bg-purple-600 text-white';
}

function getStatusBoxSurfaceClasses(status: AttendanceStatus): string {
  if (status === 'Present') {
    return 'border-emerald-400 bg-emerald-50/90 text-emerald-950';
  }
  if (status === 'Absent') {
    return 'border-rose-400 bg-rose-50/90 text-rose-950';
  }
  if (status === 'Half Day') {
    return 'border-amber-400 bg-amber-50/90 text-amber-950';
  }
  return 'border-purple-400 bg-purple-50/90 text-purple-950';
}

export function StaffAttendancePayslipSection() {
  const { isStaff, shopBearerToken, shopAdminUsername, shopStaffFullName } =
    useShopAuth();

  const [todayIst, setTodayIst] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedDate, setSelectedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [staffProfile, setStaffProfile] = useState<{
    username: string;
    fullName: string;
    designation: string;
    baseSalary: number;
  } | null>(null);
  const [attendance, setAttendance] = useState<StaffAttendanceRecord[]>([]);
  const [payslips, setPayslips] = useState<StaffPayslipRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [submittingDate, setSubmittingDate] = useState<string | null>(null);
  const [dutyNotes, setDutyNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [previewPayslip, setPreviewPayslip] = useState<StaffPayslipRecord | null>(null);

  const loadPortalData = useCallback(async () => {
    if (!shopBearerToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchStaffPortalData(shopBearerToken);
      setTodayIst(data.todayIst);
      setSelectedDate((prev) =>
        !prev || prev > data.todayIst ? data.todayIst : prev
      );
      setStaffProfile(data.staffProfile);
      setAttendance(data.attendance);
      setPayslips(data.payslips);
      if (data.todayIst) {
        setSelectedMonth((prev) => prev || data.todayIst.slice(0, 7));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff data.');
    } finally {
      setLoading(false);
    }
  }, [shopBearerToken]);

  useEffect(() => {
    if (isStaff && shopBearerToken) {
      void loadPortalData();
    }
  }, [isStaff, shopBearerToken, loadPortalData]);

  const activeDate = selectedDate || todayIst;

  const selectedDateRecord = useMemo(() => {
    if (!activeDate) return null;
    return attendance.find((rec) => rec.date === activeDate) ?? null;
  }, [attendance, activeDate]);

  const attendanceByDate = useMemo(() => {
    const map = new Map<string, StaffAttendanceRecord>();
    for (const rec of attendance) {
      map.set(rec.date, rec);
    }
    return map;
  }, [attendance]);

  const monthBoxDays = useMemo(
    () => buildMonthBoxDays(selectedMonth),
    [selectedMonth]
  );

  const monthAttendance = useMemo(
    () => attendance.filter((rec) => rec.date.startsWith(selectedMonth)),
    [attendance, selectedMonth]
  );

  const monthStats = useMemo(() => {
    let present = 0;
    let halfDay = 0;
    let absent = 0;
    let leave = 0;
    for (const rec of monthAttendance) {
      if (rec.status === 'Present') present += 1;
      else if (rec.status === 'Half Day') halfDay += 1;
      else if (rec.status === 'Absent') absent += 1;
      else leave += 1;
    }
    const effectivePresent = present + halfDay * 0.5;
    const total = monthAttendance.length;
    const rate = total > 0 ? Math.round((effectivePresent / total) * 100) : 0;
    return {
      present,
      halfDay,
      absent,
      leave,
      total,
      rate,
    };
  }, [monthAttendance]);

  if (!isStaff || !shopBearerToken) return null;

  const handleMarkDateStatus = async (
    targetDate: string,
    statusToMark: AttendanceStatus
  ) => {
    if (!targetDate) return;
    setSelectedDate(targetDate);
    setSubmittingDate(targetDate);
    setError(null);
    setFeedback(null);
    try {
      const record = await staffMarkCheckIn(shopBearerToken, {
        status: statusToMark,
        notes: targetDate === activeDate ? dutyNotes.trim() : '',
        date: targetDate,
      });
      setAttendance((prev) => {
        const filtered = prev.filter((item) => item.id !== record.id);
        return [record, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
      });
      setFeedback(
        record.status === 'Absent'
          ? `Marked ABSENT for ${record.date}. Synced to Admin Portal.`
          : `Marked ${record.status.toUpperCase()} for ${record.date}${
              record.checkInTime ? ` (${record.checkInTime})` : ''
            }. Synced to Admin Portal.`
      );
      if (targetDate === activeDate) {
        setDutyNotes('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save attendance.');
    } finally {
      setSubmittingDate(null);
    }
  };

  const handleCycleDayBox = (
    targetDate: string,
    currentRec?: StaffAttendanceRecord
  ) => {
    if (targetDate > todayIst || currentRec?.markedBy === 'admin') return;
    const nextStatus: AttendanceStatus = !currentRec
      ? 'Present'
      : currentRec.status === 'Present'
        ? 'Absent'
        : currentRec.status === 'Absent'
          ? 'Half Day'
          : 'Present';
    void handleMarkDateStatus(targetDate, nextStatus);
  };

  const handleCheckOut = async () => {
    setSubmittingDate(todayIst);
    setError(null);
    setFeedback(null);
    try {
      const record = await staffMarkCheckOut(shopBearerToken, {
        notes: dutyNotes.trim(),
      });
      setAttendance((prev) =>
        prev.map((item) => (item.id === record.id ? record : item))
      );
      setFeedback(`Check-Out saved at ${record.checkOutTime} (${record.date}).`);
      setDutyNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark check-out.');
    } finally {
      setSubmittingDate(null);
    }
  };

  const displayName =
    staffProfile?.fullName || shopStaffFullName || shopAdminUsername || 'Staff';
  const lockedByAdmin = selectedDateRecord?.markedBy === 'admin';
  const canCheckOutToday =
    activeDate === todayIst &&
    selectedDateRecord &&
    (selectedDateRecord.status === 'Present' ||
      selectedDateRecord.status === 'Half Day');

  return (
    <section
      id="staff-workspace"
      data-payslip-active={previewPayslip ? 'true' : 'false'}
      className="border-b border-slate-200 bg-white py-14 sm:py-16 print:border-none print:py-0"
    >
      <div
        className={`mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 ${
          previewPayslip ? 'print:hidden' : ''
        }`}
      >
        {/* Header Strip */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-emerald-700">
              <span>Staff Workspace</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span className="text-slate-600">
                {staffProfile?.designation || 'Counter Staff'}
              </span>
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {displayName} — Attendance &amp; Pay Slips
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Click any date box below to mark{' '}
              <strong className="text-emerald-700">Present (Green)</strong> or{' '}
              <strong className="text-rose-700">Absent (Red)</strong>. Admin sees all
              updated boxes live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="staff-month-filter"
              className="text-xs font-semibold text-slate-600"
            >
              Month
            </label>
            <input
              id="staff-month-filter"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadPortalData()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {feedback && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Row 1: Today Quick Attendance Box + Salary Pay Slips */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Today's Quick Box Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  Selected Day Box · {activeDate}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <input
                  aria-label="Attendance date"
                  type="date"
                  max={todayIst}
                  value={activeDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedDate(val);
                    if (val) setSelectedMonth(val.slice(0, 7));
                  }}
                  className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
                {activeDate !== todayIst && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(todayIst);
                      setSelectedMonth(todayIst.slice(0, 7));
                    }}
                    className="min-h-[36px] rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                  >
                    Today
                  </button>
                )}
              </div>
            </div>

            {selectedDateRecord ? (
              <div
                className={`mt-4 rounded-xl border p-4 text-xs ${getStatusBoxSurfaceClasses(
                  selectedDateRecord.status
                )}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold ${getStatusBadgeClasses(
                        selectedDateRecord.status
                      )}`}
                    >
                      {selectedDateRecord.status === 'Present' ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : selectedDateRecord.status === 'Absent' ? (
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : null}
                      <span>{selectedDateRecord.status.toUpperCase()}</span>
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      {selectedDateRecord.date}
                    </span>
                  </div>
                  <span className="font-semibold">
                    {selectedDateRecord.markedBy === 'admin'
                      ? 'Finalized by Admin'
                      : 'Saved by Staff'}
                  </span>
                </div>

                {(selectedDateRecord.status === 'Present' ||
                  selectedDateRecord.status === 'Half Day') && (
                  <div className="mt-3 grid grid-cols-2 gap-3 border-t border-current/15 pt-2.5">
                    <div>
                      <span className="block text-[11px] opacity-75">Check-In</span>
                      <span className="font-mono font-bold tabular-nums">
                        {selectedDateRecord.checkInTime || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] opacity-75">Check-Out</span>
                      <span className="font-mono font-bold tabular-nums">
                        {selectedDateRecord.checkOutTime || 'Not checked out'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-3.5 text-xs text-slate-600">
                No entry marked yet for{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {activeDate}
                </strong>
                . Click the <strong className="text-emerald-700">Present</strong> or{' '}
                <strong className="text-rose-700">Absent</strong> box below.
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="staff-duty-notes"
                  className="block text-[11px] font-semibold text-slate-700"
                >
                  Shift / Leave Note (Optional)
                </label>
                <input
                  id="staff-duty-notes"
                  type="text"
                  disabled={lockedByAdmin}
                  value={dutyNotes}
                  onChange={(e) => setDutyNotes(e.target.value)}
                  placeholder="e.g., Morning counter shift OR Leave reason"
                  className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 disabled:bg-slate-100 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              {lockedByAdmin ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                  Attendance for {activeDate} was finalized by Admin and cannot be
                  changed here.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={submittingDate === activeDate}
                    onClick={() => void handleMarkDateStatus(activeDate, 'Present')}
                    className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs sm:text-sm font-bold transition-all disabled:opacity-60 whitespace-nowrap ${
                      selectedDateRecord?.status === 'Present'
                        ? 'border-emerald-700 bg-emerald-600 text-white shadow-sm'
                        : 'border-emerald-500 bg-emerald-50 text-emerald-900 hover:bg-emerald-600 hover:text-white'
                    }`}
                  >
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Present</span>
                  </button>

                  <button
                    type="button"
                    disabled={submittingDate === activeDate}
                    onClick={() => void handleMarkDateStatus(activeDate, 'Absent')}
                    className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs sm:text-sm font-bold transition-all disabled:opacity-60 whitespace-nowrap ${
                      selectedDateRecord?.status === 'Absent'
                        ? 'border-rose-700 bg-rose-600 text-white shadow-sm'
                        : 'border-rose-500 bg-rose-50 text-rose-900 hover:bg-rose-600 hover:text-white'
                    }`}
                  >
                    <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Absent</span>
                  </button>

                  <button
                    type="button"
                    disabled={submittingDate === activeDate}
                    onClick={() => void handleMarkDateStatus(activeDate, 'Half Day')}
                    className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs sm:text-sm font-bold transition-all disabled:opacity-60 whitespace-nowrap ${
                      selectedDateRecord?.status === 'Half Day'
                        ? 'border-amber-600 bg-amber-500 text-white shadow-sm'
                        : 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-500 hover:text-white'
                    }`}
                  >
                    <span>Half Day</span>
                  </button>
                </div>
              )}

              {canCheckOutToday && (
                <button
                  type="button"
                  disabled={submittingDate === todayIst}
                  onClick={() => void handleCheckOut()}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {selectedDateRecord.checkOutTime
                      ? `Update Check-Out (${selectedDateRecord.checkOutTime})`
                      : 'Mark End-of-Shift Check-Out'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Salary & Downloadable Pay Slips */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    My Salary &amp; Pay Slips
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Download monthly pay slips issued by Admin.
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold tabular-nums text-slate-500">
                {payslips.length} {payslips.length === 1 ? 'slip' : 'slips'}
              </span>
            </div>

            {loading ? (
              <div className="mt-4 space-y-3">
                <div className="h-24 rounded-xl bg-slate-100" />
                <div className="h-24 rounded-xl bg-slate-100" />
              </div>
            ) : payslips.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
                <Briefcase
                  className="mx-auto h-7 w-7 text-slate-400"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-semibold text-slate-800">
                  No salary pay slips issued yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Once Admin enters your salary in the Admin Portal, your printable pay
                  slip will appear right here for download.
                </p>
              </div>
            ) : (
              <div className="mt-4 max-h-[320px] space-y-3.5 overflow-y-auto pr-1">
                {payslips.map((slip) => (
                  <div
                    key={slip.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-blue-700">
                          {formatMonthLabel(slip.month)} · #{slip.payslipNo}
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-950">
                          ₹{formatInr(slip.netSalary)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          slip.paymentStatus === 'Paid'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {slip.paymentStatus} · {slip.paymentDate}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-600">
                      <div>
                        <span className="block text-slate-400">Basic + Bonus</span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          ₹{formatInr(slip.basicSalary + slip.bonusAllowance)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Deductions</span>
                        <span className="font-semibold tabular-nums text-rose-700">
                          - ₹{formatInr(slip.deductions)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Worked Days</span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {slip.workedDays} / {slip.totalWorkingDays}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewPayslip(slip)}
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>View &amp; Print</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadPrintablePayslipHtml(slip)}
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Download Pay Slip</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Full-Width Box-by-Box Monthly Attendance Sheet (1..31 Clickable Boxes) */}
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="h-5 w-5 text-blue-700" aria-hidden="true" />
              <div>
                <h3 className="font-display text-lg font-bold text-slate-950">
                  Attendance Box Sheet · {formatMonthLabel(selectedMonth)}
                </h3>
                <p className="text-xs text-slate-600">
                  Click <strong>P</strong> (Green = Present), <strong>A</strong> (Red =
                  Absent), or <strong>H</strong> (Half Day) inside any day box, or click a
                  day box header to toggle directly.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
              <span className="text-emerald-700">{monthStats.present} Present</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-rose-700">{monthStats.absent} Absent</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-amber-700">{monthStats.halfDay} Half</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-blue-800">{monthStats.rate}% Rate</span>
            </div>
          </div>

          {/* 4 Box Summary Tiles */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-[11px] font-semibold text-emerald-900">
                Present Boxes (Green)
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-emerald-700">
                {monthStats.present}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
              <p className="text-[11px] font-semibold text-rose-900">
                Absent Boxes (Red)
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-rose-700">
                {monthStats.absent}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-[11px] font-semibold text-amber-900">
                Half Day Boxes (Amber)
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-amber-700">
                {monthStats.halfDay}
              </p>
            </div>
            <div className="rounded-xl border border-purple-200 bg-purple-50 p-3">
              <p className="text-[11px] font-semibold text-purple-900">Leave Days</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-purple-700">
                {monthStats.leave}
              </p>
            </div>
          </div>

          {/* Box-by-Box Day Grid */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7">
            {monthBoxDays.map((day) => {
              const rec = attendanceByDate.get(day.dateStr);
              const isFuture = day.dateStr > todayIst;
              const isToday = day.dateStr === todayIst;
              const isSelected = day.dateStr === activeDate;
              const isAdminLocked = rec?.markedBy === 'admin';
              const isBusy = submittingDate === day.dateStr;

              const boxStyle = rec
                ? getStatusBoxSurfaceClasses(rec.status)
                : isFuture
                  ? 'border-slate-200/70 bg-slate-50/70 text-slate-400'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-blue-300';

              return (
                <div
                  key={day.dateStr}
                  className={`flex flex-col justify-between rounded-xl border-2 p-2.5 transition-all ${boxStyle} ${
                    isSelected ? 'ring-2 ring-blue-600 ring-offset-1' : ''
                  }`}
                >
                  {/* Clickable Top Day Header (cycles Present <-> Absent) */}
                  <button
                    type="button"
                    disabled={isFuture || isAdminLocked || isBusy}
                    onClick={() => handleCycleDayBox(day.dateStr, rec)}
                    title={
                      isFuture
                        ? 'Future date'
                        : isAdminLocked
                          ? 'Locked by Admin'
                          : `Click to toggle Present / Absent for ${day.dateStr}`
                    }
                    className="flex w-full items-center justify-between gap-1 text-left disabled:cursor-default"
                  >
                    <span className="font-mono text-xs font-bold tabular-nums">
                      {String(day.dayNum).padStart(2, '0')} · {day.weekdayLabel}
                    </span>
                    {isAdminLocked ? (
                      <Lock className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                    ) : isToday ? (
                      <span className="text-[10px] font-bold text-blue-700">Today</span>
                    ) : null}
                  </button>

                  {/* Status Readout */}
                  <div className="my-2 min-h-[20px]">
                    {rec ? (
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${getStatusBadgeClasses(
                            rec.status
                          )}`}
                        >
                          {rec.status}
                        </span>
                        {rec.checkInTime && (
                          <span className="font-mono text-[10px] font-semibold tabular-nums opacity-75">
                            {rec.checkInTime.replace(' AM', 'a').replace(' PM', 'p')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium opacity-65">
                        {isFuture ? 'Upcoming' : 'Not marked'}
                      </span>
                    )}
                  </div>

                  {/* Direct Clickable P / A / H Boxes inside each Day Box */}
                  {!isFuture && !isAdminLocked && (
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkDateStatus(day.dateStr, 'Present')}
                        aria-label={`Mark ${day.dateStr} Present`}
                        className={`min-h-[30px] rounded-md border text-[11px] font-bold transition-colors disabled:opacity-50 ${
                          rec?.status === 'Present'
                            ? 'border-emerald-700 bg-emerald-600 text-white'
                            : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-600 hover:text-white'
                        }`}
                      >
                        P
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkDateStatus(day.dateStr, 'Absent')}
                        aria-label={`Mark ${day.dateStr} Absent`}
                        className={`min-h-[30px] rounded-md border text-[11px] font-bold transition-colors disabled:opacity-50 ${
                          rec?.status === 'Absent'
                            ? 'border-rose-700 bg-rose-600 text-white'
                            : 'border-rose-300 bg-white text-rose-800 hover:bg-rose-600 hover:text-white'
                        }`}
                      >
                        A
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkDateStatus(day.dateStr, 'Half Day')}
                        aria-label={`Mark ${day.dateStr} Half Day`}
                        className={`min-h-[30px] rounded-md border text-[11px] font-bold transition-colors disabled:opacity-50 ${
                          rec?.status === 'Half Day'
                            ? 'border-amber-600 bg-amber-500 text-white'
                            : 'border-amber-300 bg-white text-amber-800 hover:bg-amber-500 hover:text-white'
                        }`}
                      >
                        H
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Recorded Attendance Log Table */}
          {monthAttendance.length > 0 && (
            <div className="mt-6 overflow-x-auto border-t border-slate-200 pt-4">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-2 font-semibold">Date</th>
                    <th className="py-2 px-2 font-semibold">Status</th>
                    <th className="py-2 px-2 font-semibold">In / Out</th>
                    <th className="py-2 pl-2 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthAttendance.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 pr-2 font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {rec.date}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${getStatusBadgeClasses(
                            rec.status
                          )}`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {rec.checkInTime || '—'} / {rec.checkOutTime || '—'}
                      </td>
                      <td className="py-2.5 pl-2 text-slate-600">
                        {rec.notes || (rec.markedBy === 'admin' ? 'Admin entry' : '—')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <PayslipPrintModal
        payslip={previewPayslip}
        onClose={() => setPreviewPayslip(null)}
      />
    </section>
  );
}
