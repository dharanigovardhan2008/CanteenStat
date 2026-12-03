import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import { formatINR, GlassCard, SkeletonCard, StatusPill } from '../components/GlassUI';

function correlationCellStyle(val: number): string {
  if (val >= 0.65) return 'bg-[#0A84FF]/22 text-[#005BB5] dark:text-[#64D2FF]';
  if (val >= 0.25) return 'bg-[#30B0C7]/16 text-[#0E6B7D] dark:text-[#64D2FF]';
  if (val <= -0.25) return 'bg-[#FF453A]/16 text-[#B42318] dark:text-[#FF6961]';
  return 'bg-black/[0.04] dark:bg-white/[0.06] text-[#6E6E73] dark:text-[#A1A1A6]';
}

export function AnalyticsPage() {
  const { analytics, analyticsLoading, refreshAnalytics } = useCanteen();

  if (analyticsLoading && !analytics) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={4} />
      </div>
    );
  }

  if (!analytics) return null;

  const isRConnected = analytics.analyticsSource === 'r-plumber';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Analytics & R Forecasts
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Descriptive statistics, correlation matrix, waste patterns, and censored-demand predictions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <StatusPill tone={isRConnected ? 'open' : 'info'}>
            {isRConnected ? 'R Plumber Active' : 'Analytics updating'}
          </StatusPill>
          <button
            type="button"
            disabled={analyticsLoading}
            onClick={() => refreshAnalytics()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] px-5 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.1]"
          >
            <RefreshCw className={`h-4 w-4 ${analyticsLoading ? 'animate-spin' : ''}`} />
            Recalculate
          </button>
        </div>
      </div>

      {/* Descriptive Statistics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        {[
          { label: 'Mean Daily Revenue', value: formatINR(analytics.revenueStats.mean) },
          { label: 'Median Revenue', value: formatINR(analytics.revenueStats.median) },
          { label: 'Mode Revenue', value: formatINR(analytics.revenueStats.mode) },
          { label: 'Variance', value: Math.round(analytics.revenueStats.variance).toLocaleString('en-IN') },
          { label: 'Std. Deviation', value: formatINR(analytics.revenueStats.sd) },
        ].map((stat) => (
          <GlassCard key={stat.label} className="p-5">
            <div className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
              {stat.label}
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {stat.value}
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Line Trend & Correlation Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassCard className="lg:col-span-7">
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            45-Day Revenue & Waste Trajectory
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mb-4">
            Daily revenue (blue) vs. waste cost (coral)
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.dailySeries.slice(-30)}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(110,110,115,0.16)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#6E6E73', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#6E6E73', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '16px',
                    border: '1px solid rgba(255,255,255,0.5)',
                    background: 'rgba(255,255,255,0.92)',
                    color: '#1D1D1F',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue (₹)"
                  stroke="#0A84FF"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="wasteCost"
                  name="Waste Cost (₹)"
                  stroke="#FF453A"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Correlation Matrix
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mb-4">
            Pearson correlation across Production, Sales, Price, and Waste
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-center border-separate border-spacing-1.5 text-xs">
              <thead>
                <tr>
                  <th className="p-1" />
                  {analytics.correlation.variables.map((v) => (
                    <th key={v} className="p-1.5 font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {analytics.correlation.variables.map((rowVar, i) => (
                  <tr key={rowVar}>
                    <td className="p-1.5 text-left font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                      {rowVar}
                    </td>
                    {analytics.correlation.matrix[i]?.map((val, j) => (
                      <td
                        key={`${i}_${j}`}
                        className={`rounded-xl py-2.5 px-2 font-mono-data font-semibold ${correlationCellStyle(val)}`}
                      >
                        {val.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>

      {/* Histogram, Weekday Waste Bar, and Production vs Waste Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <GlassCard>
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Revenue Histogram
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mb-4">
            Frequency of days across revenue buckets
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.revenueHistogram}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(110,110,115,0.16)" vertical={false} />
                <XAxis dataKey="bucket" tick={{ fill: '#6E6E73', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#6E6E73', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="days" name="Days" fill="#30B0C7" radius={[8, 8, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Weekday Waste Pattern
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mb-4">
            Average waste cost by day of week
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.wasteByWeekday}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(110,110,115,0.16)" vertical={false} />
                <XAxis dataKey="weekday" tick={{ fill: '#6E6E73', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#6E6E73', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: any) => formatINR(Number(v))} />
                <Bar dataKey="wasteCost" name="Waste Cost" fill="#FF9F0A" radius={[8, 8, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Production vs. Waste Scatter
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mb-4">
            Each point represents a daily dish run
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(110,110,115,0.16)" />
                <XAxis type="number" dataKey="producedQty" name="Produced" tick={{ fill: '#6E6E73', fontSize: 11 }} />
                <YAxis type="number" dataKey="wasteQty" name="Waste" tick={{ fill: '#6E6E73', fontSize: 11 }} />
                <ZAxis range={[40, 40]} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Scatter data={analytics.scatterProductionVsWaste} fill="#0A84FF" isAnimationActive={false} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Forecasts Tables: Daily Items & Stock Items */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassCard className="lg:col-span-7 p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Daily Item Demand Forecasts
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                Early sell-outs treated as censored demand (demand ≥ sold)
              </p>
            </div>
            <StatusPill tone="daily">Daily</StatusPill>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                  <th className="py-3 pl-6 pr-3">Dish</th>
                  <th className="py-3 px-3 text-right">Predicted Demand</th>
                  <th className="py-3 px-3 text-right">Recommended Prep</th>
                  <th className="py-3 px-3 text-right">Exp. Waste</th>
                  <th className="py-3 pl-3 pr-6 text-right">Sell-Out Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                {analytics.dailyForecasts.map((f) => (
                  <tr key={f.productId}>
                    <td className="py-3 pl-6 pr-3 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {f.productName}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">{f.predictedDemand}</td>
                    <td className="py-3 px-3 text-right tabular-nums font-bold text-[#0A84FF]">
                      {f.recommendedProduction}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#6E6E73]">
                      {f.expectedWaste}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right tabular-nums text-[#FF9F0A]">
                      {f.censoredDays}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Stock-Out & Reorder Forecast
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                Days remaining at recent daily velocity
              </p>
            </div>
            <StatusPill tone="stock">Stock</StatusPill>
          </div>
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
            {analytics.stockForecasts.map((s) => (
              <div key={s.productId} className="px-6 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {s.productName}
                  </div>
                  <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] tabular-nums">
                    {s.currentStock} left · {s.avgDailySales}/day avg
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`text-sm font-bold tabular-nums ${
                      s.daysUntilStockOut <= 3 ? 'text-[#FF453A]' : 'text-[#30D158]'
                    }`}
                  >
                    {s.daysUntilStockOut} days
                  </div>
                  {s.suggestedReorderQty > 0 ? (
                    <div className="text-xs font-medium text-[#0A84FF]">
                      Reorder +{s.suggestedReorderQty}
                    </div>
                  ) : (
                    <div className="text-xs text-[#6E6E73]">Stock healthy</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
