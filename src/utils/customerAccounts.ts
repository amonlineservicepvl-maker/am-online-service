import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { SavedBillRecord } from './customerCredits';

export type ServiceRequestStatus = 'Pending' | 'In Progress' | 'Ready' | 'Completed';

export interface CustomerProfile {
  uid: string;
  email: string;
  name: string;
  phone: string;
  village: string;
  role: 'customer';
  createdAt: string;
}

export interface ServiceRequestRecord {
  id: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  notes: string;
  status: ServiceRequestStatus;
  createdAt: string;
  createdAtMillis?: number;
}

const USERS_COLLECTION = 'users';
const REQUESTS_COLLECTION = 'service_requests';
const BILLS_COLLECTION = 'bills';

export function subscribeToOwnCustomerProfile(
  uid: string,
  onUpdate: (profile: CustomerProfile | null) => void
): Unsubscribe {
  const path = `${USERS_COLLECTION}/${uid}`;
  return onSnapshot(
    doc(db, USERS_COLLECTION, uid),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      onUpdate({
        uid: typeof d.uid === 'string' ? d.uid : snap.id,
        email: typeof d.email === 'string' ? d.email : '',
        name: typeof d.name === 'string' ? d.name : 'Customer',
        phone: typeof d.phone === 'string' ? d.phone : '',
        village: typeof d.village === 'string' ? d.village : '',
        role: 'customer',
        createdAt: typeof d.createdAt === 'string' ? d.createdAt : '',
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveCustomerProfileInFirestore(
  profile: CustomerProfile,
  alreadyExists: boolean
): Promise<void> {
  const cleanPhone = profile.phone.replace(/\D/g, '').slice(0, 15);
  const path = `${USERS_COLLECTION}/${profile.uid}`;
  const mutableFields = {
    email: profile.email.trim().slice(0, 160),
    name: profile.name.trim().slice(0, 100),
    phone: cleanPhone,
    village: profile.village.trim().slice(0, 120),
    updatedAtTs: serverTimestamp(),
  };

  try {
    if (alreadyExists) {
      await updateDoc(doc(db, USERS_COLLECTION, profile.uid), mutableFields);
    } else {
      await setDoc(doc(db, USERS_COLLECTION, profile.uid), {
        uid: profile.uid,
        role: 'customer',
        createdAt: (profile.createdAt.trim() || 'Today').slice(0, 40),
        createdAtTs: serverTimestamp(),
        ...mutableFields,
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

export function subscribeToAllCustomerProfiles(
  onUpdate: (profiles: CustomerProfile[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, USERS_COLLECTION),
    (snapshot) => {
      const list: CustomerProfile[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          uid: typeof d.uid === 'string' ? d.uid : docSnap.id,
          email: typeof d.email === 'string' ? d.email : '',
          name: typeof d.name === 'string' ? d.name : 'Customer',
          phone: typeof d.phone === 'string' ? d.phone : '',
          village: typeof d.village === 'string' ? d.village : '',
          role: 'customer',
          createdAt: typeof d.createdAt === 'string' ? d.createdAt : '',
        };
      });
      list.sort((a, b) => a.name.localeCompare(b.name));
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, USERS_COLLECTION);
    }
  );
}

export function subscribeToCustomerServiceRequests(
  uid: string,
  onUpdate: (requests: ServiceRequestRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, REQUESTS_COLLECTION),
    where('customerUid', '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ServiceRequestRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const tsMillis =
          d.createdAtTs && typeof d.createdAtTs.toMillis === 'function'
            ? d.createdAtTs.toMillis()
            : 0;
        return {
          id: typeof d.id === 'string' ? d.id : docSnap.id,
          customerUid: typeof d.customerUid === 'string' ? d.customerUid : uid,
          customerName: typeof d.customerName === 'string' ? d.customerName : 'Customer',
          customerPhone: typeof d.customerPhone === 'string' ? d.customerPhone : '',
          serviceName: typeof d.serviceName === 'string' ? d.serviceName : 'Service',
          notes: typeof d.notes === 'string' ? d.notes : '',
          status:
            d.status === 'In Progress' ||
            d.status === 'Ready' ||
            d.status === 'Completed'
              ? d.status
              : 'Pending',
          createdAt: typeof d.createdAt === 'string' ? d.createdAt : '',
          createdAtMillis: tsMillis,
        };
      });
      list.sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, REQUESTS_COLLECTION);
    }
  );
}

export function subscribeToAllServiceRequests(
  onUpdate: (requests: ServiceRequestRecord[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, REQUESTS_COLLECTION),
    (snapshot) => {
      const list: ServiceRequestRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const tsMillis =
          d.createdAtTs && typeof d.createdAtTs.toMillis === 'function'
            ? d.createdAtTs.toMillis()
            : 0;
        return {
          id: typeof d.id === 'string' ? d.id : docSnap.id,
          customerUid: typeof d.customerUid === 'string' ? d.customerUid : '',
          customerName: typeof d.customerName === 'string' ? d.customerName : 'Customer',
          customerPhone: typeof d.customerPhone === 'string' ? d.customerPhone : '',
          serviceName: typeof d.serviceName === 'string' ? d.serviceName : 'Service',
          notes: typeof d.notes === 'string' ? d.notes : '',
          status:
            d.status === 'In Progress' ||
            d.status === 'Ready' ||
            d.status === 'Completed'
              ? d.status
              : 'Pending',
          createdAt: typeof d.createdAt === 'string' ? d.createdAt : '',
          createdAtMillis: tsMillis,
        };
      });
      list.sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, REQUESTS_COLLECTION);
    }
  );
}

export async function createServiceRequestInFirestore(
  request: Omit<ServiceRequestRecord, 'status' | 'createdAtMillis'>
): Promise<void> {
  const safeId = request.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const cleanPhone = request.customerPhone.replace(/\D/g, '').slice(0, 15);
  const path = `${REQUESTS_COLLECTION}/${safeId}`;
  try {
    await setDoc(doc(db, REQUESTS_COLLECTION, safeId), {
      id: safeId,
      customerUid: request.customerUid,
      customerName: request.customerName.trim().slice(0, 100),
      customerPhone: cleanPhone,
      serviceName: request.serviceName.trim().slice(0, 140),
      notes: request.notes.trim().slice(0, 500),
      status: 'Pending',
      createdAt: (request.createdAt.trim() || 'Today').slice(0, 64),
      createdAtTs: serverTimestamp(),
      updatedAtTs: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateServiceRequestStatusInFirestore(
  id: string,
  status: ServiceRequestStatus,
  notes: string
): Promise<void> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `${REQUESTS_COLLECTION}/${safeId}`;
  try {
    await updateDoc(doc(db, REQUESTS_COLLECTION, safeId), {
      status,
      notes: notes.trim().slice(0, 500),
      updatedAtTs: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteServiceRequestInFirestore(id: string): Promise<void> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `${REQUESTS_COLLECTION}/${safeId}`;
  try {
    await deleteDoc(doc(db, REQUESTS_COLLECTION, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToCustomerOwnBills(
  uid: string,
  onUpdate: (bills: SavedBillRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, BILLS_COLLECTION),
    where('customerUid', '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const next: SavedBillRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const tsMillis =
          d.updatedAtTs && typeof d.updatedAtTs.toMillis === 'function'
            ? d.updatedAtTs.toMillis()
            : d.createdAtTs && typeof d.createdAtTs.toMillis === 'function'
              ? d.createdAtTs.toMillis()
              : 0;
        const items = Array.isArray(d.items)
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
          customerUid: typeof d.customerUid === 'string' ? d.customerUid : uid,
          customerPhone: typeof d.customerPhone === 'string' ? d.customerPhone : '',
          customerName:
            typeof d.customerName === 'string' ? d.customerName : 'Customer',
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

// Unified Service Enquiries (Service Counter modals, Contact Form, Mobile-Only Customers)
export type ServiceEnquirySource =
  | 'Service Counter'
  | 'Contact Form'
  | 'Mobile Customer Portal'
  | 'Google Customer Portal';

export type ServiceEnquiryLoginType = 'mobile' | 'guest' | 'google';

export interface ServiceEnquiryRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  village: string;
  serviceCategory: string;
  serviceName: string;
  notes: string;
  source: ServiceEnquirySource;
  loginType: ServiceEnquiryLoginType;
  customerUid: string;
  status: ServiceRequestStatus;
  createdAt: string;
  createdAtMillis?: number;
}

const ENQUIRIES_COLLECTION = 'service_enquiries';
const MOBILE_ENQUIRIES_STORAGE_PREFIX = 'am_mobile_enquiries_v1_';

export async function createServiceEnquiryInFirestore(
  enquiry: Omit<ServiceEnquiryRecord, 'status' | 'createdAtMillis'>
): Promise<void> {
  const safeId = enquiry.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const cleanPhone = enquiry.customerPhone.replace(/\D/g, '').slice(0, 15);
  const path = `${ENQUIRIES_COLLECTION}/${safeId}`;
  try {
    await setDoc(doc(db, ENQUIRIES_COLLECTION, safeId), {
      id: safeId,
      customerName: enquiry.customerName.trim().slice(0, 100),
      customerPhone: cleanPhone,
      village: enquiry.village.trim().slice(0, 120),
      serviceCategory: enquiry.serviceCategory.trim().slice(0, 120),
      serviceName: enquiry.serviceName.trim().slice(0, 140),
      notes: enquiry.notes.trim().slice(0, 500),
      source: enquiry.source,
      loginType: enquiry.loginType,
      customerUid: enquiry.customerUid.trim().slice(0, 128),
      status: 'Pending',
      createdAt: (enquiry.createdAt.trim() || 'Today').slice(0, 64),
      createdAtTs: serverTimestamp(),
      updatedAtTs: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToAllServiceEnquiries(
  onUpdate: (enquiries: ServiceEnquiryRecord[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, ENQUIRIES_COLLECTION),
    (snapshot) => {
      const list: ServiceEnquiryRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const tsMillis =
          d.createdAtTs && typeof d.createdAtTs.toMillis === 'function'
            ? d.createdAtTs.toMillis()
            : 0;
        const source: ServiceEnquirySource =
          d.source === 'Contact Form' ||
          d.source === 'Mobile Customer Portal' ||
          d.source === 'Google Customer Portal'
            ? d.source
            : 'Service Counter';
        const loginType: ServiceEnquiryLoginType =
          d.loginType === 'mobile' || d.loginType === 'google' ? d.loginType : 'guest';
        return {
          id: typeof d.id === 'string' ? d.id : docSnap.id,
          customerName: typeof d.customerName === 'string' ? d.customerName : 'Customer',
          customerPhone: typeof d.customerPhone === 'string' ? d.customerPhone : '',
          village: typeof d.village === 'string' ? d.village : '',
          serviceCategory:
            typeof d.serviceCategory === 'string' ? d.serviceCategory : '',
          serviceName: typeof d.serviceName === 'string' ? d.serviceName : 'Service',
          notes: typeof d.notes === 'string' ? d.notes : '',
          source,
          loginType,
          customerUid: typeof d.customerUid === 'string' ? d.customerUid : '',
          status:
            d.status === 'In Progress' ||
            d.status === 'Ready' ||
            d.status === 'Completed'
              ? d.status
              : 'Pending',
          createdAt: typeof d.createdAt === 'string' ? d.createdAt : '',
          createdAtMillis: tsMillis,
        };
      });
      list.sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, ENQUIRIES_COLLECTION);
    }
  );
}

export async function updateServiceEnquiryStatusInFirestore(
  id: string,
  status: ServiceRequestStatus,
  notes: string
): Promise<void> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `${ENQUIRIES_COLLECTION}/${safeId}`;
  try {
    await updateDoc(doc(db, ENQUIRIES_COLLECTION, safeId), {
      status,
      notes: notes.trim().slice(0, 500),
      updatedAtTs: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteServiceEnquiryInFirestore(id: string): Promise<void> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `${ENQUIRIES_COLLECTION}/${safeId}`;
  try {
    await deleteDoc(doc(db, ENQUIRIES_COLLECTION, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function saveLocalMobileEnquiry(
  phone: string,
  record: ServiceEnquiryRecord
): ServiceEnquiryRecord[] {
  const cleanPhone = phone.replace(/\D/g, '');
  if (!cleanPhone) return [];
  const current = loadLocalMobileEnquiries(cleanPhone);
  const next = [record, ...current].slice(0, 30);
  try {
    localStorage.setItem(
      `${MOBILE_ENQUIRIES_STORAGE_PREFIX}${cleanPhone}`,
      JSON.stringify(next)
    );
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function loadLocalMobileEnquiries(phone: string): ServiceEnquiryRecord[] {
  const cleanPhone = phone.replace(/\D/g, '');
  if (!cleanPhone) return [];
  try {
    const raw = localStorage.getItem(`${MOBILE_ENQUIRIES_STORAGE_PREFIX}${cleanPhone}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
