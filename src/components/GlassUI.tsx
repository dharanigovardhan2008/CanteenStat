import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Download, Printer, X } from 'lucide-react';
import {
  buildPrintableReceiptHtml,
  buildStandaloneReceiptDocument,
  formatReceiptTimestamp,
} from '../lib/receipt-format';
import type { Bill, Canteen } from '../types/canteen';

export function formatINR(value: number): string {
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function GlassCard({
  children,
  className = '',
  interactive = false,
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      whileHover={interactive ? { y: -2 } : undefined}
      className={`glass-surface rounded-[28px] p-6 ${className}`}
    >
      {children}
    </motion.div>
  );
}

export type PillTone = 'open' | 'closed' | 'low' | 'soldout' | 'daily' | 'stock' | 'info';

const PILL_STYLES: Record<PillTone, string> = {
  open: 'bg-[#30D158]/16 text-[#1A7F37] dark:text-[#30D158] border-[#30D158]/30',
  closed: 'bg-[#6E6E73]/14 text-[#48484A] dark:text-[#A1A1A6] border-[#6E6E73]/25',
  low: 'bg-[#FF9F0A]/16 text-[#9A5B00] dark:text-[#FF9F0A] border-[#FF9F0A]/30',
  soldout: 'bg-[#FF453A]/15 text-[#B42318] dark:text-[#FF6961] border-[#FF453A]/30',
  daily: 'bg-[#0A84FF]/14 text-[#005BB5] dark:text-[#64D2FF] border-[#0A84FF]/28',
  stock: 'bg-[#30B0C7]/16 text-[#0E6B7D] dark:text-[#64D2FF] border-[#30B0C7]/30',
  info: 'bg-[#64D2FF]/16 text-[#0B5D7A] dark:text-[#64D2FF] border-[#64D2FF]/30',
};

export function StatusPill({
  tone,
  children,
  className = '',
}: {
  tone: PillTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${PILL_STYLES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap items-center gap-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] p-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`min-h-[38px] rounded-full px-4 text-sm font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] ${
              active
                ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-sm'
                : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function AppleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] ${
        checked ? 'bg-[#30D158]' : 'bg-[#D1D1D6] dark:bg-[#3A3A3C]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (Math.abs(diff) < 0.01) {
      setDisplay(value);
      return;
    }
    const duration = 380;
    const startTime = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + diff * eased);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const formatted = display.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="glass-surface rounded-[28px] py-14 px-8 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#0A84FF]/12 text-[#0A84FF]">
        <Icon className="h-7 w-7" strokeWidth={1.75} />
      </div>
      <h3 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] transition hover:bg-[#0071E3] active:scale-[0.97]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div className="glass-surface rounded-[28px] p-6 animate-pulse">
      <div className="h-4 w-32 rounded-full bg-black/10 dark:bg-white/10" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className="h-4 rounded-full bg-black/[0.07] dark:bg-white/[0.07]"
            style={{ width: `${85 - idx * 14}%` }}
          />
        ))}
      </div>
    </div>
  );
}

export function ReceiptModal({
  bill,
  canteen,
  onClose,
}: {
  bill: Bill | null;
  canteen: Canteen;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!bill) return;
    const syncPortal = () => {
      let portal = document.getElementById('canteenstat-print-receipt');
      if (!portal) {
        portal = document.createElement('div');
        portal.id = 'canteenstat-print-receipt';
        document.body.appendChild(portal);
      }
      portal.innerHTML = buildPrintableReceiptHtml(bill, canteen);
      document.body.classList.add('printing-receipt');
    };
    const cleanupPrint = () => {
      document.body.classList.remove('printing-receipt');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeprint', syncPortal);
    window.addEventListener('afterprint', cleanupPrint);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeprint', syncPortal);
      window.removeEventListener('afterprint', cleanupPrint);
      cleanupPrint();
    };
  }, [bill, canteen, onClose]);

  if (!bill) return null;

  const handlePrint = () => {
    let portal = document.getElementById('canteenstat-print-receipt');
    if (!portal) {
      portal = document.createElement('div');
      portal.id = 'canteenstat-print-receipt';
      document.body.appendChild(portal);
    }
    portal.innerHTML = buildPrintableReceiptHtml(bill, canteen);
    document.body.classList.add('printing-receipt');

    try {
      window.print();
    } finally {
      setTimeout(() => {
        document.body.classList.remove('printing-receipt');
      }, 2000);
    }
  };

  const handleDownload = () => {
    const html = buildStandaloneReceiptDocument(bill, canteen);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${bill.billNumber}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-md p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt ${bill.billNumber}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full sm:max-w-[420px] max-h-[88vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_24px_60px_rgba(0,0,0,0.22)] overflow-hidden"
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex items-center justify-between px-6 pt-5 pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <StatusPill tone={bill.paymentMode === 'UPI' ? 'daily' : 'open'}>
              {bill.paymentMode} Paid
            </StatusPill>
            <span className="font-mono-data text-xs font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
              {bill.billNumber}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[#1D1D1F] dark:text-white transition hover:bg-black/[0.1]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Scrollable Receipt Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="text-center">
            <h3 className="text-xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              {canteen.name}
            </h3>
            <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
              {canteen.campus ? `${canteen.campus} · ` : ''}
              {formatReceiptTimestamp(bill.createdAt)}
            </p>
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] border-y border-black/[0.08] dark:border-white/[0.1]">
            {bill.items.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {item.productName}
                  </div>
                  <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] tabular-nums">
                    {item.qty} × {formatINR(item.unitPrice)}
                  </div>
                </div>
                <div className="text-sm font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] shrink-0">
                  {formatINR(item.lineTotal)}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[#6E6E73] dark:text-[#A1A1A6]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(bill.subtotal)}</span>
            </div>
            {bill.discount > 0 && (
              <div className="flex justify-between text-[#1A7F37] dark:text-[#30D158]">
                <span>Discount</span>
                <span className="tabular-nums">−{formatINR(bill.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#6E6E73] dark:text-[#A1A1A6]">
              <span>Tax ({canteen.taxRate}%)</span>
              <span className="tabular-nums">{formatINR(bill.taxAmount)}</span>
            </div>
            <div className="flex items-baseline justify-between pt-3 mt-2 border-t border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7]">
              <span className="text-base font-semibold">Total Paid</span>
              <span className="text-2xl font-bold tracking-tight tabular-nums">
                {formatINR(bill.total)}
              </span>
            </div>
          </div>

          <p className="text-center text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
            Cashier: {bill.cashierName} · Thank you!
          </p>
        </div>

        {/* Pinned Footer Actions */}
        <div className="shrink-0 px-6 py-4 border-t border-black/[0.06] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#0A84FF] px-4 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] transition hover:bg-[#0071E3] active:scale-[0.97]"
          >
            <Printer className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>Print Receipt</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Save printable receipt"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.1] px-4 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition hover:bg-black/[0.1]"
          >
            <Download className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-black/[0.06] dark:bg-white/[0.1] px-4 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition hover:bg-black/[0.1]"
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
}
