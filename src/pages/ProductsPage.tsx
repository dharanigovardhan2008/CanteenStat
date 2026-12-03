import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Edit3, Package, Plus, Search, Trash2, X } from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import {
  AppleSwitch,
  EmptyState,
  formatINR,
  GlassCard,
  SegmentedControl,
  StatusPill,
} from '../components/GlassUI';
import type { Product, ProductType } from '../types/canteen';

export function ProductsPage() {
  const { workspace, createOrUpdateProduct, deleteProduct, pushToast } = useCanteen();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ProductType>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Main Course');
  const [price, setPrice] = useState('60');
  const [costPrice, setCostPrice] = useState('30');
  const [type, setType] = useState<ProductType>('DAILY');
  const [stockQty, setStockQty] = useState('40');
  const [lowStockLevel, setLowStockLevel] = useState('15');
  const [saving, setSaving] = useState(false);

  const products = workspace?.products || [];

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (typeFilter !== 'ALL' && p.type !== typeFilter) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (search.trim() && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [products, typeFilter, categoryFilter, search]);

  const openAddModal = () => {
    setEditing(null);
    setName('');
    setCategory('Main Course');
    setPrice('50');
    setCostPrice('25');
    setType('DAILY');
    setStockQty('40');
    setLowStockLevel(String(workspace?.canteen.defaultLowStockLevel ?? 15));
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditing(product);
    setName(product.name);
    setCategory(product.category);
    setPrice(String(product.price));
    setCostPrice(String(product.costPrice));
    setType(product.type);
    setStockQty(String(product.stockQty));
    setLowStockLevel(String(product.lowStockLevel));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast('Please enter a product name.', 'error');
      return;
    }
    setSaving(true);
    try {
      await createOrUpdateProduct({
        id: editing?.id,
        name: name.trim(),
        category: category.trim() || 'General',
        price: Number(price) || 0,
        costPrice: Number(costPrice) || 0,
        type,
        stockQty: type === 'STOCK' ? Number(stockQty) || 0 : 0,
        lowStockLevel: type === 'STOCK' ? Number(lowStockLevel) || 0 : 0,
        active: editing ? editing.active : true,
      });
      setModalOpen(false);
    } catch (err: any) {
      pushToast(err.message || 'Could not save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Products
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Manage Daily freshly cooked items and carry-forward Stock inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] transition hover:bg-[#0071E3] active:scale-[0.97]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Add Product
        </button>
      </div>

      {/* Filters */}
      <GlassCard className="p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#A1A1A6] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search products"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search biriyani, samosa, water..."
              className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 pl-11 pr-5 text-sm text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#A1A1A6] focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
            />
          </div>

          <SegmentedControl
            ariaLabel="Filter by product type"
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'ALL', label: 'All Types' },
              { value: 'DAILY', label: 'Daily Fresh' },
              { value: 'STOCK', label: 'Stock Items' },
            ]}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {categories.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[36px] rounded-full px-4 text-xs font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Product List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No matching products"
          description="Try clearing your search filter or add a new Daily or Stock item to your canteen catalog."
          actionLabel="Add Product"
          onAction={openAddModal}
        />
      ) : (
        <GlassCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                  <th className="py-4 pl-6 pr-3">Product</th>
                  <th className="py-4 px-3">Type</th>
                  <th className="py-4 px-3 text-right">Price</th>
                  <th className="py-4 px-3 text-right">Stock / Alert</th>
                  <th className="py-4 px-3 text-center">Active</th>
                  <th className="py-4 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07] text-sm">
                {filtered.map((product) => {
                  const isLow =
                    product.type === 'STOCK' && product.stockQty <= product.lowStockLevel;
                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition"
                    >
                      <td className="py-3.5 pl-6 pr-3">
                        <div className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {product.name}
                        </div>
                        <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                          {product.category} · Cost {formatINR(product.costPrice)}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusPill tone={product.type === 'DAILY' ? 'daily' : 'stock'}>
                          {product.type === 'DAILY' ? 'Daily' : 'Stock'}
                        </StatusPill>
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {formatINR(product.price)}
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums">
                        {product.type === 'DAILY' ? (
                          <span className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                            Entered each morning
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {product.stockQty} units
                            </span>
                            {isLow && <StatusPill tone="low">Low stock</StatusPill>}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex justify-center">
                          <AppleSwitch
                            checked={product.active}
                            label={`Toggle ${product.name} active`}
                            onChange={(next) =>
                              createOrUpdateProduct({
                                ...product,
                                active: next,
                              })
                            }
                          />
                        </div>
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.1]"
                          >
                            <Edit3 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(product.id)}
                            aria-label={`Delete ${product.name}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FF453A]/12 text-[#FF453A] hover:bg-[#FF453A]/20"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-md p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit Product' : 'Add Product'}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="glass-surface w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[28px] p-6 sm:p-7 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {editing ? `Edit ${editing.name}` : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close product dialog"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/[0.06] dark:bg-white/[0.09]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2">
                  Is this item prepared fresh every day?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('DAILY')}
                    className={`min-h-[48px] rounded-[20px] border px-4 py-2.5 text-left transition ${
                      type === 'DAILY'
                        ? 'border-[#0A84FF] bg-[#0A84FF]/12 text-[#005BB5] dark:text-[#64D2FF]'
                        : 'border-black/10 dark:border-white/10 text-[#6E6E73] dark:text-[#A1A1A6]'
                    }`}
                  >
                    <div className="text-sm font-semibold">Yes · Daily Item</div>
                    <div className="text-[11px] opacity-80">Waste tracked at Close Day</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('STOCK')}
                    className={`min-h-[48px] rounded-[20px] border px-4 py-2.5 text-left transition ${
                      type === 'STOCK'
                        ? 'border-[#30B0C7] bg-[#30B0C7]/14 text-[#0E6B7D] dark:text-[#64D2FF]'
                        : 'border-black/10 dark:border-white/10 text-[#6E6E73] dark:text-[#A1A1A6]'
                    }`}
                  >
                    <div className="text-sm font-semibold">No · Stock Item</div>
                    <div className="text-[11px] opacity-80">Carries forward until 0</div>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="prod-name"
                  className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                >
                  Product Name
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Paneer Roll"
                  className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="prod-category"
                    className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                  >
                    Category
                  </label>
                  <input
                    id="prod-category"
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-price"
                    className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                  >
                    Selling Price (₹)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-cost"
                    className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                  >
                    Cost Price (₹)
                  </label>
                  <input
                    id="prod-cost"
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                  />
                </div>
              </div>

              {type === 'STOCK' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="prod-stock"
                      className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                    >
                      Current Stock Qty
                    </label>
                    <input
                      id="prod-stock"
                      type="number"
                      min="0"
                      required
                      value={stockQty}
                      onChange={(e) => setStockQty(e.target.value)}
                      className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-low"
                      className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                    >
                      Low-Stock Alert Level
                    </label>
                    <input
                      id="prod-low"
                      type="number"
                      min="0"
                      required
                      value={lowStockLevel}
                      onChange={(e) => setLowStockLevel(e.target.value)}
                      className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-full bg-black/[0.06] dark:bg-white/[0.09] px-5 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] hover:bg-[#0071E3] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
