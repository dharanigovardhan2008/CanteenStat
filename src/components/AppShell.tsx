import React from 'react';
import {
  BarChart3,
  Clock,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  ReceiptText,
  Settings,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { StatusPill } from './GlassUI';
import type { DayStatus, StaffRole } from '../types/canteen';

export type NavTab =
  | 'dashboard'
  | 'pos'
  | 'start-day'
  | 'close-day'
  | 'products'
  | 'history'
  | 'analytics'
  | 'reports'
  | 'settings';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'pos', label: 'Billing (POS)', shortLabel: 'POS', icon: ReceiptText },
  { id: 'start-day', label: 'Start Day', shortLabel: 'Start', icon: Sunrise },
  { id: 'close-day', label: 'Close Day', shortLabel: 'Close', icon: Sunset },
  { id: 'products', label: 'Products', shortLabel: 'Items', icon: Package },
  { id: 'history', label: 'Sales History', shortLabel: 'Bills', icon: Clock },
  { id: 'analytics', label: 'Analytics (R)', shortLabel: 'Stats', icon: BarChart3 },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: FileSpreadsheet },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export function AppShell({
  activeTab,
  onNavigate,
  canteenName,
  userEmail,
  userRole,
  dayStatus,
  todayDate,
  isDark,
  onToggleTheme,
  onSignOut,
  isDemoMode,
  children,
}: {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  canteenName: string;
  userEmail: string;
  userRole: StaffRole;
  dayStatus: DayStatus;
  todayDate: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
  isDemoMode: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen flex flex-col lg:flex-row p-3 sm:p-5 gap-4 sm:gap-5 max-w-[1440px] mx-auto">
      {/* Floating Desktop Glass Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 glass-surface rounded-[28px] p-4 h-[calc(100vh-2.5rem)] sticky top-5 no-print">
        <div className="px-3 py-2.5">
          <div className="text-xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            CanteenStat
          </div>
          <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#A1A1A6] truncate">
            {canteenName}
          </p>
        </div>

        <nav aria-label="Primary navigation" className="mt-4 flex-1 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 min-h-[44px] px-4 rounded-full text-sm font-medium transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] ${
                  active
                    ? 'bg-[#0A84FF] text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)]'
                    : 'text-[#1D1D1F]/80 dark:text-[#F5F5F7]/80 hover:bg-black/[0.05] dark:hover:bg-white/[0.07]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-4 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
          <div className="px-3">
            <div className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
              {userEmail}
            </div>
            <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] capitalize">
              {userRole} {isDemoMode ? '· Demo Workspace' : '· Cloud Sync'}
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col gap-4 sm:gap-5 pb-24 lg:pb-6">
        {/* Floating Top Bar */}
        <header className="glass-surface rounded-[28px] px-3.5 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="lg:hidden text-sm sm:text-base font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
              CanteenStat
            </span>
            <span className="hidden sm:inline text-sm font-medium text-[#6E6E73] dark:text-[#A1A1A6] truncate">
              {canteenName} · <span className="tabular-nums">{todayDate}</span>
            </span>
            <StatusPill tone={dayStatus === 'OPEN' ? 'open' : 'closed'}>
              {dayStatus === 'OPEN' ? 'Open' : 'Closed'}
            </StatusPill>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-[#1D1D1F] dark:text-[#F5F5F7] transition hover:bg-black/[0.09] dark:hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF]"
            >
              {isDark ? (
                <Sun className="h-[17px] w-[17px]" strokeWidth={1.75} />
              ) : (
                <Moon className="h-[17px] w-[17px]" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="inline-flex min-h-[40px] sm:min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-[#0A84FF] px-3.5 sm:px-5 text-xs sm:text-sm font-medium text-white shadow-[0_6px_18px_rgba(10,132,255,0.28)] transition hover:bg-[#0071E3] active:scale-[0.97] whitespace-nowrap"
            >
              <ReceiptText className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>New Bill</span>
            </button>
          </div>
        </header>

        {/* Active Screen */}
        <main className="flex-1 min-w-0 max-w-[1280px] w-full mx-auto">{children}</main>
      </div>

      {/* Floating Mobile Glass Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40 glass-surface rounded-full px-2 py-1.5 flex items-center justify-around gap-1 overflow-x-auto no-print"
      >
        {NAV_ITEMS.slice(0, 6).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-label={item.label}
              className={`flex flex-col items-center justify-center min-w-[48px] min-h-[44px] px-2.5 rounded-full text-[11px] font-medium transition ${
                active
                  ? 'bg-[#0A84FF] text-white'
                  : 'text-[#6E6E73] dark:text-[#A1A1A6]'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              <span className="mt-0.5 whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          aria-label="More views and Analytics"
          className={`flex flex-col items-center justify-center min-w-[48px] min-h-[44px] px-2.5 rounded-full text-[11px] font-medium transition ${
            ['analytics', 'reports', 'settings'].includes(activeTab)
              ? 'bg-[#0A84FF] text-white'
              : 'text-[#6E6E73] dark:text-[#A1A1A6]'
          }`}
        >
          <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
          <span className="mt-0.5 whitespace-nowrap">Stats</span>
        </button>
      </nav>
    </div>
  );
}
