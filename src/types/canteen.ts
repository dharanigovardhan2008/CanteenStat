export type ProductType = 'DAILY' | 'STOCK';
export type PaymentMode = 'CASH' | 'UPI';
export type DayStatus = 'OPEN' | 'CLOSED';
export type StaffRole = 'owner' | 'manager' | 'cashier';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  canteenId: string;
  role: StaffRole;
  createdAt: string;
}

export interface Canteen {
  id: string;
  name: string;
  campus?: string;
  ownerId: string;
  taxRate: number;
  defaultLowStockLevel: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface CanteenMember {
  id: string;
  canteenId: string;
  ownerId: string;
  uid: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  canteenId: string;
  ownerId: string;
  name: string;
  category: string;
  price: number;
  costPrice: number;
  type: ProductType;
  stockQty: number;
  lowStockLevel: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyMenuItem {
  id: string;
  canteenId: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  productId: string;
  productName: string;
  producedQty: number;
  soldQty: number;
  remainingQty: number;
  suggestedQty?: number;
  soldOutAt?: string;
}

export interface BillItem {
  id: string;
  billId: string;
  canteenId: string;
  ownerId: string;
  productId: string;
  productName: string;
  productType: ProductType;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Bill {
  id: string;
  canteenId: string;
  ownerId: string;
  billNumber: string;
  date: string; // YYYY-MM-DD
  paymentMode: PaymentMode;
  subtotal: number;
  discount: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  cashierUid: string;
  cashierName: string;
  createdAt: string;
  items: BillItem[];
}

export interface DayClosing {
  date: string;
  canteenId: string;
  ownerId: string;
  status: DayStatus;
  totalBills: number;
  totalRevenue: number;
  totalItemsSold: number;
  totalWasteQty: number;
  totalWasteCost: number;
  openedAt?: string;
  closedAt?: string;
}

export interface WasteRecord {
  id: string;
  canteenId: string;
  ownerId: string;
  date: string;
  productId: string;
  productName: string;
  producedQty: number;
  soldQty: number;
  wasteQty: number;
  wastePct: number;
  wasteCost: number;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  canteenId: string;
  ownerId: string;
  productId: string;
  productName: string;
  movementType: 'RESTOCK' | 'SALE' | 'ADJUSTMENT';
  qtyDelta: number;
  balanceAfter: number;
  referenceId?: string;
  createdAt: string;
}

export interface DescriptiveStats {
  mean: number;
  median: number;
  mode: number;
  variance: number;
  sd: number;
}

export interface DailyForecast {
  productId: string;
  productName: string;
  category: string;
  avgSold: number;
  predictedDemand: number;
  recommendedProduction: number;
  expectedWaste: number;
  censoredDays: number;
  confidencePct: number;
}

export interface StockForecast {
  productId: string;
  productName: string;
  category: string;
  currentStock: number;
  lowStockLevel: number;
  avgDailySales: number;
  daysUntilStockOut: number;
  suggestedReorderQty: number;
  isLowStock: boolean;
}

export interface AnalyticsReport {
  analyticsSource: 'r-plumber' | 'fallback';
  generatedAt: string;
  revenueStats: DescriptiveStats;
  billsPerDayStats: DescriptiveStats;
  itemsPerDayStats: DescriptiveStats;
  correlation: {
    variables: ['Production', 'Sales', 'Price', 'Waste'];
    matrix: number[][];
  };
  dailySeries: Array<{
    date: string;
    label: string;
    weekday: string;
    revenue: number;
    billCount: number;
    itemsSold: number;
    wasteQty: number;
    wasteCost: number;
  }>;
  revenueHistogram: Array<{
    bucket: string;
    days: number;
  }>;
  scatterProductionVsWaste: Array<{
    productName: string;
    producedQty: number;
    soldQty: number;
    wasteQty: number;
    price: number;
  }>;
  wasteByItem: Array<{
    productId: string;
    productName: string;
    totalProduced: number;
    totalSold: number;
    totalWaste: number;
    totalWasteCost: number;
    avgWastePct: number;
  }>;
  wasteByWeekday: Array<{
    weekday: string;
    wasteQty: number;
    wasteCost: number;
    avgWastePct: number;
  }>;
  dailyForecasts: DailyForecast[];
  stockForecasts: StockForecast[];
}

export interface CanteenWorkspaceState {
  canteen: Canteen;
  members: CanteenMember[];
  products: Product[];
  dailyMenus: DailyMenuItem[];
  bills: Bill[];
  dayClosings: DayClosing[];
  wasteRecords: WasteRecord[];
  stockMovements: StockMovement[];
}
