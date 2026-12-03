import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { buildDemoSeedWorkspace, getTodayDateString } from './src/lib/seed-data.ts';
import {
  closeDayAndRecordWaste,
  reopenClosedDay,
  validateAndApplyBill,
} from './src/lib/canteen-math.ts';
import { computeAnalyticsReport } from './src/lib/analytics-engine.ts';
import type {
  Canteen,
  CanteenMember,
  CanteenWorkspaceState,
  PaymentMode,
  Product,
} from './src/types/canteen.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DEMO_FILE = path.join(DATA_DIR, 'demo-workspace.json');

function ensureDemoWorkspace(): CanteenWorkspaceState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DEMO_FILE)) {
    try {
      const raw = fs.readFileSync(DEMO_FILE, 'utf8');
      const parsed = JSON.parse(raw) as CanteenWorkspaceState;
      if (parsed && parsed.canteen && Array.isArray(parsed.products)) {
        return parsed;
      }
    } catch {
      // fall through to re-seed
    }
  }
  const seeded = buildDemoSeedWorkspace();
  fs.writeFileSync(DEMO_FILE, JSON.stringify(seeded, null, 2), 'utf8');
  return seeded;
}

function saveDemoWorkspace(state: CanteenWorkspaceState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DEMO_FILE, JSON.stringify(state, null, 2), 'utf8');
}

async function callRPlumberIfConfigured(
  ws: CanteenWorkspaceState,
  todayDate: string
) {
  const rUrl = process.env.R_ANALYTICS_URL?.trim();
  const baseReport = computeAnalyticsReport({
    products: ws.products,
    dailyMenus: ws.dailyMenus,
    bills: ws.bills,
    wasteRecords: ws.wasteRecords,
    todayDate,
    analyticsSource: 'fallback',
  });

  if (!rUrl) {
    return baseReport;
  }

  try {
    const productPriceMap = new Map(ws.products.map((p) => [p.id, p.price]));
    const dailyMenuStats = ws.dailyMenus.map((m) => {
      const soldOutDate = m.soldOutAt ? new Date(m.soldOutAt) : null;
      return {
        date: m.date,
        productId: m.productId,
        productName: m.productName,
        producedQty: m.producedQty,
        soldQty: m.soldQty,
        price: productPriceMap.get(m.productId) || 0,
        wasteQty: Math.max(0, m.producedQty - m.soldQty),
        soldOutHour: soldOutDate ? soldOutDate.getUTCHours() + soldOutDate.getUTCMinutes() / 60 : null,
      };
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const payload = JSON.stringify({
      bills: ws.bills,
      products: ws.products,
      dailyMenuStats,
      wasteRecords: ws.wasteRecords,
    });

    const [sumRes, corrRes, wasteRes, fcRes] = await Promise.all([
      fetch(`${rUrl.replace(/\/$/, '')}/summary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        signal: controller.signal,
      }),
      fetch(`${rUrl.replace(/\/$/, '')}/correlation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        signal: controller.signal,
      }),
      fetch(`${rUrl.replace(/\/$/, '')}/waste`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        signal: controller.signal,
      }),
      fetch(`${rUrl.replace(/\/$/, '')}/forecast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        signal: controller.signal,
      }),
    ]);
    clearTimeout(timer);

    if (!sumRes.ok || !corrRes.ok || !wasteRes.ok || !fcRes.ok) {
      return baseReport;
    }

    const [sumJson, corrJson, wasteJson, fcJson] = await Promise.all([
      sumRes.json(),
      corrRes.json(),
      wasteRes.json(),
      fcRes.json(),
    ]);

    return {
      ...baseReport,
      analyticsSource: 'r-plumber' as const,
      revenueStats: sumJson.revenue || baseReport.revenueStats,
      billsPerDayStats: sumJson.billsPerDay || baseReport.billsPerDayStats,
      correlation: {
        variables: baseReport.correlation.variables,
        matrix: Array.isArray(corrJson.matrix) && corrJson.matrix.length === 4
          ? corrJson.matrix
          : baseReport.correlation.matrix,
      },
      wasteByItem: Array.isArray(wasteJson.byItem) && wasteJson.byItem.length
        ? wasteJson.byItem
        : baseReport.wasteByItem,
      wasteByWeekday: Array.isArray(wasteJson.byWeekday) && wasteJson.byWeekday.length
        ? wasteJson.byWeekday
        : baseReport.wasteByWeekday,
      dailyForecasts: Array.isArray(fcJson.dailyForecasts) && fcJson.dailyForecasts.length
        ? fcJson.dailyForecasts.map((f: any) => {
            const localMatch = baseReport.dailyForecasts.find((x) => x.productId === f.productId);
            return { ...localMatch, ...f };
          })
        : baseReport.dailyForecasts,
      stockForecasts: Array.isArray(fcJson.stockForecasts) && fcJson.stockForecasts.length
        ? fcJson.stockForecasts.map((f: any) => {
            const localMatch = baseReport.stockForecasts.find((x) => x.productId === f.productId);
            return { ...localMatch, ...f };
          })
        : baseReport.stockForecasts,
    };
  } catch {
    return baseReport;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rConfigured: Boolean(process.env.R_ANALYTICS_URL) });
  });

  // --- Demo Persistent Workspace Routes ---
  app.get('/api/demo/workspace', (_req, res) => {
    const ws = ensureDemoWorkspace();
    res.json(ws);
  });

  app.post('/api/demo/reset', (_req, res) => {
    const ws = buildDemoSeedWorkspace();
    saveDemoWorkspace(ws);
    res.json(ws);
  });

  app.post('/api/demo/products', (req, res) => {
    const ws = ensureDemoWorkspace();
    const body = req.body as Partial<Product>;
    if (!body.name || !body.category || typeof body.price !== 'number' || !body.type) {
      return res.status(400).json({ error: 'Name, category, price, and type are required.' });
    }
    const now = new Date().toISOString();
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
    ws.products = [product, ...ws.products];
    if (product.type === 'STOCK' && product.stockQty > 0) {
      ws.stockMovements.unshift({
        id: `sm_${Date.now()}`,
        canteenId: ws.canteen.id,
        ownerId: ws.canteen.ownerId,
        productId: product.id,
        productName: product.name,
        movementType: 'RESTOCK',
        qtyDelta: product.stockQty,
        balanceAfter: product.stockQty,
        createdAt: now,
      });
    }
    saveDemoWorkspace(ws);
    res.json({ product, workspace: ws });
  });

  app.put('/api/demo/products/:id', (req, res) => {
    const ws = ensureDemoWorkspace();
    const idx = ws.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Product not found.' });
    const prev = ws.products[idx];
    const body = req.body as Partial<Product>;
    const now = new Date().toISOString();
    const nextStock =
      typeof body.stockQty === 'number' ? Math.max(0, body.stockQty) : prev.stockQty;
    const updated: Product = {
      ...prev,
      name: body.name !== undefined ? body.name.trim() : prev.name,
      category: body.category !== undefined ? body.category.trim() : prev.category,
      price: body.price !== undefined ? Math.max(0, Number(body.price)) : prev.price,
      costPrice: body.costPrice !== undefined ? Math.max(0, Number(body.costPrice)) : prev.costPrice,
      type: body.type === 'DAILY' || body.type === 'STOCK' ? body.type : prev.type,
      stockQty: nextStock,
      lowStockLevel:
        body.lowStockLevel !== undefined ? Math.max(0, Number(body.lowStockLevel)) : prev.lowStockLevel,
      active: body.active !== undefined ? Boolean(body.active) : prev.active,
      updatedAt: now,
    };
    ws.products[idx] = updated;
    if (updated.type === 'STOCK' && nextStock !== prev.stockQty) {
      ws.stockMovements.unshift({
        id: `sm_${Date.now()}`,
        canteenId: ws.canteen.id,
        ownerId: ws.canteen.ownerId,
        productId: updated.id,
        productName: updated.name,
        movementType: nextStock > prev.stockQty ? 'RESTOCK' : 'ADJUSTMENT',
        qtyDelta: nextStock - prev.stockQty,
        balanceAfter: nextStock,
        createdAt: now,
      });
    }
    saveDemoWorkspace(ws);
    res.json({ product: updated, workspace: ws });
  });

  app.delete('/api/demo/products/:id', (req, res) => {
    const ws = ensureDemoWorkspace();
    ws.products = ws.products.filter((p) => p.id !== req.params.id);
    saveDemoWorkspace(ws);
    res.json({ workspace: ws });
  });

  app.post('/api/demo/start-day', (req, res) => {
    const ws = ensureDemoWorkspace();
    const { date, items } = req.body as {
      date?: string;
      items: Array<{ productId: string; producedQty: number; suggestedQty?: number }>;
    };
    const targetDate = date || getTodayDateString();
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

    ws.dailyMenus = [
      ...ws.dailyMenus.filter((m) => m.date !== targetDate),
      ...nextTodayMenus,
    ];

    const todayBills = ws.bills.filter((b) => b.date === targetDate);
    const prevClosing = ws.dayClosings.find((c) => c.date === targetDate);
    ws.dayClosings = [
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
    ];

    saveDemoWorkspace(ws);
    res.json({ workspace: ws });
  });

  app.post('/api/demo/bills', (req, res) => {
    const ws = ensureDemoWorkspace();
    const {
      date,
      paymentMode,
      discount,
      cart,
      cashierName,
      cashierUid,
    } = req.body as {
      date?: string;
      paymentMode: PaymentMode;
      discount: number;
      cart: Array<{ productId: string; qty: number }>;
      cashierName?: string;
      cashierUid?: string;
    };

    const targetDate = date || getTodayDateString();
    const closing = ws.dayClosings.find((c) => c.date === targetDate);
    const dayStatus = closing?.status || 'OPEN';
    const nowIso = new Date().toISOString();
    const billId = `bill_${Date.now()}`;
    const billNumber = `CS-${1001 + ws.bills.length}`;

    try {
      const result = validateAndApplyBill({
        canteenId: ws.canteen.id,
        ownerId: ws.canteen.ownerId,
        date: targetDate,
        nowIso,
        billId,
        billNumber,
        paymentMode: paymentMode === 'CASH' ? 'CASH' : 'UPI',
        discount: Number(discount || 0),
        taxRate: ws.canteen.taxRate,
        cashierUid: cashierUid || ws.canteen.ownerId,
        cashierName: cashierName || 'Counter Staff',
        cart,
        products: ws.products,
        dailyMenus: ws.dailyMenus,
        dayStatus,
      });

      ws.products = result.updatedProducts;
      ws.dailyMenus = result.updatedDailyMenus;
      ws.bills = [result.bill, ...ws.bills];
      ws.stockMovements = [...result.newStockMovements, ...ws.stockMovements];

      const todayBills = ws.bills.filter((b) => b.date === targetDate);
      ws.dayClosings = [
        ...ws.dayClosings.filter((c) => c.date !== targetDate),
        {
          date: targetDate,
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
      ];

      saveDemoWorkspace(ws);
      res.json({
        bill: result.bill,
        newlySoldOutProductIds: result.newlySoldOutProductIds,
        workspace: ws,
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to create bill.' });
    }
  });

  app.post('/api/demo/close-day', (req, res) => {
    const ws = ensureDemoWorkspace();
    const targetDate = (req.body?.date as string) || getTodayDateString();
    const nowIso = new Date().toISOString();

    const closed = closeDayAndRecordWaste({
      canteenId: ws.canteen.id,
      ownerId: ws.canteen.ownerId,
      date: targetDate,
      nowIso,
      products: ws.products,
      dailyMenus: ws.dailyMenus,
      bills: ws.bills,
      existingWasteRecords: ws.wasteRecords,
      existingClosings: ws.dayClosings,
    });

    ws.wasteRecords = closed.wasteRecords;
    ws.dayClosings = closed.dayClosings;
    saveDemoWorkspace(ws);
    res.json({ dayClosing: closed.dayClosing, workspace: ws });
  });

  app.post('/api/demo/reopen-day', (req, res) => {
    const ws = ensureDemoWorkspace();
    const targetDate = (req.body?.date as string) || getTodayDateString();
    const nowIso = new Date().toISOString();

    const reopened = reopenClosedDay({
      date: targetDate,
      nowIso,
      existingWasteRecords: ws.wasteRecords,
      existingClosings: ws.dayClosings,
      canteenId: ws.canteen.id,
      ownerId: ws.canteen.ownerId,
    });

    ws.wasteRecords = reopened.wasteRecords;
    ws.dayClosings = reopened.dayClosings;
    saveDemoWorkspace(ws);
    res.json({ dayClosing: reopened.dayClosing, workspace: ws });
  });

  app.put('/api/demo/settings', (req, res) => {
    const ws = ensureDemoWorkspace();
    const body = req.body as Partial<Canteen>;
    ws.canteen = {
      ...ws.canteen,
      name: body.name !== undefined ? body.name.trim() : ws.canteen.name,
      campus: body.campus !== undefined ? body.campus.trim() : ws.canteen.campus,
      taxRate: body.taxRate !== undefined ? Math.max(0, Number(body.taxRate)) : ws.canteen.taxRate,
      defaultLowStockLevel:
        body.defaultLowStockLevel !== undefined
          ? Math.max(0, Number(body.defaultLowStockLevel))
          : ws.canteen.defaultLowStockLevel,
      updatedAt: new Date().toISOString(),
    };
    saveDemoWorkspace(ws);
    res.json({ canteen: ws.canteen, workspace: ws });
  });

  app.post('/api/demo/members', (req, res) => {
    const ws = ensureDemoWorkspace();
    const body = req.body as Partial<CanteenMember>;
    if (!body.name || !body.email || !body.role) {
      return res.status(400).json({ error: 'Name, email, and role are required.' });
    }
    const member: CanteenMember = {
      id: `mem_${Date.now()}`,
      canteenId: ws.canteen.id,
      ownerId: ws.canteen.ownerId,
      uid: `staff_${Date.now()}`,
      name: body.name.trim(),
      email: body.email.trim(),
      role: body.role,
      active: true,
      createdAt: new Date().toISOString(),
    };
    ws.members = [...ws.members, member];
    saveDemoWorkspace(ws);
    res.json({ member, workspace: ws });
  });

  app.put('/api/demo/members/:id', (req, res) => {
    const ws = ensureDemoWorkspace();
    ws.members = ws.members.map((m) =>
      m.id === req.params.id ? { ...m, ...req.body } : m
    );
    saveDemoWorkspace(ws);
    res.json({ workspace: ws });
  });

  app.delete('/api/demo/members/:id', (req, res) => {
    const ws = ensureDemoWorkspace();
    ws.members = ws.members.filter((m) => m.id !== req.params.id);
    saveDemoWorkspace(ws);
    res.json({ workspace: ws });
  });

  // --- R Analytics & Fallback Engine Endpoint ---
  app.post('/api/analytics/run', async (req, res) => {
    const body = req.body as { workspace?: CanteenWorkspaceState; todayDate?: string };
    const ws = body.workspace || ensureDemoWorkspace();
    const todayDate = body.todayDate || getTodayDateString();
    const report = await callRPlumberIfConfigured(ws, todayDate);
    res.json(report);
  });

  // --- Vite / Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CanteenStat server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
