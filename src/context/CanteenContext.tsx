import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  loadOrCreateCloudWorkspace,
  removeCloudMember,
  removeCloudProduct,
  saveCloudBillTransaction,
  saveCloudCloseDay,
  saveCloudDailyMenuAndOpening,
  saveCloudMember,
  saveCloudProduct,
  saveCloudReopenDay,
  updateCloudCanteenSettings,
} from '../lib/firestore-repo';
import {
  closeDayAndRecordWaste,
  reopenClosedDay,
  validateAndApplyBill,
} from '../lib/canteen-math';
import { computeAnalyticsReport } from '../lib/analytics-engine';
import {
  addLocalDemoMember,
  closeDayLocalDemo,
  deleteLocalDemoProduct,
  isJsonResponse,
  loadLocalDemoWorkspace,
  removeLocalDemoMember,
  reopenDayLocalDemo,
  resetLocalDemoWorkspace,
  startDayLocalDemo,
  submitLocalDemoBill,
  toggleLocalDemoMember,
  updateLocalDemoSettings,
  upsertLocalDemoProduct,
} from '../lib/demo-store';
import { getTodayDateString } from '../lib/seed-data';
import type {
  AnalyticsReport,
  Bill,
  Canteen,
  CanteenMember,
  CanteenWorkspaceState,
  DayStatus,
  PaymentMode,
  Product,
  StaffRole,
} from '../types/canteen';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface CanteenContextValue {
  loading: boolean;
  authMode: 'none' | 'cloud' | 'demo';
  firebaseUser: User | null;
  userEmail: string;
  userName: string;
  userRole: StaffRole;
  workspace: CanteenWorkspaceState | null;
  analytics: AnalyticsReport | null;
  analyticsLoading: boolean;
  todayDate: string;
  dayStatus: DayStatus;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (canteenName: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  launchDemoWorkspace: () => Promise<void>;
  resetDemoWorkspace: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshAnalytics: (wsOverride?: CanteenWorkspaceState) => Promise<void>;
  createOrUpdateProduct: (
    data: Partial<Product> & { id?: string; name: string; category: string; price: number; type: 'DAILY' | 'STOCK' }
  ) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  saveStartDayMenu: (
    items: Array<{ productId: string; producedQty: number; suggestedQty?: number }>
  ) => Promise<void>;
  submitBill: (params: {
    cart: Array<{ productId: string; qty: number }>;
    discount: number;
    paymentMode: PaymentMode;
  }) => Promise<Bill>;
  confirmCloseDay: () => Promise<void>;
  confirmReopenDay: () => Promise<void>;
  updateSettings: (updates: Partial<Canteen>) => Promise<void>;
  addStaffMember: (member: { name: string; email: string; role: StaffRole }) => Promise<void>;
  toggleStaffActive: (memberId: string, active: boolean) => Promise<void>;
  removeStaffMember: (memberId: string) => Promise<void>;
}

const CanteenContext = createContext<CanteenContextValue | null>(null);

export function CanteenProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'none' | 'cloud' | 'demo'>('none');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<CanteenWorkspaceState | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsReport | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [userRole, setUserRole] = useState<StaffRole>('owner');
  const todayDate = useMemo(() => getTodayDateString(), []);
  const workspaceRef = React.useRef<CanteenWorkspaceState | null>(null);
  workspaceRef.current = workspace;
  const demoBackendRef = React.useRef<'server' | 'local'>('server');

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshAnalytics = useCallback(
    async (wsOverride?: CanteenWorkspaceState) => {
      const target = wsOverride || workspaceRef.current;
      if (!target) return;
      setAnalyticsLoading(true);
      try {
        const res = await fetch('/api/analytics/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workspace: target, todayDate }),
        });
        if (isJsonResponse(res)) {
          const data = (await res.json()) as AnalyticsReport;
          if (data && Array.isArray(data.dailySeries)) {
            setAnalytics(data);
            return;
          }
        }
      } catch {
        // Fall through to local statistical engine when /api/analytics/run is unavailable
      } finally {
        setAnalyticsLoading(false);
      }

      setAnalytics(
        computeAnalyticsReport({
          products: target.products,
          dailyMenus: target.dailyMenus,
          bills: target.bills,
          wasteRecords: target.wasteRecords,
          todayDate,
          analyticsSource: 'fallback',
        })
      );
    },
    [todayDate]
  );

  const launchDemoWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      let ws: CanteenWorkspaceState | null = null;
      try {
        const res = await fetch('/api/demo/workspace');
        if (isJsonResponse(res)) {
          const parsed = (await res.json()) as CanteenWorkspaceState;
          if (parsed && parsed.canteen && Array.isArray(parsed.products)) {
            ws = parsed;
            demoBackendRef.current = 'server';
          }
        }
      } catch {
        // Server API unavailable (e.g. static Vercel hosting); use local browser demo store
      }

      if (!ws) {
        demoBackendRef.current = 'local';
        ws = loadLocalDemoWorkspace(todayDate);
      }

      setWorkspace(ws);
      setAuthMode('demo');
      setUserRole('owner');
      localStorage.setItem('canteenstat_demo_active', '1');
      await refreshAnalytics(ws);
    } catch (err: any) {
      pushToast(err.message || 'Failed to launch demo workspace', 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast, refreshAnalytics, todayDate]);

  const resetDemoWorkspace = useCallback(async () => {
    let ws: CanteenWorkspaceState | null = null;
    if (demoBackendRef.current === 'server') {
      try {
        const res = await fetch('/api/demo/reset', { method: 'POST' });
        if (isJsonResponse(res)) {
          ws = (await res.json()) as CanteenWorkspaceState;
        }
      } catch {
        // Fall back to local reset
      }
    }
    if (!ws) {
      demoBackendRef.current = 'local';
      ws = resetLocalDemoWorkspace(todayDate);
    }
    setWorkspace(ws);
    await refreshAnalytics(ws);
    pushToast('Demo canteen reset to 45-day seeded baseline.', 'success');
  }, [pushToast, refreshAnalytics, todayDate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const storedDemo = localStorage.getItem('canteenstat_demo_active') === '1';
    let mounted = true;

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!mounted) return;
      if (user) {
        setFirebaseUser(user);
        try {
          const pendingName = localStorage.getItem('canteenstat_pending_name') || undefined;
          localStorage.removeItem('canteenstat_pending_name');
          const { profile, workspace: ws } = await loadOrCreateCloudWorkspace(user, pendingName);
          if (!mounted) return;
          setWorkspace(ws);
          setUserRole(profile.role);
          setAuthMode('cloud');
          await refreshAnalytics(ws);
        } catch (err: any) {
          pushToast(err.message || 'Could not sync cloud workspace.', 'error');
        } finally {
          if (mounted) setLoading(false);
        }
      } else {
        setFirebaseUser(null);
        if (autostart || storedDemo) {
          await launchDemoWorkspace();
        } else {
          setAuthMode('none');
          setWorkspace(null);
          setLoading(false);
        }
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
    // Run auth listener once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
      localStorage.removeItem('canteenstat_demo_active');
      pushToast('Signed in with Google.', 'success');
    } catch (err: any) {
      pushToast(err.message || 'Google sign-in failed.', 'error');
      throw err;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      localStorage.removeItem('canteenstat_demo_active');
      pushToast('Signed in successfully.', 'success');
    } catch (err: any) {
      if (err?.code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password login is not enabled in Firebase Console yet. Use Google Sign-In or Launch Demo Canteen below, or enable Email/Password under Firebase Auth → Sign-in method.'
        );
      }
      throw new Error(err?.message || 'Invalid email or password.');
    }
  };

  const signUpWithEmail = async (canteenName: string, email: string, password: string) => {
    if (!canteenName.trim()) {
      throw new Error('Please enter your canteen name.');
    }
    try {
      localStorage.setItem('canteenstat_pending_name', canteenName.trim());
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: canteenName.trim() });
      localStorage.removeItem('canteenstat_demo_active');
      pushToast(`Created ${canteenName.trim()} workspace.`, 'success');
    } catch (err: any) {
      localStorage.removeItem('canteenstat_pending_name');
      if (err?.code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password signup requires enabling the Email/Password provider in Firebase Console (Authentication → Sign-in method). You can use "Continue with Google" or "Launch Demo Canteen" right away.'
        );
      }
      throw new Error(err?.message || 'Could not create account.');
    }
  };

  const sendPasswordReset = async (email: string) => {
    if (!email.trim()) throw new Error('Enter your email address first.');
    await sendPasswordResetEmail(auth, email.trim());
    pushToast('Password reset email sent.', 'success');
  };

  const signOut = async () => {
    localStorage.removeItem('canteenstat_demo_active');
    if (firebaseUser) {
      await firebaseSignOut(auth);
    }
    setAuthMode('none');
    setWorkspace(null);
    setAnalytics(null);
  };

  const dayStatus: DayStatus = useMemo(() => {
    if (!workspace) return 'OPEN';
    const closing = workspace.dayClosings.find((c) => c.date === todayDate);
    return closing?.status || 'OPEN';
  }, [workspace, todayDate]);

  const createOrUpdateProduct: CanteenContextValue['createOrUpdateProduct'] = async (data) => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const url = data.id ? `/api/demo/products/${data.id}` : '/api/demo/products';
          const method = data.id ? 'PUT' : 'POST';
          const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          });
          const hasJson = (res.headers.get('content-type') || '').toLowerCase().includes('application/json');
          if (hasJson) {
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Failed to save product');
            setWorkspace(json.workspace);
            pushToast(data.id ? `Updated ${data.name}.` : `Added ${data.name}.`, 'success');
            await refreshAnalytics(json.workspace);
            return;
          }
        } catch (err: any) {
          if (err && !(err instanceof TypeError) && !String(err.message || '').includes('JSON')) {
            throw err;
          }
        }
        demoBackendRef.current = 'local';
      }

      const localRes = upsertLocalDemoProduct(workspace, data);
      setWorkspace(localRes.workspace);
      pushToast(data.id ? `Updated ${data.name}.` : `Added ${data.name}.`, 'success');
      await refreshAnalytics(localRes.workspace);
      return;
    }

    const now = new Date().toISOString();
    const existing = data.id ? workspace.products.find((p) => p.id === data.id) : undefined;
    const product: Product = {
      id: data.id || `prod_${Date.now()}`,
      canteenId: workspace.canteen.id,
      ownerId: workspace.canteen.ownerId,
      name: data.name.trim(),
      category: data.category.trim(),
      price: Math.max(0, Number(data.price)),
      costPrice: Math.max(0, Number(data.costPrice ?? existing?.costPrice ?? Math.round(data.price * 0.55))),
      type: data.type,
      stockQty: data.type === 'STOCK' ? Math.max(0, Number(data.stockQty ?? existing?.stockQty ?? 0)) : 0,
      lowStockLevel:
        data.type === 'STOCK'
          ? Math.max(0, Number(data.lowStockLevel ?? existing?.lowStockLevel ?? workspace.canteen.defaultLowStockLevel))
          : 0,
      active: data.active !== undefined ? data.active : existing?.active ?? true,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    await saveCloudProduct(workspace.canteen.id, product);
    const nextWs: CanteenWorkspaceState = {
      ...workspace,
      products: existing
        ? workspace.products.map((p) => (p.id === product.id ? product : p))
        : [product, ...workspace.products],
    };
    setWorkspace(nextWs);
    pushToast(existing ? `Updated ${product.name}.` : `Added ${product.name}.`, 'success');
    await refreshAnalytics(nextWs);
  };

  const deleteProduct = async (productId: string) => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch(`/api/demo/products/${productId}`, { method: 'DELETE' });
          if (isJsonResponse(res)) {
            const json = await res.json();
            setWorkspace(json.workspace);
            pushToast('Product removed.', 'info');
            await refreshAnalytics(json.workspace);
            return;
          }
        } catch {
          // Fall back to local demo store
        }
        demoBackendRef.current = 'local';
      }
      const nextWs = deleteLocalDemoProduct(workspace, productId);
      setWorkspace(nextWs);
      pushToast('Product removed.', 'info');
      await refreshAnalytics(nextWs);
      return;
    }
    await removeCloudProduct(workspace.canteen.id, productId);
    const nextWs: CanteenWorkspaceState = {
      ...workspace,
      products: workspace.products.filter((p) => p.id !== productId),
    };
    setWorkspace(nextWs);
    pushToast('Product removed.', 'info');
    await refreshAnalytics(nextWs);
  };

  const saveStartDayMenu: CanteenContextValue['saveStartDayMenu'] = async (items) => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch('/api/demo/start-day', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date: todayDate, items }),
          });
          const hasJson = (res.headers.get('content-type') || '').toLowerCase().includes('application/json');
          if (hasJson) {
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Failed to start day');
            setWorkspace(json.workspace);
            pushToast('Today’s menu opened for billing.', 'success');
            return;
          }
        } catch (err: any) {
          if (err && !(err instanceof TypeError) && !String(err.message || '').includes('JSON')) {
            throw err;
          }
        }
        demoBackendRef.current = 'local';
      }
      const nextWs = startDayLocalDemo(workspace, todayDate, items);
      setWorkspace(nextWs);
      pushToast('Today’s menu opened for billing.', 'success');
      return;
    }

    const nowIso = new Date().toISOString();
    const existingForDate = new Map(
      workspace.dailyMenus.filter((m) => m.date === todayDate).map((m) => [m.productId, m])
    );
    const nextMenus = items.map((item) => {
      const prod = workspace.products.find((p) => p.id === item.productId);
      const prev = existingForDate.get(item.productId);
      const soldQty = prev?.soldQty || 0;
      const producedQty = Math.max(soldQty, Math.round(item.producedQty));
      const remainingQty = Math.max(0, producedQty - soldQty);
      return {
        id: `dm_${todayDate}_${item.productId}`,
        canteenId: workspace.canteen.id,
        ownerId: workspace.canteen.ownerId,
        date: todayDate,
        productId: item.productId,
        productName: prod?.name || prev?.productName || 'Item',
        producedQty,
        soldQty,
        remainingQty,
        suggestedQty: item.suggestedQty ?? prev?.suggestedQty,
        soldOutAt: remainingQty === 0 && producedQty > 0 ? prev?.soldOutAt || nowIso : undefined,
      };
    });

    const todayBills = workspace.bills.filter((b) => b.date === todayDate);
    const prevClosing = workspace.dayClosings.find((c) => c.date === todayDate);
    const dayClosing = {
      date: todayDate,
      canteenId: workspace.canteen.id,
      ownerId: workspace.canteen.ownerId,
      status: 'OPEN' as const,
      totalBills: todayBills.length,
      totalRevenue: todayBills.reduce((s, b) => s + b.total, 0),
      totalItemsSold: todayBills.reduce((s, b) => s + b.itemCount, 0),
      totalWasteQty: 0,
      totalWasteCost: 0,
      openedAt: prevClosing?.openedAt || nowIso,
    };

    await saveCloudDailyMenuAndOpening(workspace.canteen.id, nextMenus, dayClosing);
    setWorkspace({
      ...workspace,
      dailyMenus: [...workspace.dailyMenus.filter((m) => m.date !== todayDate), ...nextMenus],
      dayClosings: [...workspace.dayClosings.filter((c) => c.date !== todayDate), dayClosing],
    });
    pushToast('Today’s menu opened for billing.', 'success');
  };

  const submitBill: CanteenContextValue['submitBill'] = async ({
    cart,
    discount,
    paymentMode,
  }) => {
    if (!workspace) throw new Error('Workspace not loaded');
    const cashierName =
      firebaseUser?.displayName || workspace.members[0]?.name || 'Counter Cashier';
    const cashierUid = firebaseUser?.uid || workspace.canteen.ownerId;

    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch('/api/demo/bills', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              date: todayDate,
              paymentMode,
              discount,
              cart,
              cashierName,
              cashierUid,
            }),
          });
          const hasJson = (res.headers.get('content-type') || '').toLowerCase().includes('application/json');
          if (hasJson) {
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Failed to save bill');
            setWorkspace(json.workspace);
            if (json.newlySoldOutProductIds?.length) {
              pushToast('Item sold out and marked unavailable.', 'info');
            } else {
              pushToast(`Bill ${json.bill.billNumber} saved.`, 'success');
            }
            return json.bill as Bill;
          }
        } catch (err: any) {
          if (err && !(err instanceof TypeError) && !String(err.message || '').includes('JSON')) {
            throw err;
          }
        }
        demoBackendRef.current = 'local';
      }

      const localRes = submitLocalDemoBill(workspace, {
        date: todayDate,
        paymentMode,
        discount,
        cart,
        cashierName,
        cashierUid,
      });
      setWorkspace(localRes.workspace);
      if (localRes.newlySoldOutProductIds.length) {
        pushToast('Item sold out and marked unavailable.', 'info');
      } else {
        pushToast(`Bill ${localRes.bill.billNumber} saved.`, 'success');
      }
      return localRes.bill;
    }

    const nowIso = new Date().toISOString();
    const billId = `bill_${Date.now()}`;
    const billNumber = `CS-${1001 + workspace.bills.length}`;
    const result = validateAndApplyBill({
      canteenId: workspace.canteen.id,
      ownerId: workspace.canteen.ownerId,
      date: todayDate,
      nowIso,
      billId,
      billNumber,
      paymentMode,
      discount,
      taxRate: workspace.canteen.taxRate,
      cashierUid,
      cashierName,
      cart,
      products: workspace.products,
      dailyMenus: workspace.dailyMenus,
      dayStatus,
    });

    const nextBills = [result.bill, ...workspace.bills];
    const todayBills = nextBills.filter((b) => b.date === todayDate);
    const prevClosing = workspace.dayClosings.find((c) => c.date === todayDate);
    const dayClosing = {
      date: todayDate,
      canteenId: workspace.canteen.id,
      ownerId: workspace.canteen.ownerId,
      status: 'OPEN' as const,
      totalBills: todayBills.length,
      totalRevenue: Math.round(todayBills.reduce((s, b) => s + b.total, 0) * 100) / 100,
      totalItemsSold: todayBills.reduce((s, b) => s + b.itemCount, 0),
      totalWasteQty: 0,
      totalWasteCost: 0,
      openedAt: prevClosing?.openedAt || nowIso,
    };

    const touchedProductIds = new Set(cart.map((c) => c.productId));
    await saveCloudBillTransaction(
      workspace.canteen.id,
      result.bill,
      result.updatedProducts.filter((p) => touchedProductIds.has(p.id) && p.type === 'STOCK'),
      result.updatedDailyMenus.filter(
        (m) => m.date === todayDate && touchedProductIds.has(m.productId)
      ),
      result.newStockMovements,
      dayClosing
    );

    setWorkspace({
      ...workspace,
      products: result.updatedProducts,
      dailyMenus: result.updatedDailyMenus,
      bills: nextBills,
      stockMovements: [...result.newStockMovements, ...workspace.stockMovements],
      dayClosings: [...workspace.dayClosings.filter((c) => c.date !== todayDate), dayClosing],
    });
    pushToast(`Bill ${result.bill.billNumber} saved.`, 'success');
    return result.bill;
  };

  const confirmCloseDay = async () => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch('/api/demo/close-day', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date: todayDate }),
          });
          if (isJsonResponse(res)) {
            const json = await res.json();
            setWorkspace(json.workspace);
            await refreshAnalytics(json.workspace);
            pushToast('Day closed, waste recorded, and analytics updated.', 'success');
            return;
          }
        } catch {
          // Fall back to local demo store
        }
        demoBackendRef.current = 'local';
      }
      const localRes = closeDayLocalDemo(workspace, todayDate);
      setWorkspace(localRes.workspace);
      await refreshAnalytics(localRes.workspace);
      pushToast('Day closed, waste recorded, and analytics updated.', 'success');
      return;
    }

    const closed = closeDayAndRecordWaste({
      canteenId: workspace.canteen.id,
      ownerId: workspace.canteen.ownerId,
      date: todayDate,
      nowIso: new Date().toISOString(),
      products: workspace.products,
      dailyMenus: workspace.dailyMenus,
      bills: workspace.bills,
      existingWasteRecords: workspace.wasteRecords,
      existingClosings: workspace.dayClosings,
    });
    const wasteForDate = closed.wasteRecords.filter((w) => w.date === todayDate);
    await saveCloudCloseDay(workspace.canteen.id, closed.dayClosing, wasteForDate);
    const nextWs: CanteenWorkspaceState = {
      ...workspace,
      wasteRecords: closed.wasteRecords,
      dayClosings: closed.dayClosings,
    };
    setWorkspace(nextWs);
    await refreshAnalytics(nextWs);
    pushToast('Day closed, waste recorded, and analytics updated.', 'success');
  };

  const confirmReopenDay = async () => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch('/api/demo/reopen-day', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date: todayDate }),
          });
          if (isJsonResponse(res)) {
            const json = await res.json();
            setWorkspace(json.workspace);
            await refreshAnalytics(json.workspace);
            pushToast('Day reopened for corrections.', 'info');
            return;
          }
        } catch {
          // Fall back to local demo store
        }
        demoBackendRef.current = 'local';
      }
      const localRes = reopenDayLocalDemo(workspace, todayDate);
      setWorkspace(localRes.workspace);
      await refreshAnalytics(localRes.workspace);
      pushToast('Day reopened for corrections.', 'info');
      return;
    }

    const wasteIds = workspace.wasteRecords
      .filter((w) => w.date === todayDate)
      .map((w) => w.id);
    const reopened = reopenClosedDay({
      date: todayDate,
      nowIso: new Date().toISOString(),
      existingWasteRecords: workspace.wasteRecords,
      existingClosings: workspace.dayClosings,
      canteenId: workspace.canteen.id,
      ownerId: workspace.canteen.ownerId,
    });
    await saveCloudReopenDay(workspace.canteen.id, reopened.dayClosing, wasteIds);
    const nextWs: CanteenWorkspaceState = {
      ...workspace,
      wasteRecords: reopened.wasteRecords,
      dayClosings: reopened.dayClosings,
    };
    setWorkspace(nextWs);
    await refreshAnalytics(nextWs);
    pushToast('Day reopened for corrections.', 'info');
  };

  const updateSettings: CanteenContextValue['updateSettings'] = async (updates) => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch('/api/demo/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates),
          });
          if (isJsonResponse(res)) {
            const json = await res.json();
            setWorkspace(json.workspace);
            pushToast('Settings saved.', 'success');
            return;
          }
        } catch {
          // Fall back to local demo store
        }
        demoBackendRef.current = 'local';
      }
      const nextWs = updateLocalDemoSettings(workspace, updates);
      setWorkspace(nextWs);
      pushToast('Settings saved.', 'success');
      return;
    }

    const updatedCanteen: Canteen = {
      ...workspace.canteen,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    await updateCloudCanteenSettings(updatedCanteen);
    setWorkspace({ ...workspace, canteen: updatedCanteen });
    pushToast('Settings saved.', 'success');
  };

  const addStaffMember: CanteenContextValue['addStaffMember'] = async (member) => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch('/api/demo/members', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(member),
          });
          const hasJson = (res.headers.get('content-type') || '').toLowerCase().includes('application/json');
          if (hasJson) {
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Failed to add staff');
            setWorkspace(json.workspace);
            pushToast(`Added ${member.name} (${member.role}).`, 'success');
            return;
          }
        } catch (err: any) {
          if (err && !(err instanceof TypeError) && !String(err.message || '').includes('JSON')) {
            throw err;
          }
        }
        demoBackendRef.current = 'local';
      }
      const nextWs = addLocalDemoMember(workspace, member);
      setWorkspace(nextWs);
      pushToast(`Added ${member.name} (${member.role}).`, 'success');
      return;
    }

    const newMember: CanteenMember = {
      id: `mem_${Date.now()}`,
      canteenId: workspace.canteen.id,
      ownerId: workspace.canteen.ownerId,
      uid: `staff_${Date.now()}`,
      name: member.name.trim(),
      email: member.email.trim(),
      role: member.role,
      active: true,
      createdAt: new Date().toISOString(),
    };
    await saveCloudMember(workspace.canteen.id, newMember);
    setWorkspace({ ...workspace, members: [...workspace.members, newMember] });
    pushToast(`Added ${newMember.name} (${newMember.role}).`, 'success');
  };

  const toggleStaffActive = async (memberId: string, active: boolean) => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch(`/api/demo/members/${memberId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ active }),
          });
          if (isJsonResponse(res)) {
            const json = await res.json();
            setWorkspace(json.workspace);
            return;
          }
        } catch {
          // Fall back to local demo store
        }
        demoBackendRef.current = 'local';
      }
      setWorkspace(toggleLocalDemoMember(workspace, memberId, active));
      return;
    }
    const target = workspace.members.find((m) => m.id === memberId);
    if (!target) return;
    const updated = { ...target, active };
    await saveCloudMember(workspace.canteen.id, updated);
    setWorkspace({
      ...workspace,
      members: workspace.members.map((m) => (m.id === memberId ? updated : m)),
    });
  };

  const removeStaffMember = async (memberId: string) => {
    if (!workspace) return;
    if (authMode === 'demo') {
      if (demoBackendRef.current === 'server') {
        try {
          const res = await fetch(`/api/demo/members/${memberId}`, { method: 'DELETE' });
          if (isJsonResponse(res)) {
            const json = await res.json();
            setWorkspace(json.workspace);
            pushToast('Staff member removed.', 'info');
            return;
          }
        } catch {
          // Fall back to local demo store
        }
        demoBackendRef.current = 'local';
      }
      setWorkspace(removeLocalDemoMember(workspace, memberId));
      pushToast('Staff member removed.', 'info');
      return;
    }
    await removeCloudMember(workspace.canteen.id, memberId);
    setWorkspace({
      ...workspace,
      members: workspace.members.filter((m) => m.id !== memberId),
    });
    pushToast('Staff member removed.', 'info');
  };

  return (
    <CanteenContext.Provider
      value={{
        loading,
        authMode,
        firebaseUser,
        userEmail:
          firebaseUser?.email || workspace?.members[0]?.email || 'owner@campusnorth.edu',
        userName:
          firebaseUser?.displayName || workspace?.members[0]?.name || 'Arjun Mehta',
        userRole,
        workspace,
        analytics,
        analyticsLoading,
        todayDate,
        dayStatus,
        toasts,
        pushToast,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        launchDemoWorkspace,
        resetDemoWorkspace,
        signOut,
        refreshAnalytics,
        createOrUpdateProduct,
        deleteProduct,
        saveStartDayMenu,
        submitBill,
        confirmCloseDay,
        confirmReopenDay,
        updateSettings,
        addStaffMember,
        toggleStaffActive,
        removeStaffMember,
      }}
    >
      {children}
    </CanteenContext.Provider>
  );
}

export function useCanteen() {
  const ctx = useContext(CanteenContext);
  if (!ctx) throw new Error('useCanteen must be used within CanteenProvider');
  return ctx;
}
