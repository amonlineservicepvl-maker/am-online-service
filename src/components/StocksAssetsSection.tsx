import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  Check,
  Laptop,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useShopAuth } from '../context/ShopAuthContext';
import {
  clearLegacyLocalInventory,
  createInventoryItemInFirestore,
  deleteInventoryItemInFirestore,
  loadLegacyLocalInventory,
  QUICK_ADD_STOCK_TEMPLATES,
  subscribeToShopInventory,
  updateInventoryItemInFirestore,
  type AssetCondition,
  type InventoryCategory,
  type ShopInventoryItem,
} from '../utils/shopInventory';
import {
  deleteShopInventoryOnServer,
  fetchShopWorkspace,
  saveShopInventoryOnServer,
} from '../utils/shopWorkspaceApi';

type InventoryFilter = 'all' | 'stock' | 'asset' | 'alerts';

function formatTimestamp(): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

export function StocksAssetsSection() {
  const { isFirebaseShopOwner, shopBearerToken } = useShopAuth();
  const [items, setItems] = useState<ShopInventoryItem[]>([]);
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const migratedLegacyRef = useRef(false);

  useEffect(() => {
    if (isFirebaseShopOwner) {
      const unsubscribe = subscribeToShopInventory((nextItems) => {
        setItems(nextItems);
      });

      if (!migratedLegacyRef.current) {
        migratedLegacyRef.current = true;
        const legacyItems = loadLegacyLocalInventory();
        if (legacyItems.length > 0) {
          Promise.all(legacyItems.map((item) => createInventoryItemInFirestore(item)))
            .then(() => clearLegacyLocalInventory())
            .catch(() => {
              // Retain local copy if migration fails
            });
        }
      }

      return () => unsubscribe();
    }

    if (shopBearerToken) {
      let active = true;
      fetchShopWorkspace(shopBearerToken)
        .then((ws) => {
          if (active) setItems(ws.inventory);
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

  // Add item form state
  const [name, setName] = useState('');
  const [type, setType] = useState<InventoryCategory>('stock');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('Packs');
  const [minThreshold, setMinThreshold] = useState('2');
  const [condition, setCondition] = useState<AssetCondition>('Working');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Inline row edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    type: InventoryCategory;
    quantity: string;
    unit: string;
    minThreshold: string;
    condition: AssetCondition;
    notes: string;
  } | null>(null);

  const handleAddItem = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setFormError('Please enter a stock or asset name.');
      return;
    }

    const parsedQty = Math.max(0, Number.parseInt(quantity || '0', 10) || 0);
    const parsedMin = Math.max(0, Number.parseInt(minThreshold || '0', 10) || 0);

    const newItem: ShopInventoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      type,
      quantity: parsedQty,
      unit: unit.trim() || (type === 'asset' ? 'Units' : 'Packs'),
      minThreshold: type === 'stock' ? parsedMin : 0,
      condition: type === 'asset' ? condition : 'Working',
      notes: notes.trim(),
      updatedAt: formatTimestamp(),
    };

    try {
      if (isFirebaseShopOwner) {
        await createInventoryItemInFirestore(newItem);
      } else if (shopBearerToken) {
        const withTs = { ...newItem, createdAtMillis: Date.now() };
        await saveShopInventoryOnServer(shopBearerToken, withTs);
        setItems((prev) => [withTs, ...prev]);
      }
      setFormError(null);
      setName('');
      setQuantity('1');
      setNotes('');
    } catch {
      setFormError('Could not save item to shop inventory.');
    }
  };

  const handleQuickAddTemplate = async (
    template: (typeof QUICK_ADD_STOCK_TEMPLATES)[number]
  ) => {
    const existing = items.find(
      (i) => i.name.toLowerCase() === template.name.toLowerCase()
    );
    if (existing) {
      setEditingId(existing.id);
      setEditDraft({
        name: existing.name,
        type: existing.type,
        quantity: String(existing.quantity),
        unit: existing.unit,
        minThreshold: String(existing.minThreshold),
        condition: existing.condition,
        notes: existing.notes,
      });
      return;
    }

    const created: ShopInventoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: template.name,
      type: template.type,
      quantity: 1,
      unit: template.unit,
      minThreshold: template.minThreshold,
      condition: 'Working',
      notes: '',
      updatedAt: formatTimestamp(),
    };

    try {
      if (isFirebaseShopOwner) {
        await createInventoryItemInFirestore(created);
      } else if (shopBearerToken) {
        const withTs = { ...created, createdAtMillis: Date.now() };
        await saveShopInventoryOnServer(shopBearerToken, withTs);
        setItems((prev) => [withTs, ...prev]);
      }
      setFormError(null);
    } catch {
      setFormError('Could not add template item.');
    }
  };

  const handleStepQuantity = async (id: string, delta: number) => {
    const target = items.find((i) => i.id === id);
    if (!target) return;
    const updatedItem: ShopInventoryItem = {
      ...target,
      quantity: Math.max(0, target.quantity + delta),
      updatedAt: formatTimestamp(),
    };
    try {
      if (isFirebaseShopOwner) {
        await updateInventoryItemInFirestore(updatedItem);
      } else if (shopBearerToken) {
        await saveShopInventoryOnServer(shopBearerToken, updatedItem);
        setItems((prev) => prev.map((row) => (row.id === id ? updatedItem : row)));
      }
    } catch {
      setFormError('Could not update stock quantity.');
    }
  };

  const startEditingRow = (item: ShopInventoryItem) => {
    setEditingId(item.id);
    setEditDraft({
      name: item.name,
      type: item.type,
      quantity: String(item.quantity),
      unit: item.unit,
      minThreshold: String(item.minThreshold),
      condition: item.condition,
      notes: item.notes,
    });
  };

  const saveRowEdit = async (id: string) => {
    if (!editDraft || editDraft.name.trim().length < 2) return;
    const existing = items.find((i) => i.id === id);
    const updatedItem: ShopInventoryItem = {
      id,
      name: editDraft.name.trim(),
      type: editDraft.type,
      quantity: Math.max(0, Number.parseInt(editDraft.quantity || '0', 10) || 0),
      unit: editDraft.unit.trim() || 'Units',
      minThreshold:
        editDraft.type === 'stock'
          ? Math.max(0, Number.parseInt(editDraft.minThreshold || '0', 10) || 0)
          : 0,
      condition: editDraft.type === 'asset' ? editDraft.condition : 'Working',
      notes: editDraft.notes.trim(),
      updatedAt: formatTimestamp(),
      createdAtMillis: existing?.createdAtMillis,
    };
    try {
      if (isFirebaseShopOwner) {
        await updateInventoryItemInFirestore(updatedItem);
      } else if (shopBearerToken) {
        await saveShopInventoryOnServer(shopBearerToken, updatedItem);
        setItems((prev) => prev.map((row) => (row.id === id ? updatedItem : row)));
      }
      setEditingId(null);
      setEditDraft(null);
    } catch {
      setFormError('Could not update item details.');
    }
  };

  const handleDeleteRow = async (id: string) => {
    try {
      if (isFirebaseShopOwner) {
        await deleteInventoryItemInFirestore(id);
      } else if (shopBearerToken) {
        await deleteShopInventoryOnServer(shopBearerToken, id);
        setItems((prev) => prev.filter((row) => row.id !== id));
      }
      if (editingId === id) {
        setEditingId(null);
        setEditDraft(null);
      }
    } catch {
      setFormError('Could not delete item.');
    }
  };

  const metrics = useMemo(() => {
    const stocksCount = items.filter((i) => i.type === 'stock').length;
    const assetsCount = items.filter((i) => i.type === 'asset').length;
    const alertsCount = items.filter(
      (i) =>
        (i.type === 'stock' && i.quantity <= i.minThreshold) ||
        (i.type === 'asset' && i.condition === 'Needs Service')
    ).length;
    return { total: items.length, stocksCount, assetsCount, alertsCount };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'stock' && item.type === 'stock') ||
        (filter === 'asset' && item.type === 'asset') ||
        (filter === 'alerts' &&
          ((item.type === 'stock' && item.quantity <= item.minThreshold) ||
            (item.type === 'asset' && item.condition === 'Needs Service')));
      if (!matchesFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        item.unit.toLowerCase().includes(q)
      );
    });
  }, [items, filter, searchQuery]);

  return (
    <section
      id="stocks"
      className="border-b border-slate-200 bg-white py-16 sm:py-20 print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header + Live Summary Strip */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-teal-700">
              <span>Shop Management</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span className="text-blue-700">Stocks &amp; Studio Assets</span>
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Shop Stock &amp; Equipment Asset Register
            </h2>
            <p className="mt-2.5 text-base text-slate-600">
              Track and update your daily consumable stocks (paper, ink, pouches, photo
              sheets) and shop assets (printers, scanners, PCs) with instant quantity
              updates and low-stock alerts.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 shrink-0">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
              <span className="text-[11px] font-medium text-slate-500">Tracked</span>
              <p className="font-display text-lg font-bold tabular-nums text-slate-900">
                {metrics.total}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
              <span className="text-[11px] font-medium text-slate-500">Shop Stocks</span>
              <p className="font-display text-lg font-bold tabular-nums text-blue-700">
                {metrics.stocksCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
              <span className="text-[11px] font-medium text-slate-500">Assets</span>
              <p className="font-display text-lg font-bold tabular-nums text-indigo-700">
                {metrics.assetsCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
              <span className="text-[11px] font-medium text-slate-500">Alerts</span>
              <p
                className={`font-display text-lg font-bold tabular-nums ${
                  metrics.alertsCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {metrics.alertsCount}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Add Stock / Asset Form + Quick-Add Templates */}
          <div className="space-y-6 lg:col-span-4">
            <form
              onSubmit={handleAddItem}
              noValidate
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
            >
              <h3 className="font-display text-base font-bold text-slate-900">
                Add Stock or Asset
              </h3>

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
                <div>
                  <label
                    htmlFor="inv-type"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Entry Type
                  </label>
                  <div
                    id="inv-type"
                    role="group"
                    aria-label="Choose Stock or Studio Asset"
                    className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-white p-1"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setType('stock');
                        setUnit('Packs');
                      }}
                      className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                        type === 'stock'
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Boxes className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Shop Stock</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setType('asset');
                        setUnit('Units');
                      }}
                      className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                        type === 'asset'
                          ? 'bg-indigo-700 text-white'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Laptop className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Studio Asset</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="inv-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Item / Machine Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="inv-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      type === 'stock'
                        ? 'e.g., A4 Paper Ream'
                        : 'e.g., Epson Colour Printer'
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="inv-qty"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Quantity
                    </label>
                    <input
                      id="inv-qty"
                      type="number"
                      min={0}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-unit"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Unit
                    </label>
                    <input
                      id="inv-unit"
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="Packs / Units"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                {type === 'stock' ? (
                  <div>
                    <label
                      htmlFor="inv-min"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Low-Stock Alert Level
                    </label>
                    <input
                      id="inv-min"
                      type="number"
                      min={0}
                      value={minThreshold}
                      onChange={(e) => setMinThreshold(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="inv-condition"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Equipment Condition
                    </label>
                    <select
                      id="inv-condition"
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as AssetCondition)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      <option value="Working">Working</option>
                      <option value="Needs Service">Needs Service</option>
                      <option value="Standby">Standby</option>
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="inv-notes"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Notes / Model / Shelf (Optional)
                  </label>
                  <input
                    id="inv-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Counter Shelf B or Serial No"
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Add to Register</span>
                </button>
              </div>
            </form>

            {/* Quick-Add Common Shop Items */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold text-slate-900">
                Quick-Add Common Shop Items
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Tap any item below to add it and update your real count.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {QUICK_ADD_STOCK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => handleQuickAddTemplate(tpl)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>{tpl.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Inventory & Asset Register */}
          <div className="lg:col-span-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div
                role="group"
                aria-label="Filter shop inventory"
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
              >
                {(
                  [
                    { id: 'all', label: 'All Items' },
                    { id: 'stock', label: 'Shop Stocks' },
                    { id: 'asset', label: 'Studio Assets' },
                    { id: 'alerts', label: 'Low / Service Alerts' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      filter === tab.id
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-60">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search stocks or assets..."
                  aria-label="Search shop stocks and assets"
                  className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-10 text-center">
                <Boxes className="h-9 w-9 text-slate-400" aria-hidden="true" />
                <h3 className="font-display mt-3 text-base font-bold text-slate-900">
                  {items.length === 0
                    ? 'No Stocks or Assets Added Yet'
                    : 'No matching items found'}
                </h3>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                  {items.length === 0
                    ? 'Use the form or Quick-Add buttons on the left to record your real paper stocks, ink bottles, pouches, printers, and computers.'
                    : 'Try clearing your search filter or switching to All Items.'}
                </p>
              </div>
            ) : (
              <div className="mt-5">
                {/* Mobile Card List */}
                <div className="space-y-3 sm:hidden">
                  {filteredItems.map((item) => {
                    const isLowStock =
                      item.type === 'stock' && item.quantity <= item.minThreshold;
                    const needsService =
                      item.type === 'asset' && item.condition === 'Needs Service';
                    const isEditing = editingId === item.id && editDraft !== null;

                    if (isEditing && editDraft) {
                      return (
                        <div
                          key={item.id}
                          className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/40 p-4"
                        >
                          <input
                            type="text"
                            value={editDraft.name}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, name: e.target.value })
                            }
                            aria-label="Edit item name"
                            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              min={0}
                              value={editDraft.quantity}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, quantity: e.target.value })
                              }
                              aria-label="Edit quantity"
                              className="min-h-[38px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                            />
                            <input
                              type="text"
                              value={editDraft.unit}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, unit: e.target.value })
                              }
                              aria-label="Edit unit"
                              className="min-h-[38px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          {editDraft.type === 'stock' ? (
                            <input
                              type="number"
                              min={0}
                              value={editDraft.minThreshold}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  minThreshold: e.target.value,
                                })
                              }
                              placeholder="Min alert threshold"
                              aria-label="Edit low-stock threshold"
                              className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                            />
                          ) : (
                            <select
                              value={editDraft.condition}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  condition: e.target.value as AssetCondition,
                                })
                              }
                              aria-label="Edit asset condition"
                              className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              <option value="Working">Working</option>
                              <option value="Needs Service">Needs Service</option>
                              <option value="Standby">Standby</option>
                            </select>
                          )}
                          <input
                            type="text"
                            value={editDraft.notes}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, notes: e.target.value })
                            }
                            placeholder="Notes / location..."
                            aria-label="Edit notes"
                            className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => saveRowEdit(item.id)}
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
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">{item.name}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {item.type === 'stock' ? 'Shop Stock' : 'Studio Asset'} ·{' '}
                              {item.type === 'stock' ? (
                                isLowStock ? (
                                  <span className="font-semibold text-amber-700">
                                    Low Stock
                                  </span>
                                ) : (
                                  <span className="font-semibold text-emerald-700">
                                    In Stock
                                  </span>
                                )
                              ) : needsService ? (
                                <span className="font-semibold text-amber-700">
                                  Needs Service
                                </span>
                              ) : (
                                <span className="font-semibold text-blue-700">
                                  {item.condition}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditingRow(item)}
                              aria-label={`Edit ${item.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-blue-700"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                          <span className="text-[11px] tabular-nums text-slate-500">
                            Updated {item.updatedAt}
                          </span>
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleStepQuantity(item.id, -1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-slate-50 text-slate-700"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="min-w-[60px] text-center text-xs font-bold tabular-nums text-slate-900">
                              {item.quantity} {item.unit}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStepQuantity(item.id, 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-slate-50 text-slate-700"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white sm:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="py-3 px-4 font-semibold">Item &amp; Details</th>
                          <th className="py-3 px-3 font-semibold">Category</th>
                          <th className="py-3 px-3 font-semibold">Quantity</th>
                          <th className="py-3 px-3 font-semibold">Status</th>
                          <th className="py-3 px-4 text-right font-semibold">Update</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredItems.map((item) => {
                          const isLowStock =
                            item.type === 'stock' && item.quantity <= item.minThreshold;
                          const needsService =
                            item.type === 'asset' && item.condition === 'Needs Service';
                          const isEditing = editingId === item.id && editDraft !== null;

                          if (isEditing && editDraft) {
                            return (
                              <tr key={item.id} className="bg-blue-50/40">
                                <td className="p-3" colSpan={4}>
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                                    <input
                                      type="text"
                                      value={editDraft.name}
                                      onChange={(e) =>
                                        setEditDraft({ ...editDraft, name: e.target.value })
                                      }
                                      aria-label="Edit item name"
                                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 sm:col-span-2"
                                    />
                                    <div className="flex gap-1.5">
                                      <input
                                        type="number"
                                        min={0}
                                        value={editDraft.quantity}
                                        onChange={(e) =>
                                          setEditDraft({
                                            ...editDraft,
                                            quantity: e.target.value,
                                          })
                                        }
                                        aria-label="Edit quantity"
                                        className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
                                      />
                                      <input
                                        type="text"
                                        value={editDraft.unit}
                                        onChange={(e) =>
                                          setEditDraft({ ...editDraft, unit: e.target.value })
                                        }
                                        aria-label="Edit unit"
                                        className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                      />
                                    </div>
                                    {editDraft.type === 'stock' ? (
                                      <input
                                        type="number"
                                        min={0}
                                        value={editDraft.minThreshold}
                                        onChange={(e) =>
                                          setEditDraft({
                                            ...editDraft,
                                            minThreshold: e.target.value,
                                          })
                                        }
                                        placeholder="Min alert"
                                        aria-label="Edit low-stock threshold"
                                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                                      />
                                    ) : (
                                      <select
                                        value={editDraft.condition}
                                        onChange={(e) =>
                                          setEditDraft({
                                            ...editDraft,
                                            condition: e.target.value as AssetCondition,
                                          })
                                        }
                                        aria-label="Edit asset condition"
                                        className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                      >
                                        <option value="Working">Working</option>
                                        <option value="Needs Service">Needs Service</option>
                                        <option value="Standby">Standby</option>
                                      </select>
                                    )}
                                    <input
                                      type="text"
                                      value={editDraft.notes}
                                      onChange={(e) =>
                                        setEditDraft({ ...editDraft, notes: e.target.value })
                                      }
                                      placeholder="Notes / location..."
                                      aria-label="Edit notes"
                                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                                    />
                                  </div>
                                </td>
                                <td className="p-3 text-right align-top">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => saveRowEdit(item.id)}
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
                            <tr key={item.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-900">{item.name}</p>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  {item.notes ? `${item.notes} · ` : ''}Updated{' '}
                                  <span className="tabular-nums">{item.updatedAt}</span>
                                </p>
                              </td>
                              <td className="py-3 px-3 text-slate-600">
                                {item.type === 'stock' ? 'Shop Stock' : 'Studio Asset'}
                              </td>
                              <td className="py-3 px-3">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleStepQuantity(item.id, -1)}
                                    aria-label={`Decrease quantity of ${item.name}`}
                                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                  >
                                    <Minus className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                  <span className="min-w-[56px] text-center font-bold tabular-nums text-slate-900">
                                    {item.quantity} {item.unit}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleStepQuantity(item.id, 1)}
                                    aria-label={`Increase quantity of ${item.name}`}
                                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                  >
                                    <Plus className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                {item.type === 'stock' ? (
                                  isLowStock ? (
                                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                      <AlertTriangle
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Low Stock</span>
                                    </span>
                                  ) : (
                                    <span className="font-semibold text-emerald-700">
                                      In Stock
                                    </span>
                                  )
                                ) : needsService ? (
                                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                    <AlertTriangle
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Needs Service</span>
                                  </span>
                                ) : (
                                  <span className="font-semibold text-blue-700">
                                    {item.condition}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => startEditingRow(item)}
                                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                                  >
                                    <Pencil className="h-3 w-3" aria-hidden="true" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRow(item.id)}
                                    aria-label={`Remove ${item.name}`}
                                    className="inline-flex items-center text-slate-400 hover:text-red-700"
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
