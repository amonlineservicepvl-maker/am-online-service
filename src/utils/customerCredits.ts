import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface BillLineItem {
  id: string;
  name: string;
  qty: number;
  rate: string;
}

export interface CustomerCreditRecord {
  phone: string;
  name: string;
  pointsBalance: number;
  storeCreditBalance: number; // positive = advance credit, negative = due balance
  totalBillsCount: number;
  totalSpent: number;
  lastBillNo: string;
  lastUpdated: string;
}

export interface SavedBillRecord {
  billNo: string;
  date: string;
  customerUid?: string;
  customerPhone: string;
  customerName: string;
  paymentMode: string;
  paymentStatus: string;
  discountAmount: string;
  redeemCreditsInput: string;
  notes: string;
  items: BillLineItem[];
  itemCount: number;
  netPayable: number;
  pointsEarned: number;
  pointsRedeemed: number;
  createdAtMillis?: number;
}

const CUSTOMERS_COLLECTION = 'customer_credits';
const BILLS_COLLECTION = 'bills';
const CUSTOMERS_STORAGE_KEY = 'am_designs_customer_credits_v1';
const BILLS_STORAGE_KEY = 'am_designs_recent_bills_v1';

export function sanitizeBillDocId(billNo: string): string {
  const cleaned = billNo.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
  return cleaned || `AM-${Date.now()}`;
}

export function subscribeToCustomerCredits(
  onUpdate: (records: Record<string, CustomerCreditRecord>) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, CUSTOMERS_COLLECTION),
    (snapshot) => {
      const map: Record<string, CustomerCreditRecord> = {};
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        const phone = typeof d.phone === 'string' ? d.phone : docSnap.id;
        map[phone] = {
          phone,
          name: typeof d.name === 'string' ? d.name : 'Customer',
          pointsBalance: typeof d.pointsBalance === 'number' ? Math.trunc(d.pointsBalance) : 0,
          storeCreditBalance:
            typeof d.storeCreditBalance === 'number' ? d.storeCreditBalance : 0,
          totalBillsCount:
            typeof d.totalBillsCount === 'number' ? Math.trunc(d.totalBillsCount) : 0,
          totalSpent: typeof d.totalSpent === 'number' ? d.totalSpent : 0,
          lastBillNo: typeof d.lastBillNo === 'string' ? d.lastBillNo : '',
          lastUpdated: typeof d.lastUpdated === 'string' ? d.lastUpdated : '',
        };
      }
      onUpdate(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, CUSTOMERS_COLLECTION);
    }
  );
}

export async function upsertCustomerCreditInFirestore(
  record: CustomerCreditRecord,
  alreadyExists: boolean
): Promise<void> {
  const cleanPhone = record.phone.replace(/\D/g, '').slice(0, 15);
  if (cleanPhone.length < 10) return;
  const path = `${CUSTOMERS_COLLECTION}/${cleanPhone}`;
  const mutablePayload = {
    name: (record.name.trim() || 'Customer').slice(0, 100),
    pointsBalance: Math.max(0, Math.trunc(record.pointsBalance)),
    storeCreditBalance: Number(record.storeCreditBalance.toFixed(2)),
    totalBillsCount: Math.max(0, Math.trunc(record.totalBillsCount)),
    totalSpent: Math.max(0, Number(record.totalSpent.toFixed(2))),
    lastBillNo: sanitizeBillDocId(record.lastBillNo),
    lastUpdated: (record.lastUpdated || 'Today').slice(0, 64),
    updatedAtTs: serverTimestamp(),
  };

  try {
    if (alreadyExists) {
      await updateDoc(doc(db, CUSTOMERS_COLLECTION, cleanPhone), mutablePayload);
    } else {
      await setDoc(doc(db, CUSTOMERS_COLLECTION, cleanPhone), {
        phone: cleanPhone,
        ...mutablePayload,
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      alreadyExists ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteCustomerCreditInFirestore(phone: string): Promise<void> {
  const cleanPhone = phone.replace(/\D/g, '').slice(0, 15);
  if (!cleanPhone) return;
  const path = `${CUSTOMERS_COLLECTION}/${cleanPhone}`;
  try {
    await deleteDoc(doc(db, CUSTOMERS_COLLECTION, cleanPhone));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToSavedBills(
  onUpdate: (bills: SavedBillRecord[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, BILLS_COLLECTION),
    (snapshot) => {
      const next: SavedBillRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const tsMillis =
          d.updatedAtTs && typeof d.updatedAtTs.toMillis === 'function'
            ? d.updatedAtTs.toMillis()
            : d.createdAtTs && typeof d.createdAtTs.toMillis === 'function'
              ? d.createdAtTs.toMillis()
              : 0;
        const items: BillLineItem[] = Array.isArray(d.items)
          ? d.items.map((item: Record<string, unknown>, idx: number) => ({
              id: typeof item.id === 'string' ? item.id : `item-${idx}`,
              name: typeof item.name === 'string' ? item.name : 'Service',
              qty: typeof item.qty === 'number' ? Math.max(1, Math.trunc(item.qty)) : 1,
              rate: typeof item.rate === 'string' ? item.rate : '',
            }))
          : [];
        return {
          billNo: typeof d.billNo === 'string' ? d.billNo : docSnap.id,
          date: typeof d.date === 'string' ? d.date : '',
          customerUid: typeof d.customerUid === 'string' ? d.customerUid : '',
          customerPhone: typeof d.customerPhone === 'string' ? d.customerPhone : '',
          customerName:
            typeof d.customerName === 'string' ? d.customerName : 'Walk-in Customer',
          paymentMode:
            typeof d.paymentMode === 'string'
              ? d.paymentMode
              : 'UPI (GPay / PhonePe / Paytm)',
          paymentStatus: d.paymentStatus === 'To Be Paid' ? 'To Be Paid' : 'Paid',
          discountAmount:
            typeof d.discountAmount === 'string' ? d.discountAmount : '',
          redeemCreditsInput:
            typeof d.redeemCreditsInput === 'string' ? d.redeemCreditsInput : '',
          notes: typeof d.notes === 'string' ? d.notes : '',
          items,
          itemCount:
            typeof d.itemCount === 'number' ? Math.trunc(d.itemCount) : items.length,
          netPayable: typeof d.netPayable === 'number' ? d.netPayable : 0,
          pointsEarned:
            typeof d.pointsEarned === 'number' ? Math.trunc(d.pointsEarned) : 0,
          pointsRedeemed:
            typeof d.pointsRedeemed === 'number' ? Math.trunc(d.pointsRedeemed) : 0,
          createdAtMillis: tsMillis,
        };
      });
      next.sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
      onUpdate(next);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, BILLS_COLLECTION);
    }
  );
}

export async function upsertSavedBillInFirestore(
  bill: SavedBillRecord,
  alreadyExists: boolean
): Promise<string> {
  const cleanBillNo = sanitizeBillDocId(bill.billNo);
  const path = `${BILLS_COLLECTION}/${cleanBillNo}`;
  const cleanItems = bill.items.slice(0, 50).map((item, idx) => ({
    id: (item.id || `row-${idx}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64),
    name: (item.name.trim() || 'Service').slice(0, 140),
    qty: Math.min(10000, Math.max(1, Math.trunc(item.qty || 1))),
    rate: String(item.rate ?? '').slice(0, 20),
  }));

  const mutablePayload = {
    date: (bill.date.trim() || 'Today').slice(0, 64),
    customerUid: (bill.customerUid ?? '').trim().slice(0, 128),
    customerPhone: bill.customerPhone.slice(0, 20),
    customerName: (bill.customerName.trim() || 'Walk-in Customer').slice(0, 100),
    paymentMode: (bill.paymentMode.trim() || 'UPI (GPay / PhonePe / Paytm)').slice(0, 80),
    paymentStatus: bill.paymentStatus === 'To Be Paid' ? 'To Be Paid' : 'Paid',
    discountAmount: String(bill.discountAmount ?? '').slice(0, 20),
    redeemCreditsInput: String(bill.redeemCreditsInput ?? '').slice(0, 20),
    notes: bill.notes.trim().slice(0, 300),
    items: cleanItems,
    itemCount: cleanItems.length,
    netPayable: Math.max(0, Number(bill.netPayable.toFixed(2))),
    pointsEarned: Math.max(0, Math.trunc(bill.pointsEarned)),
    pointsRedeemed: Math.max(0, Math.trunc(bill.pointsRedeemed)),
    updatedAtTs: serverTimestamp(),
  };

  try {
    if (alreadyExists) {
      await updateDoc(doc(db, BILLS_COLLECTION, cleanBillNo), mutablePayload);
    } else {
      await setDoc(doc(db, BILLS_COLLECTION, cleanBillNo), {
        billNo: cleanBillNo,
        ...mutablePayload,
        createdAtTs: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      alreadyExists ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
  return cleanBillNo;
}

export async function deleteSavedBillInFirestore(billNo: string): Promise<void> {
  const cleanBillNo = sanitizeBillDocId(billNo);
  const path = `${BILLS_COLLECTION}/${cleanBillNo}`;
  try {
    await deleteDoc(doc(db, BILLS_COLLECTION, cleanBillNo));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function loadLegacyLocalCreditsAndBills(): {
  credits: Record<string, CustomerCreditRecord>;
  bills: SavedBillRecord[];
} {
  let credits: Record<string, CustomerCreditRecord> = {};
  let bills: SavedBillRecord[] = [];
  try {
    const rawC = localStorage.getItem(CUSTOMERS_STORAGE_KEY);
    if (rawC) {
      const parsed = JSON.parse(rawC) as Record<string, CustomerCreditRecord>;
      if (parsed && typeof parsed === 'object') credits = parsed;
    }
    const rawB = localStorage.getItem(BILLS_STORAGE_KEY);
    if (rawB) {
      const parsedB = JSON.parse(rawB) as SavedBillRecord[];
      if (Array.isArray(parsedB)) bills = parsedB;
    }
  } catch {
    // Ignore localStorage read errors
  }
  return { credits, bills };
}

export function clearLegacyLocalCreditsAndBills(): void {
  try {
    localStorage.removeItem(CUSTOMERS_STORAGE_KEY);
    localStorage.removeItem(BILLS_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
