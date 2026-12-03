import type {
  AnalyticsReport,
  Bill,
  DailyForecast,
  DailyMenuItem,
  DescriptiveStats,
  Product,
  StockForecast,
  WasteRecord,
} from '../types/canteen';

export function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function mode(values: number[]): number {
  if (!values.length) return 0;
  const counts = new Map<number, number>();
  let bestVal = Math.round(values[0]);
  let bestCount = 0;
  for (const v of values) {
    const bucket = Math.round(v / 10) * 10;
    const next = (counts.get(bucket) || 0) + 1;
    counts.set(bucket, next);
    if (next > bestCount) {
      bestCount = next;
      bestVal = bucket;
    }
  }
  return bestVal;
}

export function sampleVariance(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const sq = values.reduce((sum, v) => sum + (v - avg) ** 2, 0);
  return sq / (values.length - 1);
}

export function sampleSD(values: number[]): number {
  return Math.sqrt(sampleVariance(values));
}

export function computeDescriptiveStats(values: number[]): DescriptiveStats {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  return {
    mean: round2(mean(values)),
    median: round2(median(values)),
    mode: round2(mode(values)),
    variance: round2(sampleVariance(values)),
    sd: round2(sampleSD(values)),
  };
}

export function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const mx = mean(xs.slice(0, n));
  const my = mean(ys.slice(0, n));
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const denom = Math.sqrt(dx * dy);
  if (denom === 0) return 0;
  return Math.round((num / denom) * 1000) / 1000;
}

/**
 * Censored-demand correction:
 * When a DAILY item sells out before closing (20:00), observed sales are a lower bound (demand >= sold).
 * We adjust effective demand upward proportional to the missed service hours (capped at +45%).
 */
export function adjustCensoredDemand(soldQty: number, soldOutAtIso?: string): number {
  if (!soldOutAtIso) return soldQty;
  const d = new Date(soldOutAtIso);
  if (Number.isNaN(d.getTime())) {
    return Math.round(soldQty * 1.15);
  }
  const hour = d.getUTCHours() + d.getUTCMinutes() / 60;
  const localHour = hour < 7 ? 15 : hour; // handle timezone edge safely
  const hoursElapsed = Math.max(3, Math.min(12, localHour - 8));
  const uplift = Math.min(1.45, Math.max(1.06, 12 / hoursElapsed));
  return Math.round(soldQty * uplift);
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getWeekdayName(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  return WEEKDAY_NAMES[d.getUTCDay()] || 'Mon';
}

export function computeAnalyticsReport(params: {
  products: Product[];
  dailyMenus: DailyMenuItem[];
  bills: Bill[];
  wasteRecords: WasteRecord[];
  todayDate: string;
  analyticsSource?: 'r-plumber' | 'fallback';
}): AnalyticsReport {
  const { products, dailyMenus, bills, wasteRecords, todayDate } = params;
  const productMap = new Map(products.map((p) => [p.id, p]));

  // Group bills by date (excluding incomplete today if we want historical closed days, or include all with bills)
  const dateMap = new Map<
    string,
    { revenue: number; billCount: number; itemsSold: number; wasteQty: number; wasteCost: number }
  >();

  for (const b of bills) {
    const entry = dateMap.get(b.date) || {
      revenue: 0,
      billCount: 0,
      itemsSold: 0,
      wasteQty: 0,
      wasteCost: 0,
    };
    entry.revenue += b.total;
    entry.billCount += 1;
    entry.itemsSold += b.itemCount;
    dateMap.set(b.date, entry);
  }

  for (const w of wasteRecords) {
    const entry = dateMap.get(w.date) || {
      revenue: 0,
      billCount: 0,
      itemsSold: 0,
      wasteQty: 0,
      wasteCost: 0,
    };
    entry.wasteQty += w.wasteQty;
    entry.wasteCost += w.wasteCost;
    dateMap.set(w.date, entry);
  }

  const sortedDates = Array.from(dateMap.keys()).sort();
  const dailySeries = sortedDates.map((date) => {
    const row = dateMap.get(date)!;
    return {
      date,
      label: date.slice(5),
      weekday: getWeekdayName(date),
      revenue: Math.round(row.revenue * 100) / 100,
      billCount: row.billCount,
      itemsSold: row.itemsSold,
      wasteQty: row.wasteQty,
      wasteCost: Math.round(row.wasteCost * 100) / 100,
    };
  });

  // Historical closed dates (exclude todayDate from SD/mean if today is mid-day)
  const historical = dailySeries.filter((d) => d.date < todayDate);
  const statsBase = historical.length >= 3 ? historical : dailySeries;

  const revenueStats = computeDescriptiveStats(statsBase.map((d) => d.revenue));
  const billsPerDayStats = computeDescriptiveStats(statsBase.map((d) => d.billCount));
  const itemsPerDayStats = computeDescriptiveStats(statsBase.map((d) => d.itemsSold));

  // Histogram of daily revenue (6 clean bins)
  const revenues = statsBase.map((d) => d.revenue);
  const minRev = revenues.length ? Math.floor(Math.min(...revenues) / 1000) * 1000 : 0;
  const maxRev = revenues.length ? Math.ceil(Math.max(...revenues) / 1000) * 1000 : 10000;
  const binCount = 6;
  const step = Math.max(500, Math.ceil((maxRev - minRev || 6000) / binCount / 500) * 500);
  const revenueHistogram: Array<{ bucket: string; days: number }> = [];
  for (let i = 0; i < binCount; i++) {
    const low = minRev + i * step;
    const high = low + step;
    const count = revenues.filter((r) =>
      i === binCount - 1 ? r >= low && r <= high : r >= low && r < high
    ).length;
    revenueHistogram.push({
      bucket: `₹${(low / 1000).toFixed(1)}k–${(high / 1000).toFixed(1)}k`,
      days: count,
    });
  }

  // Correlation vectors from dailyMenus (historical)
  const histMenus = dailyMenus.filter((m) => m.date < todayDate);
  const prodVec: number[] = [];
  const salesVec: number[] = [];
  const priceVec: number[] = [];
  const wasteVec: number[] = [];
  const scatterProductionVsWaste: AnalyticsReport['scatterProductionVsWaste'] = [];

  for (const m of histMenus) {
    const prod = productMap.get(m.productId);
    if (!prod) continue;
    const waste = Math.max(0, m.producedQty - m.soldQty);
    prodVec.push(m.producedQty);
    salesVec.push(m.soldQty);
    priceVec.push(prod.price);
    wasteVec.push(waste);
    if (scatterProductionVsWaste.length < 90) {
      scatterProductionVsWaste.push({
        productName: m.productName,
        producedQty: m.producedQty,
        soldQty: m.soldQty,
        wasteQty: waste,
        price: prod.price,
      });
    }
  }

  const vectors = [prodVec, salesVec, priceVec, wasteVec];
  const matrix = vectors.map((rowVec, i) =>
    vectors.map((colVec, j) => (i === j ? 1 : pearsonCorrelation(rowVec, colVec)))
  );

  // Waste by item
  const wasteItemMap = new Map<
    string,
    {
      productId: string;
      productName: string;
      totalProduced: number;
      totalSold: number;
      totalWaste: number;
      totalWasteCost: number;
      pctSum: number;
      count: number;
    }
  >();
  for (const w of wasteRecords) {
    const cur = wasteItemMap.get(w.productId) || {
      productId: w.productId,
      productName: w.productName,
      totalProduced: 0,
      totalSold: 0,
      totalWaste: 0,
      totalWasteCost: 0,
      pctSum: 0,
      count: 0,
    };
    cur.totalProduced += w.producedQty;
    cur.totalSold += w.soldQty;
    cur.totalWaste += w.wasteQty;
    cur.totalWasteCost += w.wasteCost;
    cur.pctSum += w.wastePct;
    cur.count += 1;
    wasteItemMap.set(w.productId, cur);
  }

  const wasteByItem = Array.from(wasteItemMap.values())
    .map((r) => ({
      productId: r.productId,
      productName: r.productName,
      totalProduced: r.totalProduced,
      totalSold: r.totalSold,
      totalWaste: r.totalWaste,
      totalWasteCost: Math.round(r.totalWasteCost * 100) / 100,
      avgWastePct: r.count ? Math.round((r.pctSum / r.count) * 10) / 10 : 0,
    }))
    .sort((a, b) => b.totalWasteCost - a.totalWasteCost);

  // Waste by weekday
  const weekdayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const wasteWeekdayMap = new Map<
    string,
    { wasteQty: number; wasteCost: number; pctSum: number; count: number }
  >();
  for (const w of wasteRecords) {
    const wd = getWeekdayName(w.date);
    const cur = wasteWeekdayMap.get(wd) || { wasteQty: 0, wasteCost: 0, pctSum: 0, count: 0 };
    cur.wasteQty += w.wasteQty;
    cur.wasteCost += w.wasteCost;
    cur.pctSum += w.wastePct;
    cur.count += 1;
    wasteWeekdayMap.set(wd, cur);
  }
  const wasteByWeekday = weekdayOrder.map((wd) => {
    const cur = wasteWeekdayMap.get(wd) || { wasteQty: 0, wasteCost: 0, pctSum: 0, count: 0 };
    return {
      weekday: wd,
      wasteQty: cur.wasteQty,
      wasteCost: Math.round(cur.wasteCost * 100) / 100,
      avgWastePct: cur.count ? Math.round((cur.pctSum / cur.count) * 10) / 10 : 0,
    };
  });

  // Tomorrow weekday index for seasonal weighting
  const tomorrow = new Date(`${todayDate}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowWeekday = WEEKDAY_NAMES[tomorrow.getUTCDay()];

  // Daily Forecasts with censored-demand adjustment & weekday seasonality
  const dailyForecasts: DailyForecast[] = products
    .filter((p) => p.type === 'DAILY' && p.active)
    .map((product) => {
      const ph = histMenus
        .filter((m) => m.productId === product.id)
        .sort((a, b) => a.date.localeCompare(b.date));

      if (!ph.length) {
        return {
          productId: product.id,
          productName: product.name,
          category: product.category,
          avgSold: 25,
          predictedDemand: 25,
          recommendedProduction: 26,
          expectedWaste: 1,
          censoredDays: 0,
          confidencePct: 72,
        };
      }

      const adjustedSeries = ph.map((m) => ({
        date: m.date,
        weekday: getWeekdayName(m.date),
        sold: m.soldQty,
        adjDemand: adjustCensoredDemand(m.soldQty, m.soldOutAt),
        censored: Boolean(m.soldOutAt),
      }));

      const recent14 = adjustedSeries.slice(-14);
      const sameWeekday = adjustedSeries.filter((d) => d.weekday === tomorrowWeekday);

      const overallAvg = mean(recent14.map((d) => d.adjDemand));
      const weekdayAvg = sameWeekday.length
        ? mean(sameWeekday.slice(-4).map((d) => d.adjDemand))
        : overallAvg;

      // Exponentially weighted blend of recent trend + weekday seasonality
      const rawDemand = 0.55 * weekdayAvg + 0.45 * overallAvg;
      const predictedDemand = Math.max(1, Math.round(rawDemand));
      // Add slight service-level buffer (+4%) to balance stock-out vs waste
      const recommendedProduction = Math.max(1, Math.round(predictedDemand * 1.04));
      const expectedWaste = Math.max(0, recommendedProduction - predictedDemand);
      const censoredDays = adjustedSeries.filter((d) => d.censored).length;
      const avgSold = Math.round(mean(ph.map((m) => m.soldQty)));

      return {
        productId: product.id,
        productName: product.name,
        category: product.category,
        avgSold,
        predictedDemand,
        recommendedProduction,
        expectedWaste,
        censoredDays,
        confidencePct: Math.min(96, 78 + Math.min(18, Math.floor(ph.length / 2))),
      };
    });

  // Stock Forecasts: daily sales velocity from historical bills -> days until stock-out
  const stockSalesByProduct = new Map<string, Map<string, number>>();
  for (const b of bills) {
    if (b.date >= todayDate) continue;
    for (const item of b.items) {
      if (item.productType !== 'STOCK') continue;
      const prodDates = stockSalesByProduct.get(item.productId) || new Map<string, number>();
      prodDates.set(b.date, (prodDates.get(b.date) || 0) + item.qty);
      stockSalesByProduct.set(item.productId, prodDates);
    }
  }

  const recentDates14 = sortedDates.filter((d) => d < todayDate).slice(-14);
  const stockForecasts: StockForecast[] = products
    .filter((p) => p.type === 'STOCK' && p.active)
    .map((product) => {
      const prodDates = stockSalesByProduct.get(product.id);
      const counts = recentDates14.map((d) => prodDates?.get(d) || 0);
      const avgDailySales = Math.max(0.5, Math.round(mean(counts) * 10) / 10);
      const daysUntilStockOut = Math.round((product.stockQty / avgDailySales) * 10) / 10;
      const isLowStock = product.stockQty <= product.lowStockLevel;
      const suggestedReorderQty =
        daysUntilStockOut <= 4.5 || isLowStock
          ? Math.max(12, Math.round(avgDailySales * 10 - product.stockQty))
          : 0;

      return {
        productId: product.id,
        productName: product.name,
        category: product.category,
        currentStock: product.stockQty,
        lowStockLevel: product.lowStockLevel,
        avgDailySales,
        daysUntilStockOut,
        suggestedReorderQty,
        isLowStock,
      };
    })
    .sort((a, b) => a.daysUntilStockOut - b.daysUntilStockOut);

  return {
    analyticsSource: params.analyticsSource || 'fallback',
    generatedAt: new Date().toISOString(),
    revenueStats,
    billsPerDayStats,
    itemsPerDayStats,
    correlation: {
      variables: ['Production', 'Sales', 'Price', 'Waste'],
      matrix,
    },
    dailySeries,
    revenueHistogram,
    scatterProductionVsWaste,
    wasteByItem,
    wasteByWeekday,
    dailyForecasts,
    stockForecasts,
  };
}
