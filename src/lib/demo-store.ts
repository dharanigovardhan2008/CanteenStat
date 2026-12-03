import {
  closeDayAndRecordWaste,
  reopenClosedDay,
  validateAndApplyBill,
} from './canteen-math';
import { buildDemoSeedWorkspace, getTodayDateString } from './seed-data';
import type {
  Canteen,
  CanteenMember,
  CanteenWorkspaceState,
  PaymentMode,
  Product,
  StaffRole,
} from '../types/canteen';

export const DEMO_WORKSPACE_STORAGE_KEY = 'canteenstat_demo_workspace_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserStorage(override?: StorageLike | null): StorageLike | null {
  if (override !== undefined) return override;
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return null;
}

export function isJsonResponse(res: Pick<Response, 'ok' | 'headers'>): boolean {
  if (!res.ok) return false;
  const contentType = res.headers?.get('content-type') || '';
  return contentType.toLowerCase().includes('application/json');
}

export function saveLocalDemoWorkspace(
  state: CanteenWorkspaceState,
  storageOverride?: StorageLike | null
): void {
  const storage = getBrowserStorage(storageOverride);
  if (!storage) return;
  try {
    storage.setItem(DEMO_WORKSPACE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadLocalDemoWorkspace(
  todayDate = getTodayDateString(),
  storageOverride?: StorageLike | null
): CanteenWorkspaceState {
  const storage = getBrowserStorage(storageOverride);
  if (storage) {
    try {
      const raw = storage.getItem(DEMO_WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CanteenWorkspaceState;
        if (parsed && parsed.canteen && Array.isArray(parsed.products)) {
          return parsed;
        }
      }
    } catch {
      // Fall through to fresh seed
    }
  }
  const seeded = buildDemoSeedWorkspace(
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    todayDate
  );
  saveLocalDemoWorkspace(seeded, storage);
  return seeded;
}

export function resetLocalDemoWorkspace(
  todayDate = getTodayDateString(),
  storageOverride?: StorageLike | null
): CanteenWorkspaceState {
  const seeded = buildDemoSeedWorkspace(
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    todayDate
  );
  saveLocalDemoWorkspace(seeded, storageOverride);
  return seeded;
}

export function upsertLocalDemoProduct(
  ws: CanteenWorkspaceState,
  body: Partial<Product> & {
    id?: string;
    name: string;
    category: string;
    price: number;
    type: 'DAILY' | 'STOCK';
  },
  storageOverride?: StorageLike | null
): { product: Product; workspace: CanteenWorkspaceState } {
  const now = new Date().toISOString();
  const existing = body.id ? ws.products.find((p) => p.id === body.id) : undefined;

  if (!existing) {
    const product: Product = {
      id: body.id || `prod_${Date.now()}`,
      canteenId: ws.canteen.id,
      ownerId: ws.canteen.ownerId,
      name: body.name.trim(),
      category: body.category.trim(),
      price: Math.max(0, Number(body.price)),
      costPrice: Math.max(0, Number(body.costPrice ?? Math.round(Number(body.price) * 0.55))),
      type: body.type === 'STOCK' ? 'STOCK' : 'DAILY',
      stockQty: body.type === 'STOCK' ? Math.max(0, Number(body.stockQty || 0)) : 0,
      lowStockLevel:
        body.type === 'STOCK'
          ? Math.max(0, Number(body.lowStockLevel ?? ws.canteen.defaultLowStockLevel))
          : 0,
      active: body.active !== false,
      createdAt: now,
      updatedAt: now,
    };

    const nextMovements =
      product.type === 'STOCK' && product.stockQty > 0
        ? [
            {
              id: `sm_${Date.now()}`,
              canteenId: ws.canteen.id,
              ownerId: ws.canteen.ownerId,
              productId: product.id,
              productName: product.name,
              movementType: 'RESTOCK' as const,
              qtyDelta: product.stockQty,
              balanceAfter: product.stockQty,
              createdAt: now,
            },
            ...ws.stockMovements,
          ]
        : ws.stockMovements;

    const nextWs: CanteenWorkspaceState = {
      ...ws,
      products: [product, ...ws.products],
      stockMovements: nextMovements,
    };
    saveLocalDemoWorkspace(nextWs, storageOverride);
    return { product, workspace: nextWs };
  }

  const nextStock =
    typeof body.stockQty === 'number' ? Math.max(0, body.stockQty) : existing.stockQty;
  const updated: Product = {
    ...existing,
    name: body.name !== undefined ? body.name.trim() : existing.name,
    category: body.category !== undefined ? body.category.trim() : existing.category,
    price: body.price !== undefined ? Math.max(0, Number(body.price)) : existing.price,
    costPrice:
      body.costPrice !== undefined ? Math.max(0, Number(body.costPrice)) : existing.costPrice,
    type: body.type === 'DAILY' || body.type === 'STOCK' ? body.type : existing.type,
    stockQty: nextStock,
    lowStockLevel:
      body.lowStockLevel !== undefined
        ? Math.max(0, Number(body.lowStockLevel))
        : existing.lowStockLevel,
    active: body.active !== undefined ? Boolean(body.active) : existing.active,
    updatedAt: now,
  };

  const nextMovements =
    updated.type === 'STOCK' && nextStock !== existing.stockQty
      ? [
          {
            id: `sm_${Date.now()}`,
            canteenId: ws.canteen.id,
            ownerId: ws.canteen.ownerId,
            productId: updated.id,
            productName: updated.name,
            movementType:
              nextStock > existing.stockQty ? ('RESTOCK' as const) : ('ADJUSTMENT' as const),
            qtyDelta: nextStock - existing.stockQty,
            balanceAfter: nextStock,
            createdAt: now,
          },
          ...ws.stockMovements,
        ]
      : ws.stockMovements;

  const nextWs: CanteenWorkspaceState = {
    ...ws,
    products: ws.products.map((p) => (p.id === updated.id ? updated : p)),
    stockMovements: nextMovements,
  };
  saveLocalDemoWorkspace(nextWs, storageOverride);
  return { product: updated, workspace: nextWs };
}

export function deleteLocalDemoProduct(
  ws: CanteenWorkspaceState,
  productId: string,
  storageOverride?: StorageLike | null
): CanteenWorkspaceState {
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    products: ws.products.filter((p) => p.id !== productId),
  };
  saveLocalDemoWorkspace(nextWs, storageOverride);
  return nextWs;
}

export function startDayLocalDemo(
  ws: CanteenWorkspaceState,
  targetDate: string,
  items: Array<{ productId: string; producedQty: number; suggestedQty?: number }>,
  storageOverride?: StorageLike | null
): CanteenWorkspaceState {
  const nowIso = new Date().toISOString();
  const existingForDate = new Map(
    ws.dailyMenus.filter((m) => m.date === targetDate).map((m) => [m.productId, m])
  );

  const nextTodayMenus = items
    .filter((item) => item.producedQty >= 0)
    .map((item) => {
      const prod = ws.products.find((p) => p.id === item.productId);
      const prev = existingForDate.get(item.productId);
      const soldQty = prev?.soldQty || 0;
      const producedQty = Math.max(soldQty, Math.round(item.producedQty));
      const remainingQty = Math.max(0, producedQty - soldQty);
      return {
        id: `dm_${targetDate}_${item.productId}`,
        canteenId: ws.canteen.id,
        ownerId: ws.canteen.ownerId,
        date: targetDate,
        productId: item.productId,
        productName: prod?.name || prev?.productName || 'Item',
        producedQty,
        soldQty,
        remainingQty,
        suggestedQty: item.suggestedQty ?? prev?.suggestedQty,
        soldOutAt: remainingQty === 0 && producedQty > 0 ? prev?.soldOutAt || nowIso : undefined,
      };
    });

  const todayBills = ws.bills.filter((b) => b.date === targetDate);
  const prevClosing = ws.dayClosings.find((c) => c.date === targetDate);
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    dailyMenus: [...ws.dailyMenus.filter((m) => m.date !== targetDate), ...nextTodayMenus],
    dayClosings: [
      ...ws.dayClosings.filter((c) => c.date !== targetDate),
      {
        date: targetDate,
        canteenId: ws.canteen.id,
        ownerId: ws.canteen.ownerId,
        status: 'OPEN',
        totalBills: todayBills.length,
        totalRevenue: todayBills.reduce((s, b) => s + b.total, 0),
        totalItemsSold: todayBills.reduce((s, b) => s + b.itemCount, 0),
        totalWasteQty: 0,
        totalWasteCost: 0,
        openedAt: prevClosing?.openedAt || nowIso,
      },
    ],
  };

  saveLocalDemoWorkspace(nextWs, storageOverride);
  return nextWs;
}

export function submitLocalDemoBill(
  ws: CanteenWorkspaceState,
  params: {
    date: string;
    paymentMode: PaymentMode;
    discount: number;
    cart: Array<{ productId: string; qty: number }>;
    cashierName: string;
    cashierUid: string;
  },
  storageOverride?: StorageLike | null
) {
  const closing = ws.dayClosings.find((c) => c.date === params.date);
  const dayStatus = closing?.status || 'OPEN';
  const nowIso = new Date().toISOString();
  const billId = `bill_${Date.now()}`;
  const billNumber = `CS-${1001 + ws.bills.length}`;

  const result = validateAndApplyBill({
    canteenId: ws.canteen.id,
    ownerId: ws.canteen.ownerId,
    date: params.date,
    nowIso,
    billId,
    billNumber,
    paymentMode: params.paymentMode === 'CASH' ? 'CASH' : 'UPI',
    discount: Number(params.discount || 0),
    taxRate: ws.canteen.taxRate,
    cashierUid: params.cashierUid || ws.canteen.ownerId,
    cashierName: params.cashierName || 'Counter Staff',
    cart: params.cart,
    products: ws.products,
    dailyMenus: ws.dailyMenus,
    dayStatus,
  });

  const nextBills = [result.bill, ...ws.bills];
  const todayBills = nextBills.filter((b) => b.date === params.date);
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    products: result.updatedProducts,
    dailyMenus: result.updatedDailyMenus,
    bills: nextBills,
    stockMovements: [...result.newStockMovements, ...ws.stockMovements],
    dayClosings: [
      ...ws.dayClosings.filter((c) => c.date !== params.date),
      {
        date: params.date,
        canteenId: ws.canteen.id,
        ownerId: ws.canteen.ownerId,
        status: 'OPEN',
        totalBills: todayBills.length,
        totalRevenue: Math.round(todayBills.reduce((s, b) => s + b.total, 0) * 100) / 100,
        totalItemsSold: todayBills.reduce((s, b) => s + b.itemCount, 0),
        totalWasteQty: 0,
        totalWasteCost: 0,
        openedAt: closing?.openedAt || nowIso,
      },
    ],
  };

  saveLocalDemoWorkspace(nextWs, storageOverride);
  return {
    bill: result.bill,
    newlySoldOutProductIds: result.newlySoldOutProductIds,
    workspace: nextWs,
  };
}

export function closeDayLocalDemo(
  ws: CanteenWorkspaceState,
  targetDate: string,
  storageOverride?: StorageLike | null
) {
  const closed = closeDayAndRecordWaste({
    canteenId: ws.canteen.id,
    ownerId: ws.canteen.ownerId,
    date: targetDate,
    nowIso: new Date().toISOString(),
    products: ws.products,
    dailyMenus: ws.dailyMenus,
    bills: ws.bills,
    existingWasteRecords: ws.wasteRecords,
    existingClosings: ws.dayClosings,
  });
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    wasteRecords: closed.wasteRecords,
    dayClosings: closed.dayClosings,
  };
  saveLocalDemoWorkspace(nextWs, storageOverride);
  return { dayClosing: closed.dayClosing, workspace: nextWs };
}

export function reopenDayLocalDemo(
  ws: CanteenWorkspaceState,
  targetDate: string,
  storageOverride?: StorageLike | null
) {
  const reopened = reopenClosedDay({
    date: targetDate,
    nowIso: new Date().toISOString(),
    existingWasteRecords: ws.wasteRecords,
    existingClosings: ws.dayClosings,
    canteenId: ws.canteen.id,
    ownerId: ws.canteen.ownerId,
  });
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    wasteRecords: reopened.wasteRecords,
    dayClosings: reopened.dayClosings,
  };
  saveLocalDemoWorkspace(nextWs, storageOverride);
  return { dayClosing: reopened.dayClosing, workspace: nextWs };
}

export function updateLocalDemoSettings(
  ws: CanteenWorkspaceState,
  updates: Partial<Canteen>,
  storageOverride?: StorageLike | null
): CanteenWorkspaceState {
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    canteen: {
      ...ws.canteen,
      name: updates.name !== undefined ? updates.name.trim() : ws.canteen.name,
      campus: updates.campus !== undefined ? updates.campus.trim() : ws.canteen.campus,
      taxRate:
        updates.taxRate !== undefined ? Math.max(0, Number(updates.taxRate)) : ws.canteen.taxRate,
      defaultLowStockLevel:
        updates.defaultLowStockLevel !== undefined
          ? Math.max(0, Number(updates.defaultLowStockLevel))
          : ws.canteen.defaultLowStockLevel,
      updatedAt: new Date().toISOString(),
    },
  };
  saveLocalDemoWorkspace(nextWs, storageOverride);
  return nextWs;
}

export function addLocalDemoMember(
  ws: CanteenWorkspaceState,
  member: { name: string; email: string; role: StaffRole },
  storageOverride?: StorageLike | null
): CanteenWorkspaceState {
  if (!member.name.trim() || !member.email.trim() || !member.role) {
    throw new Error('Name, email, and role are required.');
  }
  const newMember: CanteenMember = {
    id: `mem_${Date.now()}`,
    canteenId: ws.canteen.id,
    ownerId: ws.canteen.ownerId,
    uid: `staff_${Date.now()}`,
    name: member.name.trim(),
    email: member.email.trim(),
    role: member.role,
    active: true,
    createdAt: new Date().toISOString(),
  };
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    members: [...ws.members, newMember],
  };
  saveLocalDemoWorkspace(nextWs, storageOverride);
  return nextWs;
}

export function toggleLocalDemoMember(
  ws: CanteenWorkspaceState,
  memberId: string,
  active: boolean,
  storageOverride?: StorageLike | null
): CanteenWorkspaceState {
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    members: ws.members.map((m) => (m.id === memberId ? { ...m, active } : m)),
  };
  saveLocalDemoWorkspace(nextWs, storageOverride);
  return nextWs;
}

export function removeLocalDemoMember(
  ws: CanteenWorkspaceState,
  memberId: string,
  storageOverride?: StorageLike | null
): CanteenWorkspaceState {
  const nextWs: CanteenWorkspaceState = {
    ...ws,
    members: ws.members.filter((m) => m.id !== memberId),
  };
  saveLocalDemoWorkspace(nextWs, storageOverride);
  return nextWs;
}
