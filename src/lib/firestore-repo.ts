import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { buildDemoSeedWorkspace, getTodayDateString } from './seed-data';
import type {
  Bill,
  Canteen,
  CanteenMember,
  CanteenWorkspaceState,
  DailyMenuItem,
  DayClosing,
  Product,
  StockMovement,
  UserProfile,
  WasteRecord,
} from '../types/canteen';

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean as T;
}

export async function loadOrCreateCloudWorkspace(
  user: User,
  canteenName?: string,
  seedDemoHistory = true
): Promise<{ profile: UserProfile; workspace: CanteenWorkspaceState }> {
  const userPath = `users/${user.uid}`;
  let profile: UserProfile | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      profile = snap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (profile && profile.canteenId) {
    try {
      const workspace = await fetchCloudWorkspace(profile.canteenId, user.uid);
      return { profile, workspace };
    } catch {
      // If canteen was removed, recreate below
    }
  }

  const canteenId = `canteen_${user.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}`;
  const nowIso = new Date().toISOString();
  const displayName = user.displayName || user.email?.split('@')[0] || 'Canteen Owner';
  const resolvedCanteenName = canteenName?.trim() || `${displayName.split(' ')[0]}'s Canteen`;

  const newProfile: UserProfile = {
    uid: user.uid,
    email: user.email || 'owner@canteenstat.app',
    displayName,
    canteenId,
    role: 'owner',
    createdAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'users', user.uid), newProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const seed = seedDemoHistory
    ? buildDemoSeedWorkspace(
        canteenId,
        user.uid,
        resolvedCanteenName,
        newProfile.email,
        displayName,
        getTodayDateString()
      )
    : buildDemoSeedWorkspace(
        canteenId,
        user.uid,
        resolvedCanteenName,
        newProfile.email,
        displayName,
        getTodayDateString()
      );

  await seedCloudWorkspace(seed);
  return { profile: newProfile, workspace: seed };
}

async function seedCloudWorkspace(ws: CanteenWorkspaceState): Promise<void> {
  const canteenId = ws.canteen.id;
  try {
    await setDoc(doc(db, 'canteens', canteenId), stripUndefined(ws.canteen));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `canteens/${canteenId}`);
  }

  const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, any> }> = [];
  for (const m of ws.members) {
    ops.push({ ref: doc(db, 'canteens', canteenId, 'members', m.id), data: stripUndefined(m) });
  }
  for (const p of ws.products) {
    ops.push({ ref: doc(db, 'canteens', canteenId, 'products', p.id), data: stripUndefined(p) });
  }
  for (const dm of ws.dailyMenus) {
    ops.push({
      ref: doc(db, 'canteens', canteenId, 'dailyMenus', dm.id),
      data: stripUndefined(dm),
    });
  }
  for (const dc of ws.dayClosings) {
    ops.push({
      ref: doc(db, 'canteens', canteenId, 'dayClosings', dc.date),
      data: stripUndefined(dc),
    });
  }
  for (const wr of ws.wasteRecords) {
    ops.push({
      ref: doc(db, 'canteens', canteenId, 'wasteRecords', wr.id),
      data: stripUndefined(wr),
    });
  }
  for (const sm of ws.stockMovements) {
    ops.push({
      ref: doc(db, 'canteens', canteenId, 'stockMovements', sm.id),
      data: stripUndefined(sm),
    });
  }
  // Store latest 120 bills + items in Firestore to keep initial bootstrap fast and bounded
  for (const bill of ws.bills.slice(0, 120)) {
    const { items, ...billDoc } = bill;
    ops.push({
      ref: doc(db, 'canteens', canteenId, 'bills', bill.id),
      data: stripUndefined(billDoc),
    });
    for (const item of items) {
      ops.push({
        ref: doc(db, 'canteens', canteenId, 'bills', bill.id, 'items', item.id),
        data: stripUndefined(item),
      });
    }
  }

  // Commit in batches of 400
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + 400)) {
      batch.set(op.ref, op.data);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `canteens/${canteenId}`);
    }
  }
}

export async function fetchCloudWorkspace(
  canteenId: string,
  ownerId: string
): Promise<CanteenWorkspaceState> {
  const cSnap = await getDoc(doc(db, 'canteens', canteenId)).catch((e) =>
    handleFirestoreError(e, OperationType.GET, `canteens/${canteenId}`)
  );
  if (!cSnap.exists()) {
    throw new Error('Canteen workspace not found.');
  }
  const canteen = cSnap.data() as Canteen;

  const ownerFilter = where('ownerId', '==', ownerId);
  const [membersSnap, productsSnap, menusSnap, billsSnap, closingsSnap, wasteSnap, stockSnap] =
    await Promise.all([
      getDocs(query(collection(db, 'canteens', canteenId, 'members'), ownerFilter)).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, `canteens/${canteenId}/members`)
      ),
      getDocs(query(collection(db, 'canteens', canteenId, 'products'), ownerFilter)).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, `canteens/${canteenId}/products`)
      ),
      getDocs(query(collection(db, 'canteens', canteenId, 'dailyMenus'), ownerFilter)).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, `canteens/${canteenId}/dailyMenus`)
      ),
      getDocs(query(collection(db, 'canteens', canteenId, 'bills'), ownerFilter)).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, `canteens/${canteenId}/bills`)
      ),
      getDocs(query(collection(db, 'canteens', canteenId, 'dayClosings'), ownerFilter)).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, `canteens/${canteenId}/dayClosings`)
      ),
      getDocs(query(collection(db, 'canteens', canteenId, 'wasteRecords'), ownerFilter)).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, `canteens/${canteenId}/wasteRecords`)
      ),
      getDocs(query(collection(db, 'canteens', canteenId, 'stockMovements'), ownerFilter)).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, `canteens/${canteenId}/stockMovements`)
      ),
    ]);

  const billDocs = billsSnap.docs.map((d) => d.data() as Omit<Bill, 'items'>);
  const billsWithItems: Bill[] = await Promise.all(
    billDocs.map(async (b) => {
      const itemsSnap = await getDocs(
        query(collection(db, 'canteens', canteenId, 'bills', b.id, 'items'), ownerFilter)
      ).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, `canteens/${canteenId}/bills/${b.id}/items`)
      );
      return {
        ...b,
        items: itemsSnap.docs.map((d) => d.data() as Bill['items'][number]),
      };
    })
  );

  return {
    canteen,
    members: membersSnap.docs.map((d) => d.data() as CanteenMember),
    products: productsSnap.docs.map((d) => d.data() as Product),
    dailyMenus: menusSnap.docs.map((d) => d.data() as DailyMenuItem),
    bills: billsWithItems.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    dayClosings: closingsSnap.docs
      .map((d) => d.data() as DayClosing)
      .sort((a, b) => a.date.localeCompare(b.date)),
    wasteRecords: wasteSnap.docs.map((d) => d.data() as WasteRecord),
    stockMovements: stockSnap.docs.map((d) => d.data() as StockMovement),
  };
}

export async function saveCloudProduct(canteenId: string, product: Product): Promise<void> {
  const path = `canteens/${canteenId}/products/${product.id}`;
  await setDoc(doc(db, 'canteens', canteenId, 'products', product.id), stripUndefined(product)).catch(
    (e) => handleFirestoreError(e, OperationType.WRITE, path)
  );
}

export async function removeCloudProduct(canteenId: string, productId: string): Promise<void> {
  const path = `canteens/${canteenId}/products/${productId}`;
  await deleteDoc(doc(db, 'canteens', canteenId, 'products', productId)).catch((e) =>
    handleFirestoreError(e, OperationType.DELETE, path)
  );
}

export async function saveCloudDailyMenuAndOpening(
  canteenId: string,
  menus: DailyMenuItem[],
  dayClosing: DayClosing
): Promise<void> {
  const batch = writeBatch(db);
  for (const m of menus) {
    batch.set(doc(db, 'canteens', canteenId, 'dailyMenus', m.id), stripUndefined(m));
  }
  batch.set(
    doc(db, 'canteens', canteenId, 'dayClosings', dayClosing.date),
    stripUndefined(dayClosing)
  );
  await batch
    .commit()
    .catch((e) => handleFirestoreError(e, OperationType.WRITE, `canteens/${canteenId}/dailyMenus`));
}

export async function saveCloudBillTransaction(
  canteenId: string,
  bill: Bill,
  updatedProducts: Product[],
  updatedMenus: DailyMenuItem[],
  movements: StockMovement[],
  dayClosing: DayClosing
): Promise<void> {
  const batch = writeBatch(db);
  const { items, ...billDoc } = bill;
  batch.set(doc(db, 'canteens', canteenId, 'bills', bill.id), stripUndefined(billDoc));
  for (const item of items) {
    batch.set(
      doc(db, 'canteens', canteenId, 'bills', bill.id, 'items', item.id),
      stripUndefined(item)
    );
  }
  for (const p of updatedProducts) {
    batch.set(doc(db, 'canteens', canteenId, 'products', p.id), stripUndefined(p));
  }
  for (const m of updatedMenus) {
    batch.set(doc(db, 'canteens', canteenId, 'dailyMenus', m.id), stripUndefined(m));
  }
  for (const mv of movements) {
    batch.set(doc(db, 'canteens', canteenId, 'stockMovements', mv.id), stripUndefined(mv));
  }
  batch.set(
    doc(db, 'canteens', canteenId, 'dayClosings', dayClosing.date),
    stripUndefined(dayClosing)
  );
  await batch
    .commit()
    .catch((e) => handleFirestoreError(e, OperationType.WRITE, `canteens/${canteenId}/bills`));
}

export async function saveCloudCloseDay(
  canteenId: string,
  dayClosing: DayClosing,
  wasteForDate: WasteRecord[]
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'canteens', canteenId, 'dayClosings', dayClosing.date),
    stripUndefined(dayClosing)
  );
  for (const wr of wasteForDate) {
    batch.set(doc(db, 'canteens', canteenId, 'wasteRecords', wr.id), stripUndefined(wr));
  }
  await batch
    .commit()
    .catch((e) => handleFirestoreError(e, OperationType.WRITE, `canteens/${canteenId}/dayClosings`));
}

export async function saveCloudReopenDay(
  canteenId: string,
  dayClosing: DayClosing,
  wasteIdsToDelete: string[]
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'canteens', canteenId, 'dayClosings', dayClosing.date),
    stripUndefined(dayClosing)
  );
  for (const id of wasteIdsToDelete) {
    batch.delete(doc(db, 'canteens', canteenId, 'wasteRecords', id));
  }
  await batch
    .commit()
    .catch((e) => handleFirestoreError(e, OperationType.WRITE, `canteens/${canteenId}/dayClosings`));
}

export async function updateCloudCanteenSettings(canteen: Canteen): Promise<void> {
  await updateDoc(doc(db, 'canteens', canteen.id), {
    name: canteen.name,
    campus: canteen.campus || '',
    taxRate: canteen.taxRate,
    defaultLowStockLevel: canteen.defaultLowStockLevel,
    updatedAt: canteen.updatedAt,
  }).catch((e) => handleFirestoreError(e, OperationType.UPDATE, `canteens/${canteen.id}`));
}

export async function saveCloudMember(canteenId: string, member: CanteenMember): Promise<void> {
  await setDoc(
    doc(db, 'canteens', canteenId, 'members', member.id),
    stripUndefined(member)
  ).catch((e) =>
    handleFirestoreError(e, OperationType.WRITE, `canteens/${canteenId}/members/${member.id}`)
  );
}

export async function removeCloudMember(canteenId: string, memberId: string): Promise<void> {
  await deleteDoc(doc(db, 'canteens', canteenId, 'members', memberId)).catch((e) =>
    handleFirestoreError(e, OperationType.DELETE, `canteens/${canteenId}/members/${memberId}`)
  );
}
