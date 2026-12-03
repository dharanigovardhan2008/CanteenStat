import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Sunrise } from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import { formatINR, GlassCard, StatusPill } from '../components/GlassUI';
import type { NavTab } from '../components/AppShell';

export function StartDayPage({ onNavigate }: { onNavigate: (tab: NavTab) => void }) {
  const { workspace, analytics, todayDate, dayStatus, saveStartDayMenu, pushToast } = useCanteen();
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const dailyProducts = useMemo(
    () => (workspace?.products || []).filter((p) => p.type === 'DAILY' && p.active),
    [workspace]
  );

  const stockProducts = useMemo(
    () => (workspace?.products || []).filter((p) => p.type === 'STOCK' && p.active),
    [workspace]
  );

  const forecastMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of analytics?.dailyForecasts || []) {
      m.set(f.productId, f.recommendedProduction);
    }
    return m;
  }, [analytics]);

  useEffect(() => {
    if (!workspace) return;
    const todayMenus = workspace.dailyMenus.filter((m) => m.date === todayDate);
    const next: Record<string, string> = {};
    for (const p of dailyProducts) {
      const existing = todayMenus.find((m) => m.productId === p.id);
      if (existing) {
        next[p.id] = String(existing.producedQty);
      } else {
        next[p.id] = String(forecastMap.get(p.id) || 40);
      }
    }
    setQuantities(next);
  }, [workspace, dailyProducts, todayDate, forecastMap]);

  const applyAllSuggestions = () => {
    const next: Record<string, string> = {};
    for (const p of dailyProducts) {
      next[p.id] = String(forecastMap.get(p.id) || 40);
    }
    setQuantities(next);
    pushToast('Applied R recommended production quantities.', 'info');
  };

  const handleStartDay = async () => {
    setSaving(true);
    try {
      const items = dailyProducts.map((p) => ({
        productId: p.id,
        producedQty: Math.max(0, Math.round(Number(quantities[p.id] || 0))),
        suggestedQty: forecastMap.get(p.id),
      }));
      await saveStartDayMenu(items);
      onNavigate('pos');
    } catch (err: any) {
      pushToast(err.message || 'Could not start day.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Start Day · Today’s Menu
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Enter morning kitchen production for Daily items. Stock items carry forward automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={applyAllSuggestions}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] px-5 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.1]"
          >
            <Sparkles className="h-4 w-4 text-[#0A84FF]" strokeWidth={1.75} />
            Use Predicted Quantities
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleStartDay}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] transition hover:bg-[#0071E3] active:scale-[0.97] disabled:opacity-60"
          >
            <Sunrise className="h-4 w-4" strokeWidth={1.75} />
            {saving
              ? 'Opening...'
              : dayStatus === 'OPEN'
                ? 'Update Menu & Open POS'
                : 'Start Day & Open POS'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Production Inputs */}
        <GlassCard className="lg:col-span-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Daily Fresh Items
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                Unsold units at Close Day are logged automatically as waste
              </p>
            </div>
            <StatusPill tone="daily">Daily</StatusPill>
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {dailyProducts.map((product) => {
              const suggested = forecastMap.get(product.id) || 40;
              const existingMenu = workspace?.dailyMenus.find(
                (m) => m.date === todayDate && m.productId === product.id
              );
              const soldSoFar = existingMenu?.soldQty || 0;
              return (
                <div
                  key={product.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {product.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                      {product.category} · {formatINR(product.price)}
                      {soldSoFar > 0 && ` · ${soldSoFar} already sold today`}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantities((prev) => ({
                          ...prev,
                          [product.id]: String(suggested),
                        }))
                      }
                      className="rounded-full bg-[#0A84FF]/12 px-3 py-1.5 text-xs font-semibold text-[#005BB5] dark:text-[#64D2FF] hover:bg-[#0A84FF]/20 whitespace-nowrap"
                    >
                      Suggested: {suggested}
                    </button>
                    <label className="sr-only" htmlFor={`qty-${product.id}`}>
                      Production quantity for {product.name}
                    </label>
                    <input
                      id={`qty-${product.id}`}
                      type="number"
                      min={soldSoFar}
                      value={quantities[product.id] ?? ''}
                      onChange={(e) =>
                        setQuantities((prev) => ({
                          ...prev,
                          [product.id]: e.target.value,
                        }))
                      }
                      className="w-24 min-h-[44px] rounded-full bg-white/80 dark:bg-[#1C1C1E]/85 border border-black/10 dark:border-white/15 px-4 text-center text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* Carry-Forward Stock Items */}
        <GlassCard className="lg:col-span-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Carried-Forward Stock
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                Persistent inventory until zero
              </p>
            </div>
            <StatusPill tone="stock">Stock</StatusPill>
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {stockProducts.map((p) => {
              const isLow = p.stockQty <= p.lowStockLevel;
              return (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                      {p.name}
                    </div>
                    <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                      {formatINR(p.price)} · Alert ≤ {p.lowStockLevel}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {p.stockQty}
                    </div>
                    {isLow && <StatusPill tone="low">Low</StatusPill>}
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
