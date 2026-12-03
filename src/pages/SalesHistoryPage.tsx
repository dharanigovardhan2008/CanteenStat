import React, { useMemo, useState } from 'react';
import { Download, Printer, ReceiptText, Search } from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import {
  EmptyState,
  formatINR,
  GlassCard,
  ReceiptModal,
  SegmentedControl,
  StatusPill,
} from '../components/GlassUI';
import type { Bill, PaymentMode } from '../types/canteen';

export function SalesHistoryPage() {
  const { workspace, pushToast } = useCanteen();
  const [dateFilter, setDateFilter] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'ALL' | PaymentMode>('ALL');
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);

  const bills = workspace?.bills || [];

  const filtered = useMemo(() => {
    return bills.filter((b) => {
      if (dateFilter && b.date !== dateFilter) return false;
      if (modeFilter !== 'ALL' && b.paymentMode !== modeFilter) return false;
      if (itemSearch.trim()) {
        const q = itemSearch.toLowerCase();
        const matchesBill = b.billNumber.toLowerCase().includes(q);
        const matchesItem = b.items.some((i) => i.productName.toLowerCase().includes(q));
        if (!matchesBill && !matchesItem) return false;
      }
      return true;
    });
  }, [bills, dateFilter, modeFilter, itemSearch]);

  const exportCsv = () => {
    const header = ['Bill Number', 'Date', 'Payment Mode', 'Items', 'Subtotal', 'Discount', 'Tax', 'Total', 'Cashier'];
    const rows = filtered.map((b) => [
      b.billNumber,
      b.date,
      b.paymentMode,
      `"${b.items.map((i) => `${i.productName} x${i.qty}`).join('; ')}"`,
      b.subtotal,
      b.discount,
      b.taxAmount,
      b.total,
      `"${b.cashierName}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `canteenstat-bills-${dateFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${filtered.length} bills to CSV.`, 'success');
  };

  if (!workspace) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Sales History
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Search, filter, reprint receipts, or export itemized bill ledgers.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] px-5 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.1]"
        >
          <Download className="h-4 w-4" strokeWidth={1.75} />
          Export CSV
        </button>
      </div>

      <GlassCard className="p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 text-[#A1A1A6] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Filter by bill number or item"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Filter by bill # or item..."
                className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 pl-11 pr-5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Filter by date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-xs font-medium text-[#0A84FF] hover:underline px-2"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <SegmentedControl
            ariaLabel="Filter by payment mode"
            value={modeFilter}
            onChange={setModeFilter}
            options={[
              { value: 'ALL', label: 'All Modes' },
              { value: 'UPI', label: 'UPI' },
              { value: 'CASH', label: 'Cash' },
            ]}
          />
        </div>
      </GlassCard>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No matching bills"
          description="Adjust your date, item search, or payment filter to view matching receipts."
        />
      ) : (
        <GlassCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                  <th className="py-4 pl-6 pr-3">Bill #</th>
                  <th className="py-4 px-3">Date & Time</th>
                  <th className="py-4 px-3">Items</th>
                  <th className="py-4 px-3">Payment</th>
                  <th className="py-4 px-3 text-right">Total</th>
                  <th className="py-4 pl-3 pr-6 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07] text-sm">
                {filtered.slice(0, 80).map((bill) => (
                  <tr
                    key={bill.id}
                    className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition"
                  >
                    <td className="py-3.5 pl-6 pr-3 font-mono-data font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {bill.billNumber}
                    </td>
                    <td className="py-3.5 px-3 text-xs tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
                      {bill.date} ·{' '}
                      {new Date(bill.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 px-3 max-w-xs truncate text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {bill.items.map((i) => `${i.productName} ×${i.qty}`).join(', ')}
                    </td>
                    <td className="py-3.5 px-3">
                      <StatusPill tone={bill.paymentMode === 'UPI' ? 'daily' : 'open'}>
                        {bill.paymentMode}
                      </StatusPill>
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold tabular-nums">
                      {formatINR(bill.total)}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBill(bill)}
                        aria-label={`View receipt ${bill.billNumber}`}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.09] px-3.5 text-xs font-medium hover:bg-black/[0.1]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      <ReceiptModal
        bill={selectedBill}
        canteen={workspace.canteen}
        onClose={() => setSelectedBill(null)}
      />
    </div>
  );
}
