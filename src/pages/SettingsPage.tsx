import React, { useState } from 'react';
import { RotateCcw, Save, Trash2, UserPlus } from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import { AppleSwitch, GlassCard, StatusPill } from '../components/GlassUI';
import type { StaffRole } from '../types/canteen';

export function SettingsPage() {
  const {
    workspace,
    authMode,
    updateSettings,
    addStaffMember,
    toggleStaffActive,
    removeStaffMember,
    resetDemoWorkspace,
    pushToast,
  } = useCanteen();

  const [name, setName] = useState(workspace?.canteen.name || '');
  const [campus, setCampus] = useState(workspace?.canteen.campus || '');
  const [taxRate, setTaxRate] = useState(String(workspace?.canteen.taxRate ?? 5));
  const [lowStock, setLowStock] = useState(
    String(workspace?.canteen.defaultLowStockLevel ?? 15)
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('cashier');
  const [addingStaff, setAddingStaff] = useState(false);

  React.useEffect(() => {
    if (workspace?.canteen) {
      setName(workspace.canteen.name);
      setCampus(workspace.canteen.campus || '');
      setTaxRate(String(workspace.canteen.taxRate));
      setLowStock(String(workspace.canteen.defaultLowStockLevel));
    }
  }, [workspace?.canteen]);

  if (!workspace) return null;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateSettings({
        name: name.trim() || workspace.canteen.name,
        campus: campus.trim(),
        taxRate: Math.max(0, Number(taxRate) || 0),
        defaultLowStockLevel: Math.max(0, Number(lowStock) || 0),
      });
    } catch (err: any) {
      pushToast(err.message || 'Could not update settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim()) return;
    setAddingStaff(true);
    try {
      await addStaffMember({
        name: staffName.trim(),
        email: staffEmail.trim(),
        role: staffRole,
      });
      setStaffName('');
      setStaffEmail('');
      setStaffRole('cashier');
    } catch (err: any) {
      pushToast(err.message || 'Could not add staff member.', 'error');
    } finally {
      setAddingStaff(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
            Configure canteen profile, tax rate, low-stock threshold, and staff role access.
          </p>
        </div>

        {authMode === 'demo' && (
          <button
            type="button"
            onClick={resetDemoWorkspace}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] px-5 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.1]"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
            Reset 45-Day Demo Data
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Canteen Preferences */}
        <GlassCard className="lg:col-span-5">
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Canteen Details & Tax
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mb-5">
            Applied automatically across POS bills and new stock products
          </p>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div>
              <label
                htmlFor="set-name"
                className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
              >
                Canteen Name
              </label>
              <input
                id="set-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
              />
            </div>

            <div>
              <label
                htmlFor="set-campus"
                className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
              >
                Campus / Block
              </label>
              <input
                id="set-campus"
                type="text"
                value={campus}
                onChange={(e) => setCampus(e.target.value)}
                className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="set-tax"
                  className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                >
                  Tax Rate (%)
                </label>
                <input
                  id="set-tax"
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                />
              </div>

              <div>
                <label
                  htmlFor="set-low"
                  className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                >
                  Default Low Stock
                </label>
                <input
                  id="set-low"
                  type="number"
                  min="0"
                  value={lowStock}
                  onChange={(e) => setLowStock(e.target.value)}
                  className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] hover:bg-[#0071E3] disabled:opacity-60"
            >
              <Save className="h-4 w-4" strokeWidth={1.75} />
              {savingSettings ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>
        </GlassCard>

        {/* Staff Accounts & Roles */}
        <GlassCard className="lg:col-span-7">
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Staff Accounts & Roles
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mb-5">
            Role-based access across Owner, Manager, and POS Cashier accounts
          </p>

          <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 mb-5">
            <input
              type="text"
              required
              aria-label="Staff name"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Staff name"
              className="sm:col-span-4 min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
            />
            <input
              type="email"
              required
              aria-label="Staff email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="email@college.edu"
              className="sm:col-span-4 min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
            />
            <select
              aria-label="Staff role"
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as StaffRole)}
              className="sm:col-span-2 min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
            >
              <option value="cashier">Cashier</option>
              <option value="manager">Manager</option>
              <option value="owner">Owner</option>
            </select>
            <button
              type="submit"
              disabled={addingStaff}
              aria-label="Add staff member"
              className="sm:col-span-2 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0A84FF] px-4 text-sm font-medium text-white hover:bg-[#0071E3]"
            >
              <UserPlus className="h-4 w-4" />
              Add
            </button>
          </form>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {workspace.members.map((member) => (
              <div key={member.id} className="py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {member.name}
                  </div>
                  <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                    {member.email}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <StatusPill
                    tone={
                      member.role === 'owner'
                        ? 'daily'
                        : member.role === 'manager'
                          ? 'stock'
                          : 'open'
                    }
                  >
                    {member.role}
                  </StatusPill>
                  <AppleSwitch
                    checked={member.active}
                    label={`Toggle ${member.name} active`}
                    onChange={(next) => toggleStaffActive(member.id, next)}
                  />
                  {member.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => removeStaffMember(member.id)}
                      aria-label={`Remove ${member.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#FF453A] hover:bg-[#FF453A]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
