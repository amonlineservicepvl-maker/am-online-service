import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  LogOut,
  Pencil,
  QrCode,
  ReceiptText,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type RefObject } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import { ALL_BILLABLE_SERVICES } from '../data/businessData';
import {
  createServiceEnquiryInFirestore,
  createServiceRequestInFirestore,
  deleteServiceRequestInFirestore,
  loadLocalMobileEnquiries,
  saveCustomerProfileInFirestore,
  saveLocalMobileEnquiry,
  subscribeToCustomerOwnBills,
  subscribeToCustomerServiceRequests,
  type ServiceEnquiryRecord,
  type ServiceRequestRecord,
} from '../utils/customerAccounts';
import type { SavedBillRecord } from '../utils/customerCredits';

interface CustomerPortalSectionProps {
  requestedService: string;
  portalSectionRef: RefObject<HTMLElement | null>;
}

const STUDIO_UPI_ID = 'paytm.s210yns@pty';
const STUDIO_UPI_NAME = 'Abimanyu M';

function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function formatNowShort(): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

export function CustomerPortalSection({
  requestedService,
  portalSectionRef,
}: CustomerPortalSectionProps) {
  const {
    user,
    isPhoneOtpCustomer,
    isMobileCustomer,
    mobileCustomer,
    customerProfile,
    profileLoading,
    signInWithMobileCustomer,
    signOutAccount,
  } = useShopAuth();

  // Registration / Profile Edit State
  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Service Request State
  const [selectedService, setSelectedService] = useState(
    ALL_BILLABLE_SERVICES[0].items[0]
  );
  const [requestNotes, setRequestNotes] = useState('');
  const [requestError, setRequestError] = useState<string | null>(null);
  const [requestSuccess, setRequestSuccess] = useState<string | null>(null);
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Live Customer Requests & Linked Bills
  const [myRequests, setMyRequests] = useState<ServiceRequestRecord[]>([]);
  const [mobileEnquiries, setMobileEnquiries] = useState<ServiceEnquiryRecord[]>([]);
  const [myBills, setMyBills] = useState<SavedBillRecord[]>([]);

  useEffect(() => {
    if (requestedService) {
      setSelectedService(requestedService);
    }
  }, [requestedService]);

  useEffect(() => {
    if (customerProfile) {
      setName(customerProfile.name);
      setPhone(customerProfile.phone);
      setVillage(customerProfile.village);
    } else if (user) {
      setName(user.displayName ?? '');
      if (user.phoneNumber) {
        setPhone(normalizeIndianPhone(user.phoneNumber));
      }
    } else if (mobileCustomer) {
      setName(mobileCustomer.name);
      setPhone(mobileCustomer.phone);
      setVillage(mobileCustomer.village);
      setMobileEnquiries(loadLocalMobileEnquiries(mobileCustomer.phone));
    }
  }, [customerProfile, user, mobileCustomer]);

  useEffect(() => {
    if (!user) return;
    const unsubReqs = subscribeToCustomerServiceRequests(user.uid, (reqs) => {
      setMyRequests(reqs);
    });
    const unsubBills = subscribeToCustomerOwnBills(user.uid, (bills) => {
      setMyBills(bills);
    });
    return () => {
      unsubReqs();
      unsubBills();
    };
  }, [user]);

  if (!user && !mobileCustomer) return null;

  const activeCustomer = user
    ? customerProfile
    : mobileCustomer
      ? {
          name: mobileCustomer.name,
          phone: mobileCustomer.phone,
          village: mobileCustomer.village,
          createdAt: mobileCustomer.createdAt,
        }
      : null;

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = normalizeIndianPhone(phone);

    if (cleanName.length < 2) {
      setProfileError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setProfileError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (isMobileCustomer && !user) {
      signInWithMobileCustomer({
        name: cleanName,
        phone: cleanPhone,
        village: village.trim(),
      });
      setEditingProfile(false);
      return;
    }

    if (!user) return;

    setSavingProfile(true);
    setProfileError(null);
    try {
      await saveCustomerProfileInFirestore(
        {
          uid: user.uid,
          email: user.email ?? '',
          name: cleanName,
          phone: cleanPhone,
          village: village.trim(),
          role: 'customer',
          createdAt: customerProfile?.createdAt || formatNowShort(),
        },
        Boolean(customerProfile)
      );
      setEditingProfile(false);
    } catch {
      setProfileError('Could not save your customer profile. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitRequest = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeCustomer) return;

    setSubmittingRequest(true);
    setRequestError(null);
    setRequestSuccess(null);

    try {
      if (user) {
        await createServiceRequestInFirestore({
          id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          customerUid: user.uid,
          customerName: activeCustomer.name,
          customerPhone: activeCustomer.phone,
          serviceName: selectedService,
          notes: requestNotes.trim(),
          createdAt: formatNowShort(),
        });
      } else {
        const enquiryRecord: Omit<ServiceEnquiryRecord, 'status' | 'createdAtMillis'> = {
          id: `enq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          customerName: activeCustomer.name,
          customerPhone: activeCustomer.phone,
          village: activeCustomer.village,
          serviceCategory: 'Customer Portal',
          serviceName: selectedService,
          notes: requestNotes.trim(),
          source: 'Mobile Customer Portal',
          loginType: 'mobile',
          customerUid: '',
          createdAt: formatNowShort(),
        };
        await createServiceEnquiryInFirestore(enquiryRecord);
        const updatedLocal = saveLocalMobileEnquiry(activeCustomer.phone, {
          ...enquiryRecord,
          status: 'Pending',
          createdAtMillis: Date.now(),
        });
        setMobileEnquiries(updatedLocal);
      }

      setRequestNotes('');
      setRequestSuccess(`Service request for "${selectedService}" sent to shop counter.`);
    } catch {
      setRequestError('Unable to submit service request right now.');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const buildCustomerUpiHref = (bill: SavedBillRecord) => {
    const params = new URLSearchParams({
      pa: STUDIO_UPI_ID,
      pn: STUDIO_UPI_NAME,
      cu: 'INR',
      tn: `Bill ${bill.billNo}`,
    });
    if (bill.netPayable > 0) {
      params.set('am', bill.netPayable.toFixed(2));
    }
    return `upi://pay?${params.toString()}`;
  };

  return (
    <section
      id="customer-portal"
      ref={portalSectionRef}
      className="border-b border-slate-200 bg-gradient-to-b from-blue-50/50 to-slate-50 py-14 sm:py-18 print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-wide text-blue-700">
              <span>Customer Portal</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span className="text-slate-600">
                {user
                  ? user.email ||
                    (user.phoneNumber
                      ? `OTP Verified (${user.phoneNumber})`
                      : 'Customer Account')
                  : `Mobile Login (${mobileCustomer?.phone ?? ''})`}
              </span>
            </p>
            <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {activeCustomer
                ? `Welcome, ${activeCustomer.name}`
                : 'Complete Your New Customer Account'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void signOutAccount()}
            className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:self-auto"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        {user && profileLoading ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Loading your customer profile...
          </div>
        ) : !activeCustomer || editingProfile ? (
          <form
            onSubmit={handleSaveProfile}
            noValidate
            className="mt-6 max-w-2xl rounded-2xl border border-blue-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-blue-700" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-slate-900">
                {activeCustomer
                  ? 'Update Customer Profile'
                  : 'New Customer Registration'}
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Save your name and mobile number so AM Designs can process your online
              service requests and contact you immediately.
            </p>

            {profileError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{profileError}</span>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="cust-reg-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="cust-reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Karthik S"
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="cust-reg-phone"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Mobile Number (10 digits) <span className="text-red-600">*</span>
                </label>
                <input
                  id="cust-reg-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g., 9876543210"
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="cust-reg-village"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Village / City (Optional)
                </label>
                <input
                  id="cust-reg-village"
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="e.g., Punalvasal, Thanjavur"
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {savingProfile
                    ? 'Saving Account...'
                    : activeCustomer
                      ? 'Save Profile'
                      : 'Create Customer Account'}
                </span>
              </button>

              {activeCustomer && (
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Customer Card + Request a Service */}
            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isPhoneOtpCustomer
                          ? 'OTP Verified Customer'
                          : isMobileCustomer
                            ? 'Mobile Customer (No Email)'
                            : 'Registered Customer'}
                      </span>
                    </span>
                    <h3 className="font-display mt-1 text-lg font-bold text-slate-900">
                      {activeCustomer.name}
                    </h3>
                    <p className="mt-0.5 text-sm tabular-nums text-slate-600">
                      Mobile: {activeCustomer.phone}
                    </p>
                    {activeCustomer.village && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Location: {activeCustomer.village}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(true)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>
              </div>

              {/* Request Service Form */}
              <form
                onSubmit={handleSubmitRequest}
                noValidate
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h3 className="font-display text-base font-bold text-slate-900">
                  Request an Online or Print Service
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Send your service request straight to our Punalvasal counter.
                </p>

                {requestError && (
                  <div
                    role="alert"
                    className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{requestError}</span>
                  </div>
                )}

                {requestSuccess && (
                  <div
                    role="status"
                    className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{requestSuccess}</span>
                  </div>
                )}

                <div className="mt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor="cust-req-service"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Select Service
                    </label>
                    <select
                      id="cust-req-service"
                      value={selectedService}
                      onChange={(e) => setSelectedService(e.target.value)}
                      className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    >
                      {ALL_BILLABLE_SERVICES.map((group) => (
                        <optgroup key={group.group} label={group.group}>
                          {group.items.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="cust-req-notes"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Details / Consumer No. / Copy Count (Optional)
                    </label>
                    <textarea
                      id="cust-req-notes"
                      rows={3}
                      value={requestNotes}
                      onChange={(e) => setRequestNotes(e.target.value)}
                      placeholder="e.g., Need income certificate renewal or 2 colour copies"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingRequest}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {submittingRequest ? 'Sending...' : 'Submit Service Request'}
                    </span>
                  </button>
                </div>
              </form>
            </div>

            {/* Right: My Service Requests + My Linked Bills */}
            <div className="space-y-6 lg:col-span-7">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    <h3 className="font-display text-base font-bold text-slate-900">
                      My Service Requests
                    </h3>
                  </div>
                  <span className="text-xs tabular-nums text-slate-500">
                    {isMobileCustomer ? mobileEnquiries.length : myRequests.length} total
                  </span>
                </div>

                {isMobileCustomer ? (
                  mobileEnquiries.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      No service requests submitted yet. Use the form beside or any
                      service counter card to send your request straight to our shop
                      owner.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {mobileEnquiries.map((enq) => (
                        <div
                          key={enq.id}
                          className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">
                              {enq.serviceName}
                            </p>
                            {enq.notes && (
                              <p className="mt-0.5 text-xs text-slate-600">{enq.notes}</p>
                            )}
                            <p className="mt-1 text-[11px] text-slate-500">
                              Sent to AM Designs Shop · {enq.createdAt}
                            </p>
                          </div>

                          <span className="shrink-0 self-start rounded-md bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-800 sm:self-center">
                            Sent to Shop
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                ) : myRequests.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    No service requests submitted yet. Use the form beside to send your
                    first request to our counter.
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {myRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {req.serviceName}
                          </p>
                          {req.notes && (
                            <p className="mt-0.5 text-xs text-slate-600">{req.notes}</p>
                          )}
                          <p className="mt-1 text-[11px] text-slate-500">
                            Requested {req.createdAt}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                              req.status === 'Completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : req.status === 'Ready'
                                  ? 'bg-blue-100 text-blue-800'
                                  : req.status === 'In Progress'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-slate-200 text-slate-800'
                            }`}
                          >
                            {req.status}
                          </span>
                          {req.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => void deleteServiceRequestInFirestore(req.id)}
                              aria-label={`Cancel request for ${req.serviceName}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <ReceiptText className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    <h3 className="font-display text-base font-bold text-slate-900">
                      My Shop Bills &amp; UPI Pay
                    </h3>
                  </div>
                  <span className="text-xs tabular-nums text-slate-500">
                    {isMobileCustomer ? 'SMS / WhatsApp Bills' : `${myBills.length} bills`}
                  </span>
                </div>

                {isMobileCustomer ? (
                  <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs leading-relaxed text-slate-600">
                    When AM Designs creates a bill for{' '}
                    <strong className="tabular-nums text-slate-900">
                      {activeCustomer.phone}
                    </strong>
                    , your printed receipt &amp; UPI payment link will be sent directly
                    via SMS or WhatsApp. To view synced digital bill history anytime, sign
                    in with a Google email account.
                  </p>
                ) : myBills.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    Any bills linked to your registered account at our counter will appear
                    here automatically.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {myBills.map((bill) => (
                      <div
                        key={bill.billNo}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-mono text-xs font-bold tabular-nums text-slate-900">
                              {bill.billNo}
                            </p>
                            <p className="text-[11px] text-slate-500">{bill.date}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-display text-base font-bold tabular-nums text-slate-900">
                              {bill.netPayable > 0
                                ? `₹${bill.netPayable.toFixed(2)}`
                                : 'As Quoted'}
                            </p>
                            <span
                              className={`text-[11px] font-bold ${
                                bill.paymentStatus === 'Paid'
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {bill.paymentStatus}
                            </span>
                          </div>
                        </div>

                        <p className="mt-2 text-xs text-slate-700">
                          {bill.items.map((i) => `${i.name} (x${i.qty})`).join(', ')}
                        </p>

                        {bill.paymentStatus !== 'Paid' && bill.netPayable > 0 && (
                          <a
                            href={buildCustomerUpiHref(bill)}
                            className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                          >
                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pay ₹{bill.netPayable.toFixed(2)} via UPI</span>
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
