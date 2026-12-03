import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  Check,
  FileSpreadsheet,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import {
  addYearsToIsoDate,
  createNalavariyamRecordInFirestore,
  deleteNalavariyamRecordInFirestore,
  formatIsoDateDisplay,
  getRenewalBadgeInfo,
  getTodayIsoDate,
  NALAVARIYAM_BOARDS,
  NALAVARIYAM_SERVICES,
  NALAVARIYAM_STATUSES,
  normalizeMobileDigits,
  subscribeToNalavariyamRecords,
  updateNalavariyamRecordInFirestore,
  type NalavariyamRecord,
  type NalavariyamStatus,
} from '../utils/nalavariyamRecords';
import {
  deleteNalavariyamOnServer,
  fetchShopWorkspace,
  saveNalavariyamOnServer,
} from '../utils/shopWorkspaceApi';

type RecordFilter = 'all' | 'pending' | 'approved' | 'renewal';

function formatTimestamp(): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function getStatusTextClass(status: NalavariyamStatus): string {
  switch (status) {
    case 'Approved / Active':
      return 'text-emerald-700';
    case 'Renewal Due':
      return 'text-amber-700';
    case 'Rejected / Hold':
      return 'text-red-700';
    case 'Under Verification':
      return 'text-indigo-700';
    default:
      return 'text-blue-700';
  }
}

export function NalavariyamTrackerSection() {
  const { isFirebaseShopOwner, shopBearerToken } = useShopAuth();
  const [records, setRecords] = useState<NalavariyamRecord[]>([]);
  const [filter, setFilter] = useState<RecordFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isFirebaseShopOwner) {
      const unsubscribe = subscribeToNalavariyamRecords((nextRecords) => {
        setRecords(nextRecords);
      });
      return () => unsubscribe();
    }

    if (shopBearerToken) {
      let active = true;
      fetchShopWorkspace(shopBearerToken)
        .then((ws) => {
          if (active) setRecords(ws.nalavariyam);
        })
        .catch(() => {
          // Keep current state if offline
        });
      return () => {
        active = false;
      };
    }

    return undefined;
  }, [isFirebaseShopOwner, shopBearerToken]);

  // Add entry form state
  const [customerName, setCustomerName] = useState('');
  const [mobileNo, setMobileNo] = useState('');
  const [boardType, setBoardType] = useState(NALAVARIYAM_BOARDS[0]);
  const [serviceType, setServiceType] = useState(NALAVARIYAM_SERVICES[0]);
  const [applicationNo, setApplicationNo] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [appliedDate, setAppliedDate] = useState(getTodayIsoDate);
  const [renewalDate, setRenewalDate] = useState(() =>
    addYearsToIsoDate(getTodayIsoDate(), 5)
  );
  const [status, setStatus] = useState<NalavariyamStatus>('Applied');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Inline row edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Omit<
    NalavariyamRecord,
    'updatedAt' | 'createdAtMillis'
  > | null>(null);

  const handleAddRecord = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const cleanPhone = normalizeMobileDigits(mobileNo);

    if (cleanName.length < 2) {
      setFormError('Please enter customer name (at least 2 characters).');
      return;
    }
    if (!/^[0-9]{10,15}$/.test(cleanPhone)) {
      setFormError('Please enter a valid 10-digit customer mobile number.');
      return;
    }

    const newRecord: Omit<NalavariyamRecord, 'createdAtMillis'> = {
      id: `nal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      customerName: cleanName,
      mobileNo: cleanPhone,
      boardType,
      serviceType,
      applicationNo: applicationNo.trim(),
      registrationNo: registrationNo.trim(),
      appliedDate,
      renewalDate,
      status,
      notes: notes.trim(),
      updatedAt: formatTimestamp(),
    };

    setSaving(true);
    try {
      if (isFirebaseShopOwner) {
        await createNalavariyamRecordInFirestore(newRecord);
      } else if (shopBearerToken) {
        const withTs: NalavariyamRecord = { ...newRecord, createdAtMillis: Date.now() };
        await saveNalavariyamOnServer(shopBearerToken, withTs);
        setRecords((prev) => [withTs, ...prev]);
      }
      setFormError(null);
      setCustomerName('');
      setMobileNo('');
      setApplicationNo('');
      setRegistrationNo('');
      setNotes('');
      setAppliedDate(getTodayIsoDate());
      setRenewalDate(addYearsToIsoDate(getTodayIsoDate(), 5));
      setStatus('Applied');
    } catch {
      setFormError('Could not save Nalavariyam customer record. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const startEditingRow = (rec: NalavariyamRecord) => {
    setEditingId(rec.id);
    setEditDraft({
      id: rec.id,
      customerName: rec.customerName,
      mobileNo: rec.mobileNo,
      boardType: rec.boardType,
      serviceType: rec.serviceType,
      applicationNo: rec.applicationNo,
      registrationNo: rec.registrationNo,
      appliedDate: rec.appliedDate,
      renewalDate: rec.renewalDate,
      status: rec.status,
      notes: rec.notes,
    });
  };

  const saveRowEdit = async () => {
    if (!editDraft) return;
    const cleanPhone = normalizeMobileDigits(editDraft.mobileNo);
    if (editDraft.customerName.trim().length < 2) {
      setFormError('Customer name must be at least 2 characters.');
      return;
    }
    if (!/^[0-9]{10,15}$/.test(cleanPhone)) {
      setFormError('Mobile number must be 10 digits.');
      return;
    }

    const existing = records.find((r) => r.id === editDraft.id);
    const updatedRecord: NalavariyamRecord = {
      ...editDraft,
      customerName: editDraft.customerName.trim(),
      mobileNo: cleanPhone,
      updatedAt: formatTimestamp(),
      createdAtMillis: existing?.createdAtMillis,
    };

    try {
      if (isFirebaseShopOwner) {
        await updateNalavariyamRecordInFirestore(updatedRecord);
      } else if (shopBearerToken) {
        await saveNalavariyamOnServer(shopBearerToken, updatedRecord);
        setRecords((prev) =>
          prev.map((row) => (row.id === updatedRecord.id ? updatedRecord : row))
        );
      }
      setFormError(null);
      setEditingId(null);
      setEditDraft(null);
    } catch {
      setFormError('Could not update customer Nalavariyam record.');
    }
  };

  const handleDeleteRow = async (id: string) => {
    try {
      if (isFirebaseShopOwner) {
        await deleteNalavariyamRecordInFirestore(id);
      } else if (shopBearerToken) {
        await deleteNalavariyamOnServer(shopBearerToken, id);
        setRecords((prev) => prev.filter((row) => row.id !== id));
      }
      if (editingId === id) {
        setEditingId(null);
        setEditDraft(null);
      }
    } catch {
      setFormError('Could not delete record.');
    }
  };

  const metrics = useMemo(() => {
    const approvedCount = records.filter((r) => r.status === 'Approved / Active').length;
    const pendingCount = records.filter(
      (r) => r.status === 'Applied' || r.status === 'Under Verification'
    ).length;
    const renewalCount = records.filter(
      (r) => getRenewalBadgeInfo(r.renewalDate, r.status).isUrgent
    ).length;
    return {
      total: records.length,
      approvedCount,
      pendingCount,
      renewalCount,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      const renewalInfo = getRenewalBadgeInfo(rec.renewalDate, rec.status);
      const matchesFilter =
        filter === 'all' ||
        (filter === 'pending' &&
          (rec.status === 'Applied' || rec.status === 'Under Verification')) ||
        (filter === 'approved' && rec.status === 'Approved / Active') ||
        (filter === 'renewal' && renewalInfo.isUrgent);

      if (!matchesFilter) return false;
      if (!q) return true;
      return (
        rec.customerName.toLowerCase().includes(q) ||
        rec.mobileNo.toLowerCase().includes(q) ||
        rec.applicationNo.toLowerCase().includes(q) ||
        rec.registrationNo.toLowerCase().includes(q) ||
        rec.boardType.toLowerCase().includes(q) ||
        rec.serviceType.toLowerCase().includes(q) ||
        rec.notes.toLowerCase().includes(q)
      );
    });
  }, [records, filter, searchQuery]);

  const buildCustomerWhatsAppHref = (rec: NalavariyamRecord) => {
    const phoneDigits = normalizeMobileDigits(rec.mobileNo);
    const waPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;
    const renewalText = rec.renewalDate
      ? formatIsoDateDisplay(rec.renewalDate)
      : 'Not scheduled';
    const text =
      `Hello ${rec.customerName}, update from AM Designs & Online Service Centre (Punalvasal):\n` +
      `Board: ${rec.boardType}\n` +
      `Service: ${rec.serviceType}\n` +
      `Application No: ${rec.applicationNo || 'Pending'}\n` +
      `Registration No: ${rec.registrationNo || 'Pending'}\n` +
      `Renewal Date: ${renewalText}\n` +
      `Current Status: ${rec.status}`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  };

  return (
    <section
      id="nalavariyam-register"
      className="border-b border-cyan-200/70 bg-gradient-to-b from-cyan-50/35 via-white to-slate-50/70 py-16 sm:py-20 print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header + Summary Metrics */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-cyan-800">
              <span>Shop Counter Register</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span className="text-blue-700">TN Nalavariyam Customer Tracker</span>
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Nalavariyam Application &amp; Renewal Register
            </h2>
            <p className="mt-2.5 text-base text-slate-600">
              Record and update every customer&apos;s Nalavariyam Application No,
              Registration No, Mobile No, Status, and Renewal Date—with quick WhatsApp
              updates.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 shrink-0">
            <div className="rounded-xl border border-cyan-200 bg-white px-4 py-2.5 shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500">Total Files</span>
              <p className="font-display text-lg font-bold tabular-nums text-slate-900">
                {metrics.total}
              </p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-white px-4 py-2.5 shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500">In Process</span>
              <p className="font-display text-lg font-bold tabular-nums text-blue-700">
                {metrics.pendingCount}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-white px-4 py-2.5 shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500">Approved</span>
              <p className="font-display text-lg font-bold tabular-nums text-emerald-700">
                {metrics.approvedCount}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white px-4 py-2.5 shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500">Renewal Due</span>
              <p
                className={`font-display text-lg font-bold tabular-nums ${
                  metrics.renewalCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {metrics.renewalCount}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Customer Nalavariyam Entry Form */}
          <div className="lg:col-span-4">
            <form
              onSubmit={handleAddRecord}
              noValidate
              className="overflow-hidden rounded-2xl border border-cyan-200 bg-white shadow-xs"
            >
              <div
                className="h-1.5 w-full bg-gradient-to-r from-cyan-600 via-teal-600 to-amber-500"
                aria-hidden="true"
              />
              <div className="p-6">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Add Customer Nalavariyam Entry
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Enter applicant IDs and renewal tracking details below.
                </p>

                {formError && (
                  <div
                    role="alert"
                    className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="mt-4 space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <div>
                      <label
                        htmlFor="nal-cust-name"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Customer Name <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="nal-cust-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g., Muthuvel R"
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="nal-mobile"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Mobile Number <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="nal-mobile"
                        type="tel"
                        inputMode="tel"
                        value={mobileNo}
                        onChange={(e) => setMobileNo(e.target.value)}
                        placeholder="10-digit mobile no"
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="nal-board"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Welfare Board
                    </label>
                    <select
                      id="nal-board"
                      value={boardType}
                      onChange={(e) => setBoardType(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-cyan-700 focus:outline-none"
                    >
                      {NALAVARIYAM_BOARDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="nal-service"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Applied Service / Scheme
                    </label>
                    <select
                      id="nal-service"
                      value={serviceType}
                      onChange={(e) => setServiceType(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-cyan-700 focus:outline-none"
                    >
                      {NALAVARIYAM_SERVICES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="nal-app-no"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Application No
                      </label>
                      <input
                        id="nal-app-no"
                        type="text"
                        value={applicationNo}
                        onChange={(e) => setApplicationNo(e.target.value)}
                        placeholder="e.g., APP20261042"
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-cyan-700 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="nal-reg-no"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Registration No
                      </label>
                      <input
                        id="nal-reg-no"
                        type="text"
                        value={registrationNo}
                        onChange={(e) => setRegistrationNo(e.target.value)}
                        placeholder="e.g., TNUWWB-00918"
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-cyan-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="nal-applied-date"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Applied Date
                      </label>
                      <input
                        id="nal-applied-date"
                        type="date"
                        value={appliedDate}
                        onChange={(e) => setAppliedDate(e.target.value)}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums text-slate-900 focus:border-cyan-700 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="nal-renewal-date"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Renewal Date
                      </label>
                      <input
                        id="nal-renewal-date"
                        type="date"
                        value={renewalDate}
                        onChange={(e) => setRenewalDate(e.target.value)}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums text-slate-900 focus:border-cyan-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Quick renewal duration helpers */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-500">Quick Renewal:</span>
                    {[1, 3, 5].map((yrs) => (
                      <button
                        key={yrs}
                        type="button"
                        onClick={() =>
                          setRenewalDate(addYearsToIsoDate(appliedDate, yrs))
                        }
                        className="rounded border border-cyan-200 bg-cyan-50 px-2 py-0.5 font-semibold text-cyan-800 hover:bg-cyan-100"
                      >
                        +{yrs} {yrs === 1 ? 'Yr' : 'Yrs'}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label
                      htmlFor="nal-status"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Application Status
                    </label>
                    <select
                      id="nal-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as NalavariyamStatus)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-cyan-700 focus:outline-none"
                    >
                      {NALAVARIYAM_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="nal-notes"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Village / Document Notes (Optional)
                    </label>
                    <input
                      id="nal-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., Punalvasal, Passbook verified"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-700 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan-700 to-teal-700 px-4 py-2 text-sm font-semibold text-white transition-all hover:from-cyan-800 hover:to-teal-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saving ? 'Saving...' : 'Save Nalavariyam Entry'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Right Column: Search, Filter & Customer Nalavariyam Register */}
          <div className="lg:col-span-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div
                role="group"
                aria-label="Filter Nalavariyam records"
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs"
              >
                {(
                  [
                    { id: 'all', label: 'All Records' },
                    { id: 'pending', label: 'Applied / Pending' },
                    { id: 'approved', label: 'Approved' },
                    { id: 'renewal', label: 'Renewal Alerts' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      filter === tab.id
                        ? 'bg-cyan-700 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-68">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, mobile, app no, reg no..."
                  aria-label="Search Nalavariyam records"
                  className="block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-700 focus:outline-none"
                />
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-cyan-300 bg-white/80 p-10 text-center">
                <FileSpreadsheet className="h-9 w-9 text-cyan-600" aria-hidden="true" />
                <h3 className="font-display mt-3 text-base font-bold text-slate-900">
                  {records.length === 0
                    ? 'No Nalavariyam Records Added Yet'
                    : 'No matching Nalavariyam entries'}
                </h3>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                  {records.length === 0
                    ? 'Use the form alongside to save customer Application Numbers, Registration Numbers, Mobile Numbers, and Renewal Dates.'
                    : 'Try clearing the search query or switching back to All Records.'}
                </p>
              </div>
            ) : (
              <div className="mt-5">
                {/* Mobile Card Stack */}
                <div className="space-y-3 sm:hidden">
                  {filteredRecords.map((rec) => {
                    const renewalInfo = getRenewalBadgeInfo(rec.renewalDate, rec.status);
                    const isEditing = editingId === rec.id && editDraft !== null;

                    if (isEditing && editDraft) {
                      return (
                        <div
                          key={rec.id}
                          className="space-y-2.5 rounded-xl border border-cyan-300 bg-cyan-50/40 p-4"
                        >
                          <input
                            type="text"
                            value={editDraft.customerName}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, customerName: e.target.value })
                            }
                            aria-label="Edit customer name"
                            placeholder="Customer Name"
                            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                          />
                          <input
                            type="tel"
                            value={editDraft.mobileNo}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, mobileNo: e.target.value })
                            }
                            aria-label="Edit mobile number"
                            placeholder="Mobile No"
                            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editDraft.applicationNo}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  applicationNo: e.target.value,
                                })
                              }
                              aria-label="Edit application number"
                              placeholder="Application No"
                              className="min-h-[38px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                            />
                            <input
                              type="text"
                              value={editDraft.registrationNo}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  registrationNo: e.target.value,
                                })
                              }
                              aria-label="Edit registration number"
                              placeholder="Registration No"
                              className="min-h-[38px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-[10px] font-medium text-slate-500">
                                Applied Date
                              </span>
                              <input
                                type="date"
                                value={editDraft.appliedDate}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    appliedDate: e.target.value,
                                  })
                                }
                                aria-label="Edit applied date"
                                className="mt-0.5 min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                              />
                            </div>
                            <div>
                              <span className="text-[10px] font-medium text-slate-500">
                                Renewal Date
                              </span>
                              <input
                                type="date"
                                value={editDraft.renewalDate}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    renewalDate: e.target.value,
                                  })
                                }
                                aria-label="Edit renewal date"
                                className="mt-0.5 min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                              />
                            </div>
                          </div>
                          <select
                            value={editDraft.status}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                status: e.target.value as NalavariyamStatus,
                              })
                            }
                            aria-label="Edit application status"
                            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                          >
                            {NALAVARIYAM_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={editDraft.notes}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, notes: e.target.value })
                            }
                            aria-label="Edit notes"
                            placeholder="Notes / Village"
                            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => void saveRowEdit()}
                              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-md bg-emerald-700 px-3 text-xs font-semibold text-white"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="inline-flex min-h-[38px] items-center justify-center rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">
                              {rec.customerName}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                              {rec.serviceType}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {rec.boardType}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditingRow(rec)}
                              aria-label={`Edit record for ${rec.customerName}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-blue-700"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteRow(rec.id)}
                              aria-label={`Delete record for ${rec.customerName}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px]">
                          <div>
                            <span className="text-slate-500">Application No</span>
                            <p className="font-mono font-semibold text-slate-900">
                              {rec.applicationNo || 'Pending'}
                            </p>
                          </div>
                          <div>
                            <span className="text-slate-500">Registration No</span>
                            <p className="font-mono font-semibold text-slate-900">
                              {rec.registrationNo || 'Pending'}
                            </p>
                          </div>
                          <div>
                            <span className="text-slate-500">Mobile No</span>
                            <p className="font-semibold tabular-nums text-blue-700">
                              <a href={`tel:+91${rec.mobileNo}`}>{rec.mobileNo}</a>
                            </p>
                          </div>
                          <div>
                            <span className="text-slate-500">Renewal Date</span>
                            <p
                              className={`font-semibold tabular-nums ${
                                renewalInfo.isUrgent
                                  ? 'text-amber-700'
                                  : 'text-slate-800'
                              }`}
                            >
                              {renewalInfo.label}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                          <span className={`font-bold ${getStatusTextClass(rec.status)}`}>
                            {rec.status}
                          </span>
                          <a
                            href={buildCustomerWhatsAppHref(rec)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>WhatsApp Update</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table View */}
                <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs sm:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="py-3 px-4 font-semibold">
                            Customer &amp; Mobile
                          </th>
                          <th className="py-3 px-3 font-semibold">Board &amp; Service</th>
                          <th className="py-3 px-3 font-semibold">App / Reg No</th>
                          <th className="py-3 px-3 font-semibold">Renewal Date</th>
                          <th className="py-3 px-3 font-semibold">Status</th>
                          <th className="py-3 px-4 text-right font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRecords.map((rec) => {
                          const renewalInfo = getRenewalBadgeInfo(
                            rec.renewalDate,
                            rec.status
                          );
                          const isEditing = editingId === rec.id && editDraft !== null;

                          if (isEditing && editDraft) {
                            return (
                              <tr key={rec.id} className="bg-cyan-50/40">
                                <td className="p-3" colSpan={5}>
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                                    <input
                                      type="text"
                                      value={editDraft.customerName}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          customerName: e.target.value,
                                        })
                                      }
                                      aria-label="Edit customer name"
                                      placeholder="Customer Name"
                                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                                    />
                                    <input
                                      type="tel"
                                      value={editDraft.mobileNo}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          mobileNo: e.target.value,
                                        })
                                      }
                                      aria-label="Edit mobile number"
                                      placeholder="Mobile No"
                                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                                    />
                                    <input
                                      type="text"
                                      value={editDraft.applicationNo}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          applicationNo: e.target.value,
                                        })
                                      }
                                      aria-label="Edit application number"
                                      placeholder="Application No"
                                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={editDraft.registrationNo}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          registrationNo: e.target.value,
                                        })
                                      }
                                      aria-label="Edit registration number"
                                      placeholder="Registration No"
                                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                    />
                                    <select
                                      value={editDraft.boardType}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          boardType: e.target.value,
                                        })
                                      }
                                      aria-label="Edit board type"
                                      className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                    >
                                      {NALAVARIYAM_BOARDS.map((b) => (
                                        <option key={b} value={b}>
                                          {b}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={editDraft.serviceType}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          serviceType: e.target.value,
                                        })
                                      }
                                      aria-label="Edit service type"
                                      className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                    >
                                      {NALAVARIYAM_SERVICES.map((s) => (
                                        <option key={s} value={s}>
                                          {s}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="date"
                                      value={editDraft.renewalDate}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          renewalDate: e.target.value,
                                        })
                                      }
                                      aria-label="Edit renewal date"
                                      className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
                                    />
                                    <select
                                      value={editDraft.status}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          status: e.target.value as NalavariyamStatus,
                                        })
                                      }
                                      aria-label="Edit status"
                                      className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
                                    >
                                      {NALAVARIYAM_STATUSES.map((st) => (
                                        <option key={st} value={st}>
                                          {st}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="text"
                                      value={editDraft.notes}
                                      onChange={(e) =>
                                        setEditDraft({
                                          ...editDraft,
                                          notes: e.target.value,
                                        })
                                      }
                                      aria-label="Edit notes"
                                      placeholder="Notes / Village / Docs..."
                                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                                    />
                                  </div>
                                </td>
                                <td className="p-3 text-right align-top">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void saveRowEdit()}
                                      className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                                    >
                                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Save</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingId(null);
                                        setEditDraft(null);
                                      }}
                                      aria-label="Cancel edit"
                                      className="inline-flex items-center rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                                    >
                                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          }

                          return (
                            <tr key={rec.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-900">
                                  {rec.customerName}
                                </p>
                                <a
                                  href={`tel:+91${rec.mobileNo}`}
                                  className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums text-blue-700 hover:underline"
                                >
                                  <Phone className="h-3 w-3" aria-hidden="true" />
                                  <span>{rec.mobileNo}</span>
                                </a>
                                {rec.notes && (
                                  <p className="mt-0.5 text-[11px] text-slate-500">
                                    {rec.notes}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                <p className="font-medium text-slate-800">
                                  {rec.serviceType}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  {rec.boardType}
                                </p>
                              </td>
                              <td className="py-3 px-3 font-mono text-[11px]">
                                <p className="text-slate-900">
                                  <span className="font-sans text-slate-400">App: </span>
                                  <span className="font-semibold">
                                    {rec.applicationNo || '—'}
                                  </span>
                                </p>
                                <p className="mt-0.5 text-slate-700">
                                  <span className="font-sans text-slate-400">Reg: </span>
                                  <span className="font-semibold">
                                    {rec.registrationNo || '—'}
                                  </span>
                                </p>
                              </td>
                              <td className="py-3 px-3 tabular-nums">
                                <div
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    renewalInfo.isUrgent
                                      ? 'text-amber-700'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  {renewalInfo.isUrgent ? (
                                    <AlertTriangle
                                      className="h-3.5 w-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <CalendarClock
                                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>{renewalInfo.label}</span>
                                </div>
                                {rec.appliedDate && (
                                  <p className="mt-0.5 text-[10px] text-slate-500">
                                    Applied {formatIsoDateDisplay(rec.appliedDate)}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`font-semibold ${getStatusTextClass(rec.status)}`}
                                >
                                  {rec.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <a
                                    href={buildCustomerWhatsAppHref(rec)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Send WhatsApp update to ${rec.customerName}`}
                                    title="Send WhatsApp status update"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => startEditingRow(rec)}
                                    aria-label={`Edit record for ${rec.customerName}`}
                                    title="Edit application / renewal details"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-blue-700 hover:bg-blue-50"
                                  >
                                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteRow(rec.id)}
                                    aria-label={`Delete record for ${rec.customerName}`}
                                    title="Remove record"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
