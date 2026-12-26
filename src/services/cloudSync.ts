import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  Query,
  QuerySnapshot,
  DocumentData,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_CHECK,
  auth,
  db,
  formatFirestoreErrorMessage,
  handleFirestoreError,
  OperationType,
} from './cloudHelpers';
import {
  ArchivedTableRecord,
  CustomTable,
  Department,
  InventoryItem,
  MaintenanceTask,
  MeterReading,
  PermissionKey,
  PlantAlert,
  RoleDefinition,
  ShiftHandover,
  SirenBroadcast,
  TableColumn,
  User,
} from '../types';
import { isHashedPassword } from '../utils/passwordHash';
import { DEFAULT_ROLES, canAccessAllDepartments, isOwnDepartmentOnly } from '../utils/permissions';

export { formatFirestoreErrorMessage };

function safeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

const utf8Encoder = new TextEncoder();

function utf8ByteLength(val: string): number {
  return utf8Encoder.encode(val).length;
}

function clampStr(val: string | undefined, maxBytes: number): string {
  const s = String(val ?? '');
  if (utf8ByteLength(s) <= maxBytes) return s;
  let bytes = 0;
  let out = '';
  for (const ch of s) {
    const chBytes = utf8ByteLength(ch);
    if (bytes + chBytes > maxBytes) break;
    bytes += chBytes;
    out += ch;
  }
  return out;
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function isQuotaError(err: unknown): boolean {
  return err instanceof Error && err.message.toLowerCase().includes('quota exceeded');
}

export function normalizeEmail(email: string | null | undefined): string {
  return String(email || '').trim().toLowerCase();
}

export function isUserAuthorizedForSync(user: FirebaseUser | null): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified || normalizeEmail(user.email) === 'kk2888118@gmail.com');
}

export async function isFirebaseAdmin(fbUser: FirebaseUser | null): Promise<boolean> {
  return BOOTSTRAPPED_ADMIN_CHECK(fbUser);
}

export interface CloudSnapshotPayload {
  resolvedUser?: User | null;
  departments: Partial<Department>[];
  departmentMedia: Record<string, string>;
  readings: MeterReading[];
  handovers: ShiftHandover[];
  maintenance: MaintenanceTask[];
  inventory: InventoryItem[];
  alerts: PlantAlert[];
  users: User[];
  roles: RoleDefinition[];
  customTables: CustomTable[];
  archivedTables: ArchivedTableRecord[];
  appState: Record<string, { value: unknown; clientUpdatedAt?: string }>;
  meta?: { launcherId: number; launcherLayout: string };
}

function mapDocToUser(data: Record<string, unknown>, docId?: string): User {
  const allowedRaw = Array.isArray(data.allowedDepartmentIds)
    ? data.allowedDepartmentIds.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 60)
    : undefined;
  const user: User = {
    id: String(data.id || docId || ''),
    name: String(data.name || ''),
    email: String(data.email || ''),
    role: String(data.role || 'member'),
    title: String(data.title || ''),
    status: data.status === 'disabled' ? 'disabled' : 'active',
  };
  if (typeof data.departmentId === 'string' && data.departmentId) user.departmentId = data.departmentId;
  if (allowedRaw) user.allowedDepartmentIds = allowedRaw;
  if (typeof data.avatar === 'string' && data.avatar) user.avatar = data.avatar;
  if (typeof data.phone === 'string' && data.phone) user.phone = data.phone;
  if (typeof data.username === 'string' && data.username) user.username = data.username;
  if (typeof data.passwordHash === 'string' && isHashedPassword(data.passwordHash)) {
    user.passwordHash = data.passwordHash;
  }
  if (typeof data.passwordUpdatedAt === 'string' && data.passwordUpdatedAt) {
    user.passwordUpdatedAt = data.passwordUpdatedAt;
  }
  if (typeof data.passwordResetRequested === 'boolean') {
    user.passwordResetRequested = data.passwordResetRequested;
  }
  if (typeof data.authUid === 'string' && data.authUid) {
    user.authUid = data.authUid;
  }
  if (typeof data.pendingApproval === 'boolean') {
    user.pendingApproval = data.pendingApproval;
  }
  return user;
}

function mapDocToRole(data: Record<string, unknown>): RoleDefinition {
  const permissions = Array.isArray(data.permissions)
    ? data.permissions.filter((p): p is PermissionKey => typeof p === 'string').slice(0, 40)
    : [];
  const role: RoleDefinition = {
    id: String(data.id),
    name: String(data.name || ''),
    description: String(data.description || ''),
    permissions,
  };
  if (typeof data.isSystem === 'boolean') role.isSystem = data.isSystem;
  if (typeof data.color === 'string' && data.color) role.color = data.color;
  return role;
}

function safeParseJsonArray<T>(raw: unknown): T[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function mapDocToCustomTable(data: Record<string, unknown>): CustomTable {
  const columns = safeParseJsonArray<TableColumn>(data.columnsJson);
  const rows = safeParseJsonArray<Record<string, unknown>>(data.rowsJson);
  const tbl: CustomTable = {
    id: String(data.id),
    title: String(data.title || 'جدول مخصص'),
    targetDepartmentId: String(data.targetDepartmentId || 'all'),
    columns,
    rows,
    createdBy: String(data.createdBy || ''),
    createdAt: String(data.createdAt || new Date().toISOString()),
  };
  if (typeof data.operationalDay === 'string' && data.operationalDay) tbl.operationalDay = data.operationalDay;
  if (data.entryMode === 'columns' || data.entryMode === 'rows') tbl.entryMode = data.entryMode;
  if (typeof data.paramColId === 'string' && data.paramColId) tbl.paramColId = data.paramColId;
  if (typeof data.unitColId === 'string' && data.unitColId) tbl.unitColId = data.unitColId;
  if (typeof data.lockStructure === 'boolean') tbl.lockStructure = data.lockStructure;
  if (typeof data.clientUpdatedAt === 'string' && data.clientUpdatedAt) tbl.updatedAt = data.clientUpdatedAt;
  if (typeof data.ownerId === 'string' && data.ownerId) tbl.ownerId = data.ownerId;
  return tbl;
}

function mapDocToArchivedTable(data: Record<string, unknown>): ArchivedTableRecord {
  const columns = safeParseJsonArray<TableColumn>(data.columnsJson);
  const rows = safeParseJsonArray<Record<string, unknown>>(data.rowsJson);
  const rec: ArchivedTableRecord = {
    id: String(data.id),
    tableId: String(data.tableId || ''),
    title: String(data.title || 'جدول مؤرشف'),
    departmentId: String(data.departmentId || 'all'),
    departmentName: String(data.departmentName || ''),
    operationalDay: String(data.operationalDay || ''),
    archivedAt: String(data.archivedAt || new Date().toISOString()),
    columns,
    rows,
    createdBy: String(data.createdBy || ''),
  };
  if (typeof data.approved === 'boolean') rec.approved = data.approved;
  if (typeof data.approvedBy === 'string' && data.approvedBy) rec.approvedBy = data.approvedBy;
  if (typeof data.approvedAt === 'string' && data.approvedAt) rec.approvedAt = data.approvedAt;
  if (typeof data.ownerId === 'string' && data.ownerId) rec.ownerId = data.ownerId;
  return rec;
}

async function safeGetDocs(
  q: Query<DocumentData>,
  pathLabel: string
): Promise<QuerySnapshot<DocumentData>> {
  try {
    return await getDocs(q);
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.LIST, pathLabel);
  }
}

async function syncPlantAuthLinkForUser(fbUid: string, plantUserId: string, resolved: User, normalizedEmail: string): Promise<void> {
  const allowed = Array.isArray(resolved.allowedDepartmentIds)
    ? resolved.allowedDepartmentIds.filter((d) => typeof d === 'string' && d.length > 0).slice(0, 60).map((d) => clampStr(d, 64))
    : [];
  const path = `plantAuthLinks/${fbUid}`;
  try {
    await setDoc(doc(db, 'plantAuthLinks', fbUid), {
      uid: clampStr(fbUid, 128),
      plantUserId: safeId(plantUserId),
      email: clampStr(normalizedEmail, 200),
      role: clampStr(resolved.role || 'member', 64),
      departmentId: clampStr(resolved.departmentId || '', 64),
      allowedDepartmentIds: allowed,
      status: resolved.status === 'disabled' ? 'disabled' : 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Resolves the signed-in Firebase user against the `plantUsers` collection without relying
 * on `doc(db, 'plantUsers', user.uid)`.
 * 1. Queries `plantUsers` by `authUid == user.uid`.
 * 2. Fallback query by `email == user.email.trim().toLowerCase()`.
 * 3. Verifies `status === 'active'`.
 * 4. Saves `authUid: user.uid` on that same `plantUsers` document via `updateDoc`.
 */
export async function resolveAndBindPlantUser(
  fbUser: FirebaseUser,
  options?: { allowMissingForAdmin?: boolean }
): Promise<User | null> {
  if (!isUserAuthorizedForSync(fbUser)) {
    throw new Error('البريد الإلكتروني لحساب Firebase غير مُوثّق (Email must be verified).');
  }

  const usersCol = collection(db, 'plantUsers');
  const byAuthUidQ = query(usersCol, where('authUid', '==', fbUser.uid), limit(1));
  let snap = await safeGetDocs(byAuthUidQ, 'plantUsers');

  const rawEmail = String(fbUser.email || '').trim();
  const normalizedEmail = normalizeEmail(rawEmail);
  if (snap.empty && normalizedEmail) {
    const emailCandidates = Array.from(new Set([normalizedEmail, rawEmail].filter(Boolean)));
    for (const candidate of emailCandidates) {
      const byEmailQ = query(usersCol, where('email', '==', candidate), limit(1));
      snap = await safeGetDocs(byEmailQ, 'plantUsers');
      if (!snap.empty) break;
    }
  }

  if (snap.empty) {
    if (options?.allowMissingForAdmin) {
      const adminDocId = safeId(`founder-${fbUser.uid.slice(0, 12)}`);
      const founderEmail = normalizedEmail || 'kk2888118@gmail.com';
      const founderUser: User = {
        id: adminDocId,
        name: fbUser.displayName?.trim() || 'KABO',
        username: founderEmail.split('@')[0] || 'kabo',
        email: founderEmail,
        role: 'founder',
        title: 'مدير المحطة والمؤسس',
        departmentId: 'design',
        status: 'active',
        authUid: fbUser.uid,
        ...(fbUser.photoURL ? { avatar: fbUser.photoURL } : {}),
      };
      try {
        await setDoc(doc(db, 'plantUsers', adminDocId), {
          id: adminDocId,
          name: clampStr(founderUser.name, 140),
          email: clampStr(founderEmail, 200),
          role: 'founder',
          title: clampStr(founderUser.title, 160),
          departmentId: 'design',
          status: 'active',
          username: clampStr(founderUser.username || 'kabo', 80),
          ...(founderUser.avatar ? { avatar: clampStr(founderUser.avatar, 500) } : {}),
          authUid: fbUser.uid,
          ownerId: fbUser.uid,
          updatedAt: serverTimestamp(),
        });
        await syncPlantAuthLinkForUser(fbUser.uid, adminDocId, founderUser, founderEmail);
        return founderUser;
      } catch (err) {
        if (isQuotaError(err)) throw err;
        handleFirestoreError(err, OperationType.CREATE, `plantUsers/${adminDocId}`);
      }
    }

    const guestDocId = safeId(`google-${fbUser.uid.slice(0, 20)}`);
    const guestEmail = normalizedEmail;
    if (!guestEmail) {
      throw new Error('حساب Google لا يحتوي على بريد إلكتروني صالح للتسجيل كضيف.');
    }
    const guestDisplayName =
      fbUser.displayName?.trim() || guestEmail.split('@')[0] || 'ضيف';
    const guestUsername = clampStr(
      safeId(guestEmail.split('@')[0] || `guest-${fbUser.uid.slice(0, 8)}`).toLowerCase(),
      80
    );
    const guestAvatar =
      fbUser.photoURL && fbUser.photoURL.length <= 1000 ? fbUser.photoURL : undefined;
    const guestUser: User = {
      id: guestDocId,
      name: clampStr(guestDisplayName, 140),
      username: guestUsername,
      email: clampStr(guestEmail, 200),
      role: 'guest',
      title: 'ضيف (بانتظار موافقة المسؤول)',
      allowedDepartmentIds: [],
      status: 'active',
      authUid: fbUser.uid,
      pendingApproval: true,
      ...(guestAvatar ? { avatar: guestAvatar } : {}),
    };
    try {
      await setDoc(doc(db, 'plantUsers', guestDocId), {
        id: guestDocId,
        name: guestUser.name,
        email: guestUser.email,
        role: 'guest',
        title: clampStr(guestUser.title, 160),
        allowedDepartmentIds: [],
        status: 'active',
        username: guestUsername,
        ...(guestAvatar ? { avatar: guestAvatar } : {}),
        authUid: fbUser.uid,
        pendingApproval: true,
        ownerId: fbUser.uid,
        updatedAt: serverTimestamp(),
      });
      await syncPlantAuthLinkForUser(fbUser.uid, guestDocId, guestUser, guestEmail);
      return guestUser;
    } catch (err) {
      if (isQuotaError(err)) throw err;
      handleFirestoreError(err, OperationType.CREATE, `plantUsers/${guestDocId}`);
    }
  }

  const matchedDoc = snap.docs[0];
  const data = matchedDoc.data() as Record<string, unknown>;

  if (data.status !== 'active') {
    throw new Error(
      `تم تعطيل حساب المستخدم (${matchedDoc.id}) في قاعدة البيانات (status=${String(data.status ?? 'unknown')}).`
    );
  }

  try {
    await updateDoc(matchedDoc.ref, {
      authUid: fbUser.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.UPDATE, `plantUsers/${matchedDoc.id}`);
  }

  const resolvedUser = mapDocToUser({ ...data, authUid: fbUser.uid }, matchedDoc.id);
  await syncPlantAuthLinkForUser(fbUser.uid, matchedDoc.id, resolvedUser, normalizedEmail || normalizeEmail(resolvedUser.email));
  return resolvedUser;
}

function getEffectiveDepartmentScope(
  plantUser: User | null | undefined,
  roles: RoleDefinition[]
): { canAccessAll: boolean; allowedDeptIds: string[] } {
  if (!plantUser || plantUser.status === 'disabled') {
    return { canAccessAll: false, allowedDeptIds: [] };
  }
  const mergedRoles = [...roles];
  const seenIds = new Set(mergedRoles.map((r) => r.id));
  for (const defRole of DEFAULT_ROLES) {
    if (!seenIds.has(defRole.id)) mergedRoles.push(defRole);
  }

  if (canAccessAllDepartments(plantUser, mergedRoles)) {
    return { canAccessAll: true, allowedDeptIds: [] };
  }

  if (isOwnDepartmentOnly(plantUser, mergedRoles)) {
    if (plantUser.departmentId) {
      return { canAccessAll: false, allowedDeptIds: [plantUser.departmentId] };
    }
    if (Array.isArray(plantUser.allowedDepartmentIds) && plantUser.allowedDepartmentIds.length > 0) {
      return { canAccessAll: false, allowedDeptIds: [plantUser.allowedDepartmentIds[0]] };
    }
    return { canAccessAll: false, allowedDeptIds: [] };
  }

  if (Array.isArray(plantUser.allowedDepartmentIds) && plantUser.allowedDepartmentIds.length > 0) {
    const combined = plantUser.departmentId
      ? Array.from(new Set([...plantUser.allowedDepartmentIds, plantUser.departmentId]))
      : Array.from(new Set(plantUser.allowedDepartmentIds));
    return { canAccessAll: false, allowedDeptIds: combined };
  }

  if (plantUser.departmentId) {
    return { canAccessAll: false, allowedDeptIds: [plantUser.departmentId] };
  }

  return { canAccessAll: false, allowedDeptIds: [] };
}

async function fetchRolesForSession(
  fbUser: FirebaseUser,
  isAdmin: boolean,
  plantUser: User | null
): Promise<RoleDefinition[]> {
  const rolesCol = collection(db, 'plantRoles');
  const canQueryAllRoles =
    isAdmin || plantUser?.role === 'founder' || plantUser?.role === 'manager';

  if (canQueryAllRoles) {
    try {
      const snap = await getDocs(query(rolesCol, limit(50)));
      const out: RoleDefinition[] = [];
      snap.forEach((d) => out.push(mapDocToRole(d.data() as Record<string, unknown>)));
      return out;
    } catch (err) {
      if (isQuotaError(err)) throw err;
      handleFirestoreError(err, OperationType.LIST, 'plantRoles');
    }
  }

  if (!plantUser?.role) return [];
  const roleId = safeId(plantUser.role);
  try {
    const roleSnap = await getDoc(doc(db, 'plantRoles', roleId));
    if (roleSnap.exists()) {
      return [mapDocToRole(roleSnap.data() as Record<string, unknown>)];
    }
    return [];
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.GET, `plantRoles/${roleId}`);
  }
}

async function queryCollectionByDepartments(
  colName: string,
  deptField: string,
  deptIds: string[],
  fbUser: FirebaseUser,
  maxDocsPerQuery: number,
  includeOwnerDocs = true
): Promise<DocumentData[]> {
  const colRef = collection(db, colName);
  const queries: Promise<QuerySnapshot<DocumentData>>[] = deptIds.map((deptId) =>
    safeGetDocs(query(colRef, where(deptField, '==', deptId), limit(maxDocsPerQuery)), colName)
  );
  if (includeOwnerDocs) {
    queries.push(safeGetDocs(query(colRef, where('ownerId', '==', fbUser.uid), limit(maxDocsPerQuery)), colName));
  }
  const snaps = await Promise.all(queries);
  const byId = new Map<string, DocumentData>();
  snaps.forEach((s) => {
    s.forEach((d) => {
      if (!byId.has(d.id)) {
        byId.set(d.id, d.data());
      }
    });
  });
  return Array.from(byId.values());
}

export async function pullUsersAndRoles(
  fbUser: FirebaseUser,
  isAdmin: boolean
): Promise<{ users: User[]; roles: RoleDefinition[] }> {
  if (!isUserAuthorizedForSync(fbUser)) {
    throw new Error('Email must be verified for cloud sync.');
  }
  const resolved = await resolveAndBindPlantUser(fbUser, { allowMissingForAdmin: isAdmin });
  const roles = await fetchRolesForSession(fbUser, isAdmin, resolved);
  if (isAdmin) {
    const usersSnap = await safeGetDocs(query(collection(db, 'plantUsers'), limit(100)), 'plantUsers');
    const users: User[] = [];
    usersSnap.forEach((d) => users.push(mapDocToUser(d.data() as Record<string, unknown>, d.id)));
    return { users, roles };
  }
  return { users: resolved ? [resolved] : [], roles };
}

export async function pullTables(
  fbUser: FirebaseUser,
  isAdmin: boolean,
  resolvedUser?: User | null,
  knownRoles?: RoleDefinition[]
): Promise<{ customTables: CustomTable[]; archivedTables: ArchivedTableRecord[] }> {
  if (!isUserAuthorizedForSync(fbUser)) {
    throw new Error('Email must be verified for cloud sync.');
  }

  const activeUser = resolvedUser ?? (await resolveAndBindPlantUser(fbUser, { allowMissingForAdmin: isAdmin }));
  const roles = knownRoles && knownRoles.length > 0 ? knownRoles : await fetchRolesForSession(fbUser, isAdmin, activeUser);
  const { canAccessAll, allowedDeptIds } = getEffectiveDepartmentScope(activeUser, roles);

  const customTables: CustomTable[] = [];
  const archivedTables: ArchivedTableRecord[] = [];

  if (isAdmin || canAccessAll) {
    const [tablesSnap, archivesSnap] = await Promise.all([
      safeGetDocs(query(collection(db, 'plantCustomTables'), limit(80)), 'plantCustomTables'),
      safeGetDocs(query(collection(db, 'plantArchivedTables'), limit(100)), 'plantArchivedTables'),
    ]);
    tablesSnap.forEach((d) => customTables.push(mapDocToCustomTable(d.data() as Record<string, unknown>)));
    archivesSnap.forEach((d) => archivedTables.push(mapDocToArchivedTable(d.data() as Record<string, unknown>)));
  } else {
    const targetDepts = Array.from(new Set(['all', ...allowedDeptIds]));
    const allowedSet = new Set(allowedDeptIds);
    const [tableDocs, archiveDocs] = await Promise.all([
      queryCollectionByDepartments('plantCustomTables', 'targetDepartmentId', targetDepts, fbUser, 80),
      queryCollectionByDepartments('plantArchivedTables', 'departmentId', targetDepts, fbUser, 100),
    ]);
    tableDocs.forEach((data) => {
      const tbl = mapDocToCustomTable(data);
      if (tbl.targetDepartmentId === 'all' || allowedSet.has(tbl.targetDepartmentId) || data.ownerId === fbUser.uid) {
        customTables.push(tbl);
      }
    });
    archiveDocs.forEach((data) => {
      const rec = mapDocToArchivedTable(data);
      if (rec.departmentId === 'all' || allowedSet.has(rec.departmentId) || data.ownerId === fbUser.uid) {
        archivedTables.push(rec);
      }
    });
  }

  customTables.sort((a, b) => ((a.updatedAt || a.createdAt) < (b.updatedAt || b.createdAt) ? 1 : -1));
  archivedTables.sort((a, b) => (a.archivedAt < b.archivedAt ? 1 : -1));
  return { customTables, archivedTables };
}

export async function pullCloudWorkspace(
  fbUser: FirebaseUser,
  isAdmin: boolean,
  preResolvedUser?: User | null
): Promise<CloudSnapshotPayload> {
  if (!isUserAuthorizedForSync(fbUser)) {
    throw new Error('Email must be verified for cloud sync.');
  }

  const resolvedUser = preResolvedUser ?? (await resolveAndBindPlantUser(fbUser, { allowMissingForAdmin: isAdmin }));
  const roles = await fetchRolesForSession(fbUser, isAdmin, resolvedUser);
  const { canAccessAll, allowedDeptIds } = getEffectiveDepartmentScope(resolvedUser, roles);

  const out: CloudSnapshotPayload = {
    resolvedUser,
    departments: [],
    departmentMedia: {},
    readings: [],
    handovers: [],
    maintenance: [],
    inventory: [],
    alerts: [],
    users: [],
    roles,
    customTables: [],
    archivedTables: [],
    appState: {},
  };

  const fullAccess = isAdmin || canAccessAll;
  const tableTargets = Array.from(new Set(['all', ...allowedDeptIds]));
  const deptTargets = Array.from(new Set(allowedDeptIds));

  const fetchMeta = async () => {
    try {
      return await getDoc(doc(db, 'plantMeta', 'shared'));
    } catch (err) {
      if (isQuotaError(err)) throw err;
      handleFirestoreError(err, OperationType.GET, 'plantMeta/shared');
    }
  };

  const [
    deptDocs,
    mediaDocs,
    readingDocs,
    handoverDocs,
    maintDocs,
    invSnap,
    alertDocs,
    usersSnap,
    tablesResult,
    appStateSnap,
    metaSnap,
  ] = await Promise.all([
    fullAccess
      ? safeGetDocs(query(collection(db, 'plantDepartments'), limit(60)), 'plantDepartments').then((s) => s.docs.map((d) => d.data()))
      : queryCollectionByDepartments('plantDepartments', 'id', deptTargets, fbUser, 60),
    fullAccess
      ? safeGetDocs(query(collection(db, 'plantDepartmentMedia'), limit(60)), 'plantDepartmentMedia').then((s) => s.docs.map((d) => d.data()))
      : queryCollectionByDepartments('plantDepartmentMedia', 'departmentId', deptTargets, fbUser, 60),
    fullAccess
      ? safeGetDocs(query(collection(db, 'plantReadings'), limit(150)), 'plantReadings').then((s) => s.docs.map((d) => d.data()))
      : queryCollectionByDepartments('plantReadings', 'departmentId', deptTargets, fbUser, 150),
    fullAccess
      ? safeGetDocs(query(collection(db, 'plantHandovers'), limit(100)), 'plantHandovers').then((s) => s.docs.map((d) => d.data()))
      : queryCollectionByDepartments('plantHandovers', 'departmentId', deptTargets, fbUser, 100),
    fullAccess
      ? safeGetDocs(query(collection(db, 'plantMaintenance'), limit(100)), 'plantMaintenance').then((s) => s.docs.map((d) => d.data()))
      : queryCollectionByDepartments('plantMaintenance', 'departmentId', deptTargets, fbUser, 100),
    safeGetDocs(query(collection(db, 'plantInventory'), limit(120)), 'plantInventory'),
    fullAccess
      ? safeGetDocs(query(collection(db, 'plantAlerts'), limit(100)), 'plantAlerts').then((s) => s.docs.map((d) => d.data()))
      : queryCollectionByDepartments('plantAlerts', 'departmentId', deptTargets, fbUser, 100),
    isAdmin
      ? safeGetDocs(query(collection(db, 'plantUsers'), limit(100)), 'plantUsers')
      : Promise.resolve(null),
    pullTables(fbUser, isAdmin, resolvedUser, roles),
    safeGetDocs(query(collection(db, 'plantAppState'), limit(30)), 'plantAppState'),
    fetchMeta(),
  ]);

  mediaDocs.forEach((data) => {
    if (typeof data.departmentId === 'string' && typeof data.imageDataUrl === 'string') {
      out.departmentMedia[data.departmentId] = data.imageDataUrl;
    }
  });

  deptDocs.forEach((data) => {
    out.departments.push({
      id: String(data.id),
      name: String(data.name),
      code: String(data.code),
      icon: String(data.icon || 'Droplets'),
      description: String(data.description || ''),
      unitCount: Number(data.unitCount || 1),
      image: out.departmentMedia[String(data.id)],
    });
  });

  readingDocs.forEach((data) => {
    out.readings.push({
      id: String(data.id),
      departmentId: String(data.departmentId),
      unitIndex: typeof data.unitIndex === 'number' ? data.unitIndex : undefined,
      timestamp: String(data.timestamp),
      recordedBy: String(data.recordedBy),
      pressure: typeof data.pressure === 'number' ? data.pressure : undefined,
      flow: typeof data.flow === 'number' ? data.flow : undefined,
      tds: typeof data.tds === 'number' ? data.tds : undefined,
      ph: typeof data.ph === 'number' ? data.ph : undefined,
      temperature: typeof data.temperature === 'number' ? data.temperature : undefined,
      power: typeof data.power === 'number' ? data.power : undefined,
      recovery: typeof data.recovery === 'number' ? data.recovery : undefined,
      status: data.status === 'critical' || data.status === 'warning' ? data.status : 'normal',
      notes: String(data.notes || ''),
    });
  });
  out.readings.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));

  handoverDocs.forEach((data) => {
    const createdAtStr =
      data.createdAt && typeof data.createdAt.toDate === 'function'
        ? data.createdAt.toDate().toISOString()
        : new Date().toISOString();
    const acceptedAtStr =
      data.acceptedAt && typeof data.acceptedAt.toDate === 'function'
        ? data.acceptedAt.toDate().toISOString()
        : undefined;
    out.handovers.push({
      id: String(data.id),
      departmentId: String(data.departmentId),
      shift: data.shift === 'evening' || data.shift === 'night' ? data.shift : 'morning',
      fromUser: String(data.fromUser),
      summary: String(data.summary),
      openFaults: String(data.openFaults || ''),
      checklistDone: Number(data.checklistDone || 0),
      checklistTotal: Number(data.checklistTotal || 0),
      status: data.status === 'accepted' ? 'accepted' : 'pending',
      createdAt: createdAtStr,
      acceptedBy: typeof data.acceptedBy === 'string' ? data.acceptedBy : undefined,
      acceptedNote: typeof data.acceptedNote === 'string' ? data.acceptedNote : undefined,
      acceptedAt: acceptedAtStr,
      ownerId: String(data.ownerId || ''),
    });
  });
  out.handovers.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  maintDocs.forEach((data) => {
    out.maintenance.push({
      id: String(data.id),
      title: String(data.title),
      departmentId: String(data.departmentId),
      category:
        data.category === 'filter' ||
        data.category === 'pump' ||
        data.category === 'electrical' ||
        data.category === 'calibration'
          ? data.category
          : 'cip',
      intervalDays: Math.max(1, Number(data.intervalDays || 30)),
      lastDoneAt: String(data.lastDoneAt || ''),
      nextDueAt: String(data.nextDueAt || ''),
      sparePartId: typeof data.sparePartId === 'string' ? data.sparePartId : undefined,
      sparePartQty: typeof data.sparePartQty === 'number' ? data.sparePartQty : undefined,
      notes: String(data.notes || ''),
      lastCompletedBy: typeof data.lastCompletedBy === 'string' ? data.lastCompletedBy : undefined,
      ownerId: String(data.ownerId || ''),
    });
  });

  invSnap.forEach((d) => {
    const data = d.data();
    out.inventory.push({
      id: String(data.id),
      name: String(data.name),
      category:
        data.category === 'filters' ||
        data.category === 'chemicals' ||
        data.category === 'membranes' ||
        data.category === 'mechanical' ||
        data.category === 'electrical'
          ? data.category
          : 'other',
      quantity: Number(data.quantity || 0),
      minQuantity: Number(data.minQuantity || 0),
      unit: String(data.unit || 'قطعة'),
      location: typeof data.location === 'string' ? data.location : undefined,
      ownerId: String(data.ownerId || ''),
    });
  });

  alertDocs.forEach((data) => {
    out.alerts.push({
      id: String(data.id),
      departmentId: String(data.departmentId),
      level: data.level === 'critical' || data.level === 'warning' ? data.level : 'info',
      message: String(data.message),
      timestamp: String(data.timestamp),
      resolved: Boolean(data.resolved),
    });
  });
  out.alerts.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));

  if (usersSnap) {
    usersSnap.forEach((d) => out.users.push(mapDocToUser(d.data() as Record<string, unknown>, d.id)));
  } else if (resolvedUser) {
    out.users.push(resolvedUser);
  }

  // Keep tableTargets referenced cleanly
  void tableTargets;

  out.customTables = tablesResult.customTables;
  out.archivedTables = tablesResult.archivedTables;

  appStateSnap.forEach((d) => {
    const data = d.data();
    if (typeof data.id === 'string' && typeof data.payloadJson === 'string') {
      try {
        out.appState[data.id] = {
          value: JSON.parse(data.payloadJson),
          clientUpdatedAt: typeof data.clientUpdatedAt === 'string' ? data.clientUpdatedAt : undefined,
        };
      } catch {
        // ignore malformed JSON entry
      }
    }
  });

  if (metaSnap && metaSnap.exists()) {
    const m = metaSnap.data();
    out.meta = {
      launcherId: Math.min(50, Math.max(1, Number(m.launcherId || 1))),
      launcherLayout: String(m.launcherLayout || 'preset'),
    };
  }

  return out;
}

export async function pushDepartment(dept: Department): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(dept.id);
  const path = `plantDepartments/${id}`;
  try {
    await setDoc(doc(db, 'plantDepartments', id), {
      id,
      name: clampStr(dept.name || 'Unit', 120),
      code: clampStr(dept.code || 'UNIT', 32),
      icon: clampStr(dept.icon || 'Droplets', 64),
      description: clampStr(dept.description || '', 400),
      unitCount: Math.min(100, Math.max(1, Math.round(dept.unitCount || 1))),
      hasImage: Boolean(dept.image),
      ownerId: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushDepartmentImage(deptId: string, imageDataUrl?: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(deptId);
  const path = `plantDepartmentMedia/${id}`;
  try {
    if (!imageDataUrl) {
      await deleteDoc(doc(db, 'plantDepartmentMedia', id));
      return;
    }
    if (imageDataUrl.length > 260000) {
      throw new Error('حجم الصورة يتجاوز الحد المسموح للسحابة (260KB).');
    }
    await setDoc(doc(db, 'plantDepartmentMedia', id), {
      departmentId: id,
      imageDataUrl,
      ownerId: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushReading(reading: MeterReading): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(reading.id);
  const path = `plantReadings/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      departmentId: safeId(reading.departmentId),
      timestamp: clampStr(reading.timestamp, 64),
      recordedBy: clampStr(reading.recordedBy || 'Operator', 120),
      status: reading.status,
      notes: clampStr(reading.notes || '', 1000),
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    };
    if (typeof reading.unitIndex === 'number' && Number.isFinite(reading.unitIndex)) payload.unitIndex = Math.max(1, Math.min(100, Math.round(reading.unitIndex)));
    if (typeof reading.pressure === 'number' && Number.isFinite(reading.pressure)) payload.pressure = clampNum(reading.pressure, 0, 1000);
    if (typeof reading.flow === 'number' && Number.isFinite(reading.flow)) payload.flow = clampNum(reading.flow, 0, 1000000);
    if (typeof reading.tds === 'number' && Number.isFinite(reading.tds)) payload.tds = clampNum(reading.tds, 0, 100000);
    if (typeof reading.ph === 'number' && Number.isFinite(reading.ph)) payload.ph = clampNum(reading.ph, 0, 14);
    if (typeof reading.temperature === 'number' && Number.isFinite(reading.temperature)) payload.temperature = clampNum(reading.temperature, -20, 150);
    if (typeof reading.power === 'number' && Number.isFinite(reading.power)) payload.power = clampNum(reading.power, 0, 1000000);
    if (typeof reading.recovery === 'number' && Number.isFinite(reading.recovery)) payload.recovery = clampNum(reading.recovery, 0, 100);

    await setDoc(doc(db, 'plantReadings', id), payload);
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function pushHandoverCreate(h: ShiftHandover): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(h.id);
  const path = `plantHandovers/${id}`;
  try {
    await setDoc(doc(db, 'plantHandovers', id), {
      id,
      departmentId: safeId(h.departmentId),
      shift: h.shift,
      fromUser: clampStr(h.fromUser || 'Operator', 120),
      summary: clampStr(h.summary || 'Shift handover', 1500),
      openFaults: clampStr(h.openFaults || '', 1000),
      checklistDone: Math.max(0, Math.min(50, Math.round(h.checklistDone))),
      checklistTotal: Math.max(0, Math.min(50, Math.round(h.checklistTotal))),
      status: 'pending',
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function pushHandoverAccept(
  handoverId: string,
  acceptedBy: string,
  acceptedNote?: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(handoverId);
  const path = `plantHandovers/${id}`;
  try {
    await updateDoc(doc(db, 'plantHandovers', id), {
      status: 'accepted',
      acceptedBy: clampStr(acceptedBy || 'Incoming Operator', 120),
      acceptedNote: clampStr(acceptedNote || '', 600),
      acceptedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function pushMaintenanceTask(task: MaintenanceTask): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(task.id);
  const path = `plantMaintenance/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      title: clampStr(task.title, 160),
      departmentId: safeId(task.departmentId),
      category: task.category,
      intervalDays: Math.max(1, Math.min(3650, Math.round(task.intervalDays))),
      lastDoneAt: clampStr(task.lastDoneAt, 64),
      nextDueAt: clampStr(task.nextDueAt, 64),
      notes: clampStr(task.notes || '', 800),
      ownerId: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (task.sparePartId) payload.sparePartId = safeId(task.sparePartId);
    if (typeof task.sparePartQty === 'number' && task.sparePartQty >= 0) payload.sparePartQty = task.sparePartQty;
    if (task.lastCompletedBy) payload.lastCompletedBy = clampStr(task.lastCompletedBy, 120);
    await setDoc(doc(db, 'plantMaintenance', id), payload);
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeMaintenanceTask(taskId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(taskId);
  try {
    await deleteDoc(doc(db, 'plantMaintenance', id));
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.DELETE, `plantMaintenance/${id}`);
  }
}

export async function pushInventoryItem(item: InventoryItem): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(item.id);
  const path = `plantInventory/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      name: clampStr(item.name, 140),
      category: item.category,
      quantity: clampNum(Number(item.quantity || 0), 0, 10000000),
      minQuantity: clampNum(Number(item.minQuantity || 0), 0, 10000000),
      unit: clampStr(item.unit || 'قطعة', 40),
      ownerId: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (item.location) payload.location = clampStr(item.location, 120);
    await setDoc(doc(db, 'plantInventory', id), payload);
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeInventoryItem(itemId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(itemId);
  try {
    await deleteDoc(doc(db, 'plantInventory', id));
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.DELETE, `plantInventory/${id}`);
  }
}

export async function pushAlert(alert: PlantAlert): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(alert.id);
  const path = `plantAlerts/${id}`;
  try {
    await setDoc(doc(db, 'plantAlerts', id), {
      id,
      departmentId: safeId(alert.departmentId),
      level: alert.level,
      message: clampStr(alert.message, 500),
      timestamp: clampStr(alert.timestamp, 64),
      resolved: Boolean(alert.resolved),
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function pushAlertResolved(alertId: string, resolved: boolean): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  const id = safeId(alertId);
  try {
    await updateDoc(doc(db, 'plantAlerts', id), { resolved });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.UPDATE, `plantAlerts/${id}`);
  }
}

export async function pushPlantMeta(launcherId: number, launcherLayout: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isUserAuthorizedForSync(user)) return;
  try {
    await setDoc(doc(db, 'plantMeta', 'shared'), {
      launcherId: Math.min(50, Math.max(1, Math.round(launcherId))),
      launcherLayout: clampStr(launcherLayout || 'preset', 64),
      ownerId: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, 'plantMeta/shared');
  }
}

export async function pushPlantUser(plantUser: User): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(plantUser.id);
  const path = `plantUsers/${id}`;
  const normalizedEmail = normalizeEmail(plantUser.email);
  try {
    const payload: Record<string, unknown> = {
      id,
      name: clampStr(plantUser.name || 'User', 140),
      email: clampStr(normalizedEmail, 200),
      role: clampStr(plantUser.role || 'member', 64),
      title: clampStr(plantUser.title || '', 160),
      status: plantUser.status === 'disabled' ? 'disabled' : 'active',
      ownerId: fbUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (plantUser.departmentId) payload.departmentId = clampStr(plantUser.departmentId, 64);
    if (Array.isArray(plantUser.allowedDepartmentIds)) {
      payload.allowedDepartmentIds = plantUser.allowedDepartmentIds
        .filter((d) => typeof d === 'string' && d.length > 0)
        .slice(0, 60)
        .map((d) => clampStr(d, 64));
    }
    if (plantUser.avatar && plantUser.avatar.length <= 150000) {
      payload.avatar = plantUser.avatar;
    }
    if (plantUser.phone) payload.phone = clampStr(plantUser.phone, 40);
    if (plantUser.username) payload.username = clampStr(plantUser.username, 80);
    if (plantUser.passwordHash && isHashedPassword(plantUser.passwordHash)) {
      payload.passwordHash = plantUser.passwordHash;
    }
    if (plantUser.passwordUpdatedAt) {
      payload.passwordUpdatedAt = clampStr(plantUser.passwordUpdatedAt, 64);
    }
    if (typeof plantUser.passwordResetRequested === 'boolean') {
      payload.passwordResetRequested = plantUser.passwordResetRequested;
    }
    if (plantUser.authUid) {
      payload.authUid = clampStr(plantUser.authUid, 128);
    }
    if (typeof plantUser.pendingApproval === 'boolean') {
      payload.pendingApproval = plantUser.pendingApproval;
    }
    await setDoc(doc(db, 'plantUsers', id), payload);
    if (plantUser.authUid) {
      await syncPlantAuthLinkForUser(plantUser.authUid, id, plantUser, normalizedEmail);
    }
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushOwnProfileUpdate(plantUser: User): Promise<boolean> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return false;
  if (plantUser.avatar && plantUser.avatar.length > 150000) {
    throw new Error('حجم الصورة يتجاوز الحد المسموح للسحابة (150KB).');
  }
  const id = safeId(plantUser.id);
  const path = `plantUsers/${id}`;
  try {
    await updateDoc(doc(db, 'plantUsers', id), {
      name: clampStr(plantUser.name || 'User', 140),
      title: clampStr(plantUser.title || '', 160),
      phone: clampStr(plantUser.phone || '', 40),
      username: clampStr(plantUser.username || '', 80),
      avatar: plantUser.avatar || '',
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    if (isQuotaError(err)) throw err;
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('no document to update') || msg.includes('not-found')) {
      const admin = await isFirebaseAdmin(fbUser);
      if (admin) {
        await pushPlantUser({ ...plantUser, authUid: plantUser.authUid || fbUser.uid });
        return true;
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removePlantUser(userId: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(userId);
  try {
    await deleteDoc(doc(db, 'plantUsers', id));
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.DELETE, `plantUsers/${id}`);
  }
}

export async function pushPlantRole(role: RoleDefinition): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(role.id);
  const path = `plantRoles/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      name: clampStr(role.name || 'Role', 120),
      description: clampStr(role.description || '', 400),
      permissions: Array.isArray(role.permissions)
        ? role.permissions.filter((p) => typeof p === 'string').slice(0, 40).map((p) => clampStr(p, 64))
        : [],
      ownerId: fbUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (typeof role.isSystem === 'boolean') payload.isSystem = role.isSystem;
    if (role.color) payload.color = clampStr(role.color, 64);
    await setDoc(doc(db, 'plantRoles', id), payload);
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removePlantRole(roleId: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(roleId);
  try {
    await deleteDoc(doc(db, 'plantRoles', id));
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.DELETE, `plantRoles/${id}`);
  }
}

export async function pushCustomTable(tbl: CustomTable): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(tbl.id);
  const path = `plantCustomTables/${id}`;
  const columnsJson = JSON.stringify(Array.isArray(tbl.columns) ? tbl.columns : []);
  const rowsJson = JSON.stringify(Array.isArray(tbl.rows) ? tbl.rows : []);
  if (utf8ByteLength(columnsJson) > 48000) {
    throw new Error('Table columns exceed cloud size limit (48KB UTF-8).');
  }
  if (utf8ByteLength(rowsJson) > 480000) {
    throw new Error('Table rows exceed cloud size limit (480KB UTF-8). Please archive older rows.');
  }

  const isOwnedBySomeoneElse = Boolean(tbl.ownerId && tbl.ownerId !== fbUser.uid);
  if (isOwnedBySomeoneElse) {
    try {
      const updatePayload: Record<string, unknown> = {
        columnsJson,
        rowsJson,
        clientUpdatedAt: clampStr(tbl.updatedAt || new Date().toISOString(), 64),
        updatedAt: serverTimestamp(),
      };
      if (tbl.operationalDay) updatePayload.operationalDay = clampStr(tbl.operationalDay, 32);
      await updateDoc(doc(db, 'plantCustomTables', id), updatePayload);
      return;
    } catch (err) {
      if (isQuotaError(err)) throw err;
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  try {
    const payload: Record<string, unknown> = {
      id,
      title: clampStr(tbl.title || 'جدول مخصص', 200),
      targetDepartmentId: clampStr(tbl.targetDepartmentId || 'all', 64),
      columnsJson,
      rowsJson,
      createdBy: clampStr(tbl.createdBy || '', 140),
      createdAt: clampStr(tbl.createdAt || new Date().toISOString(), 64),
      clientUpdatedAt: clampStr(tbl.updatedAt || new Date().toISOString(), 64),
      ownerId: tbl.ownerId ? clampStr(tbl.ownerId, 128) : fbUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (tbl.operationalDay) payload.operationalDay = clampStr(tbl.operationalDay, 32);
    if (tbl.entryMode === 'columns' || tbl.entryMode === 'rows') payload.entryMode = tbl.entryMode;
    if (tbl.paramColId) payload.paramColId = clampStr(tbl.paramColId, 128);
    if (tbl.unitColId) payload.unitColId = clampStr(tbl.unitColId, 128);
    if (typeof tbl.lockStructure === 'boolean') payload.lockStructure = tbl.lockStructure;
    await setDoc(doc(db, 'plantCustomTables', id), payload);
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeCustomTable(tableId: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(tableId);
  try {
    await deleteDoc(doc(db, 'plantCustomTables', id));
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.DELETE, `plantCustomTables/${id}`);
  }
}

export async function pushArchivedTable(rec: ArchivedTableRecord): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(rec.id);
  const path = `plantArchivedTables/${id}`;
  const columnsJson = JSON.stringify(Array.isArray(rec.columns) ? rec.columns : []);
  const rowsJson = JSON.stringify(Array.isArray(rec.rows) ? rec.rows : []);
  if (utf8ByteLength(columnsJson) > 48000 || utf8ByteLength(rowsJson) > 480000) {
    throw new Error('Archived table exceeds cloud size limit (UTF-8).');
  }
  try {
    const payload: Record<string, unknown> = {
      id,
      tableId: clampStr(rec.tableId || id, 128),
      title: clampStr(rec.title || 'جدول مؤرشف', 200),
      departmentId: clampStr(rec.departmentId || 'all', 64),
      departmentName: clampStr(rec.departmentName || '', 160),
      operationalDay: clampStr(rec.operationalDay || '', 32),
      archivedAt: clampStr(rec.archivedAt || new Date().toISOString(), 64),
      columnsJson,
      rowsJson,
      createdBy: clampStr(rec.createdBy || '', 140),
      ownerId: rec.ownerId ? clampStr(rec.ownerId, 128) : fbUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (typeof rec.approved === 'boolean') payload.approved = rec.approved;
    if (rec.approvedBy) payload.approvedBy = clampStr(rec.approvedBy, 140);
    if (rec.approvedAt) payload.approvedAt = clampStr(rec.approvedAt, 64);
    await setDoc(doc(db, 'plantArchivedTables', id), payload);
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeArchivedTable(archiveId: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(archiveId);
  try {
    await deleteDoc(doc(db, 'plantArchivedTables', id));
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.DELETE, `plantArchivedTables/${id}`);
  }
}

export async function pushAppState(stateId: string, value: unknown): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) return;
  const id = safeId(stateId).slice(0, 64);
  const path = `plantAppState/${id}`;
  const docRef = doc(db, 'plantAppState', id);
  const payloadJson = JSON.stringify(value ?? null);
  const byteSize = utf8ByteLength(payloadJson);
  if (byteSize > 380000) {
    throw new Error(`plantAppState/${id} exceeds 380KB UTF-8 limit (${Math.round(byteSize / 1024)}KB).`);
  }
  const clientUpdatedAt = new Date().toISOString();
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        payloadJson,
        clientUpdatedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id,
        payloadJson,
        clientUpdatedAt,
        ownerId: fbUser.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isQuotaError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export interface SirenCloudPayload {
  activeSiren: SirenBroadcast | null;
  history: SirenBroadcast[];
  updatedAt?: string;
}

export function subscribeToPlantSiren(
  onUpdate: (payload: SirenCloudPayload) => void,
  onError?: (err: unknown) => void
): () => void {
  const fbUser = auth.currentUser;
  if (!fbUser || !isUserAuthorizedForSync(fbUser)) {
    return () => undefined;
  }
  const docRef = doc(db, 'plantAppState', 'sirenBroadcast');
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ activeSiren: null, history: [] });
        return;
      }
      const raw = snap.data()?.payloadJson;
      if (typeof raw !== 'string' || !raw) {
        onUpdate({ activeSiren: null, history: [] });
        return;
      }
      try {
        const parsed = JSON.parse(raw) as Partial<SirenCloudPayload>;
        const activeSiren =
          parsed?.activeSiren && typeof parsed.activeSiren === 'object' && parsed.activeSiren.id && parsed.activeSiren.active
            ? parsed.activeSiren
            : null;
        const history = Array.isArray(parsed?.history) ? parsed.history.slice(0, 20) : [];
        onUpdate({ activeSiren, history, updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : undefined });
      } catch {
        // Ignore malformed siren JSON
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function pushPlantSiren(
  activeSiren: SirenBroadcast | null,
  history: SirenBroadcast[]
): Promise<void> {
  const cleanActive = activeSiren
    ? {
        ...activeSiren,
        message: String(activeSiren.message || '').slice(0, 600),
        senderName: String(activeSiren.senderName || '').slice(0, 120),
        senderRole: String(activeSiren.senderRole || '').slice(0, 64),
      }
    : null;
  const cleanHistory = (Array.isArray(history) ? history : []).slice(0, 20).map((item) => ({
    ...item,
    message: String(item.message || '').slice(0, 600),
    senderName: String(item.senderName || '').slice(0, 120),
    senderRole: String(item.senderRole || '').slice(0, 64),
  }));
  await pushAppState('sirenBroadcast', {
    activeSiren: cleanActive,
    history: cleanHistory,
    updatedAt: new Date().toISOString(),
  });
}

export function getSyncErrorDisplay(err: unknown): string {
  return formatFirestoreErrorMessage(err);
}
