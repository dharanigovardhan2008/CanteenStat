import type {
  Bill,
  BillItem,
  DailyMenuItem,
  DayClosing,
  PaymentMode,
  Product,
  StockMovement,
  WasteRecord,
} from '../types/canteen';

export interface CartLineInput {
  productId: string;
  qty: number;
}

export interface BillTotals {
  subtotal: number;
  discount: number;
  taxAmount: number;
  total: number;
  itemCount: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateBillTotals(
  items: Array<{ unitPrice: number; qty: number }>,
  discountAmount: number,
  taxRatePct: number
): BillTotals {
  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0)
  );
  const safeDiscount = Math.max(0, Math.min(subtotal, roundMoney(discountAmount || 0)));
  const taxable = Math.max(0, subtotal - safeDiscount);
  const taxAmount = roundMoney((taxable * Math.max(0, taxRatePct)) / 100);
  const total = roundMoney(taxable + taxAmount);
  const itemCount = items.reduce((sum, item) => sum + item.qty, 0);
  return { subtotal, discount: safeDiscount, taxAmount, total, itemCount };
}

export interface ApplyBillParams {
  canteenId: string;
  ownerId: string;
  date: string;
  nowIso: string;
  billId: string;
  billNumber: string;
  paymentMode: PaymentMode;
  discount: number;
  taxRate: number;
  cashierUid: string;
  cashierName: string;
  cart: CartLineInput[];
  products: Product[];
  dailyMenus: DailyMenuItem[];
  dayStatus: 'OPEN' | 'CLOSED';
}

export interface ApplyBillResult {
  bill: Bill;
  updatedProducts: Product[];
  updatedDailyMenus: DailyMenuItem[];
  newStockMovements: StockMovement[];
  newlySoldOutProductIds: string[];
}

export function validateAndApplyBill(params: ApplyBillParams): ApplyBillResult {
  if (params.dayStatus !== 'OPEN') {
    throw new Error('Day is currently closed. Reopen the day or Start Day before billing.');
  }
  if (!params.cart.length) {
    throw new Error('Add at least one item to the bill.');
  }

  const productMap = new Map(params.products.map((p) => [p.id, { ...p }]));
  const menuMap = new Map(
    params.dailyMenus
      .filter((m) => m.date === params.date)
      .map((m) => [m.productId, { ...m }])
  );

  // Merge duplicate product rows if any
  const mergedQty = new Map<string, number>();
  for (const line of params.cart) {
    if (!Number.isInteger(line.qty) || line.qty <= 0) {
      throw new Error('Item quantity must be a positive whole number.');
    }
    mergedQty.set(line.productId, (mergedQty.get(line.productId) || 0) + line.qty);
  }

  const billItems: BillItem[] = [];
  const newStockMovements: StockMovement[] = [];
  const newlySoldOutProductIds: string[] = [];

  for (const [productId, qty] of mergedQty.entries()) {
    const product = productMap.get(productId);
    if (!product || !product.active) {
      throw new Error(`Product ${productId} is not active or does not exist.`);
    }

    if (product.type === 'DAILY') {
      const menuEntry = menuMap.get(productId);
      if (!menuEntry) {
        throw new Error(`${product.name} has not been scheduled on today's menu.`);
      }
      if (menuEntry.remainingQty < qty) {
        throw new Error(
          `Only ${menuEntry.remainingQty} ${product.name} remaining today (requested ${qty}).`
        );
      }
      menuEntry.soldQty += qty;
      menuEntry.remainingQty = Math.max(0, menuEntry.producedQty - menuEntry.soldQty);
      if (menuEntry.remainingQty === 0 && !menuEntry.soldOutAt) {
        menuEntry.soldOutAt = params.nowIso;
        newlySoldOutProductIds.push(productId);
      }
      menuMap.set(productId, menuEntry);
    } else {
      if (product.stockQty < qty) {
        throw new Error(
          `Only ${product.stockQty} ${product.name} in stock (requested ${qty}).`
        );
      }
      product.stockQty -= qty;
      product.updatedAt = params.nowIso;
      productMap.set(productId, product);

      newStockMovements.push({
        id: `sm_${params.billId}_${productId}`,
        canteenId: params.canteenId,
        ownerId: params.ownerId,
        productId,
        productName: product.name,
        movementType: 'SALE',
        qtyDelta: -qty,
        balanceAfter: product.stockQty,
        referenceId: params.billId,
        createdAt: params.nowIso,
      });
    }

    billItems.push({
      id: `bi_${params.billId}_${productId}`,
      billId: params.billId,
      canteenId: params.canteenId,
      ownerId: params.ownerId,
      productId,
      productName: product.name,
      productType: product.type,
      qty,
      unitPrice: product.price,
      lineTotal: roundMoney(product.price * qty),
    });
  }

  const totals = calculateBillTotals(billItems, params.discount, params.taxRate);
  const bill: Bill = {
    id: params.billId,
    canteenId: params.canteenId,
    ownerId: params.ownerId,
    billNumber: params.billNumber,
    date: params.date,
    paymentMode: params.paymentMode,
    subtotal: totals.subtotal,
    discount: totals.discount,
    taxAmount: totals.taxAmount,
    total: totals.total,
    itemCount: totals.itemCount,
    cashierUid: params.cashierUid,
    cashierName: params.cashierName,
    createdAt: params.nowIso,
    items: billItems,
  };

  const updatedProducts = params.products.map((p) => productMap.get(p.id) || p);
  const updatedDailyMenus = params.dailyMenus.map((m) =>
    m.date === params.date ? menuMap.get(m.productId) || m : m
  );

  return {
    bill,
    updatedProducts,
    updatedDailyMenus,
    newStockMovements,
    newlySoldOutProductIds,
  };
}

export interface CloseDayPreviewItem {
  productId: string;
  productName: string;
  category: string;
  producedQty: number;
  soldQty: number;
  remainingQty: number;
  wasteQty: number;
  wastePct: number;
  wasteCost: number;
  soldOutAt?: string;
}

export interface CloseDayPreview {
  date: string;
  totalBills: number;
  totalRevenue: number;
  totalItemsSold: number;
  totalWasteQty: number;
  totalWasteCost: number;
  dailyRows: CloseDayPreviewItem[];
  stockRows: Array<{
    productId: string;
    productName: string;
    category: string;
    closingStock: number;
    lowStockLevel: number;
    isLowStock: boolean;
  }>;
}

export function buildCloseDayPreview(params: {
  date: string;
  products: Product[];
  dailyMenus: DailyMenuItem[];
  bills: Bill[];
}): CloseDayPreview {
  const productMap = new Map(params.products.map((p) => [p.id, p]));
  const todayBills = params.bills.filter((b) => b.date === params.date);
  const todayMenus = params.dailyMenus.filter((m) => m.date === params.date);

  const dailyRows: CloseDayPreviewItem[] = todayMenus.map((menu) => {
    const product = productMap.get(menu.productId);
    const remainingQty = Math.max(0, menu.producedQty - menu.soldQty);
    const wasteQty = remainingQty;
    const wastePct =
      menu.producedQty > 0
        ? Math.round((wasteQty / menu.producedQty) * 1000) / 10
        : 0;
    const unitCost = product ? product.costPrice : 0;
    const wasteCost = roundMoney(wasteQty * unitCost);
    return {
      productId: menu.productId,
      productName: menu.productName,
      category: product?.category || 'Daily',
      producedQty: menu.producedQty,
      soldQty: menu.soldQty,
      remainingQty,
      wasteQty,
      wastePct,
      wasteCost,
      soldOutAt: menu.soldOutAt,
    };
  });

  const stockRows = params.products
    .filter((p) => p.type === 'STOCK' && p.active)
    .map((p) => ({
      productId: p.id,
      productName: p.name,
      category: p.category,
      closingStock: p.stockQty,
      lowStockLevel: p.lowStockLevel,
      isLowStock: p.stockQty <= p.lowStockLevel,
    }));

  return {
    date: params.date,
    totalBills: todayBills.length,
    totalRevenue: roundMoney(todayBills.reduce((s, b) => s + b.total, 0)),
    totalItemsSold: todayBills.reduce((s, b) => s + b.itemCount, 0),
    totalWasteQty: dailyRows.reduce((s, r) => s + r.wasteQty, 0),
    totalWasteCost: roundMoney(dailyRows.reduce((s, r) => s + r.wasteCost, 0)),
    dailyRows,
    stockRows,
  };
}

export function closeDayAndRecordWaste(params: {
  canteenId: string;
  ownerId: string;
  date: string;
  nowIso: string;
  products: Product[];
  dailyMenus: DailyMenuItem[];
  bills: Bill[];
  existingWasteRecords: WasteRecord[];
  existingClosings: DayClosing[];
}): {
  dayClosing: DayClosing;
  wasteRecords: WasteRecord[];
  dayClosings: DayClosing[];
} {
  const preview = buildCloseDayPreview({
    date: params.date,
    products: params.products,
    dailyMenus: params.dailyMenus,
    bills: params.bills,
  });

  const newWasteForDay: WasteRecord[] = preview.dailyRows.map((row) => ({
    id: `wr_${params.date}_${row.productId}`,
    canteenId: params.canteenId,
    ownerId: params.ownerId,
    date: params.date,
    productId: row.productId,
    productName: row.productName,
    producedQty: row.producedQty,
    soldQty: row.soldQty,
    wasteQty: row.wasteQty,
    wastePct: row.wastePct,
    wasteCost: row.wasteCost,
    createdAt: params.nowIso,
  }));

  const prevClosing = params.existingClosings.find((c) => c.date === params.date);
  const dayClosing: DayClosing = {
    date: params.date,
    canteenId: params.canteenId,
    ownerId: params.ownerId,
    status: 'CLOSED',
    totalBills: preview.totalBills,
    totalRevenue: preview.totalRevenue,
    totalItemsSold: preview.totalItemsSold,
    totalWasteQty: preview.totalWasteQty,
    totalWasteCost: preview.totalWasteCost,
    openedAt: prevClosing?.openedAt || params.nowIso,
    closedAt: params.nowIso,
  };

  const wasteRecords = [
    ...params.existingWasteRecords.filter((w) => w.date !== params.date),
    ...newWasteForDay,
  ];
  const dayClosings = [
    ...params.existingClosings.filter((c) => c.date !== params.date),
    dayClosing,
  ].sort((a, b) => a.date.localeCompare(b.date));

  return { dayClosing, wasteRecords, dayClosings };
}

export function reopenClosedDay(params: {
  date: string;
  nowIso: string;
  existingWasteRecords: WasteRecord[];
  existingClosings: DayClosing[];
  canteenId: string;
  ownerId: string;
}): {
  dayClosing: DayClosing;
  wasteRecords: WasteRecord[];
  dayClosings: DayClosing[];
} {
  const existing = params.existingClosings.find((c) => c.date === params.date);
  const dayClosing: DayClosing = {
    date: params.date,
    canteenId: params.canteenId,
    ownerId: params.ownerId,
    status: 'OPEN',
    totalBills: existing?.totalBills || 0,
    totalRevenue: existing?.totalRevenue || 0,
    totalItemsSold: existing?.totalItemsSold || 0,
    totalWasteQty: 0,
    totalWasteCost: 0,
    openedAt: existing?.openedAt || params.nowIso,
  };

  const wasteRecords = params.existingWasteRecords.filter((w) => w.date !== params.date);
  const dayClosings = [
    ...params.existingClosings.filter((c) => c.date !== params.date),
    dayClosing,
  ].sort((a, b) => a.date.localeCompare(b.date));

  return { dayClosing, wasteRecords, dayClosings };
}
