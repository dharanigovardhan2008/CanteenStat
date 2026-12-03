import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { CanteenProvider, useCanteen } from './context/CanteenContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell, type NavTab } from './components/AppShell';
import { SkeletonCard } from './components/GlassUI';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { StartDayPage } from './pages/StartDayPage';
import { PosPage } from './pages/PosPage';
import { CloseDayPage } from './pages/CloseDayPage';
import { SalesHistoryPage } from './pages/SalesHistoryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function ToastBanner() {
  const { toasts } = useCanteen();
  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none no-print">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            className={`glass-surface rounded-full px-5 py-2.5 text-sm font-medium shadow-lg pointer-events-auto ${
              t.tone === 'error'
                ? 'text-[#B42318] dark:text-[#FF6961] border-[#FF453A]/35'
                : t.tone === 'success'
                  ? 'text-[#1A7F37] dark:text-[#30D158] border-[#30D158]/35'
                  : 'text-[#1D1D1F] dark:text-[#F5F5F7]'
            }`}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function CanteenRouter() {
  const {
    loading,
    authMode,
    workspace,
    userEmail,
    userRole,
    dayStatus,
    todayDate,
    signOut,
  } = useCanteen();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('canteenstat_theme');
    if (saved === 'dark') {
      setIsDark(true);
      document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('canteenstat_theme', next ? 'dark' : 'light');
      return next;
    });
  };

  if (loading) {
    return (
      <div className="relative z-10 min-h-screen max-w-4xl mx-auto p-8 space-y-5">
        <SkeletonCard lines={2} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      </div>
    );
  }

  if (authMode === 'none' || !workspace) {
    return (
      <div className="relative z-10">
        <AuthPage />
      </div>
    );
  }

  return (
    <div className="relative z-10">
      <AppShell
        activeTab={activeTab}
        onNavigate={setActiveTab}
        canteenName={workspace.canteen.name}
        userEmail={userEmail}
        userRole={userRole}
        dayStatus={dayStatus}
        todayDate={todayDate}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onSignOut={signOut}
        isDemoMode={authMode === 'demo'}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
            {activeTab === 'pos' && <PosPage onNavigate={setActiveTab} />}
            {activeTab === 'start-day' && <StartDayPage onNavigate={setActiveTab} />}
            {activeTab === 'close-day' && <CloseDayPage />}
            {activeTab === 'products' && <ProductsPage />}
            {activeTab === 'history' && <SalesHistoryPage />}
            {activeTab === 'analytics' && <AnalyticsPage />}
            {activeTab === 'reports' && <ReportsPage />}
            {activeTab === 'settings' && <SettingsPage />}
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <div className="canteen-mesh-bg" aria-hidden="true" />
        <CanteenProvider>
          <ToastBanner />
          <CanteenRouter />
        </CanteenProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
