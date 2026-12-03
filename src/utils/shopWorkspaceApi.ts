import type { CustomerCreditRecord, SavedBillRecord } from './customerCredits';
import type { NalavariyamRecord } from './nalavariyamRecords';
import type { ShopInventoryItem } from './shopInventory';

export interface ShopWorkspaceSnapshot {
  credits: Record<string, CustomerCreditRecord>;
  bills: SavedBillRecord[];
  inventory: ShopInventoryItem[];
  nalavariyam: NalavariyamRecord[];
}

function authHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchShopWorkspace(
  token: string
): Promise<ShopWorkspaceSnapshot> {
  const res = await fetch('/api/shop-data/workspace', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Unable to load shop workspace data.');
  }
  const data = (await res.json()) as Partial<ShopWorkspaceSnapshot>;
  const bills = Array.isArray(data.bills) ? data.bills : [];
  bills.sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
  const inventory = Array.isArray(data.inventory) ? data.inventory : [];
  inventory.sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
  const nalavariyam = Array.isArray(data.nalavariyam) ? data.nalavariyam : [];
  nalavariyam.sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));

  return {
    credits: data.credits && typeof data.credits === 'object' ? data.credits : {},
    bills,
    inventory,
    nalavariyam,
  };
}

export async function saveShopCreditOnServer(
  token: string,
  record: CustomerCreditRecord
): Promise<void> {
  const res = await fetch(
    `/api/shop-data/credits/${encodeURIComponent(record.phone)}`,
    {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify(record),
    }
  );
  if (!res.ok) throw new Error('Failed to save credit.');
}

export async function deleteShopCreditOnServer(
  token: string,
  phone: string
): Promise<void> {
  const res = await fetch(`/api/shop-data/credits/${encodeURIComponent(phone)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to delete credit.');
}

export async function saveShopBillOnServer(
  token: string,
  bill: SavedBillRecord
): Promise<void> {
  const res = await fetch(
    `/api/shop-data/bills/${encodeURIComponent(bill.billNo)}`,
    {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify({
        ...bill,
        createdAtMillis: bill.createdAtMillis ?? Date.now(),
      }),
    }
  );
  if (!res.ok) throw new Error('Failed to save bill.');
}

export async function deleteShopBillOnServer(
  token: string,
  billNo: string
): Promise<void> {
  const res = await fetch(`/api/shop-data/bills/${encodeURIComponent(billNo)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to delete bill.');
}

export async function saveShopInventoryOnServer(
  token: string,
  item: ShopInventoryItem
): Promise<void> {
  const res = await fetch(
    `/api/shop-data/inventory/${encodeURIComponent(item.id)}`,
    {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify({
        ...item,
        createdAtMillis: item.createdAtMillis ?? Date.now(),
      }),
    }
  );
  if (!res.ok) throw new Error('Failed to save inventory item.');
}

export async function deleteShopInventoryOnServer(
  token: string,
  id: string
): Promise<void> {
  const res = await fetch(`/api/shop-data/inventory/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to delete inventory item.');
}

export async function saveNalavariyamOnServer(
  token: string,
  record: NalavariyamRecord
): Promise<void> {
  const res = await fetch(
    `/api/shop-data/nalavariyam/${encodeURIComponent(record.id)}`,
    {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify({
        ...record,
        createdAtMillis: record.createdAtMillis ?? Date.now(),
      }),
    }
  );
  if (!res.ok) throw new Error('Failed to save Nalavariyam record.');
}

export async function deleteNalavariyamOnServer(
  token: string,
  id: string
): Promise<void> {
  const res = await fetch(`/api/shop-data/nalavariyam/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to delete Nalavariyam record.');
}
