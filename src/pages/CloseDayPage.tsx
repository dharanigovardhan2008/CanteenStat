import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle, RotateCcw, Sunset, X } from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import { buildCloseDayPreview } from '../lib/canteen-math';
import { formatINR, GlassCard, StatusPill } from '../components/GlassUI';

export function CloseDayPage() {
  const {
    workspace,
    todayDate,
    dayStatus,
    confirmCloseDay,
    confirmReopenDay,
    pushToast,
  } = useCanteen();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const preview = useMemo(() => {
    if (!workspace) return null;
    return buildCloseDayPreview({
      date: todayDate,
      products: workspace.products,
      dailyMenus: workspace.dailyMenus,
      bills: workspace.bills,
    });
  }, [workspace, todayDate]);

  if (!workspace || !preview) return null;

  const handleCloseConfirm = async () => {
    setBusy(true);
    try {
      await confirmCloseDay();
      setConfirmOpen(false);
    } catch (err: any) {
      pushToast(err.message || 'Could not close day.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReopen = async () => {
    setBusy(true);
    try {
      await confirmReopenDay();
    } catch (err: any) {
      pushToast(err.message || 'Could not reopen day.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Close Day · {todayDate}
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Finalize daily waste, carry forward stock balances, lock billing, and trigger R analysis.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <StatusPill tone={dayStatus === 'OPEN' ? 'open' : 'closed'}>
            {dayStatus === 'OPEN' ? 'Open' : 'Closed'}
          </StatusPill>
          {dayStatus === 'OPEN' ? (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] transition hover:bg-[#0071E3] active:scale-[0.97]"
            >
              <Sunset className="h-4 w-4" strokeWidth={1.75} />
              Close Day
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleReopen}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FF9F0A]/16 border border-[#FF9F0A]/30 px-5 text-sm font-semibold text-[#9A5B00] dark:text-[#FF9F0A] transition hover:bg-[#FF9F0A]/24"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
              {busy ? 'Reopening...' : 'Reopen Day'}
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard>
          <div className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">Total Revenue</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {formatINR(preview.totalRevenue)}
          </div>
          <div className="mt-1 text-xs text-[#6E6E73]">{preview.totalBills} bills</div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">Items Sold</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {preview.totalItemsSold}
          </div>
          <div className="mt-1 text-xs text-[#6E6E73]">across all categories</div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            Daily Waste Qty
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-[#FF9F0A]">
            {preview.totalWasteQty}
          </div>
          <div className="mt-1 text-xs text-[#6E6E73]">produced − sold</div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">Waste Cost</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-[#FF453A]">
            {formatINR(preview.totalWasteCost)}
          </div>
          <div className="mt-1 text-xs text-[#6E6E73]">at unit cost price</div>
        </GlassCard>
      </div>

      {/* Daily Items Waste Breakdown */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              Daily Items Waste Summary
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
              Auto-recorded to waste_records and cleared for tomorrow’s morning Start Day
            </p>
          </div>
          <StatusPill tone="daily">Daily</StatusPill>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                <th className="py-3.5 pl-6 pr-3">Item</th>
                <th className="py-3.5 px-3 text-right">Produced</th>
                <th className="py-3.5 px-3 text-right">Sold</th>
                <th className="py-3.5 px-3 text-right">Remaining / Waste</th>
                <th className="py-3.5 px-3 text-right">Waste %</th>
                <th className="py-3.5 pl-3 pr-6 text-right">Waste Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07] text-sm">
              {preview.dailyRows.map((row) => (
                <tr key={row.productId}>
                  <td className="py-3.5 pl-6 pr-3">
                    <div className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {row.productName}
                    </div>
                    {row.soldOutAt && (
                      <div className="text-xs text-[#FF453A]">
                        Sold out at{' '}
                        {new Date(row.soldOutAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums">{row.producedQty}</td>
                  <td className="py-3.5 px-3 text-right tabular-nums">{row.soldQty}</td>
                  <td className="py-3.5 px-3 text-right tabular-nums font-semibold">
                    {row.wasteQty}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums">{row.wastePct}%</td>
                  <td className="py-3.5 pl-3 pr-6 text-right tabular-nums font-semibold text-[#FF453A]">
                    {formatINR(row.wasteCost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Stock Carry-Forward Summary */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              Stock Items Carry-Forward
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
              Carried forward intact with zero waste logged
            </p>
          </div>
          <StatusPill tone="stock">Stock</StatusPill>
        </div>
        <div className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
          {preview.stockRows.map((row) => (
            <div key={row.productId} className="px-6 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {row.productName}
                </div>
                <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                  {row.category} · Low alert ≤ {row.lowStockLevel}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold tabular-nums">{row.closingStock} left</span>
                {row.isLowStock && <StatusPill tone="low">Low stock</StatusPill>}
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Confirmation Dialog */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-md p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Close Day"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="glass-surface w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] p-6 sm:p-7"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Close {todayDate}?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="Cancel close day"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/[0.06] dark:bg-white/[0.09]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm text-[#6E6E73] dark:text-[#A1A1A6] leading-relaxed">
              This will record <strong>{preview.totalWasteQty} units</strong> (
              {formatINR(preview.totalWasteCost)}) in waste_records, lock POS billing for today,
              carry forward all Stock balances, and refresh tomorrow’s demand forecast. You can
              use Reopen Day later if needed.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[44px] rounded-full bg-black/[0.06] dark:bg-white/[0.09] px-5 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCloseConfirm}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] hover:bg-[#0071E3] disabled:opacity-60"
              >
                <CheckCircle className="h-4 w-4" strokeWidth={1.75} />
                {busy ? 'Closing...' : 'Confirm Close Day'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
