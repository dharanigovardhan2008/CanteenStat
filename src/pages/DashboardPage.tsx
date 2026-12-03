import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  ReceiptText,
  ShoppingBag,
  Sunrise,
  Sunset,
  TrendingUp,
} from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import { AnimatedNumber, formatINR, GlassCard, StatusPill } from '../components/GlassUI';
import type { NavTab } from '../components/AppShell';

export function DashboardPage({ onNavigate }: { onNavigate: (tab: NavTab) => void }) {
  const { workspace, analytics, todayDate, dayStatus } = useCanteen();

  const summary = useMemo(() => {
    if (!workspace) return null;
    const todayBills = workspace.bills.filter((b) => b.date === todayDate);
    const revenue = todayBills.reduce((s, b) => s + b.total, 0);
    const billsCount = todayBills.length;
    const itemsSold = todayBills.reduce((s, b) => s + b.itemCount, 0);

    const todayMenus = workspace.dailyMenus.filter((m) => m.date === todayDate);
    const lowStockItems = workspace.products.filter(
      (p) => p.type === 'STOCK' && p.active && p.stockQty <= p.lowStockLevel
    );

    const itemSalesMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const b of workspace.bills.slice(0, 120)) {
      for (const item of b.items) {
        const cur = itemSalesMap.get(item.productId) || {
          name: item.productName,
          qty: 0,
          revenue: 0,
        };
        cur.qty += item.qty;
        cur.revenue += item.lineTotal;
        itemSalesMap.set(item.productId, cur);
      }
    }
    const topItems = Array.from(itemSalesMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      revenue,
      billsCount,
      itemsSold,
      todayMenus,
      lowStockItems,
      topItems,
    };
  }, [workspace, todayDate]);

  if (!workspace || !summary) return null;

  const weeklyChartData = (analytics?.dailySeries || []).slice(-7);
  const topWasteRisks = (analytics?.wasteByItem || []).slice(0, 3);
  const topForecasts = (analytics?.dailyForecasts || []).slice(0, 4);

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] leading-tight text-[#1D1D1F] dark:text-[#F5F5F7] text-balance">
            Today at {workspace.canteen.name}
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Live kitchen inventory, billing velocity, and tomorrow’s production guidance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StatusPill tone={dayStatus === 'OPEN' ? 'open' : 'closed'}>
            Day {dayStatus === 'OPEN' ? 'Open' : 'Closed'}
          </StatusPill>
          {dayStatus === 'OPEN' ? (
            <button
              type="button"
              onClick={() => onNavigate('close-day')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] px-5 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition hover:bg-black/[0.1]"
            >
              <Sunset className="h-4 w-4" strokeWidth={1.75} />
              Close Day
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('start-day')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0A84FF] px-5 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] transition hover:bg-[#0071E3]"
            >
              <Sunrise className="h-4 w-4" strokeWidth={1.75} />
              Start Day
            </button>
          )}
        </div>
      </div>

      {/* Bento KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <GlassCard interactive>
          <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            <span>Today’s Revenue</span>
            <TrendingUp className="h-4 w-4 text-[#0A84FF]" strokeWidth={1.75} />
          </div>
          <div className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            <AnimatedNumber value={summary.revenue} prefix="₹" decimals={0} />
          </div>
          <p className="mt-2 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
            Avg daily: {formatINR(analytics?.revenueStats.mean || 0)}
          </p>
        </GlassCard>

        <GlassCard interactive>
          <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            <span>Bills Completed</span>
            <ReceiptText className="h-4 w-4 text-[#30B0C7]" strokeWidth={1.75} />
          </div>
          <div className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            <AnimatedNumber value={summary.billsCount} />
          </div>
          <p className="mt-2 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
            Avg bills/day: {Math.round(analytics?.billsPerDayStats.mean || 0)}
          </p>
        </GlassCard>

        <GlassCard interactive>
          <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            <span>Items Sold Today</span>
            <ShoppingBag className="h-4 w-4 text-[#30D158]" strokeWidth={1.75} />
          </div>
          <div className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            <AnimatedNumber value={summary.itemsSold} />
          </div>
          <p className="mt-2 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
            {summary.todayMenus.length} daily dishes active
          </p>
        </GlassCard>

        <GlassCard interactive>
          <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            <span>Low-Stock Alerts</span>
            <AlertTriangle
              className={`h-4 w-4 ${summary.lowStockItems.length ? 'text-[#FF9F0A]' : 'text-[#30D158]'}`}
              strokeWidth={1.75}
            />
          </div>
          <div className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            <AnimatedNumber value={summary.lowStockItems.length} />
          </div>
          <p className="mt-2 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
            {summary.lowStockItems.length
              ? `${summary.lowStockItems.map((i) => i.name).slice(0, 2).join(', ')}`
              : 'All stock items above threshold'}
          </p>
        </GlassCard>
      </div>

      {/* Main Bento Grid: Weekly Chart + Live Daily Remaining */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassCard className="lg:col-span-7">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Weekly Sales Trend
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                7-day revenue trajectory across Cash & UPI
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] px-3.5 py-2 text-xs font-medium text-[#0A84FF] hover:bg-black/[0.08]"
            >
              Full Analytics
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="canteenBlueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0A84FF" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#0A84FF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(110,110,115,0.16)" vertical={false} />
                <XAxis
                  dataKey="weekday"
                  tick={{ fill: '#6E6E73', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#6E6E73', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '16px',
                    border: '1px solid rgba(255,255,255,0.5)',
                    background: 'rgba(255,255,255,0.9)',
                    color: '#1D1D1F',
                    fontSize: '12px',
                  }}
                  formatter={(value: any) => [formatINR(Number(value)), 'Revenue']}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#0A84FF"
                  strokeWidth={2.5}
                  fill="url(#canteenBlueGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Live Daily Kitchen Quantities
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                Remaining portions before Close Day
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('start-day')}
              className="text-xs font-medium text-[#0A84FF] hover:underline whitespace-nowrap"
            >
              Adjust Menu
            </button>
          </div>

          <div className="space-y-3.5 flex-1">
            {summary.todayMenus.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
                No daily items opened yet.{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('start-day')}
                  className="text-[#0A84FF] font-medium hover:underline"
                >
                  Open today’s menu
                </button>
              </div>
            ) : (
              summary.todayMenus.map((m) => {
                const pct =
                  m.producedQty > 0 ? Math.round((m.remainingQty / m.producedQty) * 100) : 0;
                return (
                  <div key={m.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate pr-2">
                        {m.productName}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {m.remainingQty === 0 ? (
                          <StatusPill tone="soldout">Sold out</StatusPill>
                        ) : (
                          <span className="text-xs font-semibold tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
                            {m.remainingQty} / {m.producedQty} left
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          m.remainingQty === 0
                            ? 'bg-[#FF453A]'
                            : pct <= 25
                              ? 'bg-[#FF9F0A]'
                              : 'bg-[#0A84FF]'
                        }`}
                        style={{ width: `${Math.max(m.remainingQty === 0 ? 100 : pct, 4)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </GlassCard>
      </div>

      {/* Bottom Bento Row: Prediction Cards + Low Stock + Top Selling */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        <GlassCard>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                Tomorrow’s Prep
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                {analytics?.analyticsSource === 'r-plumber'
                  ? 'R forecast engine'
                  : 'Analytics updating · local forecast'}
              </p>
            </div>
            <StatusPill tone="daily">Forecast</StatusPill>
          </div>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {topForecasts.map((f) => (
              <div key={f.productId} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {f.productName}
                  </div>
                  <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                    Est. demand {f.predictedDemand} · {f.censoredDays} sell-out days adjusted
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-bold tabular-nums text-[#0A84FF]">
                    {f.recommendedProduction}
                  </div>
                  <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">units</div>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                Waste & Low Stock
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                Highest cost waste + packaged stock
              </p>
            </div>
            <StatusPill tone="low">Watchlist</StatusPill>
          </div>
          <div className="space-y-3">
            {summary.lowStockItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-[20px] bg-[#FF9F0A]/10 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-[#9A5B00] dark:text-[#FF9F0A]">
                    {item.stockQty} left (alert ≤ {item.lowStockLevel})
                  </div>
                </div>
                <StatusPill tone="low">Low stock</StatusPill>
              </div>
            ))}
            {topWasteRisks.map((w) => (
              <div
                key={w.productId}
                className="flex items-center justify-between py-2 border-b last:border-b-0 border-black/[0.06] dark:border-white/[0.08]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {w.productName}
                  </div>
                  <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                    {w.totalWaste} wasted units · {w.avgWastePct}% avg waste
                  </div>
                </div>
                <span className="text-sm font-semibold tabular-nums text-[#FF453A]">
                  {formatINR(w.totalWasteCost)}
                </span>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="md:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Top Selling Items
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                By units billed across recent shifts
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="text-xs font-medium text-[#0A84FF] hover:underline"
            >
              Open POS
            </button>
          </div>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {summary.topItems.map((item, idx) => (
              <div key={item.name} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-semibold tabular-nums text-[#A1A1A6] w-5">
                    0{idx + 1}
                  </span>
                  <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {item.name}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {item.qty} sold
                  </div>
                  <div className="text-xs tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
                    {formatINR(item.revenue)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
