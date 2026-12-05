import {
  AlertCircle,
  Briefcase,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  MessageSquare,
  Pencil,
  Phone,
  Printer,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import {
  downloadPrintablePayslipHtml,
  formatInr,
  formatMonthLabel,
} from '../utils/payslipDocument';
import {
  deleteAdminAttendanceRecord,
  deleteAdminPayslipRecord,
  deleteStaffAccount,
  fetchAdminPayrollOverview,
  saveAdminAttendanceRecord,
  saveAdminPayslipRecord,
  saveStaffAccount,
  type AttendanceStatus,
  type StaffAccountSummary,
  type StaffAttendanceRecord,
  type StaffPayslipRecord,
} from '../utils/shopWorkspaceApi';
import { PayslipPrintModal } from './PayslipPrintModal';

type AdminPayrollTab = 'accounts' | 'attendance' | 'salary';
type MatrixBoxMode =
  | 'cycle'
  | 'Present'
  | 'Absent'
  | 'Half Day'
  | 'Leave'
  | 'clear'
  | 'inspect';

const SALARY_PAYMENT_MODES = [
  'Cash at Counter',
  'UPI (GPay / PhonePe)',
  'Bank Transfer (NEFT / IMPS)',
] as const;

function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function getMonthDayStrings(monthStr: string): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(monthStr);
  if (!match) return [];
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const list: string[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    list.push(`${monthStr}-${String(d).padStart(2, '0')}`);
  }
  return list;
}

function getAttendanceBadgeClass(status: AttendanceStatus): string {
  if (status === 'Present') return 'border-emerald-700 bg-emerald-600 text-white';
  if (status === 'Absent') return 'border-rose-700 bg-rose-600 text-white';
  if (status === 'Half Day') return 'border-amber-600 bg-amber-500 text-white';
  return 'border-purple-700 bg-purple-600 text-white';
}

function getAttendanceBoxSurfaceClass(status?: AttendanceStatus): string {
  if (status === 'Present') {
    return 'border-emerald-400 bg-emerald-50/90 text-emerald-950';
  }
  if (status === 'Absent') {
    return 'border-rose-400 bg-rose-50/90 text-rose-950';
  }
  if (status === 'Half Day') {
    return 'border-amber-400 bg-amber-50/90 text-amber-950';
  }
  if (status === 'Leave') {
    return 'border-purple-400 bg-purple-50/90 text-purple-950';
  }
  return 'border-slate-200 bg-white text-slate-900';
}

function getAttendanceShortCode(status: AttendanceStatus): string {
  if (status === 'Present') return 'P';
  if (status === 'Absent') return 'A';
  if (status === 'Half Day') return 'H';
  return 'L';
}

interface IssuedStaffMessageState {
  fullName: string;
  username: string;
  phone: string;
  password: string;
  designation: string;
  smsDelivery: 'sent' | 'manual' | 'unchanged';
}

export function AdminStaffPayrollSection() {
  const {
    isAdmin,
    shopBearerToken,
    shopAuthSetupRequired,
    shopAdminUsername,
    signingIn,
    authError,
    clearAuthError,
    openLoginModal,
    setupShopAdminCredentials,
    signInWithShopCredentials,
    changeAdminPassword,
  } = useShopAuth();

  // Inline Admin Server unlock form (when signed in via Google Owner Sync without Bearer token)
  const [unlockUsername, setUnlockUsername] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockPasswordConfirm, setUnlockPasswordConfirm] = useState('');
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  // Admin Portal Change Password panel
  const [showChangePasswordCard, setShowChangePasswordCard] = useState(false);
  const [adminCurrPasswordInput, setAdminCurrPasswordInput] = useState('');
  const [adminNewUsernameInput, setAdminNewUsernameInput] = useState('');
  const [adminNewPasswordInput, setAdminNewPasswordInput] = useState('');
  const [adminConfirmPasswordInput, setAdminConfirmPasswordInput] = useState('');
  const [showChangeAdminPass, setShowChangeAdminPass] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminPayrollTab>('accounts');
  const [todayIst, setTodayIst] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [staffAccounts, setStaffAccounts] = useState<StaffAccountSummary[]>([]);
  const [envStaffUsername, setEnvStaffUsername] = useState<string | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<StaffAttendanceRecord[]>([]);
  const [payslips, setPayslips] = useState<StaffPayslipRecord[]>([]);

  // Tab 1: Staff Account Form
  const [editingStaffUsername, setEditingStaffUsername] = useState<string | null>(null);
  const [staffUsernameInput, setStaffUsernameInput] = useState('');
  const [staffFullNameInput, setStaffFullNameInput] = useState('');
  const [staffPhoneInput, setStaffPhoneInput] = useState('');
  const [staffDesignationInput, setStaffDesignationInput] = useState('Counter Staff');
  const [staffBaseSalaryInput, setStaffBaseSalaryInput] = useState('');
  const [staffPasswordInput, setStaffPasswordInput] = useState('');
  const [showStaffPassword, setShowStaffPassword] = useState(false);
  const [savingStaff, setSavingStaff] = useState(false);
  const [deletingStaff, setDeletingStaff] = useState<string | null>(null);
  const [lastIssuedStaffMessage, setLastIssuedStaffMessage] =
    useState<IssuedStaffMessageState | null>(null);
  const [copiedStaffMsg, setCopiedStaffMsg] = useState(false);

  // Tab 2: Attendance Monitor & Entry
  const [filterMonth, setFilterMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [filterStaff, setFilterStaff] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | AttendanceStatus>('ALL');
  const [rollCallDate, setRollCallDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [quickMarkingKey, setQuickMarkingKey] = useState<string | null>(null);
  const [matrixClickMode, setMatrixClickMode] = useState<MatrixBoxMode>('cycle');
  const [attStaffUsername, setAttStaffUsername] = useState('');
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('Present');
  const [attCheckIn, setAttCheckIn] = useState('09:30 AM');
  const [attCheckOut, setAttCheckOut] = useState('07:30 PM');
  const [attNotes, setAttNotes] = useState('');
  const [savingAttendance, setSavingAttendance] = useState(false);

  // Tab 3: Salary & Pay Slip Entry
  const [editingPayslipId, setEditingPayslipId] = useState<string | null>(null);
  const [payStaffUsername, setPayStaffUsername] = useState('');
  const [payMonth, setPayMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [payslipNo, setPayslipNo] = useState('');
  const [payWorkingDays, setPayWorkingDays] = useState('26');
  const [payWorkedDays, setPayWorkedDays] = useState('26');
  const [payHalfDays, setPayHalfDays] = useState('0');
  const [payLeaveDays, setPayLeaveDays] = useState('0');
  const [payBasicSalary, setPayBasicSalary] = useState('');
  const [payBonus, setPayBonus] = useState('0');
  const [payDeductions, setPayDeductions] = useState('0');
  const [payStatus, setPayStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [payMode, setPayMode] = useState<string>(SALARY_PAYMENT_MODES[0]);
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payRemarks, setPayRemarks] = useState('');
  const [savingPayslip, setSavingPayslip] = useState(false);
  const [previewPayslip, setPreviewPayslip] = useState<StaffPayslipRecord | null>(null);

  const staffOptions = useMemo(() => {
    const list = staffAccounts.map((acc) => ({
      username: acc.username,
      fullName: acc.fullName,
      designation: acc.designation || 'Counter Staff',
      baseSalary: acc.baseSalary ?? 0,
    }));
    if (
      envStaffUsername &&
      !list.some((s) => s.username.toLowerCase() === envStaffUsername.toLowerCase())
    ) {
      list.push({
        username: envStaffUsername,
        fullName: envStaffUsername,
        designation: 'Counter Staff',
        baseSalary: 0,
      });
    }
    return list;
  }, [staffAccounts, envStaffUsername]);

  const loadOverview = useCallback(async () => {
    if (!shopBearerToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminPayrollOverview(shopBearerToken);
      setTodayIst(data.todayIst);
      setStaffAccounts(data.staffAccounts);
      setEnvStaffUsername(data.envStaffUsername);
      setAttendanceRecords(data.attendance);
      setPayslips(data.payslips);
      if (data.todayIst) {
        setAttDate((prev) => prev || data.todayIst);
        setRollCallDate((prev) => prev || data.todayIst);
        setPayDate((prev) => prev || data.todayIst);
        setFilterMonth((prev) => prev || data.todayIst.slice(0, 7));
        setPayMonth((prev) => prev || data.todayIst.slice(0, 7));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load staff & payroll data.'
      );
    } finally {
      setLoading(false);
    }
  }, [shopBearerToken]);

  useEffect(() => {
    if (isAdmin && shopBearerToken) {
      void loadOverview();
    }
  }, [isAdmin, shopBearerToken, loadOverview]);

  useEffect(() => {
    if (staffOptions.length > 0) {
      setAttStaffUsername((prev) => prev || staffOptions[0].username);
      setPayStaffUsername((prev) => prev || staffOptions[0].username);
    }
  }, [staffOptions]);

  const computeMonthlyStatsForStaff = useCallback(
    (username: string, month: string) => {
      const matching = attendanceRecords.filter(
        (rec) =>
          rec.staffUsername.toLowerCase() === username.toLowerCase() &&
          rec.date.startsWith(month)
      );
      let present = 0;
      let halfDay = 0;
      let absent = 0;
      let leave = 0;
      for (const rec of matching) {
        if (rec.status === 'Present') present += 1;
        else if (rec.status === 'Half Day') halfDay += 1;
        else if (rec.status === 'Absent') absent += 1;
        else leave += 1;
      }
      return {
        present,
        halfDay,
        absent,
        leave,
        leaveOrAbsent: absent + leave,
        totalLogs: matching.length,
      };
    },
    [attendanceRecords]
  );

  const selectedSalaryStaffStats = useMemo(() => {
    if (!payStaffUsername) return null;
    return computeMonthlyStatsForStaff(payStaffUsername, payMonth);
  }, [payStaffUsername, payMonth, computeMonthlyStatsForStaff]);

  const rollCallByStaff = useMemo(() => {
    const map = new Map<string, StaffAttendanceRecord>();
    for (const rec of attendanceRecords) {
      if (rec.date === rollCallDate) {
        map.set(rec.staffUsername.toLowerCase(), rec);
      }
    }
    return map;
  }, [attendanceRecords, rollCallDate]);

  const rollCallSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let halfDay = 0;
    let leave = 0;
    let notMarked = 0;
    for (const staff of staffOptions) {
      const rec = rollCallByStaff.get(staff.username.toLowerCase());
      if (!rec) {
        notMarked += 1;
      } else if (rec.status === 'Present') {
        present += 1;
      } else if (rec.status === 'Absent') {
        absent += 1;
      } else if (rec.status === 'Half Day') {
        halfDay += 1;
      } else {
        leave += 1;
      }
    }
    return { present, absent, halfDay, leave, notMarked };
  }, [staffOptions, rollCallByStaff]);

  const monthDays = useMemo(() => getMonthDayStrings(filterMonth), [filterMonth]);

  const monthlyMatrixByStaff = useMemo(() => {
    const outer = new Map<string, Map<string, StaffAttendanceRecord>>();
    for (const rec of attendanceRecords) {
      if (!rec.date.startsWith(filterMonth)) continue;
      const key = rec.staffUsername.toLowerCase();
      let inner = outer.get(key);
      if (!inner) {
        inner = new Map<string, StaffAttendanceRecord>();
        outer.set(key, inner);
      }
      inner.set(rec.date, rec);
    }
    return outer;
  }, [attendanceRecords, filterMonth]);

  const filteredAttendance = useMemo(() => {
    return attendanceRecords.filter((rec) => {
      const monthMatch = !filterMonth || rec.date.startsWith(filterMonth);
      const staffMatch =
        filterStaff === 'ALL' ||
        rec.staffUsername.toLowerCase() === filterStaff.toLowerCase();
      const statusMatch = filterStatus === 'ALL' || rec.status === filterStatus;
      return monthMatch && staffMatch && statusMatch;
    });
  }, [attendanceRecords, filterMonth, filterStaff, filterStatus]);

  const filteredPayslips = useMemo(() => {
    return payslips.filter((slip) => {
      const monthMatch = !filterMonth || slip.month === filterMonth;
      const staffMatch =
        filterStaff === 'ALL' ||
        slip.staffUsername.toLowerCase() === filterStaff.toLowerCase();
      return monthMatch && staffMatch;
    });
  }, [payslips, filterMonth, filterStaff]);

  const netSalaryPreview = useMemo(() => {
    const basic = Number.parseFloat(payBasicSalary || '0') || 0;
    const bonus = Number.parseFloat(payBonus || '0') || 0;
    const ded = Number.parseFloat(payDeductions || '0') || 0;
    return Math.max(0, Math.round((basic + bonus - ded) * 100) / 100);
  }, [payBasicSalary, payBonus, payDeductions]);

  if (!isAdmin) return null;

  const handleUnlockAdminServer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanUser = unlockUsername.trim();
    if (!cleanUser || !unlockPassword) {
      setUnlockError('Please enter admin username and password.');
      return;
    }
    if (shopAuthSetupRequired) {
      if (unlockPassword.length < 6) {
        setUnlockError('Admin password must be at least 6 characters.');
        return;
      }
      if (unlockPassword !== unlockPasswordConfirm) {
        setUnlockError('Passwords do not match.');
        return;
      }
      setUnlockError(null);
      const ok = await setupShopAdminCredentials(cleanUser, unlockPassword);
      if (ok) {
        setUnlockPassword('');
        setUnlockPasswordConfirm('');
      }
      return;
    }
    setUnlockError(null);
    const ok = await signInWithShopCredentials(cleanUser, unlockPassword);
    if (ok) {
      setUnlockPassword('');
    }
  };

  const handleSaveStaff = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!shopBearerToken) return;
    const cleanUser = staffUsernameInput.trim();
    const cleanPhone = normalizeIndianPhone(staffPhoneInput);
    if (cleanUser.length < 3 || !/^[a-zA-Z0-9_@.-]+$/.test(cleanUser)) {
      setError('Staff ID must be 3-60 characters (letters, numbers, _, ., -, @).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number for the staff member.');
      return;
    }
    if (!editingStaffUsername && staffPasswordInput.length < 6) {
      setError('Staff password must be at least 6 characters.');
      return;
    }
    if (
      editingStaffUsername &&
      staffPasswordInput.length > 0 &&
      staffPasswordInput.length < 6
    ) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setSavingStaff(true);
    setError(null);
    setSuccess(null);
    const issuedPassword = staffPasswordInput;
    try {
      const { account: saved, smsDelivery } = await saveStaffAccount(shopBearerToken, {
        username: cleanUser,
        fullName: staffFullNameInput.trim() || cleanUser,
        phone: cleanPhone,
        designation: staffDesignationInput.trim() || 'Counter Staff',
        baseSalary: Number.parseFloat(staffBaseSalaryInput || '0') || 0,
        ...(issuedPassword ? { password: issuedPassword } : {}),
      });
      setStaffAccounts((prev) => {
        const filtered = prev.filter(
          (item) => item.username.toLowerCase() !== saved.username.toLowerCase()
        );
        return [saved, ...filtered];
      });
      if (issuedPassword && saved.phone) {
        setLastIssuedStaffMessage({
          fullName: saved.fullName,
          username: saved.username,
          phone: saved.phone,
          password: issuedPassword,
          designation: saved.designation || 'Counter Staff',
          smsDelivery,
        });
        setCopiedStaffMsg(false);
      }
      if (smsDelivery === 'sent' && saved.phone) {
        setSuccess(
          `Staff ID "${saved.username}" saved & auto-SMS sent to +91 ${saved.phone}.`
        );
      } else if (issuedPassword && saved.phone) {
        setSuccess(
          `Staff ID "${saved.username}" saved! Auto-message prepared below for +91 ${saved.phone}.`
        );
      } else {
        setSuccess(
          editingStaffUsername
            ? `Updated Staff account "${saved.username}".`
            : `Created Staff ID "${saved.username}" — Staff can now sign in to Staff Portal.`
        );
      }
      setEditingStaffUsername(null);
      setStaffUsernameInput('');
      setStaffFullNameInput('');
      setStaffPhoneInput('');
      setStaffDesignationInput('Counter Staff');
      setStaffBaseSalaryInput('');
      setStaffPasswordInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save staff account.');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleEditStaff = (acc: StaffAccountSummary) => {
    setEditingStaffUsername(acc.username);
    setStaffUsernameInput(acc.username);
    setStaffFullNameInput(acc.fullName);
    setStaffPhoneInput(acc.phone || '');
    setStaffDesignationInput(acc.designation || 'Counter Staff');
    setStaffBaseSalaryInput(acc.baseSalary ? String(acc.baseSalary) : '');
    setStaffPasswordInput('');
    setError(null);
    setSuccess(null);
  };

  const handleRemoveStaff = async (username: string) => {
    if (!shopBearerToken) return;
    setDeletingStaff(username);
    setError(null);
    setSuccess(null);
    try {
      await deleteStaffAccount(shopBearerToken, username);
      setStaffAccounts((prev) =>
        prev.filter((item) => item.username.toLowerCase() !== username.toLowerCase())
      );
      if (editingStaffUsername?.toLowerCase() === username.toLowerCase()) {
        setEditingStaffUsername(null);
        setStaffUsernameInput('');
        setStaffFullNameInput('');
        setStaffPhoneInput('');
        setStaffPasswordInput('');
      }
      setSuccess(`Removed Staff login "${username}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete staff account.');
    } finally {
      setDeletingStaff(null);
    }
  };

  const handleSaveAttendance = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!shopBearerToken || !attStaffUsername || !attDate) {
      setError('Select a Staff member and Date to save attendance.');
      return;
    }
    const staffMeta = staffOptions.find(
      (s) => s.username.toLowerCase() === attStaffUsername.toLowerCase()
    );
    const recordId = `${attStaffUsername.replace(/[^a-zA-Z0-9_-]/g, '-')}__${attDate}`;
    setSavingAttendance(true);
    setError(null);
    setSuccess(null);
    try {
      const saved = await saveAdminAttendanceRecord(shopBearerToken, {
        id: recordId,
        staffUsername: attStaffUsername,
        staffName: staffMeta?.fullName || attStaffUsername,
        date: attDate,
        checkInTime: attStatus === 'Leave' || attStatus === 'Absent' ? '' : attCheckIn.trim(),
        checkOutTime: attStatus === 'Leave' || attStatus === 'Absent' ? '' : attCheckOut.trim(),
        status: attStatus,
        notes: attNotes.trim(),
      });
      setAttendanceRecords((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id);
        return [saved, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
      });
      setSuccess(
        `Saved ${saved.status} attendance for ${saved.staffName} on ${saved.date}.`
      );
      setAttNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleDeleteAttendance = async (id: string) => {
    if (!shopBearerToken) return;
    setError(null);
    setSuccess(null);
    try {
      await deleteAdminAttendanceRecord(shopBearerToken, id);
      setAttendanceRecords((prev) => prev.filter((item) => item.id !== id));
      setSuccess('Attendance entry removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete attendance entry.');
    }
  };

  const handleQuickRollCallMark = async (
    staffUsername: string,
    staffName: string,
    date: string,
    nextStatus: AttendanceStatus
  ) => {
    if (!shopBearerToken) return;
    const recordId = `${staffUsername.replace(/[^a-zA-Z0-9_-]/g, '-')}__${date}`;
    const existing = attendanceRecords.find((item) => item.id === recordId);
    const isWorking = nextStatus === 'Present' || nextStatus === 'Half Day';
    const key = `${staffUsername}__${date}`;
    setQuickMarkingKey(key);
    setError(null);
    setSuccess(null);
    try {
      const saved = await saveAdminAttendanceRecord(shopBearerToken, {
        id: recordId,
        staffUsername,
        staffName,
        date,
        checkInTime: isWorking ? existing?.checkInTime || '09:30 AM' : '',
        checkOutTime: isWorking ? existing?.checkOutTime || '' : '',
        status: nextStatus,
        notes: existing?.notes || '',
      });
      setAttendanceRecords((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id);
        return [saved, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
      });
      setSuccess(
        `Updated ${saved.staffName} (${saved.date}) as ${saved.status.toUpperCase()}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update staff status.');
    } finally {
      setQuickMarkingKey(null);
    }
  };

  const handleMatrixBoxClick = async (
    staff: { username: string; fullName: string },
    dayStr: string,
    rec?: StaffAttendanceRecord
  ) => {
    setAttStaffUsername(staff.username);
    setAttDate(dayStr);
    if (rec) {
      setAttStatus(rec.status);
      setAttCheckIn(rec.checkInTime);
      setAttCheckOut(rec.checkOutTime);
      setAttNotes(rec.notes);
    } else {
      setAttStatus('Present');
      setAttCheckIn('09:30 AM');
      setAttCheckOut('07:30 PM');
      setAttNotes('');
    }

    if (matrixClickMode === 'inspect') {
      return;
    }

    if (matrixClickMode === 'clear') {
      if (!rec) return;
      const key = `${staff.username}__${dayStr}`;
      setQuickMarkingKey(key);
      try {
        await handleDeleteAttendance(rec.id);
      } finally {
        setQuickMarkingKey(null);
      }
      return;
    }

    const nextStatus: AttendanceStatus =
      matrixClickMode === 'cycle'
        ? !rec
          ? 'Present'
          : rec.status === 'Present'
            ? 'Absent'
            : rec.status === 'Absent'
              ? 'Half Day'
              : 'Present'
        : matrixClickMode;

    await handleQuickRollCallMark(staff.username, staff.fullName, dayStr, nextStatus);
  };

  const handleFillFromAttendance = () => {
    if (!payStaffUsername) return;
    const staffMeta = staffOptions.find(
      (s) => s.username.toLowerCase() === payStaffUsername.toLowerCase()
    );
    const stats = computeMonthlyStatsForStaff(payStaffUsername, payMonth);
    setPayWorkedDays(String(stats.present));
    setPayHalfDays(String(stats.halfDay));
    setPayLeaveDays(String(stats.leaveOrAbsent));
    if (staffMeta && staffMeta.baseSalary > 0) {
      setPayBasicSalary(String(staffMeta.baseSalary));
    }
    if (!payslipNo) {
      setPayslipNo(
        `PAY-${payMonth.replace('-', '')}-${payStaffUsername.toUpperCase().slice(0, 6)}`
      );
    }
  };

  const handleSavePayslip = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!shopBearerToken || !payStaffUsername || !payMonth) {
      setError('Select a Staff member and Salary Month.');
      return;
    }
    const staffMeta = staffOptions.find(
      (s) => s.username.toLowerCase() === payStaffUsername.toLowerCase()
    );
    const cleanSlipNo =
      payslipNo.trim() ||
      `PAY-${payMonth.replace('-', '')}-${String(Date.now()).slice(-4)}`;
    const recordId =
      editingPayslipId ||
      `PAY-${payMonth}-${payStaffUsername.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

    setSavingPayslip(true);
    setError(null);
    setSuccess(null);
    try {
      const saved = await saveAdminPayslipRecord(shopBearerToken, {
        id: recordId,
        payslipNo: cleanSlipNo,
        staffUsername: payStaffUsername,
        staffName: staffMeta?.fullName || payStaffUsername,
        designation: staffMeta?.designation || 'Counter Staff',
        month: payMonth,
        workedDays: Number.parseFloat(payWorkedDays || '0') || 0,
        halfDays: Number.parseFloat(payHalfDays || '0') || 0,
        leaveDays: Number.parseFloat(payLeaveDays || '0') || 0,
        totalWorkingDays: Math.max(1, Number.parseInt(payWorkingDays || '26', 10) || 26),
        basicSalary: Number.parseFloat(payBasicSalary || '0') || 0,
        bonusAllowance: Number.parseFloat(payBonus || '0') || 0,
        deductions: Number.parseFloat(payDeductions || '0') || 0,
        netSalary: netSalaryPreview,
        paymentStatus: payStatus,
        paymentMode: payMode,
        paymentDate: payDate || todayIst,
        remarks: payRemarks.trim(),
      });
      setPayslips((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id);
        return [saved, ...filtered].sort((a, b) => b.month.localeCompare(a.month));
      });
      setSuccess(
        `Pay Slip #${saved.payslipNo} saved for ${saved.staffName} (${formatMonthLabel(
          saved.month
        )}). Staff can now download it in Staff Portal.`
      );
      setEditingPayslipId(null);
      setPayslipNo('');
      setPayRemarks('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save salary pay slip.');
    } finally {
      setSavingPayslip(false);
    }
  };

  const handleLoadPayslipForEdit = (slip: StaffPayslipRecord) => {
    setActiveTab('salary');
    setEditingPayslipId(slip.id);
    setPayStaffUsername(slip.staffUsername);
    setPayMonth(slip.month);
    setPayslipNo(slip.payslipNo);
    setPayWorkingDays(String(slip.totalWorkingDays));
    setPayWorkedDays(String(slip.workedDays));
    setPayHalfDays(String(slip.halfDays));
    setPayLeaveDays(String(slip.leaveDays));
    setPayBasicSalary(String(slip.basicSalary));
    setPayBonus(String(slip.bonusAllowance));
    setPayDeductions(String(slip.deductions));
    setPayStatus(slip.paymentStatus);
    setPayMode(slip.paymentMode);
    setPayDate(slip.paymentDate);
    setPayRemarks(slip.remarks);
    setError(null);
    setSuccess(null);
  };

  const handleDeletePayslip = async (id: string) => {
    if (!shopBearerToken) return;
    setError(null);
    setSuccess(null);
    try {
      await deleteAdminPayslipRecord(shopBearerToken, id);
      setPayslips((prev) => prev.filter((item) => item.id !== id));
      if (editingPayslipId === id) {
        setEditingPayslipId(null);
      }
      setSuccess('Pay slip record deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete pay slip.');
    }
  };

  return (
    <section
      id="staff-payroll"
      data-payslip-active={previewPayslip ? 'true' : 'false'}
      className="border-b border-slate-200 bg-slate-50 py-14 sm:py-20 print:border-none print:bg-white print:py-0"
    >
      <div
        className={`mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 ${
          previewPayslip ? 'print:hidden' : ''
        }`}
      >
        {/* Top Section Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-blue-700">
              <span>Admin Portal Control</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span className="text-slate-600">Staff IDs, Attendance &amp; Pay Slips</span>
            </p>
            <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl [text-wrap:balance]">
              Staff Accounts, Attendance &amp; Salary Payroll
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Issue Staff usernames &amp; passwords, track daily Staff attendance, enter
              monthly salaries, and print or publish downloadable pay slips.
            </p>
          </div>

          {shopBearerToken && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowChangePasswordCard((prev) => !prev);
                  setError(null);
                  setSuccess(null);
                  clearAuthError();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100 whitespace-nowrap"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showChangePasswordCard ? 'Close Password Form' : 'Change Admin Password'}</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => void loadOverview()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh Records</span>
              </button>
            </div>
          )}
        </div>

        {/* If Google-only Admin has not unlocked Server Session yet */}
        {!shopBearerToken ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="mx-auto max-w-md space-y-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-slate-900" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {shopAuthSetupRequired
                      ? 'Set Admin Password to Manage Staff & Payroll'
                      : 'Unlock Admin Server Session'}
                  </h3>
                  <p className="text-xs text-slate-600">
                    Enter your Admin Username &amp; Password to create Staff IDs, view
                    Staff attendance, and generate Salary Pay Slips.
                  </p>
                </div>
              </div>

              {(unlockError || authError) && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{unlockError || authError}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleUnlockAdminServer(e)} noValidate className="space-y-3">
                <div>
                  <label
                    htmlFor="unlock-admin-user"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Admin Username <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="unlock-admin-user"
                    type="text"
                    autoComplete="username"
                    value={unlockUsername}
                    onChange={(e) => setUnlockUsername(e.target.value)}
                    placeholder="Enter admin username"
                    className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="unlock-admin-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Admin Password <span className="text-red-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => openLoginModal('shop')}
                      className="text-xs font-semibold text-rose-700 hover:underline"
                    >
                      Forgot / Reset Password?
                    </button>
                  </div>
                  <div className="relative mt-1">
                    <input
                      id="unlock-admin-pass"
                      type={showUnlockPassword ? 'text' : 'password'}
                      autoComplete={
                        shopAuthSetupRequired ? 'new-password' : 'current-password'
                      }
                      value={unlockPassword}
                      onChange={(e) => setUnlockPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUnlockPassword((prev) => !prev)}
                      aria-label={showUnlockPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                    >
                      {showUnlockPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {shopAuthSetupRequired && (
                  <div>
                    <label
                      htmlFor="unlock-admin-confirm"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Confirm Admin Password <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="unlock-admin-confirm"
                      type={showUnlockPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={unlockPasswordConfirm}
                      onChange={(e) => setUnlockPasswordConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {signingIn
                      ? 'Unlocking...'
                      : shopAuthSetupRequired
                        ? 'Save Admin Password & Unlock'
                        : 'Unlock Staff & Payroll Center'}
                  </span>
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {showChangePasswordCard && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError(null);
                  setSuccess(null);
                  if (!adminCurrPasswordInput) {
                    setError('Please enter your current Admin password.');
                    return;
                  }
                  if (adminNewPasswordInput.length < 6) {
                    setError('New Admin password must be at least 6 characters.');
                    return;
                  }
                  if (adminNewPasswordInput !== adminConfirmPasswordInput) {
                    setError('New password and Confirm password do not match.');
                    return;
                  }
                  const res = await changeAdminPassword({
                    currentUsername: shopAdminUsername || undefined,
                    currentPassword: adminCurrPasswordInput,
                    newUsername: adminNewUsernameInput.trim() || undefined,
                    newPassword: adminNewPasswordInput,
                    confirmPassword: adminConfirmPasswordInput,
                  });
                  if (res.ok) {
                    setAdminCurrPasswordInput('');
                    setAdminNewUsernameInput('');
                    setAdminNewPasswordInput('');
                    setAdminConfirmPasswordInput('');
                    setShowChangePasswordCard(false);
                    setSuccess(
                      `Admin credentials updated for "${res.username || shopAdminUsername || 'Admin'}"!`
                    );
                  }
                }}
                noValidate
                className="rounded-2xl border border-rose-200 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-950">
                      Change Admin Username &amp; Password
                    </h3>
                    <p className="text-xs text-slate-600">
                      Verify your current password to update Admin login credentials.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowChangePasswordCard(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    aria-label="Close change password form"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label
                      htmlFor="admin-panel-curr-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Current Password <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="admin-panel-curr-pass"
                      type={showChangeAdminPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={adminCurrPasswordInput}
                      onChange={(e) => setAdminCurrPasswordInput(e.target.value)}
                      placeholder="Current admin password"
                      className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-panel-new-user"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      New Username (optional)
                    </label>
                    <input
                      id="admin-panel-new-user"
                      type="text"
                      value={adminNewUsernameInput}
                      onChange={(e) => setAdminNewUsernameInput(e.target.value)}
                      placeholder="Keep current if blank"
                      className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-panel-new-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      New Password <span className="text-red-600">*</span>
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="admin-panel-new-pass"
                        type={showChangeAdminPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={adminNewPasswordInput}
                        onChange={(e) => setAdminNewPasswordInput(e.target.value)}
                        placeholder="Min 6 characters"
                        className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowChangeAdminPass((prev) => !prev)}
                        aria-label={showChangeAdminPass ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                      >
                        {showChangeAdminPass ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-panel-confirm-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Confirm New Password <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="admin-panel-confirm-pass"
                      type={showChangeAdminPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={adminConfirmPasswordInput}
                      onChange={(e) => setAdminConfirmPasswordInput(e.target.value)}
                      placeholder="Re-enter new password"
                      className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowChangePasswordCard(false)}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={signingIn}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{signingIn ? 'Saving...' : 'Update Admin Password'}</span>
                  </button>
                </div>
              </form>
            )}
            {/* Segmented Section Tabs */}
            <div
              role="tablist"
              aria-label="Admin staff and payroll views"
              className="inline-flex w-full flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'accounts'}
                onClick={() => {
                  setActiveTab('accounts');
                  setError(null);
                  setSuccess(null);
                }}
                className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-none ${
                  activeTab === 'accounts'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Staff IDs ({staffOptions.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'attendance'}
                onClick={() => {
                  setActiveTab('attendance');
                  setError(null);
                  setSuccess(null);
                }}
                className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-none ${
                  activeTab === 'attendance'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Attendance ({attendanceRecords.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'salary'}
                onClick={() => {
                  setActiveTab('salary');
                  setError(null);
                  setSuccess(null);
                }}
                className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-none ${
                  activeTab === 'salary'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Salary &amp; Pay Slips ({payslips.length})</span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-900"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>{success}</span>
              </div>
            )}

            {/* TAB 1: STAFF ID & PASSWORD ACCOUNTS */}
            {activeTab === 'accounts' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <form
                  onSubmit={(e) => void handleSaveStaff(e)}
                  noValidate
                  className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-slate-900" aria-hidden="true" />
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {editingStaffUsername
                          ? `Edit Staff: ${editingStaffUsername}`
                          : 'Issue New Staff ID & Password'}
                      </h3>
                    </div>
                    {editingStaffUsername && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStaffUsername(null);
                          setStaffUsernameInput('');
                          setStaffFullNameInput('');
                          setStaffPhoneInput('');
                          setStaffDesignationInput('Counter Staff');
                          setStaffBaseSalaryInput('');
                          setStaffPasswordInput('');
                        }}
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="staff-mgmt-username"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Staff ID / Username <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="staff-mgmt-username"
                      type="text"
                      disabled={Boolean(editingStaffUsername)}
                      value={staffUsernameInput}
                      onChange={(e) => setStaffUsernameInput(e.target.value)}
                      placeholder="e.g., amstaff1"
                      className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="staff-mgmt-fullname"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Staff Full Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="staff-mgmt-fullname"
                      type="text"
                      value={staffFullNameInput}
                      onChange={(e) => setStaffFullNameInput(e.target.value)}
                      placeholder="e.g., Aravind Kumar"
                      className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="staff-mgmt-phone"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Staff Mobile No (Auto-Message ID &amp; Password){' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <div className="mt-1 flex">
                      <span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-700">
                        +91
                      </span>
                      <input
                        id="staff-mgmt-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={12}
                        value={staffPhoneInput}
                        onChange={(e) => setStaffPhoneInput(e.target.value)}
                        placeholder="9876543210"
                        className="block min-h-[42px] w-full rounded-r-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="staff-mgmt-role"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Designation
                      </label>
                      <input
                        id="staff-mgmt-role"
                        type="text"
                        value={staffDesignationInput}
                        onChange={(e) => setStaffDesignationInput(e.target.value)}
                        placeholder="Counter Operator"
                        className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="staff-mgmt-salary"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Monthly Salary (₹)
                      </label>
                      <input
                        id="staff-mgmt-salary"
                        type="number"
                        min={0}
                        step={100}
                        value={staffBaseSalaryInput}
                        onChange={(e) => setStaffBaseSalaryInput(e.target.value)}
                        placeholder="e.g., 12000"
                        className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="staff-mgmt-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {editingStaffUsername
                        ? 'New Password (leave blank to keep existing)'
                        : 'Staff Password (min 6 chars)'}{' '}
                      {!editingStaffUsername && <span className="text-red-600">*</span>}
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="staff-mgmt-password"
                        type={showStaffPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={staffPasswordInput}
                        onChange={(e) => setStaffPasswordInput(e.target.value)}
                        placeholder={
                          editingStaffUsername
                            ? 'Optional new password'
                            : 'Create staff password'
                        }
                        className="block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStaffPassword((prev) => !prev)}
                        aria-label={showStaffPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                      >
                        {showStaffPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingStaff}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {savingStaff
                        ? 'Saving Staff Login...'
                        : editingStaffUsername
                          ? 'Update Staff Account'
                          : 'Create Staff Login'}
                    </span>
                  </button>
                </form>

                {/* Active Staff List + Auto-Message Card */}
                <div className="space-y-4 lg:col-span-7">
                  {lastIssuedStaffMessage && (() => {
                    const portalUrl =
                      typeof window !== 'undefined' ? window.location.origin : '';
                    const autoMsgText = [
                      'AM Designs & Online Services - Staff Login Credentials',
                      `Name: ${lastIssuedStaffMessage.fullName}`,
                      `Role: ${lastIssuedStaffMessage.designation}`,
                      `Staff ID: ${lastIssuedStaffMessage.username}`,
                      `Password: ${lastIssuedStaffMessage.password}`,
                      portalUrl ? `Portal Login: ${portalUrl}` : '',
                    ]
                      .filter(Boolean)
                      .join('\n');
                    const encodedMsg = encodeURIComponent(autoMsgText);
                    const waHref = `https://wa.me/91${lastIssuedStaffMessage.phone}?text=${encodedMsg}`;
                    const smsHref = `sms:+91${lastIssuedStaffMessage.phone}?body=${encodedMsg}`;

                    return (
                      <div className="rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-50 via-teal-50/60 to-white p-5 shadow-xs">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <MessageSquare
                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                              aria-hidden="true"
                            />
                            <div>
                              <p className="text-xs font-bold text-emerald-950">
                                {lastIssuedStaffMessage.smsDelivery === 'sent'
                                  ? `Auto-SMS Sent to +91 ${lastIssuedStaffMessage.phone}`
                                  : `Staff Credential Auto-Message Ready (+91 ${lastIssuedStaffMessage.phone})`}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-600">
                                Send the pre-filled Staff ID &amp; Password directly to{' '}
                                <strong>{lastIssuedStaffMessage.fullName}</strong>&apos;s
                                mobile number in one tap.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setLastIssuedStaffMessage(null)}
                            aria-label="Dismiss credential message"
                            className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-900"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-emerald-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-800">
                          {autoMsgText}
                        </pre>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                          >
                            <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Send on WhatsApp</span>
                          </a>

                          <a
                            href={smsHref}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                          >
                            <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Send SMS</span>
                          </a>

                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(autoMsgText);
                                setCopiedStaffMsg(true);
                                window.setTimeout(() => setCopiedStaffMsg(false), 2000);
                              } catch {
                                // Ignore clipboard failure
                              }
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                          >
                            {copiedStaffMsg ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copy Message</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        Authorized Staff Directory
                      </h3>
                      <span className="text-xs font-semibold tabular-nums text-slate-500">
                        {staffOptions.length} active
                      </span>
                    </div>

                    {loading ? (
                      <div className="mt-4 space-y-2.5">
                        <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                        <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                      </div>
                    ) : staffOptions.length === 0 ? (
                      <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs text-slate-600">
                        No Staff IDs issued yet. Staff cannot access the Staff Portal until
                        you create a Staff ID &amp; Password on the left.
                      </div>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {staffAccounts.map((acc) => {
                          const stats = computeMonthlyStatsForStaff(acc.username, filterMonth);
                          return (
                            <div
                              key={acc.username}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-900">
                                  {acc.fullName}{' '}
                                  <span className="font-mono text-xs font-semibold text-blue-700">
                                    ({acc.username})
                                  </span>
                                </p>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-600">
                                  {acc.phone && (
                                    <span className="inline-flex items-center gap-1 font-medium tabular-nums text-slate-800">
                                      <Phone className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                                      +91 {acc.phone}
                                    </span>
                                  )}
                                  {acc.phone && <span aria-hidden="true">·</span>}
                                  <span>{acc.designation || 'Counter Staff'}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    Base Pay:{' '}
                                    <strong className="tabular-nums text-slate-900">
                                      ₹{formatInr(acc.baseSalary ?? 0)}
                                    </strong>
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {formatMonthLabel(filterMonth)}: {stats.present}P /{' '}
                                    {stats.halfDay}H / {stats.leaveOrAbsent}L
                                  </span>
                                </p>
                              </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleEditStaff(acc)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-100"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={deletingStaff === acc.username}
                                onClick={() => void handleRemoveStaff(acc.username)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 bg-white px-3 font-semibold text-rose-700 hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {envStaffUsername && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs">
                          <p className="font-mono font-bold text-slate-900">
                            {envStaffUsername}
                          </p>
                          <p className="mt-0.5 text-emerald-900">
                            Environment secret Staff account (SHOP_STAFF_USERNAME)
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ADMIN ATTENDANCE MONITOR, ROLL CALL & MONTHLY MATRIX */}
            {activeTab === 'attendance' && (
              <div className="space-y-6">
                {/* 1. Daily Live Staff Roll Call Board */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-950 sm:text-lg">
                        Daily Staff Attendance Board
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600">
                        View staff self-marked Present (Green) / Absent (Red) status live,
                        or tap a colour button to mark any staff member immediately.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label="Roll call date"
                        type="date"
                        value={rollCallDate}
                        onChange={(e) => setRollCallDate(e.target.value)}
                        className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                      {rollCallDate !== todayIst && (
                        <button
                          type="button"
                          onClick={() => setRollCallDate(todayIst)}
                          className="min-h-[38px] rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                        >
                          Today ({todayIst})
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Colour Summary Counters */}
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                      <p className="text-xs font-semibold text-emerald-900">
                        Present ({rollCallDate})
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
                        {rollCallSummary.present}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
                      <p className="text-xs font-semibold text-rose-900">
                        Absent ({rollCallDate})
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-rose-700">
                        {rollCallSummary.absent}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                      <p className="text-xs font-semibold text-amber-900">
                        Half Day / Leave
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
                        {rollCallSummary.halfDay + rollCallSummary.leave}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-semibold text-slate-700">Not Marked</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                        {rollCallSummary.notMarked}
                      </p>
                    </div>
                  </div>

                  {/* Per-Staff Colour-Coded Attendance Boxes */}
                  {staffOptions.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
                      Create at least one Staff ID in the <strong>Staff IDs</strong> tab
                      to start tracking daily attendance.
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                      {staffOptions.map((staff) => {
                        const rec = rollCallByStaff.get(staff.username.toLowerCase());
                        const cardBusy =
                          quickMarkingKey === `${staff.username}__${rollCallDate}`;
                        return (
                          <div
                            key={staff.username}
                            className={`flex flex-col justify-between gap-3 rounded-xl border-2 p-4 transition-colors ${getAttendanceBoxSurfaceClass(
                              rec?.status
                            )}`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-display truncate text-sm font-bold text-slate-950">
                                    {staff.fullName}
                                  </p>
                                  <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                                    @{staff.username} · {staff.designation}
                                  </p>
                                </div>
                                {rec ? (
                                  <span
                                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${getAttendanceBadgeClass(
                                      rec.status
                                    )}`}
                                  >
                                    {rec.status === 'Present' ? (
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                    ) : rec.status === 'Absent' ? (
                                      <XCircle className="h-3 w-3" aria-hidden="true" />
                                    ) : null}
                                    <span>{rec.status}</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex shrink-0 items-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                    Pending
                                  </span>
                                )}
                              </div>

                              <p className="mt-2 text-[11px] text-slate-700">
                                {rec ? (
                                  <>
                                    <span className="font-semibold text-slate-900">
                                      {rec.markedBy === 'admin'
                                        ? 'Marked by Admin'
                                        : 'Marked by Staff'}
                                    </span>
                                    {rec.checkInTime && (
                                      <span className="font-mono tabular-nums">
                                        {' '}
                                        · In: {rec.checkInTime}
                                        {rec.checkOutTime
                                          ? ` / Out: ${rec.checkOutTime}`
                                          : ''}
                                      </span>
                                    )}
                                    {rec.notes ? ` · ${rec.notes}` : ''}
                                  </>
                                ) : (
                                  'Tap a box below to mark Present or Absent'
                                )}
                              </p>
                            </div>

                            <div className="grid grid-cols-4 gap-1.5">
                              {(
                                [
                                  {
                                    status: 'Present' as const,
                                    shortLabel: 'Present',
                                    activeClass:
                                      'border-emerald-700 bg-emerald-600 text-white shadow-xs',
                                    idleClass:
                                      'border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-600 hover:text-white',
                                  },
                                  {
                                    status: 'Absent' as const,
                                    shortLabel: 'Absent',
                                    activeClass:
                                      'border-rose-700 bg-rose-600 text-white shadow-xs',
                                    idleClass:
                                      'border-rose-300 bg-white text-rose-900 hover:bg-rose-600 hover:text-white',
                                  },
                                  {
                                    status: 'Half Day' as const,
                                    shortLabel: 'Half Day',
                                    activeClass:
                                      'border-amber-600 bg-amber-500 text-white shadow-xs',
                                    idleClass:
                                      'border-amber-300 bg-white text-amber-900 hover:bg-amber-500 hover:text-white',
                                  },
                                  {
                                    status: 'Leave' as const,
                                    shortLabel: 'Leave',
                                    activeClass:
                                      'border-purple-700 bg-purple-600 text-white shadow-xs',
                                    idleClass:
                                      'border-purple-300 bg-white text-purple-900 hover:bg-purple-600 hover:text-white',
                                  },
                                ] as const
                              ).map((btn) => {
                                const isCurrent = rec?.status === btn.status;
                                return (
                                  <button
                                    key={btn.status}
                                    type="button"
                                    disabled={cardBusy}
                                    onClick={() =>
                                      void handleQuickRollCallMark(
                                        staff.username,
                                        staff.fullName,
                                        rollCallDate,
                                        btn.status
                                      )
                                    }
                                    className={`min-h-[38px] rounded-lg border px-1.5 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-60 whitespace-nowrap ${
                                      isCurrent ? btn.activeClass : btn.idleClass
                                    }`}
                                  >
                                    {cardBusy && isCurrent ? '...' : btn.shortLabel}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Monthly Box-by-Box Attendance Register Sheet (All Staff x Days 1..31) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-950">
                        Monthly Attendance Box Sheet · {formatMonthLabel(filterMonth)}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        Click any date box below to mark Green (P = Present) or Red (A =
                        Absent). Choose your Box Click Mode on the right.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                        {(
                          [
                            {
                              mode: 'cycle' as const,
                              label: 'Cycle P/A/H',
                              active: 'bg-slate-900 text-white border-slate-900',
                            },
                            {
                              mode: 'Present' as const,
                              label: 'Present (P)',
                              active: 'bg-emerald-600 text-white border-emerald-700',
                            },
                            {
                              mode: 'Absent' as const,
                              label: 'Absent (A)',
                              active: 'bg-rose-600 text-white border-rose-700',
                            },
                            {
                              mode: 'Half Day' as const,
                              label: 'Half (H)',
                              active: 'bg-amber-500 text-white border-amber-600',
                            },
                            {
                              mode: 'clear' as const,
                              label: 'Clear',
                              active: 'bg-slate-700 text-white border-slate-800',
                            },
                            {
                              mode: 'inspect' as const,
                              label: 'Inspect',
                              active: 'bg-blue-700 text-white border-blue-800',
                            },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.mode}
                            type="button"
                            onClick={() => setMatrixClickMode(opt.mode)}
                            className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                              matrixClickMode === opt.mode
                                ? opt.active
                                : 'border-transparent bg-transparent text-slate-700 hover:bg-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <input
                        aria-label="Filter matrix month"
                        type="month"
                        value={filterMonth}
                        onChange={(e) => setFilterMonth(e.target.value)}
                        className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-800"
                      />
                    </div>
                  </div>

                  {staffOptions.length === 0 ? (
                    <p className="mt-4 text-xs text-slate-500">
                      No staff members added yet.
                    </p>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full border-collapse text-left text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <th className="sticky left-0 z-10 bg-slate-50 py-2 pr-3 pl-2 font-bold whitespace-nowrap">
                              Staff Member
                            </th>
                            {monthDays.map((dayStr) => (
                              <th
                                key={dayStr}
                                className={`px-1 py-2 text-center font-mono font-semibold tabular-nums ${
                                  dayStr === todayIst ? 'bg-blue-50 text-blue-800' : ''
                                }`}
                              >
                                {dayStr.slice(8, 10)}
                              </th>
                            ))}
                            <th className="px-2 py-2 text-center font-bold text-emerald-700">
                              P
                            </th>
                            <th className="px-2 py-2 text-center font-bold text-rose-700">
                              A
                            </th>
                            <th className="px-2 py-2 text-center font-bold text-amber-700">
                              H
                            </th>
                            <th className="px-2 py-2 text-right font-bold text-blue-800">
                              %
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {staffOptions.map((staff) => {
                            const dayMap = monthlyMatrixByStaff.get(
                              staff.username.toLowerCase()
                            );
                            const stats = computeMonthlyStatsForStaff(
                              staff.username,
                              filterMonth
                            );
                            const pct =
                              stats.totalLogs > 0
                                ? Math.round(
                                    ((stats.present + stats.halfDay * 0.5) /
                                      stats.totalLogs) *
                                      100
                                  )
                                : 0;

                            return (
                              <tr key={staff.username} className="hover:bg-slate-50/70">
                                <td className="sticky left-0 z-10 bg-white py-2.5 pr-3 pl-2 font-semibold text-slate-900 whitespace-nowrap">
                                  {staff.fullName}
                                </td>
                                {monthDays.map((dayStr) => {
                                  const rec = dayMap?.get(dayStr);
                                  const code = rec
                                    ? getAttendanceShortCode(rec.status)
                                    : '';
                                  const cellBusy =
                                    quickMarkingKey === `${staff.username}__${dayStr}`;
                                  return (
                                    <td key={dayStr} className="px-0.5 py-1.5 text-center">
                                      <button
                                        type="button"
                                        disabled={cellBusy}
                                        title={
                                          rec
                                            ? `${staff.fullName} (${dayStr}): ${rec.status}${
                                                rec.checkInTime
                                                  ? ` · In ${rec.checkInTime}`
                                                  : ''
                                              } — click to update`
                                            : `Click box to mark ${staff.fullName} on ${dayStr}`
                                        }
                                        onClick={() =>
                                          void handleMatrixBoxClick(staff, dayStr, rec)
                                        }
                                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition-transform hover:scale-105 disabled:opacity-60 ${
                                          rec
                                            ? getAttendanceBadgeClass(rec.status)
                                            : 'border-slate-300 bg-white text-slate-400 hover:border-blue-500 hover:bg-blue-50'
                                        }`}
                                      >
                                        {cellBusy ? '…' : code || '·'}
                                      </button>
                                    </td>
                                  );
                                })}
                                <td className="px-2 py-2 text-center font-mono font-bold tabular-nums text-emerald-700">
                                  {stats.present}
                                </td>
                                <td className="px-2 py-2 text-center font-mono font-bold tabular-nums text-rose-700">
                                  {stats.absent}
                                </td>
                                <td className="px-2 py-2 text-center font-mono font-bold tabular-nums text-amber-700">
                                  {stats.halfDay}
                                </td>
                                <td className="px-2 py-2 text-right font-mono font-bold tabular-nums text-blue-800">
                                  {pct}%
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 3. Manual Edit Form + Detailed Filterable Attendance Log */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={(e) => void handleSaveAttendance(e)}
                    noValidate
                    className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-4"
                  >
                    <h3 className="font-display border-b border-slate-200 pb-3 text-base font-bold text-slate-900">
                      Add / Edit Attendance Entry
                    </h3>

                    <div>
                      <label
                        htmlFor="admin-att-staff"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Staff Member <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="admin-att-staff"
                        value={attStaffUsername}
                        onChange={(e) => setAttStaffUsername(e.target.value)}
                        className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                      >
                        <option value="">Select staff</option>
                        {staffOptions.map((s) => (
                          <option key={s.username} value={s.username}>
                            {s.fullName} ({s.username})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="admin-att-date"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Date <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="admin-att-date"
                          type="date"
                          value={attDate}
                          onChange={(e) => setAttDate(e.target.value)}
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="admin-att-status"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Status <span className="text-red-600">*</span>
                        </label>
                        <select
                          id="admin-att-status"
                          value={attStatus}
                          onChange={(e) =>
                            setAttStatus(e.target.value as AttendanceStatus)
                          }
                          className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                        >
                          <option value="Present">Present (Green)</option>
                          <option value="Absent">Absent (Red)</option>
                          <option value="Half Day">Half Day (Amber)</option>
                          <option value="Leave">Leave (Violet)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="admin-att-in"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Check-In Time
                        </label>
                        <input
                          id="admin-att-in"
                          type="text"
                          value={attCheckIn}
                          onChange={(e) => setAttCheckIn(e.target.value)}
                          placeholder="09:30 AM"
                          className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="admin-att-out"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Check-Out Time
                        </label>
                        <input
                          id="admin-att-out"
                          type="text"
                          value={attCheckOut}
                          onChange={(e) => setAttCheckOut(e.target.value)}
                          placeholder="07:30 PM"
                          className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-att-notes"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Notes
                      </label>
                      <input
                        id="admin-att-notes"
                        type="text"
                        value={attNotes}
                        onChange={(e) => setAttNotes(e.target.value)}
                        placeholder="Shift or absent reason"
                        className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingAttendance || staffOptions.length === 0}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {savingAttendance ? 'Saving Attendance...' : 'Save Attendance'}
                      </span>
                    </button>
                  </form>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        Detailed Attendance Log ({filteredAttendance.length})
                      </h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Filter attendance by staff"
                          value={filterStaff}
                          onChange={(e) => setFilterStaff(e.target.value)}
                          className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                        >
                          <option value="ALL">All Staff</option>
                          {staffOptions.map((s) => (
                            <option key={s.username} value={s.username}>
                              {s.fullName}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Filter attendance by status"
                          value={filterStatus}
                          onChange={(e) =>
                            setFilterStatus(
                              e.target.value as 'ALL' | AttendanceStatus
                            )
                          }
                          className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                        >
                          <option value="ALL">All Statuses</option>
                          <option value="Present">Present (Green)</option>
                          <option value="Absent">Absent (Red)</option>
                          <option value="Half Day">Half Day (Amber)</option>
                          <option value="Leave">Leave (Violet)</option>
                        </select>
                        <input
                          aria-label="Filter attendance by month"
                          type="month"
                          value={filterMonth}
                          onChange={(e) => setFilterMonth(e.target.value)}
                          className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-800"
                        />
                      </div>
                    </div>

                    {filteredAttendance.length === 0 ? (
                      <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs text-slate-600">
                        No staff attendance entries found for {formatMonthLabel(filterMonth)}.
                        When Staff click Present or Absent from Staff Portal (or Admin
                        marks it above), every record appears here.
                      </div>
                    ) : (
                      <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <th className="py-2 pr-2 font-semibold">Date</th>
                              <th className="py-2 px-2 font-semibold">Staff</th>
                              <th className="py-2 px-2 font-semibold">In / Out</th>
                              <th className="py-2 px-2 font-semibold">Status</th>
                              <th className="py-2 px-2 font-semibold">Marked By</th>
                              <th className="py-2 pl-2 text-right font-semibold">
                                Actions
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredAttendance.map((rec) => (
                              <tr key={rec.id} className="hover:bg-slate-50/80">
                                <td className="py-2.5 pr-2 font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                                  {rec.date}
                                </td>
                                <td className="py-2.5 px-2 font-semibold text-slate-900">
                                  {rec.staffName}
                                  {rec.notes && (
                                    <span className="block text-[11px] font-normal text-slate-500">
                                      {rec.notes}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                  {rec.checkInTime || '—'} / {rec.checkOutTime || '—'}
                                </td>
                                <td className="py-2.5 px-2 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${getAttendanceBadgeClass(
                                      rec.status
                                    )}`}
                                  >
                                    {rec.status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">
                                  {rec.markedBy === 'admin' ? 'Admin' : 'Staff Portal'}
                                </td>
                                <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAttStaffUsername(rec.staffUsername);
                                        setAttDate(rec.date);
                                        setAttStatus(rec.status);
                                        setAttCheckIn(rec.checkInTime);
                                        setAttCheckOut(rec.checkOutTime);
                                        setAttNotes(rec.notes);
                                      }}
                                      className="font-semibold text-blue-700 hover:underline"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteAttendance(rec.id)}
                                      aria-label={`Delete attendance record ${rec.date}`}
                                      className="text-slate-400 hover:text-rose-700"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SALARY ENTRY & PAY SLIP PRINT / PUBLISH */}
            {activeTab === 'salary' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <form
                  onSubmit={(e) => void handleSavePayslip(e)}
                  noValidate
                  className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {editingPayslipId
                        ? 'Edit Salary & Pay Slip'
                        : 'Enter Staff Salary & Issue Pay Slip'}
                    </h3>
                    {editingPayslipId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPayslipId(null);
                          setPayslipNo('');
                          setPayRemarks('');
                        }}
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        New Entry
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="pay-staff-select"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Staff Member <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="pay-staff-select"
                        value={payStaffUsername}
                        onChange={(e) => setPayStaffUsername(e.target.value)}
                        className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                      >
                        <option value="">Select staff</option>
                        {staffOptions.map((s) => (
                          <option key={s.username} value={s.username}>
                            {s.fullName} ({s.username})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="pay-month-input"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Salary Month <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="pay-month-input"
                        type="month"
                        value={payMonth}
                        onChange={(e) => setPayMonth(e.target.value)}
                        className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  {selectedSalaryStaffStats && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-950">
                      <span className="tabular-nums">
                        Attendance ({formatMonthLabel(payMonth)}):{' '}
                        <strong className="text-emerald-700">
                          {selectedSalaryStaffStats.present} Present
                        </strong>{' '}
                        ·{' '}
                        <strong className="text-amber-700">
                          {selectedSalaryStaffStats.halfDay} Half
                        </strong>{' '}
                        ·{' '}
                        <strong className="text-rose-700">
                          {selectedSalaryStaffStats.absent} Absent
                        </strong>
                        {selectedSalaryStaffStats.leave > 0 && (
                          <>
                            {' '}
                            ·{' '}
                            <strong className="text-purple-700">
                              {selectedSalaryStaffStats.leave} Leave
                            </strong>
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={handleFillFromAttendance}
                        className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                      >
                        Auto-Fill Days &amp; Base Pay
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label
                        htmlFor="pay-working-days"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Working Days
                      </label>
                      <input
                        id="pay-working-days"
                        type="number"
                        min={1}
                        max={31}
                        value={payWorkingDays}
                        onChange={(e) => setPayWorkingDays(e.target.value)}
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-worked-days"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Present Days
                      </label>
                      <input
                        id="pay-worked-days"
                        type="number"
                        min={0}
                        step="0.5"
                        value={payWorkedDays}
                        onChange={(e) => setPayWorkedDays(e.target.value)}
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-half-days"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Half Days
                      </label>
                      <input
                        id="pay-half-days"
                        type="number"
                        min={0}
                        value={payHalfDays}
                        onChange={(e) => setPayHalfDays(e.target.value)}
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-leave-days"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Leave Days
                      </label>
                      <input
                        id="pay-leave-days"
                        type="number"
                        min={0}
                        value={payLeaveDays}
                        onChange={(e) => setPayLeaveDays(e.target.value)}
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="pay-basic"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Basic Salary (₹) <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="pay-basic"
                        type="number"
                        min={0}
                        value={payBasicSalary}
                        onChange={(e) => setPayBasicSalary(e.target.value)}
                        placeholder="12000"
                        className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm tabular-nums text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-bonus"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Bonus / OT (₹)
                      </label>
                      <input
                        id="pay-bonus"
                        type="number"
                        min={0}
                        value={payBonus}
                        onChange={(e) => setPayBonus(e.target.value)}
                        className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm tabular-nums text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-deductions"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Deduction / Adv (₹)
                      </label>
                      <input
                        id="pay-deductions"
                        type="number"
                        min={0}
                        value={payDeductions}
                        onChange={(e) => setPayDeductions(e.target.value)}
                        className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm tabular-nums text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs">
                    <span className="font-bold text-emerald-950">Net Salary Payable</span>
                    <span className="font-mono text-base font-extrabold tabular-nums text-emerald-900">
                      ₹{formatInr(netSalaryPreview)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="pay-status-select"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Status
                      </label>
                      <select
                        id="pay-status-select"
                        value={payStatus}
                        onChange={(e) =>
                          setPayStatus(e.target.value as 'Paid' | 'Pending')
                        }
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900"
                      >
                        <option value="Paid">Paid</option>
                        <option value="Pending">Pending</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="pay-mode-select"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Payment Mode
                      </label>
                      <select
                        id="pay-mode-select"
                        value={payMode}
                        onChange={(e) => setPayMode(e.target.value)}
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      >
                        {SALARY_PAYMENT_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="pay-date-input"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Payment Date
                      </label>
                      <input
                        id="pay-date-input"
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs tabular-nums text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="pay-slip-no"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Pay Slip No (auto if blank)
                      </label>
                      <input
                        id="pay-slip-no"
                        type="text"
                        value={payslipNo}
                        onChange={(e) => setPayslipNo(e.target.value)}
                        placeholder="PAY-202612-001"
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-remarks"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        Remarks
                      </label>
                      <input
                        id="pay-remarks"
                        type="text"
                        value={payRemarks}
                        onChange={(e) => setPayRemarks(e.target.value)}
                        placeholder="Monthly counter salary"
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingPayslip || staffOptions.length === 0}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {savingPayslip
                        ? 'Saving Pay Slip...'
                        : editingPayslipId
                          ? 'Update Salary & Pay Slip'
                          : 'Save Salary & Issue Pay Slip'}
                    </span>
                  </button>
                </form>

                {/* Issued Pay Slips Ledger */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        Issued Salary Pay Slips
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Print pay slips directly or publish to Staff Portal for download.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Filter payslips by staff"
                        value={filterStaff}
                        onChange={(e) => setFilterStaff(e.target.value)}
                        className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                      >
                        <option value="ALL">All Staff</option>
                        {staffOptions.map((s) => (
                          <option key={s.username} value={s.username}>
                            {s.fullName}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label="Filter payslips by month"
                        type="month"
                        value={filterMonth}
                        onChange={(e) => setFilterMonth(e.target.value)}
                        className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-800"
                      />
                    </div>
                  </div>

                  {filteredPayslips.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs text-slate-600">
                      No salary pay slips issued for {formatMonthLabel(filterMonth)}.
                      Select a staff member and save salary on the left to generate a
                      printable pay slip.
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {filteredPayslips.map((slip) => (
                        <div
                          key={slip.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                {slip.staffName}{' '}
                                <span className="font-mono text-xs font-semibold text-slate-500">
                                  ({slip.staffUsername})
                                </span>
                              </p>
                              <p className="mt-0.5 text-slate-600">
                                {formatMonthLabel(slip.month)} · #{slip.payslipNo} ·{' '}
                                {slip.workedDays} Present / {slip.halfDays} Half
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono text-base font-extrabold tabular-nums text-slate-950">
                                ₹{formatInr(slip.netSalary)}
                              </p>
                              <p
                                className={`text-[11px] font-bold ${
                                  slip.paymentStatus === 'Paid'
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {slip.paymentStatus} · {slip.paymentMode}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 pt-3">
                            <button
                              type="button"
                              onClick={() => handleLoadPayslipForEdit(slip)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 font-semibold text-slate-800 hover:bg-slate-100"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewPayslip(slip)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-slate-900 px-3 font-semibold text-white hover:bg-slate-800"
                            >
                              <Printer className="h-3 w-3" aria-hidden="true" />
                              <span>Print Pay Slip</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadPrintablePayslipHtml(slip)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-blue-200 bg-white px-2.5 font-semibold text-blue-700 hover:bg-blue-50"
                            >
                              <Download className="h-3 w-3" aria-hidden="true" />
                              <span>Download</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeletePayslip(slip.id)}
                              aria-label={`Delete payslip ${slip.payslipNo}`}
                              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <PayslipPrintModal
        payslip={previewPayslip}
        onClose={() => setPreviewPayslip(null)}
      />
    </section>
  );
}
