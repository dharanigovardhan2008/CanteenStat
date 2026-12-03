import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import { calculateBillTotals } from '../lib/canteen-math';
import {
  AppleSwitch,
  formatINR,
  GlassCard,
  ReceiptModal,
  SegmentedControl,
  StatusPill,
} from '../components/GlassUI';
import type { NavTab } from '../components/AppShell';
import type { Bill, PaymentMode, Product } from '../types/canteen';

interface PosCatalogItem {
  product: Product;
  availableQty: number;
  isSoldOut: boolean;
  isScheduled: boolean;
}

export function PosPage({ onNavigate }: { onNavigate: (tab: NavTab) => void }) {
  const { workspace, todayDate, dayStatus, submitBill, pushToast } = useCanteen();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [hideSoldOut, setHideSoldOut] = useState(false);
  const [cart, setCart] = useState<Array<{ productId: string; qty: number }>>([]);
  const [discountInput, setDiscountInput] = useState('0');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [receiptBill, setReceiptBill] = useState<Bill | null>(null);

  const catalog: PosCatalogItem[] = useMemo(() => {
    if (!workspace) return [];
    const todayMenus = new Map(
      workspace.dailyMenus
        .filter((m) => m.date === todayDate)
        .map((m) => [m.productId, m])
    );

    return workspace.products
      .filter((p) => p.active)
      .map((product) => {
        if (product.type === 'DAILY') {
          const menu = todayMenus.get(product.id);
          const availableQty = menu ? menu.remainingQty : 0;
          return {
            product,
            availableQty,
            isScheduled: Boolean(menu),
            isSoldOut: !menu || availableQty <= 0,
          };
        }
        return {
          product,
          availableQty: product.stockQty,
          isScheduled: true,
          isSoldOut: product.stockQty <= 0,
        };
      });
  }, [workspace, todayDate]);

  const categories = useMemo(() => {
    const set = new Set(catalog.map((c) => c.product.category));
    return ['All', ...Array.from(set)];
  }, [catalog]);

  const visibleCatalog = useMemo(() => {
    return catalog.filter((item) => {
      if (hideSoldOut && item.isSoldOut) return false;
      if (categoryFilter !== 'All' && item.product.category !== categoryFilter) return false;
      if (search.trim() && !item.product.name.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [catalog, hideSoldOut, categoryFilter, search]);

  const cartDetailed = useMemo(() => {
    const map = new Map(catalog.map((c) => [c.product.id, c]));
    return cart
      .map((line) => {
        const entry = map.get(line.productId);
        if (!entry) return null;
        return {
          ...line,
          product: entry.product,
          availableQty: entry.availableQty,
          unitPrice: entry.product.price,
          lineTotal: entry.product.price * line.qty,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [cart, catalog]);

  const totals = useMemo(() => {
    return calculateBillTotals(
      cartDetailed.map((c) => ({ unitPrice: c.unitPrice, qty: c.qty })),
      Number(discountInput) || 0,
      workspace?.canteen.taxRate || 0
    );
  }, [cartDetailed, discountInput, workspace]);

  const addToCart = (item: PosCatalogItem) => {
    if (dayStatus !== 'OPEN') {
      pushToast('Day is closed. Reopen the day before billing.', 'error');
      return;
    }
    if (item.isSoldOut || item.availableQty <= 0) {
      pushToast(`${item.product.name} is sold out.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === item.product.id);
      if (existing) {
        if (existing.qty >= item.availableQty) {
          pushToast(`Only ${item.availableQty} ${item.product.name} available.`, 'error');
          return prev;
        }
        return prev.map((l) =>
          l.productId === item.product.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, { productId: item.product.id, qty: 1 }];
    });
  };

  const updateCartQty = (productId: string, delta: number, maxAvail: number) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.productId !== productId) return line;
          const next = line.qty + delta;
          if (next > maxAvail) {
            pushToast(`Maximum available quantity is ${maxAvail}.`, 'error');
            return line;
          }
          return { ...line, qty: next };
        })
        .filter((line) => line.qty > 0)
    );
  };

  const handleCheckout = async () => {
    if (!cartDetailed.length) return;
    setSubmitting(true);
    try {
      const bill = await submitBill({
        cart,
        discount: Number(discountInput) || 0,
        paymentMode,
      });
      setCart([]);
      setDiscountInput('0');
      setReceiptBill(bill);
    } catch (err: any) {
      pushToast(err.message || 'Could not complete bill.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!workspace) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Billing (POS)
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Tap items to add to bill. Stock deducts instantly and sold-out items lock automatically.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            Hide sold-out
          </span>
          <AppleSwitch
            checked={hideSoldOut}
            onChange={setHideSoldOut}
            label="Hide sold-out items"
          />
        </div>
      </div>

      {dayStatus === 'CLOSED' && (
        <div className="glass-surface rounded-[24px] p-5 border border-[#FF9F0A]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              Billing is locked because today ({todayDate}) is Closed
            </div>
            <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
              Reopen the day in Close Day if you need to record additional bills or corrections.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('close-day')}
            className="min-h-[44px] rounded-full bg-[#0A84FF] px-5 text-sm font-medium text-white shrink-0"
          >
            Go to Close Day
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Touch-friendly Item Grid */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <GlassCard className="p-4">
            <div className="space-y-3">
              <div className="relative">
                <Search className="h-4 w-4 text-[#A1A1A6] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  aria-label="Search POS items"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search menu item..."
                  className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 pl-11 pr-5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[38px] rounded-full px-3.5 text-xs font-medium transition whitespace-nowrap ${
                      categoryFilter === cat
                        ? 'bg-[#0A84FF] text-white'
                        : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#A1A1A6]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </GlassCard>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {visibleCatalog.map((item) => {
              const inCart = cart.find((l) => l.productId === item.product.id)?.qty || 0;
              const disabled = item.isSoldOut || dayStatus !== 'OPEN';
              return (
                <button
                  key={item.product.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => addToCart(item)}
                  aria-label={`Add ${item.product.name} ${formatINR(item.product.price)}`}
                  className={`glass-surface rounded-[24px] p-4 min-h-[124px] text-left flex flex-col justify-between transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] ${
                    disabled
                      ? 'opacity-55 cursor-not-allowed'
                      : 'hover:-translate-y-0.5 active:scale-[0.97] cursor-pointer'
                  } ${inCart > 0 ? 'ring-2 ring-[#0A84FF]' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <StatusPill tone={item.product.type === 'DAILY' ? 'daily' : 'stock'}>
                      {item.product.type === 'DAILY' ? 'Daily' : 'Stock'}
                    </StatusPill>
                    {item.isSoldOut ? (
                      <StatusPill tone="soldout">Sold out</StatusPill>
                    ) : (
                      <span className="text-xs font-semibold tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
                        {item.availableQty} left
                      </span>
                    )}
                  </div>

                  <div className="mt-3">
                    <div className="font-semibold text-base text-[#1D1D1F] dark:text-[#F5F5F7] leading-snug">
                      {item.product.name}
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-lg font-bold tabular-nums text-[#0A84FF]">
                        {formatINR(item.product.price)}
                      </span>
                      {inCart > 0 && (
                        <span className="rounded-full bg-[#0A84FF] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                          ×{inCart}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Current Bill Cart Panel */}
        <GlassCard className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-5">
          <div className="flex items-center justify-between pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-[#0A84FF]" strokeWidth={1.75} />
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Current Bill
              </h2>
            </div>
            {cartDetailed.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-medium text-[#FF453A] hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          {cartDetailed.length === 0 ? (
            <div className="py-12 text-center">
              <ReceiptText className="h-9 w-9 mx-auto text-[#A1A1A6]" strokeWidth={1.5} />
              <p className="mt-3 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
                Tap any available item on the left to build a bill.
              </p>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-black/[0.06] dark:divide-white/[0.08] max-h-72 overflow-y-auto pr-1">
              {cartDetailed.map((line) => (
                <div key={line.productId} className="py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                      {line.product.name}
                    </div>
                    <div className="text-xs tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
                      {formatINR(line.unitPrice)} each · {line.availableQty} avail
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Decrease ${line.product.name}`}
                      onClick={() => updateCartQty(line.productId, -1, line.availableQty)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/[0.06] dark:bg-white/[0.1] hover:bg-black/[0.1]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold tabular-nums">
                      {line.qty}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${line.product.name}`}
                      onClick={() => updateCartQty(line.productId, 1, line.availableQty)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/[0.06] dark:bg-white/[0.1] hover:bg-black/[0.1]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${line.product.name}`}
                      onClick={() => updateCartQty(line.productId, -line.qty, line.availableQty)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#FF453A] hover:bg-[#FF453A]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="pos-discount"
                className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]"
              >
                Discount (₹)
              </label>
              <input
                id="pos-discount"
                type="number"
                min="0"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-28 min-h-[40px] rounded-full bg-white/80 dark:bg-[#1C1C1E]/85 border border-black/10 dark:border-white/15 px-4 text-right text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                Payment Mode
              </span>
              <SegmentedControl
                ariaLabel="Payment mode"
                value={paymentMode}
                onChange={setPaymentMode}
                options={[
                  { value: 'UPI', label: 'UPI' },
                  { value: 'CASH', label: 'Cash' },
                ]}
              />
            </div>

            <div className="space-y-1.5 text-sm pt-2">
              <div className="flex justify-between text-[#6E6E73] dark:text-[#A1A1A6]">
                <span>Subtotal ({totals.itemCount} items)</span>
                <span className="tabular-nums">{formatINR(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#30D158]">
                  <span>Discount</span>
                  <span className="tabular-nums">−{formatINR(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6E6E73] dark:text-[#A1A1A6]">
                <span>Tax ({workspace.canteen.taxRate}%)</span>
                <span className="tabular-nums">{formatINR(totals.taxAmount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-black/[0.06] dark:border-white/[0.08] text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(totals.total)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={!cartDetailed.length || submitting || dayStatus !== 'OPEN'}
              onClick={handleCheckout}
              className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-full bg-[#0A84FF] px-6 text-base font-semibold text-white shadow-[0_8px_22px_rgba(10,132,255,0.3)] transition hover:bg-[#0071E3] active:scale-[0.97] disabled:opacity-50"
            >
              <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
              {submitting ? 'Saving Bill...' : `Complete Bill · ${formatINR(totals.total)}`}
            </button>
          </div>
        </GlassCard>
      </div>

      <ReceiptModal
        bill={receiptBill}
        canteen={workspace.canteen}
        onClose={() => setReceiptBill(null)}
      />
    </div>
  );
}
