import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  MessageCircle,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  Save,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import {
  ALL_BILLABLE_SERVICES,
  BUSINESS_INFO,
  findOfficialPortalByServiceName,
  getWhatsAppUrl,
} from '../data/businessData';
import {
  deleteServiceEnquiryInFirestore,
  deleteServiceRequestInFirestore,
  subscribeToAllCustomerProfiles,
  subscribeToAllServiceEnquiries,
  subscribeToAllServiceRequests,
  updateServiceEnquiryStatusInFirestore,
  updateServiceRequestStatusInFirestore,
  type CustomerProfile,
  type ServiceEnquiryRecord,
  type ServiceRequestRecord,
  type ServiceRequestStatus,
} from '../utils/customerAccounts';
import {
  clearLegacyLocalCreditsAndBills,
  deleteCustomerCreditInFirestore,
  deleteSavedBillInFirestore,
  loadLegacyLocalCreditsAndBills,
  sanitizeBillDocId,
  subscribeToCustomerCredits,
  subscribeToSavedBills,
  upsertCustomerCreditInFirestore,
  upsertSavedBillInFirestore,
  type BillLineItem,
  type CustomerCreditRecord,
  type SavedBillRecord,
} from '../utils/customerCredits';
import {
  deleteShopBillOnServer,
  deleteShopCreditOnServer,
  fetchShopWorkspace,
  saveShopBillOnServer,
  saveShopCreditOnServer,
} from '../utils/shopWorkspaceApi';
import {
  BILL_PAPER_SIZES,
  buildPrintableBillHtmlDocument,
  downloadBillPdf,
  getPaperSizeSpec,
  injectDynamicPrintPageStyle,
  removeDynamicPrintPageStyle,
  type BillPaperSizeId,
  type BillPrintOrientation,
  type BillPrintPayload,
} from '../utils/billPdfGenerator';
import { BillPrintSizeModal } from './BillPrintSizeModal';

export type { BillLineItem };

const PAYMENT_MODES = [
  'UPI (GPay / PhonePe / Paytm)',
  'Cash at Counter',
  'Bank Transfer (NEFT / IMPS)',
  'Credit / Pay Later',
] as const;

const PAYMENT_STATUSES = ['Paid', 'To Be Paid'] as const;

const STUDIO_UPI_ID = 'paytm.s210yns@pty';
const STUDIO_UPI_NAME = 'Abimanyu M';
const STUDIO_STATIC_QR_IMAGE = '/assets/aistudio/upi_qr_only.png';
const STUDIO_STAMP_IMAGE =
  '/assets/aistudio/WhatsApp_Image_2026-12-02_at_6.26.48_PM_9801871e.jpeg';

function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function generateNewBillNumber(): string {
  return `AM-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
}

function getFormattedNow(): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

interface OnlineBillingPaymentsSectionProps {
  billItems: BillLineItem[];
  setBillItems: Dispatch<SetStateAction<BillLineItem[]>>;
  billSectionRef: RefObject<HTMLElement | null>;
}

export function OnlineBillingPaymentsSection({
  billItems,
  setBillItems,
  billSectionRef,
}: OnlineBillingPaymentsSectionProps) {
  const {
    isAdmin,
    isStaff,
    isFirebaseShopOwner,
    shopBearerToken,
    shopAdminUsername,
    openLoginModal,
  } = useShopAuth();
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [copiedSms, setCopiedSms] = useState(false);

  const [customersMap, setCustomersMap] = useState<Record<string, CustomerCreditRecord>>({});
  const [recentBills, setRecentBills] = useState<SavedBillRecord[]>([]);
  const [registeredCustomers, setRegisteredCustomers] = useState<CustomerProfile[]>([]);
  const [customerRequests, setCustomerRequests] = useState<ServiceRequestRecord[]>([]);
  const [serviceEnquiries, setServiceEnquiries] = useState<ServiceEnquiryRecord[]>([]);
  const [isSavingBill, setIsSavingBill] = useState(false);

  const smsAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const migratedLegacyRef = useRef(false);

  useEffect(() => {
    if (isFirebaseShopOwner) {
      const unsubCredits = subscribeToCustomerCredits((map) => {
        setCustomersMap(map);
      });
      const unsubBills = subscribeToSavedBills((bills) => {
        setRecentBills(bills);
      });
      const unsubProfiles = subscribeToAllCustomerProfiles((profiles) => {
        setRegisteredCustomers(profiles);
      });
      const unsubRequests = subscribeToAllServiceRequests((reqs) => {
        setCustomerRequests(reqs);
      });
      const unsubEnquiries = subscribeToAllServiceEnquiries((enquiries) => {
        setServiceEnquiries(enquiries);
      });

      if (!migratedLegacyRef.current) {
        migratedLegacyRef.current = true;
        const legacy = loadLegacyLocalCreditsAndBills();
        const legacyCredits = Object.values(legacy.credits);
        if (legacyCredits.length > 0 || legacy.bills.length > 0) {
          Promise.all([
            ...legacyCredits.map((c) => upsertCustomerCreditInFirestore(c, false)),
            ...legacy.bills.map((b) => upsertSavedBillInFirestore(b, false)),
          ])
            .then(() => clearLegacyLocalCreditsAndBills())
            .catch(() => {
              // Retain local backup if initial migration fails
            });
        }
      }

      return () => {
        unsubCredits();
        unsubBills();
        unsubProfiles();
        unsubRequests();
        unsubEnquiries();
      };
    }

    if (shopBearerToken) {
      let active = true;
      fetchShopWorkspace(shopBearerToken)
        .then((ws) => {
          if (!active) return;
          setCustomersMap(ws.credits);
          setRecentBills(ws.bills);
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

  const [editingBillNo, setEditingBillNo] = useState<string | null>(null);
  const [billNumber, setBillNumber] = useState<string>(() => generateNewBillNumber());
  const [billDateTime, setBillDateTime] = useState<string>(() => getFormattedNow());

  const [paperSize, setPaperSize] = useState<BillPaperSizeId>('a4');
  const [printOrientation, setPrintOrientation] =
    useState<BillPrintOrientation>('portrait');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [downloadingDirectPdf, setDownloadingDirectPdf] = useState(false);
  const [customerUid, setCustomerUid] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMode, setPaymentMode] = useState<string>(PAYMENT_MODES[0]);
  const [paymentStatus, setPaymentStatus] = useState<string>(PAYMENT_STATUSES[0]);
  const [discountAmount, setDiscountAmount] = useState('');
  const [redeemCreditsInput, setRedeemCreditsInput] = useState('');
  const [autoTriggerSms, setAutoTriggerSms] = useState(true);
  const [billNotes, setBillNotes] = useState('');

  const [selectedServiceToAdd, setSelectedServiceToAdd] = useState(
    ALL_BILLABLE_SERVICES[0].items[0]
  );
  const [customServiceName, setCustomServiceName] = useState('');
  const [billError, setBillError] = useState<string | null>(null);
  const [printBlockedNotice, setPrintBlockedNotice] = useState(false);
  const [dynamicQrDataUrl, setDynamicQrDataUrl] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<{
    billNo: string;
    wasUpdated: boolean;
    phone: string;
    name: string;
    netPayable: number;
    updatedPoints: number | null;
    smsBody: string | null;
  } | null>(null);

  const normalizedCustomerPhone = normalizePhone(customerPhone);
  const matchedCustomer =
    normalizedCustomerPhone.length === 10
      ? customersMap[normalizedCustomerPhone] ?? null
      : null;

  useEffect(() => {
    if (matchedCustomer && !customerName.trim()) {
      setCustomerName(matchedCustomer.name);
    }
  }, [matchedCustomer, customerName]);

  const handleAddService = (serviceName: string) => {
    const trimmed = serviceName.trim();
    if (!trimmed) return;
    setBillError(null);
    setBillItems((prev) => {
      const existing = prev.find(
        (row) => row.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        return prev.map((row) =>
          row.id === existing.id ? { ...row, qty: row.qty + 1 } : row
        );
      }
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: trimmed,
          qty: 1,
          rate: '',
        },
      ];
    });
  };

  const handleUpdateItemName = (id: string, nameValue: string) => {
    setBillItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, name: nameValue } : row))
    );
  };

  const handleUpdateQty = (id: string, qtyValue: string) => {
    const parsed = Math.max(1, Number.parseInt(qtyValue || '1', 10) || 1);
    setBillItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, qty: parsed } : row))
    );
  };

  const handleUpdateRate = (id: string, rateValue: string) => {
    if (rateValue !== '' && !/^\d*(\.\d{0,2})?$/.test(rateValue)) return;
    setBillItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, rate: rateValue } : row))
    );
  };

  const handleRemoveItem = (id: string) => {
    setBillItems((prev) => prev.filter((row) => row.id !== id));
  };

  const billingMath = useMemo(() => {
    let subtotal = 0;
    let hasPricedItem = false;
    for (const row of billItems) {
      const numericRate = Number.parseFloat(row.rate);
      if (!Number.isNaN(numericRate) && numericRate > 0) {
        subtotal += row.qty * numericRate;
        hasPricedItem = true;
      }
    }

    const parsedDiscount = Math.max(0, Number.parseFloat(discountAmount) || 0);
    const availableCredits = matchedCustomer?.pointsBalance ?? 0;
    const requestedRedeem = Math.max(
      0,
      Number.parseInt(redeemCreditsInput || '0', 10) || 0
    );
    const creditsRedeemed = Math.min(requestedRedeem, availableCredits, subtotal);

    const totalDiscountOnBill = parsedDiscount + creditsRedeemed;
    const netPayable = Math.max(0, subtotal - totalDiscountOnBill);
    const creditsEarned = Math.floor(netPayable / 100);
    const projectedCreditsBalance = availableCredits - creditsRedeemed + creditsEarned;

    return {
      subtotal,
      hasPricedItem,
      discount: parsedDiscount,
      totalDiscountOnBill,
      availableCredits,
      creditsRedeemed,
      netPayable,
      creditsEarned,
      projectedCreditsBalance,
    };
  }, [billItems, discountAmount, matchedCustomer, redeemCreditsInput]);

  // Official NPCI UPI payment URI encoded directly into QR & tappable mobile Pay button
  const upiPayHref = useMemo(() => {
    const params = new URLSearchParams({
      pa: STUDIO_UPI_ID,
      pn: STUDIO_UPI_NAME,
      cu: 'INR',
      tn: `Bill ${billNumber.trim() || 'AM'}`,
    });
    if (billingMath.netPayable > 0) {
      params.set('am', billingMath.netPayable.toFixed(2));
    }
    return `upi://pay?${params.toString()}`;
  }, [billNumber, billingMath.netPayable]);

  // Generate exact amount-embedded UPI QR code dynamically when netPayable > 0
  useEffect(() => {
    let cancelled = false;
    if (!paymentMode.includes('UPI') || billingMath.netPayable <= 0) {
      setDynamicQrDataUrl(null);
      return;
    }

    QRCode.toDataURL(upiPayHref, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setDynamicQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDynamicQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [paymentMode, billingMath.netPayable, upiPayHref]);

  const activeBillQrSrc = dynamicQrDataUrl ?? STUDIO_STATIC_QR_IMAGE;

  const buildSmsMessageText = () => {
    const nameLabel = customerName.trim() || 'Customer';
    const servicePreview =
      billItems.length === 1
        ? billItems[0].name
        : `${billItems[0]?.name ?? 'Services'} + ${Math.max(0, billItems.length - 1)} more`;
    const totalLabel = billingMath.hasPricedItem
      ? `Rs.${billingMath.netPayable.toFixed(2)}`
      : 'As Quoted';

    return `AM Designs & Online Service Centre (Punalvasal, Thanjavur): Hi ${nameLabel}, Bill ${billNumber} for ${servicePreview}. Net Total: ${totalLabel} (${paymentMode} - ${paymentStatus}). Thank you! Ph: 6374342173.`;
  };

  const smsHref = useMemo(() => {
    if (!/^[6-9]\d{9}$/.test(normalizedCustomerPhone)) return undefined;
    return `sms:+91${normalizedCustomerPhone}?body=${encodeURIComponent(
      buildSmsMessageText()
    )}`;
  }, [
    normalizedCustomerPhone,
    billItems,
    billingMath,
    billNumber,
    customerName,
    paymentMode,
    paymentStatus,
  ]);

  const handleCopyNumber = async (rawNumber: string) => {
    try {
      await navigator.clipboard.writeText(rawNumber);
      setCopiedPhone(rawNumber);
      setTimeout(() => {
        setCopiedPhone((current) => (current === rawNumber ? null : current));
      }, 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopySms = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSms(true);
      setTimeout(() => setCopiedSms(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const validateBeforeSave = (requirePhone: boolean): boolean => {
    if (!billNumber.trim()) {
      setBillError('Please enter a valid Bill Number.');
      return false;
    }
    if (billItems.length === 0) {
      setBillError(
        'Please add at least one service to the bill before saving or printing.'
      );
      return false;
    }
    if (billItems.some((item) => !item.name.trim())) {
      setBillError('Every bill line item must have a service description.');
      return false;
    }
    if (customerPhone.trim() && !/^[6-9]\d{9}$/.test(normalizedCustomerPhone)) {
      setBillError('Please enter a valid 10-digit Indian mobile number.');
      return false;
    }
    if (requirePhone && !/^[6-9]\d{9}$/.test(normalizedCustomerPhone)) {
      setBillError('Enter the customer 10-digit mobile number to send an SMS receipt.');
      return false;
    }
    setBillError(null);
    return true;
  };

  const persistBill = async (triggerSmsAfterSave: boolean) => {
    if (!validateBeforeSave(triggerSmsAfterSave)) return;

    const cleanBillNo = sanitizeBillDocId(billNumber);
    const finalName = customerName.trim() || 'Walk-in Customer';
    const hasValidPhone = /^[6-9]\d{9}$/.test(normalizedCustomerPhone);

    const existingBill = recentBills.find(
      (b) => b.billNo === (editingBillNo ?? cleanBillNo) || b.billNo === cleanBillNo
    );
    const wasUpdated = Boolean(existingBill);

    setIsSavingBill(true);
    setBillError(null);

    try {
      let updatedPoints: number | null = null;
      if (hasValidPhone) {
        const nextMap = { ...customersMap };

        if (
          existingBill &&
          existingBill.customerPhone &&
          nextMap[existingBill.customerPhone]
        ) {
          const prevCust = nextMap[existingBill.customerPhone];
          const prevDueDelta =
            existingBill.paymentStatus === 'To Be Paid' ||
            existingBill.paymentMode === 'Credit / Pay Later'
              ? existingBill.netPayable
              : 0;
          const revertedRecord: CustomerCreditRecord = {
            ...prevCust,
            pointsBalance: Math.max(
              0,
              prevCust.pointsBalance -
                existingBill.pointsEarned +
                existingBill.pointsRedeemed
            ),
            storeCreditBalance: prevCust.storeCreditBalance + prevDueDelta,
            totalBillsCount: Math.max(0, prevCust.totalBillsCount - 1),
            totalSpent: Math.max(0, prevCust.totalSpent - existingBill.netPayable),
          };
          nextMap[existingBill.customerPhone] = revertedRecord;
          if (existingBill.customerPhone !== normalizedCustomerPhone) {
            if (isFirebaseShopOwner) {
              await upsertCustomerCreditInFirestore(revertedRecord, true);
            } else if (shopBearerToken) {
              await saveShopCreditOnServer(shopBearerToken, revertedRecord);
            }
          }
        }

        const targetExisting = nextMap[normalizedCustomerPhone];
        const customerAlreadyExists = Boolean(customersMap[normalizedCustomerPhone]);
        const newPointsBalance = Math.max(
          0,
          (targetExisting?.pointsBalance ?? 0) -
            billingMath.creditsRedeemed +
            billingMath.creditsEarned
        );
        const dueAdjustment =
          paymentStatus === 'To Be Paid' || paymentMode === 'Credit / Pay Later'
            ? -billingMath.netPayable
            : 0;

        const updatedCustomerRecord: CustomerCreditRecord = {
          phone: normalizedCustomerPhone,
          name: finalName,
          pointsBalance: newPointsBalance,
          storeCreditBalance: (targetExisting?.storeCreditBalance ?? 0) + dueAdjustment,
          totalBillsCount: (targetExisting?.totalBillsCount ?? 0) + 1,
          totalSpent: (targetExisting?.totalSpent ?? 0) + billingMath.netPayable,
          lastBillNo: cleanBillNo,
          lastUpdated: billDateTime,
        };

        if (isFirebaseShopOwner) {
          await upsertCustomerCreditInFirestore(
            updatedCustomerRecord,
            customerAlreadyExists
          );
        } else if (shopBearerToken) {
          await saveShopCreditOnServer(shopBearerToken, updatedCustomerRecord);
          nextMap[normalizedCustomerPhone] = updatedCustomerRecord;
          setCustomersMap(nextMap);
        }
        updatedPoints = newPointsBalance;
      }

      const billPayload: SavedBillRecord = {
        billNo: cleanBillNo,
        date: billDateTime.trim() || getFormattedNow(),
        customerUid: customerUid.trim(),
        customerPhone: hasValidPhone ? normalizedCustomerPhone : '',
        customerName: finalName,
        paymentMode,
        paymentStatus,
        discountAmount,
        redeemCreditsInput,
        notes: billNotes.trim(),
        items: billItems.map((row) => ({ ...row, name: row.name.trim() })),
        itemCount: billItems.length,
        netPayable: billingMath.netPayable,
        pointsEarned: hasValidPhone ? billingMath.creditsEarned : 0,
        pointsRedeemed: hasValidPhone ? billingMath.creditsRedeemed : 0,
      };

      const billExistsInDb = recentBills.some((b) => b.billNo === cleanBillNo);
      if (isFirebaseShopOwner) {
        await upsertSavedBillInFirestore(billPayload, billExistsInDb);
      } else if (shopBearerToken) {
        const billWithTs: SavedBillRecord = {
          ...billPayload,
          createdAtMillis: Date.now(),
        };
        await saveShopBillOnServer(shopBearerToken, billWithTs);
        setRecentBills((prev) => [
          billWithTs,
          ...prev.filter((row) => row.billNo !== cleanBillNo),
        ]);
      }
      setBillNumber(cleanBillNo);
      setEditingBillNo(cleanBillNo);

      const smsBody = hasValidPhone ? buildSmsMessageText() : null;
      setSavedFeedback({
        billNo: cleanBillNo,
        wasUpdated,
        phone: normalizedCustomerPhone,
        name: finalName,
        netPayable: billingMath.netPayable,
        updatedPoints,
        smsBody,
      });

      if (triggerSmsAfterSave && autoTriggerSms && hasValidPhone) {
        setTimeout(() => {
          smsAnchorRef.current?.click();
        }, 80);
      }
    } catch {
      setBillError(
        'Could not save bill to cloud counter. Please check your shop owner sign-in and try again.'
      );
    } finally {
      setIsSavingBill(false);
    }
  };

  const handleLoadBillForEdit = (saved: SavedBillRecord) => {
    setEditingBillNo(saved.billNo);
    setBillNumber(saved.billNo);
    setBillDateTime(saved.date);
    setCustomerUid(saved.customerUid ?? '');
    setCustomerName(saved.customerName === 'Walk-in Customer' ? '' : saved.customerName);
    setCustomerPhone(saved.customerPhone);
    setPaymentMode(saved.paymentMode);
    setPaymentStatus(saved.paymentStatus);
    setDiscountAmount(saved.discountAmount);
    setRedeemCreditsInput(saved.redeemCreditsInput);
    setBillNotes(saved.notes);
    setBillItems(
      saved.items.length > 0
        ? saved.items.map((item) => ({ ...item }))
        : [
            {
              id: `${Date.now()}`,
              name: 'Service Particulars',
              qty: 1,
              rate: saved.netPayable > 0 ? String(saved.netPayable) : '',
            },
          ]
    );
    setBillError(null);
    setSavedFeedback(null);

    if (billSectionRef.current) {
      billSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleReprintSavedBill = (saved: SavedBillRecord) => {
    handleLoadBillForEdit(saved);
    setPrintBlockedNotice(false);
    setPrintModalOpen(true);
  };

  const handleDeleteBill = async (billNoToRemove: string) => {
    if (!isAdmin) {
      setBillError('Only Admin can delete saved bills.');
      return;
    }
    try {
      if (isFirebaseShopOwner) {
        await deleteSavedBillInFirestore(billNoToRemove);
      } else if (shopBearerToken) {
        await deleteShopBillOnServer(shopBearerToken, billNoToRemove);
        setRecentBills((prev) => prev.filter((row) => row.billNo !== billNoToRemove));
      }
      if (editingBillNo === billNoToRemove) {
        handleStartNewBill();
      }
    } catch {
      setBillError('Unable to delete saved bill right now.');
    }
  };

  const handleDeleteCustomerCredit = async (phoneToRemove: string) => {
    if (!isAdmin) {
      setBillError('Only Admin can delete customer credit records.');
      return;
    }
    try {
      if (isFirebaseShopOwner) {
        await deleteCustomerCreditInFirestore(phoneToRemove);
      } else if (shopBearerToken) {
        await deleteShopCreditOnServer(shopBearerToken, phoneToRemove);
        setCustomersMap((prev) => {
          const next = { ...prev };
          delete next[phoneToRemove];
          return next;
        });
      }
      if (normalizedCustomerPhone === phoneToRemove) {
        setRedeemCreditsInput('');
      }
    } catch {
      setBillError('Unable to delete customer credit record right now.');
    }
  };

  const handleStartNewBill = () => {
    setEditingBillNo(null);
    setBillNumber(generateNewBillNumber());
    setBillDateTime(getFormattedNow());
    setCustomerUid('');
    setCustomerName('');
    setCustomerPhone('');
    setDiscountAmount('');
    setRedeemCreditsInput('');
    setBillNotes('');
    setSavedFeedback(null);
    setBillError(null);
    setBillItems([
      {
        id: `${Date.now()}`,
        name: 'TNEB Electricity Bill Payment',
        qty: 1,
        rate: '',
      },
    ]);
  };

  const handleLoadIncomingItemToBill = (item: {
    customerUid: string;
    customerName: string;
    customerPhone: string;
    serviceName: string;
    notes: string;
  }) => {
    setEditingBillNo(null);
    setBillNumber(generateNewBillNumber());
    setBillDateTime(getFormattedNow());
    setCustomerUid(item.customerUid);
    setCustomerName(item.customerName);
    setCustomerPhone(item.customerPhone);
    setBillNotes(item.notes);
    setBillItems([
      {
        id: `${Date.now()}`,
        name: item.serviceName,
        qty: 1,
        rate: '',
      },
    ]);
    setBillError(null);
    setSavedFeedback(null);
    if (billSectionRef.current) {
      billSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activePaperSpec = useMemo(() => getPaperSizeSpec(paperSize), [paperSize]);
  const isThermalLayout = activePaperSpec.category === 'thermal';

  const billPrintPayload: BillPrintPayload = useMemo(
    () => ({
      billNumber: billNumber.trim() || 'AM-BILL',
      billDateTime: billDateTime.trim() || getFormattedNow(),
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: normalizedCustomerPhone,
      paymentMode,
      paymentStatus,
      items: billItems.map((row) => ({
        name: row.name.trim() || 'Service',
        qty: row.qty,
        rate: row.rate,
      })),
      subtotal: billingMath.subtotal,
      hasPricedItem: billingMath.hasPricedItem,
      totalDiscountOnBill: billingMath.totalDiscountOnBill,
      netPayable: billingMath.netPayable,
      creditsEarned: billingMath.creditsEarned,
      notes: billNotes.trim(),
      upiId: STUDIO_UPI_ID,
      qrImageSrc: activeBillQrSrc,
      stampImageSrc: STUDIO_STAMP_IMAGE,
      showQr: paymentMode.includes('UPI'),
    }),
    [
      activeBillQrSrc,
      billDateTime,
      billItems,
      billNotes,
      billNumber,
      billingMath,
      customerName,
      normalizedCustomerPhone,
      paymentMode,
      paymentStatus,
    ]
  );

  useEffect(() => {
    return () => {
      removeDynamicPrintPageStyle();
    };
  }, []);

  const handleDownloadPrintableBill = () => {
    if (!validateBeforeSave(false)) return;
    const html = buildPrintableBillHtmlDocument(
      billPrintPayload,
      paperSize,
      printOrientation
    );
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Invoice-${sanitizeBillDocId(billNumber || 'AM')}-${activePaperSpec.shortLabel}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadDirectPdf = async () => {
    if (!validateBeforeSave(false)) return;
    setDownloadingDirectPdf(true);
    try {
      await downloadBillPdf(billPrintPayload, paperSize, printOrientation);
    } catch {
      setBillError(
        'Could not build PDF right now. Try opening Print Bill to export or download HTML.'
      );
    } finally {
      setDownloadingDirectPdf(false);
    }
  };

  const handleOpenPrintModal = () => {
    if (!validateBeforeSave(false)) return;
    setPrintBlockedNotice(false);
    setPrintModalOpen(true);
  };

  const handlePrintBill = () => {
    if (!validateBeforeSave(false)) return;
    setPrintBlockedNotice(false);
    injectDynamicPrintPageStyle(paperSize, printOrientation);

    let dialogTriggered = false;
    const onBeforePrint = () => {
      dialogTriggered = true;
    };
    const onAfterPrint = () => {
      window.setTimeout(() => removeDynamicPrintPageStyle(), 500);
    };
    window.addEventListener('beforeprint', onBeforePrint, { once: true });
    window.addEventListener('afterprint', onAfterPrint, { once: true });

    try {
      window.print();
    } catch {
      dialogTriggered = false;
    }

    window.setTimeout(() => {
      window.removeEventListener('beforeprint', onBeforePrint);
      if (!dialogTriggered) {
        setPrintBlockedNotice(true);
      }
    }, 600);
  };

  const whatsAppBillHref = useMemo(() => {
    const cleanPhone = normalizedCustomerPhone || 'Not provided';
    const itemLines = billItems.map((row, idx) => {
      const rateNum = Number.parseFloat(row.rate);
      const lineTotal =
        !Number.isNaN(rateNum) && rateNum > 0
          ? `Rs. ${(row.qty * rateNum).toFixed(2)}`
          : 'As Quoted';
      return `${idx + 1}. ${row.name} (Qty: ${row.qty}) - ${lineTotal}`;
    });
    const totalLine = billingMath.hasPricedItem
      ? `Net Payable: Rs. ${billingMath.netPayable.toFixed(2)}`
      : 'Total: Quote Requested';

    const message = [
      `INVOICE: ${billNumber} (${billDateTime})`,
      `AM Designs & Online Service Centre`,
      `Customer: ${customerName.trim() || 'Walk-in Customer'}`,
      `Mobile: ${cleanPhone}`,
      `Payment: ${paymentMode} (${paymentStatus})`,
      '',
      'Services:',
      ...itemLines,
      '',
      totalLine,
      billNotes.trim() ? `Ref: ${billNotes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return getWhatsAppUrl(message);
  }, [
    billDateTime,
    billItems,
    billNotes,
    billNumber,
    billingMath,
    customerName,
    normalizedCustomerPhone,
    paymentMode,
    paymentStatus,
  ]);

  const savedCustomersList = useMemo(
    () =>
      (Object.values(customersMap) as CustomerCreditRecord[]).sort((a, b) =>
        b.lastBillNo.localeCompare(a.lastBillNo)
      ),
    [customersMap]
  );

  const combinedShopEnquiries = useMemo(() => {
    type UnifiedShopItem = {
      kind: 'enquiry' | 'request';
      id: string;
      customerUid: string;
      customerName: string;
      customerPhone: string;
      village: string;
      serviceCategory: string;
      serviceName: string;
      notes: string;
      sourceLabel: string;
      loginBadge: string;
      status: ServiceRequestStatus;
      createdAt: string;
      createdAtMillis: number;
    };

    const enquiryItems: UnifiedShopItem[] = serviceEnquiries.map((e) => ({
      kind: 'enquiry',
      id: e.id,
      customerUid: e.customerUid,
      customerName: e.customerName,
      customerPhone: e.customerPhone,
      village: e.village,
      serviceCategory: e.serviceCategory,
      serviceName: e.serviceName,
      notes: e.notes,
      sourceLabel: e.source,
      loginBadge:
        e.loginType === 'mobile'
          ? 'Mobile Login'
          : e.loginType === 'google'
            ? 'Google Account'
            : 'Direct Visitor',
      status: e.status,
      createdAt: e.createdAt,
      createdAtMillis: e.createdAtMillis ?? 0,
    }));

    const requestItems: UnifiedShopItem[] = customerRequests.map((r) => ({
      kind: 'request',
      id: r.id,
      customerUid: r.customerUid,
      customerName: r.customerName,
      customerPhone: r.customerPhone,
      village: '',
      serviceCategory: '',
      serviceName: r.serviceName,
      notes: r.notes,
      sourceLabel: 'Google Customer Portal',
      loginBadge: 'Google Account',
      status: r.status,
      createdAt: r.createdAt,
      createdAtMillis: r.createdAtMillis ?? 0,
    }));

    return [...enquiryItems, ...requestItems].sort(
      (a, b) => b.createdAtMillis - a.createdAtMillis
    );
  }, [serviceEnquiries, customerRequests]);

  return (
    <section
      id="billing"
      ref={billSectionRef}
      className="border-b border-slate-200 bg-gradient-to-b from-slate-50 to-blue-50/30 py-14 sm:py-20 print:border-none print:bg-white print:py-0"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 print:max-w-none print:px-0">
        <div className="max-w-3xl print:hidden">
          <p className="text-xs font-semibold tracking-wide text-blue-700">
            <span>Billing Counter &amp; Payments</span>
            <span aria-hidden="true" className="mx-2 text-slate-300">
              ·
            </span>
            <span className="text-amber-700">Save, Edit, UPI Pay &amp; Print</span>
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
            Editable Service Billing &amp; Instant UPI Pay
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Edit any bill line item, save invoices, scan or tap the UPI QR to pay the
            exact bill amount, print A4/80mm receipts, and manage Customer Credits.
          </p>

          {isStaff && shopBearerToken ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs text-emerald-950">
              <span>
                Signed in via <strong>Staff Portal</strong> (
                <strong>{shopAdminUsername ?? 'Staff'}</strong>). Billing, Credits,
                Stocks &amp; Nalavariyam save to the Shop Server. Admin login is required
                to delete saved bills or manage staff accounts.
              </span>
              <button
                type="button"
                onClick={() => openLoginModal('shop')}
                className="inline-flex shrink-0 items-center rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                Switch to Admin
              </button>
            </div>
          ) : !isFirebaseShopOwner && isAdmin && shopBearerToken ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-xs text-blue-950">
              <span>
                Signed in via <strong>Admin Portal</strong> (
                <strong>{shopAdminUsername ?? 'Admin'}</strong>). Bills, Credits, Stocks,
                Nalavariyam &amp; Staff Accounts save to your Shop Server. Sign in with
                Google to also view live Cloud Customer Enquiries.
              </span>
              <button
                type="button"
                onClick={() => openLoginModal('shop')}
                className="inline-flex shrink-0 items-center rounded-md border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
              >
                Connect Google Sync
              </button>
            </div>
          ) : null}
        </div>

        {/* Two-Column POS Desk */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 print:mt-0 print:block">
          {/* Left: Editable Billing Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs lg:col-span-6 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {editingBillNo ? `Editing Bill ${editingBillNo}` : 'Billing Counter'}
                </h3>
                <p className="text-xs text-slate-500">
                  All bill fields and line items can be edited &amp; saved anytime
                </p>
              </div>
              <div className="flex items-center gap-2">
                {editingBillNo && (
                  <button
                    type="button"
                    onClick={handleStartNewBill}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Exit Edit</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStartNewBill}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Bill</span>
                </button>
              </div>
            </div>

            {billError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{billError}</span>
              </div>
            )}

            {/* Counter-Only Customer Credits Lookup */}
            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span className="text-xs font-bold text-slate-900">
                    Counter Credit Lookup
                  </span>
                </div>
                {matchedCustomer ? (
                  <span className="text-xs font-semibold tabular-nums text-emerald-800">
                    {matchedCustomer.pointsBalance} Credits Available
                  </span>
                ) : (
                  <span className="text-xs text-slate-600">
                    Enter 10-digit mobile for credit points
                  </span>
                )}
              </div>

              {matchedCustomer && (
                <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-blue-200/70 pt-2.5 text-xs">
                  <div>
                    <span className="text-slate-500">Loyalty Credits</span>
                    <p className="font-bold tabular-nums text-blue-900">
                      {matchedCustomer.pointsBalance} pts
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Total Bills</span>
                    <p className="font-bold tabular-nums text-slate-900">
                      {matchedCustomer.totalBillsCount}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Account Balance</span>
                    <p
                      className={`font-bold tabular-nums ${
                        matchedCustomer.storeCreditBalance < 0
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      ₹{matchedCustomer.storeCreditBalance.toFixed(2)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Registered Customer Account Link (Optional) */}
            {registeredCustomers.length > 0 && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label
                  htmlFor="registered-customer-select"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <UserCheck className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  <span>Link Registered Customer (Optional)</span>
                </label>
                <select
                  id="registered-customer-select"
                  value={customerUid}
                  onChange={(e) => {
                    const nextUid = e.target.value;
                    setCustomerUid(nextUid);
                    const found = registeredCustomers.find((c) => c.uid === nextUid);
                    if (found) {
                      setCustomerName(found.name);
                      setCustomerPhone(found.phone);
                    }
                  }}
                  className="mt-1.5 block min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                >
                  <option value="">Walk-in Customer (No Linked Account)</option>
                  {registeredCustomers.map((c) => (
                    <option key={c.uid} value={c.uid}>
                      {c.name} · {c.phone}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Editable Bill Metadata & Customer Fields */}
            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="bill-number-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Bill Number
                </label>
                <input
                  id="bill-number-input"
                  type="text"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-semibold tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="bill-date-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Bill Date &amp; Time
                </label>
                <input
                  id="bill-date-input"
                  type="text"
                  value={billDateTime}
                  onChange={(e) => setBillDateTime(e.target.value)}
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="bill-customer-phone"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Customer Mobile (10 digits)
                </label>
                <input
                  id="bill-customer-phone"
                  type="tel"
                  inputMode="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g., 9876543210"
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="bill-customer-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Customer Name
                </label>
                <input
                  id="bill-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Karthik S"
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="bill-payment-mode"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Payment Method
                </label>
                <select
                  id="bill-payment-mode"
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  {PAYMENT_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="bill-payment-status"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Payment Status
                </label>
                <select
                  id="bill-payment-status"
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="mt-1 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  {PAYMENT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Add Service Selector */}
            <div className="mt-5 border-t border-slate-200 pt-4">
              <label
                htmlFor="add-service-select"
                className="block text-xs font-semibold text-slate-700"
              >
                Add Service to Bill
              </label>
              <div className="mt-1.5 flex gap-2">
                <select
                  id="add-service-select"
                  value={selectedServiceToAdd}
                  onChange={(e) => setSelectedServiceToAdd(e.target.value)}
                  className="block min-h-[42px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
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
                <button
                  type="button"
                  onClick={() => handleAddService(selectedServiceToAdd)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>

              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={customServiceName}
                  onChange={(e) => setCustomServiceName(e.target.value)}
                  placeholder="Or type custom service / consumer no..."
                  aria-label="Custom service description"
                  className="block min-h-[40px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customServiceName.trim()) {
                      handleAddService(customServiceName.trim());
                      setCustomServiceName('');
                    }
                  }}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  Add Custom
                </button>
              </div>
            </div>

            {/* Inline Editable Line Items */}
            <div className="mt-4 space-y-2">
              {billItems.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                  No services added yet. Add services above or from the directory.
                </p>
              ) : (
                billItems.map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:flex-row sm:items-center"
                  >
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => handleUpdateItemName(row.id, e.target.value)}
                      aria-label="Edit service name"
                      className="min-h-[36px] min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-2 sm:justify-end shrink-0">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={row.qty}
                          onChange={(e) => handleUpdateQty(row.id, e.target.value)}
                          aria-label={`Quantity for ${row.name}`}
                          className="min-h-[36px] w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.rate}
                          onChange={(e) => handleUpdateRate(row.id, e.target.value)}
                          placeholder="₹ Rate"
                          aria-label={`Rate in Rupees for ${row.name}`}
                          className="min-h-[36px] w-24 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-right text-xs tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(row.id)}
                        aria-label={`Remove ${row.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Discount, External Credit Redemption & Notes */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="bill-discount"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Discount (₹)
                </label>
                <input
                  id="bill-discount"
                  type="text"
                  inputMode="decimal"
                  value={discountAmount}
                  onChange={(e) => {
                    if (
                      e.target.value === '' ||
                      /^\d*(\.\d{0,2})?$/.test(e.target.value)
                    ) {
                      setDiscountAmount(e.target.value);
                    }
                  }}
                  placeholder="0.00"
                  className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bill-redeem-credits"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Redeem Credits (Avail: {billingMath.availableCredits} pts)
                </label>
                <input
                  id="bill-redeem-credits"
                  type="number"
                  min={0}
                  max={billingMath.availableCredits}
                  value={redeemCreditsInput}
                  onChange={(e) => setRedeemCreditsInput(e.target.value)}
                  placeholder="0"
                  disabled={billingMath.availableCredits === 0}
                  className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3">
              <label
                htmlFor="bill-notes"
                className="block text-xs font-semibold text-slate-700"
              >
                Consumer No. / Application ID / Remarks (Optional)
              </label>
              <input
                id="bill-notes"
                type="text"
                value={billNotes}
                onChange={(e) => setBillNotes(e.target.value)}
                placeholder="e.g., TNEB Service No or Application ID"
                className="mt-1 block min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
            </div>

            {/* Save Bill + Save & Send SMS Controls */}
            <div className="mt-5 border-t border-slate-200 pt-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={autoTriggerSms}
                  onChange={(e) => setAutoTriggerSms(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Open SMS app automatically when using Save &amp; Send SMS</span>
              </label>

              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  disabled={isSavingBill}
                  onClick={() => void persistBill(false)}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isSavingBill
                      ? 'Saving...'
                      : editingBillNo
                        ? 'Save Edited Bill'
                        : 'Save Bill'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isSavingBill}
                  onClick={() => void persistBill(true)}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{isSavingBill ? 'Saving...' : 'Save & Send SMS'}</span>
                </button>
              </div>

              <a
                ref={smsAnchorRef}
                href={smsHref ?? '#'}
                className="hidden"
                aria-hidden="true"
              >
                Send SMS
              </a>
            </div>

            {/* Saved Confirmation + SMS Preview */}
            {savedFeedback && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold">
                      Bill {savedFeedback.billNo}{' '}
                      {savedFeedback.wasUpdated ? 'Updated' : 'Saved'}
                      {savedFeedback.updatedPoints !== null &&
                        ` · Customer Credits Ledger: ${savedFeedback.updatedPoints} pts`}
                    </p>
                    {savedFeedback.smsBody && (
                      <>
                        <p className="mt-1.5 rounded-md border border-emerald-200 bg-white p-2.5 font-mono text-[11px] leading-relaxed text-slate-700 break-words">
                          {savedFeedback.smsBody}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <a
                            href={`sms:+91${savedFeedback.phone}?body=${encodeURIComponent(
                              savedFeedback.smsBody
                            )}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                          >
                            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Send SMS Now</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopySms(savedFeedback.smsBody!)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            {copiedSms ? (
                              <>
                                <Check
                                  className="h-3.5 w-3.5 text-emerald-700"
                                  aria-hidden="true"
                                />
                                <span>SMS Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copy SMS Text</span>
                              </>
                            )}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Studio UPI ID & Payment Numbers */}
            <div className="mt-5 border-t border-slate-200 pt-4">
              <p className="text-xs font-semibold text-slate-500">
                Studio UPI &amp; Payment Numbers
              </p>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={activeBillQrSrc}
                    alt="UPI QR code for Abimanyu M"
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Paytm UPI · {STUDIO_UPI_NAME}
                    </p>
                    <p className="truncate font-mono text-xs font-bold text-slate-900">
                      {STUDIO_UPI_ID}
                    </p>
                    <p className="text-[11px] text-blue-800">
                      {billingMath.netPayable > 0
                        ? `Dynamic QR encoded for ₹${billingMath.netPayable.toFixed(2)}`
                        : 'Enter item rate to embed exact amount in QR'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyNumber(STUDIO_UPI_ID)}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  {copiedPhone === STUDIO_UPI_ID ? (
                    <>
                      <Check
                        className="h-3 w-3 text-emerald-700"
                        aria-hidden="true"
                      />
                      <span className="text-emerald-800">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copy UPI</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {BUSINESS_INFO.phones.map((phone) => (
                  <div
                    key={phone.raw}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <span className="font-display text-sm font-bold tabular-nums text-slate-900">
                      {phone.display}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyNumber(phone.raw)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {copiedPhone === phone.raw ? (
                          <>
                            <Check
                              className="h-3 w-3 text-emerald-700"
                              aria-hidden="true"
                            />
                            <span className="text-emerald-800">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <a
                        href={phone.telHref}
                        aria-label={`Call ${phone.display}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded bg-blue-700 text-white hover:bg-blue-800"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Clean Executive Printable Invoice */}
          <div className="flex flex-col justify-between lg:col-span-6">
            <div className="mb-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3 print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  PDF &amp; Print Paper Size · {activePaperSpec.label} (
                  {activePaperSpec.dimensionsLabel})
                </span>
                {activePaperSpec.supportsLandscape && (
                  <div
                    role="group"
                    aria-label="Paper orientation"
                    className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                  >
                    {(['portrait', 'landscape'] as const).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setPrintOrientation(dir)}
                        className={`min-h-[28px] rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize transition-colors whitespace-nowrap ${
                          printOrientation === dir
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {dir}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                role="group"
                aria-label="All PDF and print paper sizes"
                className="flex flex-wrap gap-1.5"
              >
                {BILL_PAPER_SIZES.map((size) => {
                  const active = paperSize === size.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      title={`${size.label} (${size.dimensionsLabel})`}
                      onClick={() => setPaperSize(size.id)}
                      className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? size.category === 'thermal'
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-blue-700 bg-blue-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {size.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              id="printable-bill-sheet"
              className={`mx-auto w-full overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm print:overflow-visible print:rounded-none print:shadow-none ${
                paperSize === 'thermal-58'
                  ? 'thermal-receipt-58 max-w-[260px]'
                  : paperSize === 'thermal-80'
                    ? 'thermal-receipt thermal-receipt-80 max-w-sm'
                    : paperSize === 'a6'
                      ? 'max-w-sm'
                      : paperSize === 'a5'
                        ? 'max-w-md'
                        : ''
              }`}
            >
              {/* Top Studio Accent Strip */}
              <div
                className="h-2 w-full bg-gradient-to-r from-blue-700 via-indigo-600 to-amber-500"
                aria-hidden="true"
              />

              {isThermalLayout ? (
                /* 80mm Compact Supermarket / Thermal Slip Layout */
                <div className="p-4 text-slate-900">
                  <div className="border-b border-dashed border-slate-400 pb-3 text-center">
                    <div className="mx-auto mb-1.5 flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-700 to-indigo-800 font-display text-sm font-bold text-white">
                      AM
                    </div>
                    <h3 className="font-display text-sm font-bold tracking-tight text-slate-950">
                      {BUSINESS_INFO.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {BUSINESS_INFO.location}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-slate-800">
                      Ph: {BUSINESS_INFO.phones[0].display} / {BUSINESS_INFO.phones[1].display}
                    </p>
                  </div>

                  <div className="space-y-1 border-b border-dashed border-slate-400 py-2.5 text-[11px]">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Bill No:</span>
                      <span className="font-mono font-bold tabular-nums text-slate-950">
                        {billNumber}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Date:</span>
                      <span className="tabular-nums text-slate-800">{billDateTime}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Customer:</span>
                      <span className="truncate font-semibold text-slate-900">
                        {customerName.trim() || 'Walk-in Customer'}
                      </span>
                    </div>
                    {normalizedCustomerPhone && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Mobile:</span>
                        <span className="tabular-nums text-slate-800">
                          {normalizedCustomerPhone}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Payment:</span>
                      <span className="font-semibold text-slate-900">
                        {paymentMode.split(' ')[0]} · {paymentStatus}
                      </span>
                    </div>
                  </div>

                  <table className="mt-2.5 w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b border-dashed border-slate-400 text-left text-slate-600">
                        <th className="py-1.5 pr-1 font-bold">Item</th>
                        <th className="py-1.5 px-1 text-center font-bold">Qty</th>
                        <th className="py-1.5 pl-1 text-right font-bold">Amt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dotted divide-slate-300">
                      {billItems.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-4 text-center text-slate-400">
                            Add services to preview receipt
                          </td>
                        </tr>
                      ) : (
                        billItems.map((row) => {
                          const rateNum = Number.parseFloat(row.rate);
                          const validRate = !Number.isNaN(rateNum) && rateNum > 0;
                          const lineAmount = validRate ? row.qty * rateNum : 0;
                          return (
                            <tr key={row.id}>
                              <td className="py-1.5 pr-1 font-medium text-slate-900">
                                {row.name}
                              </td>
                              <td className="py-1.5 px-1 text-center tabular-nums">
                                {row.qty}
                              </td>
                              <td className="py-1.5 pl-1 text-right font-semibold tabular-nums text-slate-950">
                                {validRate ? `₹${lineAmount.toFixed(2)}` : 'Quote'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>

                  <div className="mt-2.5 space-y-1 border-t border-dashed border-slate-400 pt-2 text-[11px]">
                    {billingMath.hasPricedItem && (
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal</span>
                        <span className="tabular-nums">
                          ₹{billingMath.subtotal.toFixed(2)}
                        </span>
                      </div>
                    )}
                    {billingMath.totalDiscountOnBill > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Discount / Credits</span>
                        <span className="tabular-nums">
                          - ₹{billingMath.totalDiscountOnBill.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between border-y border-dashed border-slate-400 py-2">
                      <span className="text-xs font-bold text-slate-950">NET TOTAL</span>
                      <span className="font-display text-lg font-bold tabular-nums text-slate-950">
                        {billingMath.hasPricedItem
                          ? `₹${billingMath.netPayable.toFixed(2)}`
                          : 'As Quoted'}
                      </span>
                    </div>
                  </div>

                  {billNotes.trim() && (
                    <p className="mt-2 text-[10px] text-slate-600">
                      <span className="font-bold text-slate-800">Ref:</span>{' '}
                      {billNotes.trim()}
                    </p>
                  )}

                  <div className="print-avoid-break mt-3 flex flex-col items-center border-t border-dashed border-slate-400 pt-3 text-center">
                    {paymentMode.includes('UPI') && (
                      <a
                        href={upiPayHref}
                        className="mb-2 inline-flex flex-col items-center rounded-lg border border-slate-300 bg-white p-1.5"
                      >
                        <img
                          src={activeBillQrSrc}
                          alt="Scan to Pay UPI QR code"
                          referrerPolicy="no-referrer"
                          className="h-20 w-20 object-contain"
                        />
                        <span className="mt-1 text-[10px] font-bold tracking-wide text-slate-900 uppercase">
                          Scan to Pay · UPI
                        </span>
                      </a>
                    )}
                    <img
                      src={STUDIO_STAMP_IMAGE}
                      alt="AM Design and Online Service Center Punalvasal official stamp"
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 object-contain mix-blend-multiply print:mix-blend-normal"
                    />
                    <p className="mt-1 text-[10px] font-bold text-slate-800">
                      Thank you! Visit Again
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Instagram: {BUSINESS_INFO.instagramHandle}
                    </p>
                  </div>
                </div>
              ) : (
                /* Modern Executive A4 Invoice Layout */
                <>
                  {/* Clean Studio Letterhead */}
                  <div className="border-b border-slate-200 bg-gradient-to-br from-slate-50 via-white to-blue-50/70 px-6 py-5 sm:px-7">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 via-indigo-700 to-blue-900 font-display text-lg font-bold tracking-tight text-white shadow-xs">
                          AM
                        </div>
                        <div>
                          <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-950">
                            {BUSINESS_INFO.name}
                          </h3>
                          <p className="mt-0.5 text-xs font-medium text-slate-600">
                            {BUSINESS_INFO.location}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-slate-700">
                            <span className="tabular-nums">
                              Ph: {BUSINESS_INFO.phones[0].display} /{' '}
                              {BUSINESS_INFO.phones[1].display}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-blue-800">
                              {BUSINESS_INFO.instagramHandle}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="sm:text-right">
                        <p className="text-[11px] font-bold tracking-[0.18em] text-blue-700 uppercase">
                          Service Invoice
                        </p>
                        <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950">
                          {billNumber}
                        </p>
                        <p className="mt-0.5 text-[11px] tabular-nums text-slate-600">
                          {billDateTime}
                        </p>
                        <div
                          className={`mt-2 inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-bold ${
                            paymentStatus === 'Paid'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-amber-300 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {paymentStatus === 'Paid' ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          <span>{paymentStatus}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 sm:p-7">
                    {/* Customer & Payment Metadata Grid */}
                    <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
                      <div>
                        <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                          Billed To
                        </p>
                        <p className="mt-1 font-display text-sm font-bold text-slate-950">
                          {customerName.trim() || 'Walk-in Customer'}
                        </p>
                        <p className="mt-0.5 tabular-nums text-slate-600">
                          Mobile: {normalizedCustomerPhone || 'Not provided'}
                        </p>
                        {normalizedCustomerPhone.length === 10 &&
                          billingMath.creditsEarned > 0 && (
                            <p className="mt-1 text-[11px] font-semibold text-blue-800 tabular-nums">
                              Loyalty Credits: +{billingMath.creditsEarned} pts on this bill
                            </p>
                          )}
                      </div>

                      <div className="sm:text-right">
                        <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                          Payment Info
                        </p>
                        <p className="mt-1 font-semibold text-slate-900">{paymentMode}</p>
                        {paymentMode.includes('UPI') && (
                          <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                            UPI: {STUDIO_UPI_ID}
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-slate-600 tabular-nums">
                          Items: {billItems.length} · Total Qty:{' '}
                          {billItems.reduce((sum, item) => sum + item.qty, 0)}
                        </p>
                      </div>
                    </div>

                    {/* Itemized Service Table */}
                    <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="bg-slate-900 text-white">
                            <th className="py-2.5 px-3 font-semibold">#</th>
                            <th className="py-2.5 pr-3 font-semibold">
                              Service Particulars
                            </th>
                            <th className="py-2.5 px-2.5 text-center font-semibold">Qty</th>
                            <th className="py-2.5 px-3 text-right font-semibold">Rate</th>
                            <th className="py-2.5 px-3 text-right font-semibold">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {billItems.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-slate-400">
                                Add services to preview invoice
                              </td>
                            </tr>
                          ) : (
                            billItems.map((row, idx) => {
                              const rateNum = Number.parseFloat(row.rate);
                              const validRate = !Number.isNaN(rateNum) && rateNum > 0;
                              const lineAmount = validRate ? row.qty * rateNum : 0;
                              return (
                                <tr
                                  key={row.id}
                                  className={
                                    idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                                  }
                                >
                                  <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums text-slate-500">
                                    {String(idx + 1).padStart(2, '0')}
                                  </td>
                                  <td className="py-2.5 pr-3 font-medium text-slate-900">
                                    {row.name}
                                  </td>
                                  <td className="py-2.5 px-2.5 text-center tabular-nums text-slate-700">
                                    {row.qty}
                                  </td>
                                  <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                                    {validRate ? `₹${rateNum.toFixed(2)}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-slate-950">
                                    {validRate
                                      ? `₹${lineAmount.toFixed(2)}`
                                      : 'As Quoted'}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Remarks & Highlighted Totals Summary */}
                    <div className="print-avoid-break mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
                      <div className="sm:col-span-6">
                        {billNotes.trim() ? (
                          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700">
                            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                              Reference / Application ID
                            </p>
                            <p className="mt-1 font-medium text-slate-900">
                              {billNotes.trim()}
                            </p>
                          </div>
                        ) : (
                          <p className="text-[11px] leading-relaxed text-slate-500">
                            Computer-generated service receipt from AM Designs &amp; Online
                            Service Centre, Punalvasal.
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5 text-xs sm:col-span-6">
                        {billingMath.hasPricedItem && (
                          <div className="flex justify-between px-1 text-slate-600">
                            <span>Subtotal</span>
                            <span className="font-semibold tabular-nums text-slate-900">
                              ₹{billingMath.subtotal.toFixed(2)}
                            </span>
                          </div>
                        )}
                        {billingMath.totalDiscountOnBill > 0 && (
                          <div className="flex justify-between px-1 text-emerald-700">
                            <span>Discount / Credits</span>
                            <span className="font-semibold tabular-nums">
                              - ₹{billingMath.totalDiscountOnBill.toFixed(2)}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50/80 px-4 py-3">
                          <div>
                            <p className="text-[10px] font-bold tracking-wider text-blue-800 uppercase">
                              Net Payable
                            </p>
                            <p className="text-[11px] font-medium text-slate-600">
                              {paymentStatus}
                            </p>
                          </div>
                          <span className="font-display text-2xl font-bold tabular-nums text-blue-950">
                            {billingMath.hasPricedItem
                              ? `₹${billingMath.netPayable.toFixed(2)}`
                              : 'As Quoted'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Footer: Scan-to-Pay QR + Official Stamp Signature */}
                    <div className="print-avoid-break mt-6 flex flex-col justify-between gap-5 border-t border-slate-200 pt-5 text-[11px] text-slate-600 sm:flex-row sm:items-end">
                      <div className="flex items-end gap-3.5">
                        {paymentMode.includes('UPI') && (
                          <a
                            href={upiPayHref}
                            title={
                              billingMath.netPayable > 0
                                ? `Scan to pay ₹${billingMath.netPayable.toFixed(2)} via UPI`
                                : 'Scan to pay via UPI'
                            }
                            className="inline-flex shrink-0 flex-col items-center rounded-xl border border-blue-200 bg-white p-2 shadow-2xs transition-shadow hover:shadow-sm"
                          >
                            <img
                              src={activeBillQrSrc}
                              alt="Scan to Pay UPI QR code"
                              referrerPolicy="no-referrer"
                              className="h-22 w-22 object-contain"
                            />
                            <span className="mt-1 text-[10px] font-bold tracking-wide text-blue-900 uppercase">
                              Scan &amp; Pay UPI
                            </span>
                          </a>
                        )}
                        <div className="pb-0.5">
                          <p className="font-display text-xs font-bold text-slate-900">
                            Thank you for choosing AM Designs!
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            Punalvasal, Thanjavur · Mon–Sat 9:00 AM – 8:30 PM
                          </p>
                          <p className="mt-0.5 text-[11px] font-medium text-slate-700 tabular-nums">
                            Support: {BUSINESS_INFO.phones[0].display} ·{' '}
                            {BUSINESS_INFO.instagramHandle}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:items-end sm:text-right">
                        <img
                          src={STUDIO_STAMP_IMAGE}
                          alt="AM Design and Online Service Center Punalvasal official stamp"
                          referrerPolicy="no-referrer"
                          className="mb-1 h-20 w-20 object-contain mix-blend-multiply print:mix-blend-normal"
                        />
                        <div className="mb-1 w-36 border-b border-slate-300" />
                        <p className="text-[11px] font-bold text-slate-800">
                          Authorized Signatory
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {billError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 print:hidden"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{billError}</span>
              </div>
            )}

            {printBlockedNotice && (
              <div
                role="status"
                className="mt-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 print:hidden"
              >
                <p className="font-semibold">
                  Browser print dialog was blocked in this preview or mobile view.
                </p>
                <p className="text-[11px] leading-relaxed text-amber-900">
                  Use <strong>Download PDF ({activePaperSpec.shortLabel})</strong> to save
                  the formatted PDF right away, or download the Printable HTML file.
                </p>
                <div className="flex flex-wrap gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={downloadingDirectPdf}
                    onClick={() => void handleDownloadDirectPdf()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download PDF ({activePaperSpec.shortLabel})</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPrintableBill}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download HTML Sheet</span>
                  </button>
                  {typeof window !== 'undefined' && window.self !== window.top && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Full Tab to Print</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Print, Direct UPI Pay, SMS, WhatsApp Actions (Responsive Grid on Mobile & Desktop) */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 print:hidden">
              {paymentMode.includes('UPI') && (
                <a
                  href={upiPayHref}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
                >
                  <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {billingMath.netPayable > 0
                      ? `Pay ₹${billingMath.netPayable.toFixed(2)} via UPI`
                      : 'Pay via UPI App'}
                  </span>
                </a>
              )}

              <button
                type="button"
                onClick={handleOpenPrintModal}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Print Bill (All-Size PDF)</span>
              </button>

              <button
                type="button"
                disabled={downloadingDirectPdf}
                onClick={() => void handleDownloadDirectPdf()}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-blue-700 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-100 disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {downloadingDirectPdf
                    ? 'Building PDF...'
                    : `Download PDF (${activePaperSpec.shortLabel})`}
                </span>
              </button>

              {smsHref ? (
                <a
                  href={smsHref}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Send SMS</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => validateBeforeSave(true)}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Send SMS</span>
                </button>
              )}

              <a
                href={whatsAppBillHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (!validateBeforeSave(true)) {
                    e.preventDefault();
                  }
                }}
                className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  paymentMode.includes('UPI') ? 'sm:col-span-2' : ''
                }`}
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp Bill</span>
              </a>
            </div>
          </div>
        </div>

        {/* External Customer Credits Ledger (with Delete) & Editable Saved Bills */}
        {(savedCustomersList.length > 0 || recentBills.length > 0) && (
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12 print:hidden">
            {savedCustomersList.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Customer Credits Ledger
                    </h3>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {savedCustomersList.length}{' '}
                    {savedCustomersList.length === 1 ? 'customer' : 'customers'}
                  </span>
                </div>

                {/* Mobile Card List */}
                <div className="mt-3 space-y-2.5 sm:hidden">
                  {savedCustomersList.map((cust) => (
                    <div
                      key={cust.phone}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {cust.name}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums text-slate-600">
                          {cust.phone} ·{' '}
                          <span className="font-bold text-blue-800">
                            {cust.pointsBalance} pts
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setCustomerPhone(cust.phone);
                            setCustomerName(cust.name);
                          }}
                          className="inline-flex min-h-[36px] items-center rounded-md border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          Load
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomerCredit(cust.phone)}
                            aria-label={`Delete credit record for ${cust.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="mt-3 hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Customer</th>
                        <th className="py-2 px-2 font-semibold">Mobile</th>
                        <th className="py-2 px-2 text-right font-semibold">Credits</th>
                        <th className="py-2 pl-2 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {savedCustomersList.map((cust) => (
                        <tr key={cust.phone}>
                          <td className="py-2.5 pr-3 font-semibold text-slate-900">
                            {cust.name}
                          </td>
                          <td className="py-2.5 px-2 tabular-nums text-slate-600">
                            {cust.phone}
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold tabular-nums text-blue-800">
                            {cust.pointsBalance} pts
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <div className="inline-flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setCustomerPhone(cust.phone);
                                  setCustomerName(cust.name);
                                }}
                                className="text-xs font-semibold text-blue-700 hover:underline"
                              >
                                Load
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCustomerCredit(cust.phone)}
                                  aria-label={`Delete credit record for ${cust.name}`}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {recentBills.length > 0 && (
              <div
                className={`rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 ${
                  savedCustomersList.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <ReceiptText className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Saved Bills (Edit or Reprint)
                    </h3>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {recentBills.length} saved
                  </span>
                </div>

                {/* Mobile Card List */}
                <div className="mt-3 space-y-2.5 sm:hidden">
                  {recentBills.map((bill) => (
                    <div
                      key={bill.billNo}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold tabular-nums text-slate-900">
                          {bill.billNo}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-700">
                          {bill.customerName} ·{' '}
                          <span className="font-semibold text-slate-900">
                            {bill.netPayable > 0
                              ? `₹${bill.netPayable.toFixed(2)}`
                              : 'Quoted'}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReprintSavedBill(bill)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Printer className="h-3 w-3" aria-hidden="true" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadBillForEdit(bill)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteBill(bill.billNo)}
                            aria-label={`Delete bill ${bill.billNo}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="mt-3 hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-2 font-semibold">Bill No</th>
                        <th className="py-2 px-2 font-semibold">Customer</th>
                        <th className="py-2 px-2 text-right font-semibold">Total</th>
                        <th className="py-2 px-2 font-semibold">Status</th>
                        <th className="py-2 pl-2 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentBills.map((bill) => (
                        <tr key={bill.billNo}>
                          <td className="py-2.5 pr-2 font-mono font-semibold tabular-nums text-slate-900">
                            {bill.billNo}
                          </td>
                          <td className="py-2.5 px-2 text-slate-700">
                            {bill.customerName}
                          </td>
                          <td className="py-2.5 px-2 text-right font-semibold tabular-nums text-slate-900">
                            {bill.netPayable > 0
                              ? `₹${bill.netPayable.toFixed(2)}`
                              : 'Quoted'}
                          </td>
                          <td className="py-2.5 px-2 text-slate-600">
                            {bill.paymentStatus}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <div className="inline-flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleReprintSavedBill(bill)}
                                className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
                              >
                                <Printer className="h-3 w-3" aria-hidden="true" />
                                <span>Print / PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleLoadBillForEdit(bill)}
                                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBill(bill.billNo)}
                                  aria-label={`Delete bill ${bill.billNo}`}
                                  className="inline-flex items-center text-slate-400 hover:text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* All Incoming Customer Service Enquiries & Portal Requests */}
        {combinedShopEnquiries.length > 0 && (
          <div className="mt-8 rounded-2xl border border-blue-200 bg-white p-4 sm:p-6 shadow-xs print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    All Customer Service Enquiries &amp; Requests
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Every enquiry from service counters, mobile login, Google portal, and
                    contact form
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold tabular-nums text-blue-700">
                {combinedShopEnquiries.length} total
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {combinedShopEnquiries.map((item) => {
                const portalTarget = findOfficialPortalByServiceName(item.serviceName);
                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-blue-700">
                            {item.sourceLabel} · {item.loginBadge}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900">
                            {item.serviceName}
                          </p>
                          {item.serviceCategory &&
                            item.serviceCategory !== item.serviceName && (
                              <p className="text-[11px] font-medium text-slate-500">
                                {item.serviceCategory}
                              </p>
                            )}
                        </div>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {item.createdAt}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-800">
                        <span>{item.customerName}</span>
                        <a
                          href={`tel:+91${item.customerPhone}`}
                          className="inline-flex items-center gap-1 tabular-nums text-blue-700 hover:underline"
                        >
                          <Phone className="h-3 w-3" aria-hidden="true" />
                          <span>{item.customerPhone}</span>
                        </a>
                        {item.village && (
                          <span className="font-normal text-slate-500">
                            {item.village}
                          </span>
                        )}
                      </div>

                      {item.notes && (
                        <p className="mt-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
                          {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3">
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Update status for ${item.customerName}`}
                          value={item.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as ServiceRequestStatus;
                            if (item.kind === 'enquiry') {
                              void updateServiceEnquiryStatusInFirestore(
                                item.id,
                                nextStatus,
                                item.notes
                              );
                            } else {
                              void updateServiceRequestStatusInFirestore(
                                item.id,
                                nextStatus,
                                item.notes
                              );
                            }
                          }}
                          className="min-h-[36px] rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-blue-700 focus:outline-none"
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Ready">Ready</option>
                          <option value="Completed">Completed</option>
                        </select>

                        <a
                          href={`https://wa.me/91${item.customerPhone}?text=${encodeURIComponent(
                            `Vanakkam ${item.customerName}, regarding your "${item.serviceName}" enquiry at AM Designs & Online Service Centre (Punalvasal): `
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Message ${item.customerName} on WhatsApp`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-emerald-200 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reply</span>
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {portalTarget && (
                          <a
                            href={portalTarget.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Open ${portalTarget.label}`}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Portal</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => handleLoadIncomingItemToBill(item)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Create Bill</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (item.kind === 'enquiry') {
                              void deleteServiceEnquiryInFirestore(item.id);
                            } else {
                              void deleteServiceRequestInFirestore(item.id);
                            }
                          }}
                          aria-label={`Delete enquiry from ${item.customerName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <BillPrintSizeModal
        open={printModalOpen}
        payload={billPrintPayload}
        paperSize={paperSize}
        onChangePaperSize={setPaperSize}
        orientation={printOrientation}
        onChangeOrientation={setPrintOrientation}
        onTriggerBrowserPrint={handlePrintBill}
        onDownloadHtml={handleDownloadPrintableBill}
        printBlockedNotice={printBlockedNotice}
        onClose={() => setPrintModalOpen(false)}
      />
    </section>
  );
}
