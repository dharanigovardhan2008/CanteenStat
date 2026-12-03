import type {
  Bill,
  BillItem,
  Canteen,
  CanteenMember,
  CanteenWorkspaceState,
  DailyMenuItem,
  DayClosing,
  Product,
  StockMovement,
  WasteRecord,
} from '../types/canteen';
import { calculateBillTotals, roundMoney } from './canteen-math';

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function buildDemoSeedWorkspace(
  canteenId = 'canteen_campus_north',
  ownerId = 'demo_owner_01',
  canteenName = 'Campus North Canteen',
  ownerEmail = 'owner@campusnorth.edu',
  ownerName = 'Arjun Mehta',
  todayDate = getTodayDateString()
): CanteenWorkspaceState {
  const rng = createRng(20261119);
  const createdIso = `${addDays(todayDate, -50)}T07:30:00.000Z`;

  const canteen: Canteen = {
    id: canteenId,
    name: canteenName,
    campus: 'North Engineering Block',
    ownerId,
    taxRate: 5,
    defaultLowStockLevel: 15,
    currency: 'INR',
    createdAt: createdIso,
    updatedAt: `${todayDate}T08:00:00.000Z`,
  };

  const members: CanteenMember[] = [
    {
      id: 'mem_owner',
      canteenId,
      ownerId,
      uid: ownerId,
      name: ownerName,
      email: ownerEmail,
      role: 'owner',
      active: true,
      createdAt: createdIso,
    },
    {
      id: 'mem_manager',
      canteenId,
      ownerId,
      uid: 'staff_priya_02',
      name: 'Priya Nair',
      email: 'priya.kitchen@campusnorth.edu',
      role: 'manager',
      active: true,
      createdAt: createdIso,
    },
    {
      id: 'mem_cashier',
      canteenId,
      ownerId,
      uid: 'staff_rohan_03',
      name: 'Rohan Kulkarni',
      email: 'rohan.pos@campusnorth.edu',
      role: 'cashier',
      active: true,
      createdAt: createdIso,
    },
  ];

  const products: Product[] = [
    {
      id: 'prod_biriyani',
      canteenId,
      ownerId,
      name: 'Chicken Biriyani',
      category: 'Main Course',
      price: 120,
      costPrice: 68,
      type: 'DAILY',
      stockQty: 0,
      lowStockLevel: 0,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_meals',
      canteenId,
      ownerId,
      name: 'South Indian Meals',
      category: 'Main Course',
      price: 85,
      costPrice: 44,
      type: 'DAILY',
      stockQty: 0,
      lowStockLevel: 0,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_dosa',
      canteenId,
      ownerId,
      name: 'Masala Dosa',
      category: 'Breakfast',
      price: 60,
      costPrice: 26,
      type: 'DAILY',
      stockQty: 0,
      lowStockLevel: 0,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_samosa',
      canteenId,
      ownerId,
      name: 'Crispy Samosa (2 pcs)',
      category: 'Snacks',
      price: 30,
      costPrice: 12,
      type: 'DAILY',
      stockQty: 0,
      lowStockLevel: 0,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_puff',
      canteenId,
      ownerId,
      name: 'Bakery Veg Puff',
      category: 'Snacks',
      price: 25,
      costPrice: 11,
      type: 'DAILY',
      stockQty: 0,
      lowStockLevel: 0,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_coffee',
      canteenId,
      ownerId,
      name: 'Filter Coffee',
      category: 'Beverages',
      price: 25,
      costPrice: 9,
      type: 'DAILY',
      stockQty: 0,
      lowStockLevel: 0,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_water',
      canteenId,
      ownerId,
      name: 'Mineral Water 1L',
      category: 'Beverages',
      price: 20,
      costPrice: 12,
      type: 'STOCK',
      stockQty: 68,
      lowStockLevel: 20,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_chips',
      canteenId,
      ownerId,
      name: 'Classic Salted Chips',
      category: 'Packaged',
      price: 20,
      costPrice: 14,
      type: 'STOCK',
      stockQty: 14,
      lowStockLevel: 20,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_juice',
      canteenId,
      ownerId,
      name: 'Mango Tetra Juice',
      category: 'Beverages',
      price: 30,
      costPrice: 21,
      type: 'STOCK',
      stockQty: 11,
      lowStockLevel: 15,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
    {
      id: 'prod_choco',
      canteenId,
      ownerId,
      name: 'Cold Chocolate Milk',
      category: 'Beverages',
      price: 40,
      costPrice: 28,
      type: 'STOCK',
      stockQty: 42,
      lowStockLevel: 12,
      active: true,
      createdAt: createdIso,
      updatedAt: createdIso,
    },
  ];

  const baseDailyDemand: Record<string, number> = {
    prod_biriyani: 76,
    prod_meals: 64,
    prod_dosa: 54,
    prod_samosa: 92,
    prod_puff: 48,
    prod_coffee: 85,
  };

  const baseStockDailySales: Record<string, number> = {
    prod_water: 24,
    prod_chips: 18,
    prod_juice: 14,
    prod_choco: 12,
  };

  const dailyMenus: DailyMenuItem[] = [];
  const bills: Bill[] = [];
  const dayClosings: DayClosing[] = [];
  const wasteRecords: WasteRecord[] = [];
  const stockMovements: StockMovement[] = [
    {
      id: 'sm_init_water',
      canteenId,
      ownerId,
      productId: 'prod_water',
      productName: 'Mineral Water 1L',
      movementType: 'RESTOCK',
      qtyDelta: 120,
      balanceAfter: 120,
      createdAt: createdIso,
    },
    {
      id: 'sm_init_chips',
      canteenId,
      ownerId,
      productId: 'prod_chips',
      productName: 'Classic Salted Chips',
      movementType: 'RESTOCK',
      qtyDelta: 80,
      balanceAfter: 80,
      createdAt: createdIso,
    },
  ];

  let billCounter = 1001;

  // Generate 45 historical closed days
  for (let offset = -45; offset <= -1; offset++) {
    const date = addDays(todayDate, offset);
    const dObj = new Date(`${date}T12:00:00Z`);
    const dayOfWeek = dObj.getUTCDay(); // 0=Sun, 6=Sat

    // Weekday footfall multiplier
    const weekdayMult =
      dayOfWeek === 0 ? 0.32 : dayOfWeek === 6 ? 0.58 : dayOfWeek === 5 ? 1.12 : 1.0;

    // Simulate realistic sell-outs ~22% of weekdays on Biriyani & Samosa
    const daySoldByProduct: Record<string, number> = {};
    let dayWasteQty = 0;
    let dayWasteCost = 0;

    for (const p of products.filter((x) => x.type === 'DAILY')) {
      const base = baseDailyDemand[p.id] || 40;
      const jitter = 0.85 + rng() * 0.34;
      const produced = Math.max(10, Math.round(base * weekdayMult * (0.94 + rng() * 0.14)));
      const trueDemand = Math.max(6, Math.round(base * weekdayMult * jitter));
      const sold = Math.min(produced, trueDemand);
      const remaining = produced - sold;
      const soldOut = remaining === 0;
      const soldOutHour = soldOut ? 13 + Math.floor(rng() * 5) : undefined;
      const soldOutAt = soldOutHour
        ? `${date}T${String(soldOutHour).padStart(2, '0')}:${String(Math.floor(rng() * 50) + 5).padStart(2, '0')}:00.000Z`
        : undefined;

      daySoldByProduct[p.id] = sold;

      dailyMenus.push({
        id: `dm_${date}_${p.id}`,
        canteenId,
        ownerId,
        date,
        productId: p.id,
        productName: p.name,
        producedQty: produced,
        soldQty: sold,
        remainingQty: remaining,
        suggestedQty: Math.round(base * weekdayMult),
        soldOutAt,
      });

      const wastePct = produced > 0 ? Math.round((remaining / produced) * 1000) / 10 : 0;
      const wasteCost = roundMoney(remaining * p.costPrice);
      dayWasteQty += remaining;
      dayWasteCost = roundMoney(dayWasteCost + wasteCost);

      wasteRecords.push({
        id: `wr_${date}_${p.id}`,
        canteenId,
        ownerId,
        date,
        productId: p.id,
        productName: p.name,
        producedQty: produced,
        soldQty: sold,
        wasteQty: remaining,
        wastePct,
        wasteCost,
        createdAt: `${date}T20:15:00.000Z`,
      });
    }

    for (const p of products.filter((x) => x.type === 'STOCK')) {
      const base = baseStockDailySales[p.id] || 10;
      daySoldByProduct[p.id] = Math.max(2, Math.round(base * weekdayMult * (0.8 + rng() * 0.45)));
    }

    // Aggregate day's sold items into realistic POS bills (10–22 bills per day for fast charts & history)
    const numBills = Math.max(6, Math.round((dayOfWeek === 0 ? 7 : dayOfWeek === 6 ? 11 : 16) + rng() * 5));
    const remainingToAllocate = { ...daySoldByProduct };
    let dayRevenue = 0;
    let dayItemsSold = 0;

    for (let bIdx = 0; bIdx < numBills; bIdx++) {
      const billId = `bill_${date}_${bIdx + 1}`;
      const billNumber = `CS-${billCounter++}`;
      const isLast = bIdx === numBills - 1;
      const billItems: BillItem[] = [];

      for (const p of products) {
        const left = remainingToAllocate[p.id] || 0;
        if (left <= 0) continue;
        let take = 0;
        if (isLast) {
          take = left;
        } else if (rng() < 0.48) {
          const avgChunk = Math.max(1, Math.ceil(left / (numBills - bIdx)));
          take = Math.min(left, Math.max(1, Math.round(avgChunk * (0.6 + rng() * 0.9))));
        }
        if (take > 0) {
          remainingToAllocate[p.id] -= take;
          billItems.push({
            id: `bi_${billId}_${p.id}`,
            billId,
            canteenId,
            ownerId,
            productId: p.id,
            productName: p.name,
            productType: p.type,
            qty: take,
            unitPrice: p.price,
            lineTotal: roundMoney(take * p.price),
          });
        }
      }

      if (!billItems.length) continue;
      const discount = rng() < 0.12 ? 10 : 0;
      const totals = calculateBillTotals(billItems, discount, canteen.taxRate);
      const paymentMode = rng() < 0.68 ? 'UPI' : 'CASH';
      const hour = 9 + Math.floor((bIdx / numBills) * 10);
      const minute = Math.floor(rng() * 59);
      const createdAt = `${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`;

      bills.push({
        id: billId,
        canteenId,
        ownerId,
        billNumber,
        date,
        paymentMode,
        subtotal: totals.subtotal,
        discount: totals.discount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        itemCount: totals.itemCount,
        cashierUid: bIdx % 2 === 0 ? 'staff_rohan_03' : ownerId,
        cashierName: bIdx % 2 === 0 ? 'Rohan Kulkarni' : ownerName,
        createdAt,
        items: billItems,
      });

      dayRevenue = roundMoney(dayRevenue + totals.total);
      dayItemsSold += totals.itemCount;
    }

    dayClosings.push({
      date,
      canteenId,
      ownerId,
      status: 'CLOSED',
      totalBills: bills.filter((b) => b.date === date).length,
      totalRevenue: dayRevenue,
      totalItemsSold: dayItemsSold,
      totalWasteQty: dayWasteQty,
      totalWasteCost: roundMoney(dayWasteCost),
      openedAt: `${date}T08:00:00.000Z`,
      closedAt: `${date}T20:15:00.000Z`,
    });
  }

  // Seed TODAY as OPEN with morning production & 4 live morning bills so Dashboard & POS look rich immediately
  const todayProdSeed: Array<{ id: string; produced: number; sold: number }> = [
    { id: 'prod_biriyani', produced: 82, sold: 24 },
    { id: 'prod_meals', produced: 68, sold: 19 },
    { id: 'prod_dosa', produced: 56, sold: 28 },
    { id: 'prod_samosa', produced: 96, sold: 41 },
    { id: 'prod_puff', produced: 48, sold: 15 },
    { id: 'prod_coffee', produced: 90, sold: 37 },
  ];

  for (const row of todayProdSeed) {
    const prod = products.find((p) => p.id === row.id)!;
    dailyMenus.push({
      id: `dm_${todayDate}_${prod.id}`,
      canteenId,
      ownerId,
      date: todayDate,
      productId: prod.id,
      productName: prod.name,
      producedQty: row.produced,
      soldQty: row.sold,
      remainingQty: row.produced - row.sold,
      suggestedQty: row.produced,
    });
  }

  const todaySampleBills: Array<{ items: Array<{ id: string; qty: number }>; mode: 'UPI' | 'CASH'; minsAgo: number }> = [
    {
      items: [
        { id: 'prod_biriyani', qty: 10 },
        { id: 'prod_water', qty: 6 },
        { id: 'prod_coffee', qty: 12 },
      ],
      mode: 'UPI',
      minsAgo: 95,
    },
    {
      items: [
        { id: 'prod_meals', qty: 11 },
        { id: 'prod_dosa', qty: 14 },
        { id: 'prod_samosa', qty: 18 },
      ],
      mode: 'CASH',
      minsAgo: 62,
    },
    {
      items: [
        { id: 'prod_biriyani', qty: 14 },
        { id: 'prod_samosa', qty: 23 },
        { id: 'prod_chips', qty: 5 },
      ],
      mode: 'UPI',
      minsAgo: 34,
    },
    {
      items: [
        { id: 'prod_meals', qty: 8 },
        { id: 'prod_dosa', qty: 14 },
        { id: 'prod_puff', qty: 15 },
        { id: 'prod_coffee', qty: 25 },
        { id: 'prod_juice', qty: 4 },
      ],
      mode: 'UPI',
      minsAgo: 12,
    },
  ];

  let todayRev = 0;
  let todayItems = 0;
  todaySampleBills.forEach((sb, idx) => {
    const billId = `bill_${todayDate}_${idx + 1}`;
    const billNumber = `CS-${billCounter++}`;
    const billItems: BillItem[] = sb.items.map((line) => {
      const p = products.find((x) => x.id === line.id)!;
      return {
        id: `bi_${billId}_${p.id}`,
        billId,
        canteenId,
        ownerId,
        productId: p.id,
        productName: p.name,
        productType: p.type,
        qty: line.qty,
        unitPrice: p.price,
        lineTotal: roundMoney(line.qty * p.price),
      };
    });
    const totals = calculateBillTotals(billItems, 0, canteen.taxRate);
    const ts = new Date(Date.now() - sb.minsAgo * 60000).toISOString();
    bills.push({
      id: billId,
      canteenId,
      ownerId,
      billNumber,
      date: todayDate,
      paymentMode: sb.mode,
      subtotal: totals.subtotal,
      discount: totals.discount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      itemCount: totals.itemCount,
      cashierUid: 'staff_rohan_03',
      cashierName: 'Rohan Kulkarni',
      createdAt: ts,
      items: billItems,
    });
    todayRev = roundMoney(todayRev + totals.total);
    todayItems += totals.itemCount;
  });

  dayClosings.push({
    date: todayDate,
    canteenId,
    ownerId,
    status: 'OPEN',
    totalBills: todaySampleBills.length,
    totalRevenue: todayRev,
    totalItemsSold: todayItems,
    totalWasteQty: 0,
    totalWasteCost: 0,
    openedAt: `${todayDate}T08:00:00.000Z`,
  });

  return {
    canteen,
    members,
    products,
    dailyMenus,
    bills: bills.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    dayClosings,
    wasteRecords,
    stockMovements,
  };
}
