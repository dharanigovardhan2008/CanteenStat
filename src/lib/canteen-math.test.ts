import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCloseDayPreview,
  calculateBillTotals,
  closeDayAndRecordWaste,
  reopenClosedDay,
  validateAndApplyBill,
} from './canteen-math';
import { computeAnalyticsReport, computeDescriptiveStats, pearsonCorrelation, adjustCensoredDemand } from './analytics-engine';
import { buildPrintableReceiptHtml, buildStandaloneReceiptDocument } from './receipt-format';
import {
  addLocalDemoMember,
  closeDayLocalDemo,
  isJsonResponse,
  loadLocalDemoWorkspace,
  reopenDayLocalDemo,
  resetLocalDemoWorkspace,
  startDayLocalDemo,
  submitLocalDemoBill,
  upsertLocalDemoProduct,
  type StorageLike,
} from './demo-store';
import { buildDemoSeedWorkspace } from './seed-data';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('calculateBillTotals applies discount before tax accurately', () => {
  const totals = calculateBillTotals(
    [
      { unitPrice: 120, qty: 2 },
      { unitPrice: 20, qty: 1 },
    ],
    10,
    5
  );
  assert.equal(totals.subtotal, 260);
  assert.equal(totals.discount, 10);
  assert.equal(totals.taxAmount, 12.5);
  assert.equal(totals.total, 262.5);
  assert.equal(totals.itemCount, 3);
});

test('validateAndApplyBill deducts DAILY and STOCK items, blocks oversell, and marks soldOutAt', () => {
  const ws = buildDemoSeedWorkspace('c1', 'u1', 'Test Canteen', 'a@b.com', 'Owner', '2026-11-19');
  const biriyaniMenu = ws.dailyMenus.find(
    (m) => m.date === '2026-11-19' && m.productId === 'prod_biriyani'
  )!;
  const initialRemaining = biriyaniMenu.remainingQty;
  const waterBefore = ws.products.find((p) => p.id === 'prod_water')!.stockQty;

  // Oversell blocked
  assert.throws(() => {
    validateAndApplyBill({
      canteenId: 'c1',
      ownerId: 'u1',
      date: '2026-11-19',
      nowIso: '2026-11-19T14:30:00.000Z',
      billId: 'b_fail',
      billNumber: 'CS-9999',
      paymentMode: 'UPI',
      discount: 0,
      taxRate: 5,
      cashierUid: 'u1',
      cashierName: 'Owner',
      cart: [{ productId: 'prod_biriyani', qty: initialRemaining + 1 }],
      products: ws.products,
      dailyMenus: ws.dailyMenus,
      dayStatus: 'OPEN',
    });
  }, /remaining today/);

  // Exact sellout triggers soldOutAt and decrements stock item
  const res = validateAndApplyBill({
    canteenId: 'c1',
    ownerId: 'u1',
    date: '2026-11-19',
    nowIso: '2026-11-19T14:35:00.000Z',
    billId: 'b_ok',
    billNumber: 'CS-2001',
    paymentMode: 'CASH',
    discount: 0,
    taxRate: 5,
    cashierUid: 'u1',
    cashierName: 'Owner',
    cart: [
      { productId: 'prod_biriyani', qty: initialRemaining },
      { productId: 'prod_water', qty: 3 },
    ],
    products: ws.products,
    dailyMenus: ws.dailyMenus,
    dayStatus: 'OPEN',
  });

  const updatedMenu = res.updatedDailyMenus.find(
    (m) => m.date === '2026-11-19' && m.productId === 'prod_biriyani'
  )!;
  assert.equal(updatedMenu.remainingQty, 0);
  assert.equal(updatedMenu.soldOutAt, '2026-11-19T14:35:00.000Z');
  assert.deepEqual(res.newlySoldOutProductIds, ['prod_biriyani']);

  const waterAfter = res.updatedProducts.find((p) => p.id === 'prod_water')!.stockQty;
  assert.equal(waterAfter, waterBefore - 3);
  assert.equal(res.newStockMovements.length, 1);
  assert.equal(res.newStockMovements[0].qtyDelta, -3);
});

test('closeDayAndRecordWaste computes waste = produced - sold and reopenClosedDay reverses it', () => {
  const ws = buildDemoSeedWorkspace('c1', 'u1', 'Test Canteen', 'a@b.com', 'Owner', '2026-11-19');
  const preview = buildCloseDayPreview({
    date: '2026-11-19',
    products: ws.products,
    dailyMenus: ws.dailyMenus,
    bills: ws.bills,
  });
  assert.ok(preview.dailyRows.length === 6);
  const biriyaniRow = preview.dailyRows.find((r) => r.productId === 'prod_biriyani')!;
  assert.equal(biriyaniRow.wasteQty, biriyaniRow.producedQty - biriyaniRow.soldQty);

  const closed = closeDayAndRecordWaste({
    canteenId: 'c1',
    ownerId: 'u1',
    date: '2026-11-19',
    nowIso: '2026-11-19T20:00:00.000Z',
    products: ws.products,
    dailyMenus: ws.dailyMenus,
    bills: ws.bills,
    existingWasteRecords: ws.wasteRecords,
    existingClosings: ws.dayClosings,
  });

  assert.equal(closed.dayClosing.status, 'CLOSED');
  assert.equal(
    closed.wasteRecords.filter((w) => w.date === '2026-11-19').length,
    6
  );

  const reopened = reopenClosedDay({
    date: '2026-11-19',
    nowIso: '2026-11-19T20:05:00.000Z',
    existingWasteRecords: closed.wasteRecords,
    existingClosings: closed.dayClosings,
    canteenId: 'c1',
    ownerId: 'u1',
  });
  assert.equal(reopened.dayClosing.status, 'OPEN');
  assert.equal(reopened.wasteRecords.filter((w) => w.date === '2026-11-19').length, 0);
});

test('analytics engine computes descriptive stats, correlation, and censored demand uplift', () => {
  const stats = computeDescriptiveStats([100, 120, 120, 140, 160]);
  assert.equal(stats.mean, 128);
  assert.equal(stats.median, 120);
  assert.equal(stats.mode, 120);
  assert.ok(stats.sd > 0);

  assert.equal(pearsonCorrelation([1, 2, 3, 4], [2, 4, 6, 8]), 1);
  assert.equal(pearsonCorrelation([1, 2, 3, 4], [8, 6, 4, 2]), -1);

  const uncensored = adjustCensoredDemand(50);
  const censoredEarly = adjustCensoredDemand(50, '2026-11-18T13:00:00.000Z');
  assert.equal(uncensored, 50);
  assert.ok(censoredEarly > 50, 'Early sellout should uplift demand >= sold');

  const ws = buildDemoSeedWorkspace('c1', 'u1', 'Test Canteen', 'a@b.com', 'Owner', '2026-11-19');
  const report = computeAnalyticsReport({
    products: ws.products,
    dailyMenus: ws.dailyMenus,
    bills: ws.bills,
    wasteRecords: ws.wasteRecords,
    todayDate: '2026-11-19',
  });
  assert.equal(report.dailySeries.length, 46);
  assert.equal(report.dailyForecasts.length, 6);
  assert.equal(report.stockForecasts.length, 4);
  assert.ok(report.stockForecasts.some((s) => s.isLowStock));
});

test('receipt-format builds escaped printable HTML and standalone receipt document', () => {
  const ws = buildDemoSeedWorkspace('c1', 'u1', 'Campus <North>', 'a@b.com', 'Owner', '2026-11-19');
  const sampleBill = ws.bills[0];
  const html = buildPrintableReceiptHtml(sampleBill, ws.canteen);
  assert.ok(html.includes('Campus &lt;North&gt;'));
  assert.ok(html.includes(sampleBill.billNumber));
  assert.ok(html.includes(sampleBill.items[0].productName));

  const docHtml = buildStandaloneReceiptDocument(sampleBill, ws.canteen);
  assert.ok(docHtml.includes('<!doctype html>'));
  assert.ok(docHtml.includes('window.print()'));
});

test('local demo store seeds, persists bills/products/day-lifecycle, and validates JSON responses', () => {
  assert.equal(
    isJsonResponse({ ok: true, headers: new Headers({ 'content-type': 'application/json' }) }),
    true
  );
  assert.equal(
    isJsonResponse({ ok: true, headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }) }),
    false
  );
  assert.equal(
    isJsonResponse({ ok: false, headers: new Headers({ 'content-type': 'application/json' }) }),
    false
  );

  const storage = createMemoryStorage();
  const seeded = loadLocalDemoWorkspace('2026-12-02', storage);
  assert.equal(seeded.products.length, 10);
  assert.equal(seeded.dayClosings.length, 46);

  const { product, workspace: wsAfterProd } = upsertLocalDemoProduct(
    seeded,
    { name: 'Iced Tea', category: 'Beverages', price: 35, type: 'STOCK', stockQty: 25 },
    storage
  );
  assert.equal(wsAfterProd.products.length, 11);
  assert.equal(product.stockQty, 25);

  const billRes = submitLocalDemoBill(
    wsAfterProd,
    {
      date: '2026-12-02',
      paymentMode: 'UPI',
      discount: 0,
      cart: [{ productId: product.id, qty: 2 }],
      cashierName: 'Arjun',
      cashierUid: 'u1',
    },
    storage
  );
  assert.equal(billRes.workspace.products.find((p) => p.id === product.id)!.stockQty, 23);

  const closedRes = closeDayLocalDemo(billRes.workspace, '2026-12-02', storage);
  assert.equal(
    closedRes.workspace.dayClosings.find((c) => c.date === '2026-12-02')!.status,
    'CLOSED'
  );

  const reopenedRes = reopenDayLocalDemo(closedRes.workspace, '2026-12-02', storage);
  assert.equal(
    reopenedRes.workspace.dayClosings.find((c) => c.date === '2026-12-02')!.status,
    'OPEN'
  );

  const withMenu = startDayLocalDemo(
    reopenedRes.workspace,
    '2026-12-02',
    [{ productId: 'prod_biriyani', producedQty: 90 }],
    storage
  );
  assert.equal(
    withMenu.dailyMenus.find((m) => m.date === '2026-12-02' && m.productId === 'prod_biriyani')!
      .producedQty,
    90
  );

  const withStaff = addLocalDemoMember(
    withMenu,
    { name: 'Kiran', email: 'kiran@campus.edu', role: 'cashier' },
    storage
  );
  assert.equal(withStaff.members.length, 4);

  // Reloading from storage preserves edits
  const reloaded = loadLocalDemoWorkspace('2026-12-02', storage);
  assert.equal(reloaded.products.length, 11);

  // Reset restores baseline
  const reset = resetLocalDemoWorkspace('2026-12-02', storage);
  assert.equal(reset.products.length, 10);
});
