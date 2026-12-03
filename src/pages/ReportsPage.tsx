import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import { formatINR, GlassCard, SegmentedControl } from '../components/GlassUI';

export function ReportsPage() {
  const { workspace, analytics, todayDate, pushToast } = useCanteen();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [reportTab, setReportTab] = useState<'sales' | 'waste' | 'gap'>('sales');

  const salesSeries = useMemo(() => {
    const all = analytics?.dailySeries || [];
    if (period === 'daily') return all.slice(-1);
    if (period === 'weekly') return all.slice(-7);
    return all.slice(-30);
  }, [analytics, period]);

  const totals = useMemo(() => {
    return salesSeries.reduce(
      (acc, d) => {
        acc.revenue += d.revenue;
        acc.bills += d.billCount;
        acc.items += d.itemsSold;
        acc.wasteQty += d.wasteQty;
        acc.wasteCost += d.wasteCost;
        return acc;
      },
      { revenue: 0, bills: 0, items: 0, wasteQty: 0, wasteCost: 0 }
    );
  }, [salesSeries]);

  const gapReport = useMemo(() => {
    if (!workspace) return [];
    const cutoffIdx = period === 'daily' ? 1 : period === 'weekly' ? 7 : 30;
    const recentDates = new Set(
      (analytics?.dailySeries || []).slice(-cutoffIdx).map((d) => d.date)
    );
    const byProd = new Map<
      string,
      {
        productName: string;
        produced: number;
        sold: number;
        gap: number;
        sellOuts: number;
      }
    >();

    for (const m of workspace.dailyMenus) {
      if (!recentDates.has(m.date) && m.date !== todayDate) continue;
      const cur = byProd.get(m.productId) || {
        productName: m.productName,
        produced: 0,
        sold: 0,
        gap: 0,
        sellOuts: 0,
      };
      cur.produced += m.producedQty;
      cur.sold += m.soldQty;
      cur.gap += m.producedQty - m.soldQty;
      if (m.soldOutAt) cur.sellOuts += 1;
      byProd.set(m.productId, cur);
    }

    return Array.from(byProd.values()).sort((a, b) => b.gap - a.gap);
  }, [workspace, analytics, period, todayDate]);

  const exportCsv = () => {
    let csv = '';
    if (reportTab === 'sales') {
      csv = [
        'Date,Weekday,Bills,Items Sold,Revenue,Waste Qty,Waste Cost',
        ...salesSeries.map(
          (d) =>
            `${d.date},${d.weekday},${d.billCount},${d.itemsSold},${d.revenue},${d.wasteQty},${d.wasteCost}`
        ),
      ].join('\n');
    } else if (reportTab === 'waste') {
      csv = [
        'Product,Total Produced,Total Sold,Total Waste,Avg Waste %,Waste Cost',
        ...(analytics?.wasteByItem || []).map(
          (w) =>
            `"${w.productName}",${w.totalProduced},${w.totalSold},${w.totalWaste},${w.avgWastePct},${w.totalWasteCost}`
        ),
      ].join('\n');
    } else {
      csv = [
        'Product,Produced,Sold,Unsold Gap,Early Sell-Out Days',
        ...gapReport.map(
          (g) => `"${g.productName}",${g.produced},${g.sold},${g.gap},${g.sellOuts}`
        ),
      ].join('\n');
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `canteenstat-${reportTab}-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${reportTab} (${period}) report CSV.`, 'success');
  };

  if (!workspace || !analytics) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Reports
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Daily, weekly, and monthly sales, waste accounting, and production-vs-sales gap reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] px-5 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.1]"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0A84FF] px-5 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] hover:bg-[#0071E3]"
          >
            <Printer className="h-4 w-4" strokeWidth={1.75} />
            Export PDF / Print
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <SegmentedControl
          ariaLabel="Report type"
          value={reportTab}
          onChange={setReportTab}
          options={[
            { value: 'sales', label: 'Sales Summary' },
            { value: 'waste', label: 'Waste Report' },
            { value: 'gap', label: 'Production vs. Sales Gap' },
          ]}
        />
        <SegmentedControl
          ariaLabel="Report period"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'daily', label: 'Today' },
            { value: 'weekly', label: '7 Days' },
            { value: 'monthly', label: '30 Days' },
          ]}
        />
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard>
          <div className="text-xs font-medium text-[#6E6E73]">Period Revenue</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{formatINR(totals.revenue)}</div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs font-medium text-[#6E6E73]">Bills Issued</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{totals.bills}</div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs font-medium text-[#6E6E73]">Units Sold</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{totals.items}</div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs font-medium text-[#6E6E73]">Total Waste Cost</div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#FF453A]">
            {formatINR(totals.wasteCost)}
          </div>
        </GlassCard>
      </div>

      {/* Report Table */}
      <GlassCard className="p-0 overflow-hidden">
        {reportTab === 'sales' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E73]">
                  <th className="py-4 pl-6 pr-3">Date</th>
                  <th className="py-4 px-3">Day</th>
                  <th className="py-4 px-3 text-right">Bills</th>
                  <th className="py-4 px-3 text-right">Items Sold</th>
                  <th className="py-4 px-3 text-right">Revenue</th>
                  <th className="py-4 pl-3 pr-6 text-right">Waste Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                {salesSeries.map((d) => (
                  <tr key={d.date}>
                    <td className="py-3.5 pl-6 pr-3 font-mono-data">{d.date}</td>
                    <td className="py-3.5 px-3 text-[#6E6E73]">{d.weekday}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{d.billCount}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{d.itemsSold}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums font-semibold">
                      {formatINR(d.revenue)}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right tabular-nums text-[#FF453A]">
                      {formatINR(d.wasteCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportTab === 'waste' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E73]">
                  <th className="py-4 pl-6 pr-3">Daily Item</th>
                  <th className="py-4 px-3 text-right">Total Produced</th>
                  <th className="py-4 px-3 text-right">Total Sold</th>
                  <th className="py-4 px-3 text-right">Total Wasted</th>
                  <th className="py-4 px-3 text-right">Avg Waste %</th>
                  <th className="py-4 pl-3 pr-6 text-right">Total Waste Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                {analytics.wasteByItem.map((w) => (
                  <tr key={w.productId}>
                    <td className="py-3.5 pl-6 pr-3 font-semibold">{w.productName}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{w.totalProduced}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{w.totalSold}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums font-semibold">
                      {w.totalWaste}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{w.avgWastePct}%</td>
                    <td className="py-3.5 pl-3 pr-6 text-right tabular-nums font-semibold text-[#FF453A]">
                      {formatINR(w.totalWasteCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportTab === 'gap' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E73]">
                  <th className="py-4 pl-6 pr-3">Daily Item</th>
                  <th className="py-4 px-3 text-right">Produced</th>
                  <th className="py-4 px-3 text-right">Sold</th>
                  <th className="py-4 px-3 text-right">Over-Production Gap</th>
                  <th className="py-4 pl-3 pr-6 text-right">Early Sell-Out Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                {gapReport.map((g) => (
                  <tr key={g.productName}>
                    <td className="py-3.5 pl-6 pr-3 font-semibold">{g.productName}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{g.produced}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums">{g.sold}</td>
                    <td className="py-3.5 px-3 text-right tabular-nums text-[#FF9F0A] font-semibold">
                      +{g.gap} units
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right tabular-nums text-[#0A84FF]">
                      {g.sellOuts} days
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
