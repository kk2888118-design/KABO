import React, { useState, useEffect, useRef } from 'react';
import { INITIAL_DEPARTMENTS, INITIAL_USERS, INITIAL_READINGS, INITIAL_ALERTS, INITIAL_CUSTOM_TABLES } from './mockData';
import {
  Department,
  User,
  MeterReading,
  PlantAlert,
  CustomTable,
  ArchivedTableRecord,
  RoleDefinition,
  AuditLogEntry,
  PermissionKey,
  BrandingConfig,
  SirenBroadcast,
  SirenSeverity,
  ShiftHandover,
  MaintenanceTask,
  InventoryItem,
  DepartmentThresholds,
  MetricKey,
  MetricThreshold,
  WorkOrder,
  LibraryItem,
  EnergyCostConfig,
  AiBrainState,
} from './types';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  CloudSnapshotPayload,
  formatFirestoreErrorMessage,
  isFirebaseAdmin,
  isUserAuthorizedForSync,
  pullCloudWorkspace,
  pushAlert,
  pushAlertResolved,
  pushAppState,
  pushArchivedTable,
  pushCustomTable,
  pushDepartment,
  pushDepartmentImage,
  pushHandoverAccept,
  pushHandoverCreate,
  pushInventoryItem,
  pushMaintenanceTask,
  pushPlantMeta,
  pushPlantRole,
  pushPlantUser,
  pushOwnProfileUpdate,
  pushPlantSiren,
  pushReading,
  removeArchivedTable,
  removeCustomTable,
  removeInventoryItem,
  removeMaintenanceTask,
  removePlantRole,
  removePlantUser,
  resolveAndBindPlantUser,
  subscribeToPlantSiren,
} from './services/cloudSync';
import { sanitizeUserWithHash } from './utils/passwordHash';
import { evaluateReadingThresholds } from './utils/thresholds';
import { INITIAL_INVENTORY_ITEMS, INITIAL_MAINTENANCE_TASKS } from './utils/plantDefaults';
import { DEFAULT_ENERGY_CONFIG, INITIAL_LIBRARY_ITEMS } from './utils/libraryDefaults';
import { deleteLibraryFileBlob } from './utils/libraryFilesDb';
import {
  consumeProgrammaticPop,
  handleTopBackAction,
  hasActiveBackHandlers,
  registerBackHandler,
} from './utils/backButtonManager';
import { CloudSyncBar } from './components/CloudSyncBar';
import { MaintenanceCipView } from './components/MaintenanceCipView';
import { PublicLibraryView } from './components/PublicLibraryView';
import { WorkOrdersView } from './components/WorkOrdersView';
import { EnergyCostView } from './components/EnergyCostView';
import { QrCenterModal } from './components/QrCenterModal';
import { WhatsAppSummaryModal } from './components/WhatsAppSummaryModal';
import { FloatingAiWidget } from './components/FloatingAiWidget';
import { getOperationalDayKey, playAlertSound, resolveTableEntryConfig, stopSirenSound, unlockAudio } from './utils/plantUtils';
import {
  DEFAULT_ROLES,
  canAccessAllDepartments,
  canAccessDepartment,
  getAllowedDepartmentIds,
  getUserPermissions,
  hasPermission,
} from './utils/permissions';
import { LauncherLayoutId } from './components/LauncherEncyclopedia';
import { DEFAULT_BRANDING, Lang, getDeptDisplayName, getLocale } from './utils/i18n';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { DepartmentView } from './components/DepartmentView';
import { AiAssistant } from './components/AiAssistant';
import { AiTrainingCenterView } from './components/AiTrainingCenterView';
import { UserManagement } from './components/UserManagement';
import { BackupManager } from './components/BackupManager';
import { ReportsView } from './components/ReportsView';
import { ProfileView } from './components/ProfileView';
import { INITIAL_AI_BRAIN_STATE, buildPlantIntelligenceSnapshot } from './utils/plantIntelligence';
import { SettingsView, THEMES, STYLES, ThemeMode, DARK_THEMES, LIGHT_THEMES, ThemeStylePreset } from './components/SettingsView';
import { LoginView } from './components/LoginView';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { SirenOverlay } from './components/SirenOverlay';
import { SirenBroadcastModal } from './components/SirenBroadcastModal';
import { AlertTriangle, Bell, Clock, Lock, RefreshCw, Search, Siren, Users, Volume2, X } from 'lucide-react';

function safeLoadArray<T>(key: string, fallback: T[]): T[] {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return fallback;
    return parsed.filter((item): item is T => item !== null && typeof item === 'object');
  } catch {
    return fallback;
  }
}

function sanitizeCustomTables(raw: unknown): CustomTable[] {
  if (!Array.isArray(raw)) return INITIAL_CUSTOM_TABLES;
  return raw
    .filter((tbl): tbl is Record<string, any> => !!tbl && typeof tbl === 'object' && typeof tbl.id === 'string')
    .map((tbl) => {
      const safeCols = Array.isArray(tbl.columns)
        ? tbl.columns
            .map((c: any, idx: number) => {
              if (!c || typeof c !== 'object') return null;
              const name = c.name != null && String(c.name).trim() !== '' ? String(c.name) : `عمود ${idx + 1}`;
              const id = c.id != null && String(c.id).trim() !== '' ? String(c.id) : `col_${idx + 1}`;
              const type: 'number' | 'text' = c.type === 'number' ? 'number' : 'text';
              return {
                id,
                name,
                type,
                ...(c.formula ? { formula: String(c.formula) } : {}),
                ...(typeof c.min === 'number' && Number.isFinite(c.min) ? { min: c.min } : {}),
                ...(typeof c.max === 'number' && Number.isFinite(c.max) ? { max: c.max } : {}),
                ...(c.recordedBy ? { recordedBy: String(c.recordedBy) } : {}),
                ...(c.recordedAt ? { recordedAt: String(c.recordedAt) } : {}),
                ...(c.recordedUnit ? { recordedUnit: String(c.recordedUnit) } : {}),
              };
            })
            .filter((c): c is NonNullable<typeof c> => c !== null)
        : [];

      const finalCols = safeCols.length > 0 ? safeCols : [{ id: 'col_1', name: 'البيان', type: 'text' as const }];

      const safeRows = Array.isArray(tbl.rows)
        ? tbl.rows.filter((r: any): r is Record<string, any> => !!r && typeof r === 'object')
        : [];

      return {
        id: tbl.id,
        title: typeof tbl.title === 'string' && tbl.title.trim() ? tbl.title : 'جدول مخصص',
        ...(typeof tbl.description === 'string' && tbl.description.trim()
          ? { description: tbl.description.trim() }
          : {}),
        targetDepartmentId: typeof tbl.targetDepartmentId === 'string' && tbl.targetDepartmentId.trim() ? tbl.targetDepartmentId : 'all',
        columns: finalCols,
        rows: safeRows,
        createdBy: typeof tbl.createdBy === 'string' ? tbl.createdBy : 'إدارة البيانات',
        createdAt: typeof tbl.createdAt === 'string' ? tbl.createdAt : new Date().toISOString(),
        ...(typeof tbl.operationalDay === 'string' && tbl.operationalDay.trim()
          ? { operationalDay: tbl.operationalDay.trim() }
          : {}),
        ...(tbl.entryMode === 'columns' || tbl.entryMode === 'rows'
          ? { entryMode: tbl.entryMode }
          : {}),
        ...(typeof tbl.paramColId === 'string' && tbl.paramColId.trim()
          ? { paramColId: tbl.paramColId.trim() }
          : {}),
        ...(typeof tbl.unitColId === 'string' && tbl.unitColId.trim()
          ? { unitColId: tbl.unitColId.trim() }
          : {}),
        ...(typeof tbl.lockStructure === 'boolean' ? { lockStructure: tbl.lockStructure } : {}),
      };
    });
}

function dedupeLibraryItems(list: LibraryItem[]): LibraryItem[] {
  const seenIds = new Set<string>();
  const seenExact = new Set<string>();
  const out: LibraryItem[] = [];
  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const baseId = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `lib-item-${idx}`;
    const titleSig = typeof item.title === 'string' ? item.title.trim().toLowerCase() : '';
    const exactSig = `${baseId}::${titleSig}`;
    if (seenExact.has(exactSig)) {
      return;
    }
    seenExact.add(exactSig);
    let uniqueId = baseId;
    if (seenIds.has(uniqueId)) {
      let suffix = 1;
      uniqueId = `${baseId}-${idx}`;
      while (seenIds.has(uniqueId)) {
        uniqueId = `${baseId}-${idx}-${suffix++}`;
      }
    }
    seenIds.add(uniqueId);
    out.push(uniqueId === item.id ? item : { ...item, id: uniqueId });
  });
  return out;
}

export default function App() {
  const [departments, setDepartments] = useState<Department[]>(() => {
    const loaded = safeLoadArray<Department>('ro_kabo_departments', INITIAL_DEPARTMENTS).filter(
      (d) => typeof d.id === 'string' && typeof d.name === 'string'
    );
    const baseList = loaded.length > 0 ? loaded : INITIAL_DEPARTMENTS;
    const list = baseList.map((d) =>
      d.id === 'design' && d.name === 'قسم التصميم والهندسة'
        ? {
            ...d,
            name: 'إدارة البيانات',
            code: d.code === 'DES-01' ? 'DATA-01' : d.code,
          }
        : d
    );
    try {
      if (localStorage.getItem('ro_kabo_only_founder_v1') !== '1') {
        return list.map((d) => ({ ...d, supervisorId: 'f1', memberIds: [] }));
      }
    } catch {
      // ignore
    }
    return list;
  });
  const [users, setUsers] = useState<User[]>(() => {
    const kaboUser: User = {
      id: 'kabo-founder-1',
      name: 'KABO',
      username: 'kabo',
      email: 'kk2888118@gmail.com',
      role: 'founder',
      title: 'مدير المحطة والمؤسس',
      departmentId: 'design',
      status: 'active',
    };
    const loaded = safeLoadArray<User>('ro_kabo_users', [kaboUser]).filter(
      (u) => typeof u.id === 'string' && typeof u.name === 'string'
    );
    return loaded.length > 0 ? loaded : [kaboUser];
  });
  const [readings, setReadings] = useState<MeterReading[]>(() =>
    safeLoadArray<MeterReading>('ro_kabo_readings', INITIAL_READINGS).filter(r => typeof r.id === 'string' && typeof r.departmentId === 'string')
  );
  const [alerts, setAlerts] = useState<PlantAlert[]>(() =>
    safeLoadArray<PlantAlert>('ro_kabo_alerts', INITIAL_ALERTS).filter(a => typeof a.id === 'string')
  );
  const [customTables, setCustomTables] = useState<CustomTable[]>(() => {
    try {
      const saved = localStorage.getItem('ro_kabo_custom_tables');
      if (!saved) return INITIAL_CUSTOM_TABLES;
      const parsed = JSON.parse(saved);
      const sanitized = sanitizeCustomTables(parsed);
      const migrated = localStorage.getItem('ro_kabo_simple_tables_v2') === '1';
      if (!migrated) {
        const legacyIds = new Set(['tbl-pdf-1', 'tbl-pdf-2']);
        const hasOnlyLegacyOrIncludesLegacy = sanitized.some(
          (t) =>
            legacyIds.has(t.id) ||
            t.title.startsWith('Veolia Daily Log Sheet') ||
            t.title.startsWith('SWRO UNITS | SWRO UNIT #3')
        );
        localStorage.setItem('ro_kabo_simple_tables_v2', '1');
        if (hasOnlyLegacyOrIncludesLegacy) {
          const customUserTables = sanitized.filter(
            (t) =>
              !legacyIds.has(t.id) &&
              !t.title.startsWith('Veolia Daily Log Sheet') &&
              !t.title.startsWith('SWRO UNITS | SWRO UNIT #3')
          );
          const existingIds = new Set(customUserTables.map((t) => t.id));
          const freshDefaults = (INITIAL_CUSTOM_TABLES as CustomTable[]).filter(
            (t) => !existingIds.has(t.id)
          );
          return [...freshDefaults, ...customUserTables];
        }
      }
      return sanitized;
    } catch {
      return INITIAL_CUSTOM_TABLES;
    }
  });

  const [archivedTables, setArchivedTables] = useState<ArchivedTableRecord[]>(() =>
    safeLoadArray<ArchivedTableRecord>('ro_kabo_archived_tables', []).filter(
      (a) => typeof a.id === 'string' && typeof a.title === 'string'
    )
  );
  const [roles, setRoles] = useState<RoleDefinition[]>(() => {
    const loaded = safeLoadArray<RoleDefinition>('ro_kabo_roles', DEFAULT_ROLES).filter(
      (r) => typeof r.id === 'string' && typeof r.name === 'string' && Array.isArray(r.permissions)
    );
    if (loaded.length === 0) return DEFAULT_ROLES;
    const upgraded = loaded.map((r) => {
      let nextPerms = r.permissions;
      if ((r.id === 'founder' || r.id === 'manager') && !nextPerms.includes('departments.view_all')) {
        nextPerms = [...nextPerms, 'departments.view_all' as PermissionKey];
      }
      if ((r.id === 'founder' || r.id === 'manager') && !nextPerms.includes('departments.manage')) {
        nextPerms = [...nextPerms, 'departments.manage' as PermissionKey];
      }
      if (r.id === 'founder' && !nextPerms.includes('departments.image')) {
        nextPerms = [...nextPerms, 'departments.image' as PermissionKey];
      }
      if (r.id === 'founder' && !nextPerms.includes('ai.training')) {
        nextPerms = [...nextPerms, 'ai.training' as PermissionKey];
      }
      if (r.id === 'founder' && !nextPerms.includes('founder.view')) {
        nextPerms = [...nextPerms, 'founder.view' as PermissionKey];
      }
      if (
        (r.id === 'founder' || r.id === 'manager' || nextPerms.includes('settings.manage')) &&
        !nextPerms.includes('settings.view')
      ) {
        nextPerms = [...nextPerms, 'settings.view' as PermissionKey];
      }
      return nextPerms === r.permissions ? r : { ...r, permissions: nextPerms };
    });
    const ownDeptMigrated = (() => {
      try {
        return localStorage.getItem('ro_kabo_own_dept_perm_v1') === '1';
      } catch {
        return false;
      }
    })();
    const finalUpgraded = ownDeptMigrated
      ? upgraded
      : upgraded.map((r) => {
          if (
            (r.id === 'operator' || r.id === 'technician' || r.id === 'member') &&
            !r.permissions.includes('departments.view_all') &&
            !r.permissions.includes('departments.view_own_only')
          ) {
            return {
              ...r,
              permissions: [...r.permissions, 'departments.view_own_only' as PermissionKey],
            };
          }
          return r;
        });
    if (!ownDeptMigrated) {
      try {
        localStorage.setItem('ro_kabo_own_dept_perm_v1', '1');
      } catch {
        // ignore
      }
    }
    const existingIds = new Set(finalUpgraded.map((r) => r.id));
    const missingDefaults = DEFAULT_ROLES.filter((dr) => !existingIds.has(dr.id));
    return missingDefaults.length > 0 ? [...finalUpgraded, ...missingDefaults] : finalUpgraded;
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    safeLoadArray<AuditLogEntry>('ro_kabo_audit_logs', []).filter(
      (l) => typeof l.id === 'string' && typeof l.action === 'string'
    )
  );

  // ---- New Modules State: Shift Handovers, Maintenance/CIP, Inventory, Thresholds ----
  const [handovers, setHandovers] = useState<ShiftHandover[]>(() =>
    safeLoadArray<ShiftHandover>('ro_kabo_handovers', [])
  );
  const [maintenanceTasks, setMaintenanceTasks] = useState<MaintenanceTask[]>(() =>
    safeLoadArray<MaintenanceTask>('ro_kabo_maintenance_tasks', INITIAL_MAINTENANCE_TASKS)
  );
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>(() =>
    safeLoadArray<InventoryItem>('ro_kabo_inventory_items', INITIAL_INVENTORY_ITEMS)
  );
  const [thresholds, setThresholds] = useState<DepartmentThresholds>(() => {
    try {
      const raw = localStorage.getItem('ro_kabo_thresholds');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(() =>
    safeLoadArray<WorkOrder>('ro_kabo_work_orders', [])
  );
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>(() =>
    dedupeLibraryItems(safeLoadArray<LibraryItem>('ro_kabo_library_items', INITIAL_LIBRARY_ITEMS))
  );
  const [energyConfig, setEnergyConfig] = useState<EnergyCostConfig>(() => {
    try {
      const raw = localStorage.getItem('ro_kabo_energy_config');
      if (!raw) return DEFAULT_ENERGY_CONFIG;
      return { ...DEFAULT_ENERGY_CONFIG, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_ENERGY_CONFIG;
    }
  });
  const [showQrModal, setShowQrModal] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [aiEnabled, setAiEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('ro_kabo_ai_enabled');
      return raw !== null ? raw === 'true' : true;
    } catch {
      return true;
    }
  });
  const [aiBrain, setAiBrain] = useState<AiBrainState>(() => {
    try {
      const raw = localStorage.getItem('ro_kabo_ai_brain');
      if (!raw) return INITIAL_AI_BRAIN_STATE;
      const parsed = JSON.parse(raw);
      return {
        ...INITIAL_AI_BRAIN_STATE,
        ...(parsed && typeof parsed === 'object' ? parsed : {}),
        lessons: Array.isArray(parsed?.lessons) ? parsed.lessons : [],
        screenProfiles: Array.isArray(parsed?.screenProfiles) ? parsed.screenProfiles : [],
        courses: parsed?.courses && typeof parsed.courses === 'object' && !Array.isArray(parsed.courses) ? parsed.courses : {},
        reports: Array.isArray(parsed?.reports) ? parsed.reports : [],
      };
    } catch {
      return INITIAL_AI_BRAIN_STATE;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('ro_kabo_ai_enabled', String(aiEnabled));
    } catch {
      // ignore storage errors
    }
  }, [aiEnabled]);

  // ---- Firebase Auth & Cloud Sync State ----
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [fbAdmin, setFbAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const autoPulledUidRef = useRef<string | null>(null);
  const cloudHydratedRef = useRef(false);
  const lastPushedStateRef = useRef<Record<string, string>>({});
  const applyCloudSnapshotRef = useRef<((snap: CloudSnapshotPayload) => void) | null>(null);
  const usersRef = useRef<User[]>(users);

  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  const safeSaveStorage = (key: string, value: string): boolean => {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  };

  const persistUsersNow = (next: User[]): boolean => {
    usersRef.current = next;
    const saved = safeSaveStorage('ro_kabo_users', JSON.stringify(next));
    if (!saved) {
      setSyncError(
        lang === 'en'
          ? 'Browser storage is full; could not save users locally. Connect Google Cloud Sync or clear old files.'
          : 'ذاكرة المتصفح ممتلئة ولم يتم حفظ التعديلات محلياً. اربط حساب Google للمزامنة السحابية أو امسح بعض الملفات القديمة.'
      );
    }
    return saved;
  };

  const mergeUsersPreferNewest = (localUsers: User[], remoteUsers: User[]): User[] => {
    const deletedIds = new Set(safeLoadArray<string>('ro_kabo_deleted_user_ids', []));
    const parseTs = (u: User) => {
      const t = u.passwordUpdatedAt ? Date.parse(u.passwordUpdatedAt) : NaN;
      return Number.isFinite(t) ? t : 0;
    };
    const hasHash = (u: User) => Boolean(u.passwordHash && u.passwordHash.length > 0);
    const map = new Map<string, User>();
    localUsers.forEach((u) => {
      if (!deletedIds.has(u.id)) map.set(u.id, u);
    });
    remoteUsers.forEach((remote) => {
      if (deletedIds.has(remote.id)) return;
      const local = map.get(remote.id);
      if (!local) {
        map.set(remote.id, remote);
        return;
      }
      const localTs = parseTs(local);
      const remoteTs = parseTs(remote);
      const accessChanged =
        local.role !== remote.role ||
        Boolean(local.pendingApproval) !== Boolean(remote.pendingApproval) ||
        (local.status || 'active') !== (remote.status || 'active') ||
        (local.departmentId || '') !== (remote.departmentId || '') ||
        JSON.stringify(local.allowedDepartmentIds || []) !== JSON.stringify(remote.allowedDepartmentIds || []);
      if (remoteTs > localTs) {
        map.set(remote.id, { ...remote, authUid: remote.authUid || local.authUid });
      } else if (remoteTs === localTs && (accessChanged || (hasHash(remote) && !hasHash(local)))) {
        map.set(remote.id, { ...remote, authUid: remote.authUid || local.authUid });
      } else if (!local.authUid && remote.authUid) {
        map.set(remote.id, { ...local, authUid: remote.authUid });
      }
    });
    return Array.from(map.values());
  };

  const customTablesRef = useRef<CustomTable[]>(customTables);
  const archivedTablesRef = useRef<ArchivedTableRecord[]>(archivedTables);

  useEffect(() => {
    customTablesRef.current = customTables;
  }, [customTables]);

  useEffect(() => {
    archivedTablesRef.current = archivedTables;
  }, [archivedTables]);

  const persistCustomTablesNow = (next: CustomTable[]): boolean => {
    customTablesRef.current = next;
    const saved = safeSaveStorage('ro_kabo_custom_tables', JSON.stringify(next));
    if (!saved) {
      setSyncError(
        lang === 'en'
          ? 'Browser storage is full; could not save tables locally. Connect Google Cloud Sync to keep your tables safe.'
          : 'ذاكرة المتصفح ممتلئة ولم يتم حفظ الجداول محلياً. اربط حساب Google للمزامنة السحابية لحفظ الجداول.'
      );
    }
    return saved;
  };

  const persistArchivedTablesNow = (next: ArchivedTableRecord[]): boolean => {
    archivedTablesRef.current = next;
    return safeSaveStorage('ro_kabo_archived_tables', JSON.stringify(next));
  };

  const mergeCustomTablesPreferNewest = (localList: CustomTable[], remoteList: CustomTable[]): CustomTable[] => {
    const parseTs = (t: CustomTable) => {
      const v = Date.parse(t.updatedAt || t.createdAt || '');
      return Number.isFinite(v) ? v : 0;
    };
    const map = new Map<string, CustomTable>();
    localList.forEach((t) => map.set(t.id, t));
    remoteList.forEach((remote) => {
      const local = map.get(remote.id);
      if (!local) {
        map.set(remote.id, remote);
        return;
      }
      if (parseTs(remote) >= parseTs(local)) {
        map.set(remote.id, remote);
      }
    });
    return Array.from(map.values()).sort((a, b) => (parseTs(a) < parseTs(b) ? 1 : -1));
  };

  const mergeArchivedTablesPreferNewest = (
    localList: ArchivedTableRecord[],
    remoteList: ArchivedTableRecord[]
  ): ArchivedTableRecord[] => {
    const map = new Map<string, ArchivedTableRecord>();
    localList.forEach((a) => map.set(a.id, a));
    remoteList.forEach((remote) => {
      const local = map.get(remote.id);
      if (!local) {
        map.set(remote.id, remote);
        return;
      }
      if (remote.approved && !local.approved) {
        map.set(remote.id, remote);
      } else if (Date.parse(remote.approvedAt || remote.archivedAt || '') >= Date.parse(local.approvedAt || local.archivedAt || '')) {
        map.set(remote.id, remote);
      }
    });
    return Array.from(map.values()).sort((a, b) => (a.archivedAt < b.archivedAt ? 1 : -1));
  };

  const reportFirestoreError = (err: unknown, contextLabel?: string): string => {
    const formatted = formatFirestoreErrorMessage(err);
    const full = contextLabel ? `${contextLabel}: ${formatted}` : formatted;
    setSyncError(full);
    return full;
  };

  const syncCustomTableToCloud = (tbl: CustomTable) => {
    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      pushCustomTable(tbl).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Table save failed' : 'فشل حفظ الجدول في Firestore');
      });
    }
  };

  const syncArchivedTableToCloud = (rec: ArchivedTableRecord) => {
    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      pushArchivedTable(rec).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Archive save failed' : 'فشل حفظ الأرشيف في Firestore');
      });
    }
  };

  const applyResolvedPlantUser = (resolvedUser: User, activateSession = true) => {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === resolvedUser.id);
      const next = exists
        ? prev.map((u) => (u.id === resolvedUser.id ? { ...u, ...resolvedUser } : u))
        : [resolvedUser, ...prev];
      persistUsersNow(next);
      return next;
    });
    setCurrentUser(resolvedUser);
    syncActiveDeptForUser(resolvedUser);
    if (activateSession) {
      setIsAuthenticated(true);
      try {
        localStorage.setItem('ro_kabo_auth_session', resolvedUser.id);
        sessionStorage.removeItem('ro_kabo_auth_session');
      } catch {
        // ignore storage errors
      }
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        if (!isUserAuthorizedForSync(user)) {
          setFbAdmin(false);
          autoPulledUidRef.current = null;
          cloudHydratedRef.current = false;
          setSyncError(
            lang === 'en'
              ? 'Firebase account email is not verified.'
              : 'البريد الإلكتروني لحساب Firebase غير موثق.'
          );
          return;
        }
        try {
          const admin = await isFirebaseAdmin(user);
          setFbAdmin(admin);
          if (autoPulledUidRef.current !== user.uid) {
            autoPulledUidRef.current = user.uid;
            setCloudSyncing(true);
            const resolvedUser = await resolveAndBindPlantUser(user, { allowMissingForAdmin: admin });
            if (resolvedUser) {
              applyResolvedPlantUser(resolvedUser, true);
            }
            const snap = await pullCloudWorkspace(user, admin, resolvedUser);
            applyCloudSnapshotRef.current?.(snap);
            cloudHydratedRef.current = true;
            setSyncError(null);
            setLastSyncedAt(
              new Date().toLocaleTimeString(document.documentElement.lang === 'en' ? 'en-US' : 'ar-SA', {
                hour: '2-digit',
                minute: '2-digit',
              })
            );
          }
        } catch (err) {
          autoPulledUidRef.current = null;
          cloudHydratedRef.current = false;
          const formatted = reportFirestoreError(
            err,
            lang === 'en' ? 'Session sync failed' : 'فشل مزامنة الجلسة مع Firestore'
          );
          const lower = formatted.toLowerCase();
          if (lower.includes('تعطيل') || lower.includes('disabled') || lower.includes('لا يوجد مستخدم مطابق')) {
            setIsAuthenticated(false);
            try {
              localStorage.removeItem('ro_kabo_auth_session');
              sessionStorage.removeItem('ro_kabo_auth_session');
            } catch {
              // ignore
            }
            await signOut(auth).catch(() => {});
          }
        } finally {
          setCloudSyncing(false);
        }
      } else {
        setFbAdmin(false);
        autoPulledUidRef.current = null;
        cloudHydratedRef.current = false;
        lastPushedStateRef.current = {};
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    safeSaveStorage('ro_kabo_handovers', JSON.stringify(handovers));
  }, [handovers]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_maintenance_tasks', JSON.stringify(maintenanceTasks));
  }, [maintenanceTasks]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_inventory_items', JSON.stringify(inventoryItems));
  }, [inventoryItems]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_thresholds', JSON.stringify(thresholds));
  }, [thresholds]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_work_orders', JSON.stringify(workOrders));
  }, [workOrders]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_library_items', JSON.stringify(libraryItems));
  }, [libraryItems]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_energy_config', JSON.stringify(energyConfig));
  }, [energyConfig]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_ai_brain', JSON.stringify(aiBrain));
  }, [aiBrain]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_departments', JSON.stringify(departments));
  }, [departments]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_readings', JSON.stringify(readings));
  }, [readings]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_alerts', JSON.stringify(alerts));
  }, [alerts]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_custom_tables', JSON.stringify(customTables));
  }, [customTables]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_archived_tables', JSON.stringify(archivedTables));
  }, [archivedTables]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_roles', JSON.stringify(roles));
  }, [roles]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  // Automatic 24-hour archiving at 06:00 AM operational day rollover
  const runDailyArchiveCheck = (forceAll = false): number => {
    const currentOpDay = getOperationalDayKey(new Date());
    const newArchives: ArchivedTableRecord[] = [];
    let changed = false;

    const updatedTables = customTables.map((tbl) => {
      // Warehouse tables are templates and are never auto-cleared
      if (tbl.targetDepartmentId === 'warehouse') {
        return tbl;
      }

      const tableOpDay = tbl.operationalDay || currentOpDay;
      const isDayEnded = tableOpDay < currentOpDay;
      const shouldArchive = forceAll || isDayEnded;

      if (!shouldArchive) {
        if (!tbl.operationalDay) {
          changed = true;
          return { ...tbl, operationalDay: currentOpDay };
        }
        return tbl;
      }

      const safeCols = Array.isArray(tbl.columns) ? tbl.columns : [];
      const safeRows = Array.isArray(tbl.rows) ? tbl.rows : [];
      const cfg = resolveTableEntryConfig({
        columns: safeCols,
        rows: safeRows,
        entryMode: tbl.entryMode,
        paramColId: tbl.paramColId,
        unitColId: tbl.unitColId,
      });
      const rowParam = cfg.mode === 'rows';
      const baseColSet = new Set(cfg.baseColIds);
      const hasReadings = rowParam
        ? safeCols.some((c) => !baseColSet.has(c.id))
        : safeRows.length > 0;

      if (hasReadings) {
        const deptName =
          tbl.targetDepartmentId === 'all'
            ? 'جميع الأقسام'
            : departments.find((d) => d.id === tbl.targetDepartmentId)?.name || tbl.targetDepartmentId;

        newArchives.push({
          id: `arch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          tableId: tbl.id,
          title: tbl.title,
          departmentId: tbl.targetDepartmentId,
          departmentName: deptName,
          operationalDay: tableOpDay,
          archivedAt: new Date().toISOString(),
          columns: safeCols,
          rows: safeRows,
          createdBy: tbl.createdBy,
        });

        changed = true;
        if (rowParam) {
          const baseCols = safeCols.filter((c) => baseColSet.has(c.id));
          const resetRows = safeRows.map((r) => {
            const kept: Record<string, any> = {};
            baseColSet.forEach((cid) => {
              if (r[cid] !== undefined) kept[cid] = r[cid];
            });
            return kept;
          });
          return { ...tbl, columns: baseCols, rows: resetRows, operationalDay: currentOpDay };
        }
        return { ...tbl, rows: [], operationalDay: currentOpDay };
      }

      if (tbl.operationalDay !== currentOpDay) {
        changed = true;
        return { ...tbl, operationalDay: currentOpDay };
      }
      return tbl;
    });

    if (newArchives.length > 0) {
      const nextArchives = [...newArchives, ...archivedTablesRef.current];
      persistArchivedTablesNow(nextArchives);
      setArchivedTables(nextArchives);
      newArchives.forEach((a) => syncArchivedTableToCloud(a));
    }
    if (changed) {
      const stamped = updatedTables.map((t, idx) =>
        t !== customTables[idx] ? { ...t, updatedAt: new Date().toISOString() } : t
      );
      persistCustomTablesNow(stamped);
      setCustomTables(stamped);
      stamped.forEach((t, idx) => {
        if (t !== customTables[idx]) syncCustomTableToCloud(t);
      });
    }
    return newArchives.length;
  };

  useEffect(() => {
    // Check right away on load and then every minute for the 06:00 AM rollover
    runDailyArchiveCheck(false);
    const interval = setInterval(() => {
      runDailyArchiveCheck(false);
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, [customTables]);

  // Language state (AR / EN) persisted globally
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('ro_kabo_lang');
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  useEffect(() => {
    safeSaveStorage('ro_kabo_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const toggleLang = () => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));

  // Founder Branding & Welcome configuration
  const [branding, setBranding] = useState<BrandingConfig>(() => {
    try {
      const saved = localStorage.getItem('ro_kabo_branding');
      if (!saved) return DEFAULT_BRANDING;
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_BRANDING, ...parsed };
      }
      return DEFAULT_BRANDING;
    } catch {
      return DEFAULT_BRANDING;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('ro_kabo_branding', JSON.stringify(branding));
    } catch {
      // Ignore quota errors silently
    }
  }, [branding]);

  // Auth session (supports Remember Me via localStorage vs sessionStorage)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const remembered = localStorage.getItem('ro_kabo_auth_session');
      const sessionOnly = sessionStorage.getItem('ro_kabo_auth_session');
      return Boolean(remembered || sessionOnly);
    } catch {
      return false;
    }
  });
  const [showWelcome, setShowWelcome] = useState<boolean>(false);

  // Current logged in user (restored from session if Remember Me / active tab)
  const [currentUser, setCurrentUser] = useState<User>(() => {
    let sessionId: string | null = null;
    try {
      sessionId =
        localStorage.getItem('ro_kabo_auth_session') ||
        sessionStorage.getItem('ro_kabo_auth_session');
    } catch {
      sessionId = null;
    }
    const allUsers = safeLoadArray<User>('ro_kabo_users', INITIAL_USERS);
    if (sessionId) {
      const found = allUsers.find(
        (u) => u.id === sessionId && u.status !== 'disabled'
      );
      if (found) return found;
    }
    return allUsers[0] || INITIAL_USERS[0];
  });

  // Navigation state
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [activeDepartmentId, setActiveDepartmentId] = useState<string>('swro');
  const [designTargetDeptId, setDesignTargetDeptId] = useState<string | null>(null);
  const [reportsRequestedTab, setReportsRequestedTab] = useState<'archive' | 'readings' | 'data-management' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Settings: Mode (Dark/Light), Themes (10 each), and Styles (Persisted in localStorage)
  const [currentMode, setCurrentMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('ro_kabo_mode');
      return saved === 'light' || saved === 'dark' ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [currentTheme, setCurrentTheme] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('ro_kabo_theme');
      if (saved && THEMES.some((t) => t.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'sea';
  });
  const [currentStyle, setCurrentStyle] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('ro_kabo_style');
      if (saved && STYLES.some((s) => s.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'compact';
  });

  const activeTheme =
    THEMES.find((t) => t.id === currentTheme) ||
    (currentMode === 'light' ? LIGHT_THEMES[0] : DARK_THEMES[0]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_mode', activeTheme.mode);
    if (currentMode !== activeTheme.mode) {
      setCurrentMode(activeTheme.mode);
    }
  }, [activeTheme.mode, currentMode]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_theme', activeTheme.id);
  }, [activeTheme.id]);

  useEffect(() => {
    safeSaveStorage('ro_kabo_style', currentStyle);
  }, [currentStyle]);

  // Apply chosen UI display style to the ENTIRE app immediately
  useEffect(() => {
    document.documentElement.setAttribute('data-ui-style', currentStyle);
  }, [currentStyle]);

  // Apply chosen Day/Night mode & colors to the ENTIRE app immediately
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme-mode', activeTheme.mode);
    root.style.setProperty('--app-bg', activeTheme.bg);
    root.style.setProperty('--app-card', activeTheme.card);
    root.style.setProperty('--app-card-alt', activeTheme.cardAlt);
    root.style.setProperty('--app-border', activeTheme.border);
    root.style.setProperty('--app-text', activeTheme.text);
    root.style.setProperty('--app-muted', activeTheme.muted);
    root.style.setProperty('--app-input-bg', activeTheme.inputBg);
    root.style.setProperty('--app-accent', activeTheme.accent);
    root.style.setProperty('--app-accent-text', activeTheme.accentText);
  }, [activeTheme]);

  // Phone / browser back button support (restores view + deptId, closes open overlays)
  useEffect(() => {
    try {
      if (!window.history.state || !window.history.state.view) {
        window.history.replaceState({ view: 'dashboard', deptId: undefined }, '');
      }
    } catch {
      // Ignore history API restrictions in sandboxed contexts
    }

    const handlePopState = (e: PopStateEvent) => {
      if (consumeProgrammaticPop()) {
        return;
      }

      if (hasActiveBackHandlers()) {
        handleTopBackAction();
        return;
      }

      setMobileMenuOpen(false);
      setShowAlertsModal(false);
      setShowSirenModal(false);
      setShowQrModal(false);
      setShowWhatsAppModal(false);
      setShowUserSwitcherModal(false);

      if (e.state && e.state.view) {
        setActiveView(e.state.view);
        if (e.state.deptId) {
          setActiveDepartmentId(e.state.deptId);
        }
      } else {
        setActiveView('dashboard');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Shared Launcher Preset ID (1..50) persisted locally and synced with server when available
  const [launcherId, setLauncherId] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('ro_kabo_active_launcher_id'));
      return Number.isInteger(saved) && saved >= 1 && saved <= 50 ? saved : 1;
    } catch {
      return 1;
    }
  });

  useEffect(() => {
    let active = true;
    fetch('/api/settings/launcher')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const n = Number(data.launcherId);
        if (Number.isInteger(n) && n >= 1 && n <= 50) {
          setLauncherId(n);
          try {
            localStorage.setItem('ro_kabo_active_launcher_id', String(n));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleSaveLauncherId = (id: number) => {
    const valid = Math.max(1, Math.min(50, Math.round(id)));
    setLauncherId(valid);
    try {
      localStorage.setItem('ro_kabo_active_launcher_id', String(valid));
    } catch {
      // ignore
    }
    fetch('/api/settings/launcher', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ launcherId: valid }),
    }).catch(() => undefined);
  };

  // Dedicated Encyclopedia Launcher Layout ('preset' uses the 50 presets grid/list style)
  const [launcherLayout, setLauncherLayout] = useState<LauncherLayoutId>(() => {
    try {
      const saved = localStorage.getItem('ro_kabo_launcher_layout');
      return (saved as LauncherLayoutId) || 'preset';
    } catch {
      return 'preset';
    }
  });

  const handleSaveLauncherLayout = (layoutId: LauncherLayoutId) => {
    setLauncherLayout(layoutId);
    try {
      localStorage.setItem('ro_kabo_launcher_layout', layoutId);
    } catch {
      // ignore
    }
  };

  const sanitizeBrandingForCloud = (b: BrandingConfig): BrandingConfig => {
    const out: BrandingConfig = { ...b };
    if (out.appLogo && out.appLogo.length > 110000) delete out.appLogo;
    if (out.loginLogo && out.loginLogo.length > 110000) delete out.loginLogo;
    if (out.welcomeImage && out.welcomeImage.length > 110000) delete out.welcomeImage;
    return out;
  };

  const applyCloudSnapshot = (snap: CloudSnapshotPayload) => {
    if (snap.departments.length > 0) {
      setDepartments((prev) =>
        prev.map((d) => {
          const remote = snap.departments.find((rd) => rd.id === d.id);
          const mediaImg = snap.departmentMedia[d.id];
          if (!remote && !mediaImg) return d;
          return {
            ...d,
            ...(remote
              ? {
                  name: remote.name || d.name,
                  code: remote.code || d.code,
                  description: remote.description ?? d.description,
                  unitCount: remote.unitCount || d.unitCount,
                }
              : {}),
            image: mediaImg || d.image,
          };
        })
      );
    }
    if (snap.readings.length > 0) setReadings(snap.readings);
    if (snap.handovers.length > 0) setHandovers(snap.handovers);
    if (snap.maintenance.length > 0) setMaintenanceTasks(snap.maintenance);
    if (snap.inventory.length > 0) setInventoryItems(snap.inventory);
    if (snap.alerts.length > 0) setAlerts(snap.alerts);
    if (snap.roles.length > 0) {
      setRoles((prev) => {
        const byId = new Map<string, RoleDefinition>();
        DEFAULT_ROLES.forEach((r) => byId.set(r.id, r));
        prev.forEach((r) => byId.set(r.id, r));
        snap.roles.forEach((r) => byId.set(r.id, r));
        return Array.from(byId.values()).map((r) => {
          let nextPerms = r.permissions;
          if ((r.id === 'founder' || r.id === 'manager') && !nextPerms.includes('departments.view_all')) {
            nextPerms = [...nextPerms, 'departments.view_all' as PermissionKey];
          }
          if ((r.id === 'founder' || r.id === 'manager') && !nextPerms.includes('departments.manage')) {
            nextPerms = [...nextPerms, 'departments.manage' as PermissionKey];
          }
          if (r.id === 'founder' && !nextPerms.includes('departments.image')) {
            nextPerms = [...nextPerms, 'departments.image' as PermissionKey];
          }
          if (r.id === 'founder' && !nextPerms.includes('ai.training')) {
            nextPerms = [...nextPerms, 'ai.training' as PermissionKey];
          }
          if (r.id === 'founder' && !nextPerms.includes('founder.view')) {
            nextPerms = [...nextPerms, 'founder.view' as PermissionKey];
          }
          if (
            (r.id === 'founder' || r.id === 'manager' || nextPerms.includes('settings.manage')) &&
            !nextPerms.includes('settings.view')
          ) {
            nextPerms = [...nextPerms, 'settings.view' as PermissionKey];
          }
          return nextPerms === r.permissions ? r : { ...r, permissions: nextPerms };
        });
      });
    }
    if (snap.users.length > 0 || snap.resolvedUser) {
      setUsers((prev) => {
        const incomingUsers = snap.resolvedUser
          ? [snap.resolvedUser, ...snap.users.filter((u) => u.id !== snap.resolvedUser?.id)]
          : snap.users;
        const merged = mergeUsersPreferNewest(prev, incomingUsers);
        persistUsersNow(merged);
        if (snap.resolvedUser) {
          setCurrentUser(merged.find((u) => u.id === snap.resolvedUser?.id) || snap.resolvedUser);
        } else {
          setCurrentUser((cur) => merged.find((u) => u.id === cur.id) || merged[0] || cur);
        }
        return merged;
      });
    }
    if (snap.customTables.length > 0) {
      setCustomTables((prev) => {
        const merged = mergeCustomTablesPreferNewest(prev, snap.customTables);
        persistCustomTablesNow(merged);
        return merged;
      });
    }
    if (snap.archivedTables.length > 0) {
      setArchivedTables((prev) => {
        const merged = mergeArchivedTablesPreferNewest(prev, snap.archivedTables);
        persistArchivedTablesNow(merged);
        return merged;
      });
    }
    if (snap.meta) {
      handleSaveLauncherId(snap.meta.launcherId);
      handleSaveLauncherLayout(snap.meta.launcherLayout as LauncherLayoutId);
    }

    const stateMap = snap.appState || {};
    if (Array.isArray(stateMap.workOrders?.value)) {
      const next = stateMap.workOrders.value as WorkOrder[];
      lastPushedStateRef.current.workOrders = JSON.stringify(next);
      setWorkOrders(next);
    }
    if (Array.isArray(stateMap.libraryItems?.value)) {
      const next = dedupeLibraryItems(stateMap.libraryItems.value as LibraryItem[]);
      lastPushedStateRef.current.libraryItems = JSON.stringify(next);
      setLibraryItems(next);
    }
    if (Array.isArray(stateMap.auditLogs?.value)) {
      const next = (stateMap.auditLogs.value as AuditLogEntry[]).slice(0, 150);
      lastPushedStateRef.current.auditLogs = JSON.stringify(next);
      setAuditLogs(next);
    }
    if (stateMap.thresholds?.value && typeof stateMap.thresholds.value === 'object' && !Array.isArray(stateMap.thresholds.value)) {
      const next = stateMap.thresholds.value as DepartmentThresholds;
      lastPushedStateRef.current.thresholds = JSON.stringify(next);
      setThresholds(next);
    }
    if (stateMap.energyConfig?.value && typeof stateMap.energyConfig.value === 'object' && !Array.isArray(stateMap.energyConfig.value)) {
      const next = { ...DEFAULT_ENERGY_CONFIG, ...(stateMap.energyConfig.value as Partial<EnergyCostConfig>) };
      lastPushedStateRef.current.energyConfig = JSON.stringify(next);
      setEnergyConfig(next);
    }
    if (stateMap.aiBrain?.value && typeof stateMap.aiBrain.value === 'object' && !Array.isArray(stateMap.aiBrain.value)) {
      const remoteBrain = stateMap.aiBrain.value as Partial<AiBrainState>;
      setAiBrain((prev) => {
        const merged: AiBrainState = {
          ...INITIAL_AI_BRAIN_STATE,
          ...prev,
          ...remoteBrain,
          lessons: Array.isArray(remoteBrain.lessons) ? remoteBrain.lessons : prev.lessons,
          screenProfiles: Array.isArray(remoteBrain.screenProfiles) ? remoteBrain.screenProfiles : prev.screenProfiles,
          courses: remoteBrain.courses && typeof remoteBrain.courses === 'object' && !Array.isArray(remoteBrain.courses) ? remoteBrain.courses : prev.courses,
          reports: Array.isArray(remoteBrain.reports) ? remoteBrain.reports : prev.reports,
        };
        lastPushedStateRef.current.aiBrain = JSON.stringify(merged);
        return merged;
      });
    }
    if (stateMap.sirenBroadcast?.value && typeof stateMap.sirenBroadcast.value === 'object' && !Array.isArray(stateMap.sirenBroadcast.value)) {
      const sirenState = stateMap.sirenBroadcast.value as { activeSiren?: SirenBroadcast | null; history?: SirenBroadcast[] };
      if (Array.isArray(sirenState.history)) {
        setSirenHistory(sirenState.history.slice(0, 30));
        try {
          localStorage.setItem('ro_kabo_siren_history', JSON.stringify(sirenState.history.slice(0, 30)));
        } catch {
          // ignore
        }
      }
      if (sirenState.activeSiren && sirenState.activeSiren.id && sirenState.activeSiren.active) {
        const incoming = sirenState.activeSiren;
        let storedDismissed: string | null = null;
        try {
          storedDismissed = localStorage.getItem('ro_kabo_dismissed_siren');
        } catch {
          // ignore
        }
        setActiveSiren(incoming);
        try {
          localStorage.setItem('ro_kabo_active_siren', JSON.stringify(incoming));
        } catch {
          // ignore
        }
        if (storedDismissed !== incoming.id) {
          setDismissedSirenId(null);
          try {
            localStorage.removeItem('ro_kabo_dismissed_siren');
          } catch {
            // ignore
          }
        }
      } else if (sirenState.activeSiren === null) {
        stopSirenSound();
        setActiveSiren(null);
        try {
          localStorage.removeItem('ro_kabo_active_siren');
        } catch {
          // ignore
        }
      }
    }
    if (stateMap.branding?.value && typeof stateMap.branding.value === 'object' && !Array.isArray(stateMap.branding.value)) {
      const remoteBranding = stateMap.branding.value as Partial<BrandingConfig>;
      setBranding((prev) => {
        const merged: BrandingConfig = {
          ...prev,
          ...remoteBranding,
          appLogo: remoteBranding.appLogo ?? prev.appLogo,
          loginLogo: remoteBranding.loginLogo ?? prev.loginLogo,
          welcomeImage: remoteBranding.welcomeImage ?? prev.welcomeImage,
        };
        lastPushedStateRef.current.branding = JSON.stringify(sanitizeBrandingForCloud(merged));
        return merged;
      });
    }
    if (stateMap.uiPrefs?.value && typeof stateMap.uiPrefs.value === 'object' && !Array.isArray(stateMap.uiPrefs.value)) {
      const prefs = stateMap.uiPrefs.value as Partial<{
        lang: Lang;
        currentMode: ThemeMode;
        currentTheme: string;
        currentStyle: string;
        aiEnabled: boolean;
        launcherId: number;
        launcherLayout: LauncherLayoutId;
      }>;
      if (prefs.lang === 'ar' || prefs.lang === 'en') setLang(prefs.lang);
      if (prefs.currentMode === 'light' || prefs.currentMode === 'dark') setCurrentMode(prefs.currentMode);
      if (typeof prefs.currentTheme === 'string' && THEMES.some((t) => t.id === prefs.currentTheme)) {
        setCurrentTheme(prefs.currentTheme);
      }
      if (typeof prefs.currentStyle === 'string' && STYLES.some((s) => s.id === prefs.currentStyle)) {
        setCurrentStyle(prefs.currentStyle);
      }
      if (typeof prefs.aiEnabled === 'boolean') setAiEnabled(prefs.aiEnabled);
      if (typeof prefs.launcherId === 'number' && Number.isFinite(prefs.launcherId)) {
        handleSaveLauncherId(prefs.launcherId);
      }
      if (typeof prefs.launcherLayout === 'string' && prefs.launcherLayout) {
        handleSaveLauncherLayout(prefs.launcherLayout as LauncherLayoutId);
      }
      lastPushedStateRef.current.uiPrefs = JSON.stringify({
        lang: prefs.lang === 'ar' || prefs.lang === 'en' ? prefs.lang : lang,
        currentMode: prefs.currentMode === 'light' || prefs.currentMode === 'dark' ? prefs.currentMode : currentMode,
        currentTheme: typeof prefs.currentTheme === 'string' && THEMES.some((t) => t.id === prefs.currentTheme) ? prefs.currentTheme : currentTheme,
        currentStyle: typeof prefs.currentStyle === 'string' && STYLES.some((s) => s.id === prefs.currentStyle) ? prefs.currentStyle : currentStyle,
        aiEnabled: typeof prefs.aiEnabled === 'boolean' ? prefs.aiEnabled : aiEnabled,
        launcherId: typeof prefs.launcherId === 'number' && Number.isFinite(prefs.launcherId) ? Math.max(1, Math.min(50, Math.round(prefs.launcherId))) : launcherId,
        launcherLayout: typeof prefs.launcherLayout === 'string' && prefs.launcherLayout ? prefs.launcherLayout : launcherLayout,
      });
    }
  };
  applyCloudSnapshotRef.current = applyCloudSnapshot;

  const trimmedAuditLogs = auditLogs.slice(0, 150);
  const sanitizedBranding = sanitizeBrandingForCloud(branding);
  const uiPrefsPayload = {
    lang,
    currentMode,
    currentTheme,
    currentStyle,
    aiEnabled,
    launcherId,
    launcherLayout,
  };

  const compactAiBrainForCloud: AiBrainState = {
    ...aiBrain,
    lessons: (aiBrain.lessons || []).slice(0, 80),
    screenProfiles: (aiBrain.screenProfiles || []).slice(0, 30),
    courses: aiBrain.courses || {},
    reports: (aiBrain.reports || []).slice(0, 12),
  };

  const workOrdersJson = JSON.stringify(workOrders);
  const libraryItemsJson = JSON.stringify(libraryItems);
  const auditLogsJson = JSON.stringify(trimmedAuditLogs);
  const thresholdsJson = JSON.stringify(thresholds);
  const energyConfigJson = JSON.stringify(energyConfig);
  const brandingJson = JSON.stringify(sanitizedBranding);
  const uiPrefsJson = JSON.stringify(uiPrefsPayload);
  const aiBrainJson = JSON.stringify(compactAiBrainForCloud);

  useEffect(() => {
    const activeFb = auth.currentUser || fbUser;
    if (!activeFb || !isUserAuthorizedForSync(activeFb) || !cloudHydratedRef.current) return;
    const liveUser = usersRef.current.find((u) => u.id === currentUser.id) || currentUser;
    if (liveUser.role === 'guest') return;

    const entries: Array<[string, string, unknown]> = [
      ['workOrders', workOrdersJson, workOrders],
      ['libraryItems', libraryItemsJson, libraryItems],
      ['auditLogs', auditLogsJson, trimmedAuditLogs],
      ['thresholds', thresholdsJson, thresholds],
      ['energyConfig', energyConfigJson, energyConfig],
      ['branding', brandingJson, sanitizedBranding],
      ['uiPrefs', uiPrefsJson, uiPrefsPayload],
      ['aiBrain', aiBrainJson, compactAiBrainForCloud],
    ];

    const dirty = entries.filter(([id, json]) => lastPushedStateRef.current[id] !== json);
    if (dirty.length === 0) return;

    const timer = window.setTimeout(() => {
      const currentFb = auth.currentUser || fbUser;
      if (!currentFb || !isUserAuthorizedForSync(currentFb) || !cloudHydratedRef.current) return;
      const latestUser = usersRef.current.find((u) => u.id === currentUser.id) || currentUser;
      if (latestUser.role === 'guest') return;
      dirty.forEach(([id, json, value]) => {
        pushAppState(id, value)
          .then(() => {
            lastPushedStateRef.current[id] = json;
          })
          .catch((err) => {
            reportFirestoreError(err, `Cloud sync failed (${id})`);
          });
      });
    }, 1800);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workOrdersJson, libraryItemsJson, auditLogsJson, thresholdsJson, energyConfigJson, brandingJson, uiPrefsJson, aiBrainJson, fbUser, currentUser.id, currentUser.role]);

  // Sound settings & alerts modal
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showAlertsModal, setShowAlertsModal] = useState<boolean>(false);
  const [showSirenModal, setShowSirenModal] = useState<boolean>(false);
  const [activeSiren, setActiveSiren] = useState<SirenBroadcast | null>(() => {
    try {
      const raw = localStorage.getItem('ro_kabo_active_siren');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.active ? parsed : null;
    } catch {
      return null;
    }
  });
  const [sirenHistory, setSirenHistory] = useState<SirenBroadcast[]>(() =>
    safeLoadArray<SirenBroadcast>('ro_kabo_siren_history', [])
  );
  const [dismissedSirenId, setDismissedSirenId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('ro_kabo_dismissed_siren');
    } catch {
      return null;
    }
  });

  // Auto-unlock Web Audio API on the very first user tap/click/key anywhere in the app
  useEffect(() => {
    const handleFirstGesture = () => {
      void unlockAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true, passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  // Subscribe to real-time Siren Broadcasts via SSE + Polling + Cross-Tab BroadcastChannel/localStorage
  useEffect(() => {
    let es: EventSource | null = null;
    let closed = false;
    let retryTimer: number | null = null;
    let bc: BroadcastChannel | null = null;

    const applyTriggered = (nextSiren: SirenBroadcast | null, nextHistory?: SirenBroadcast[]) => {
      setActiveSiren(nextSiren);
      if (Array.isArray(nextHistory)) {
        setSirenHistory(nextHistory);
        try {
          localStorage.setItem('ro_kabo_siren_history', JSON.stringify(nextHistory.slice(0, 30)));
        } catch {
          // ignore
        }
      }
      if (nextSiren) {
        let storedDismissed: string | null = null;
        try {
          localStorage.setItem('ro_kabo_active_siren', JSON.stringify(nextSiren));
          storedDismissed = localStorage.getItem('ro_kabo_dismissed_siren');
        } catch {
          // ignore
        }
        if (storedDismissed === nextSiren.id) {
          setDismissedSirenId(nextSiren.id);
        } else {
          setDismissedSirenId((prev) => (prev === nextSiren.id ? prev : null));
          try {
            localStorage.removeItem('ro_kabo_dismissed_siren');
          } catch {
            // ignore
          }
        }
      } else {
        try {
          localStorage.removeItem('ro_kabo_active_siren');
        } catch {
          // ignore
        }
      }
    };

    const applyStopped = (nextHistory?: SirenBroadcast[]) => {
      stopSirenSound();
      setActiveSiren(null);
      try {
        localStorage.removeItem('ro_kabo_active_siren');
      } catch {
        // ignore
      }
      if (Array.isArray(nextHistory)) {
        setSirenHistory(nextHistory);
        try {
          localStorage.setItem('ro_kabo_siren_history', JSON.stringify(nextHistory.slice(0, 30)));
        } catch {
          // ignore
        }
      }
    };

    // 1. Cross-tab BroadcastChannel sync (works even on static Vercel hosting!)
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('ro_kabo_siren');
        bc.onmessage = (evt) => {
          const msg = evt.data;
          if (!msg) return;
          if (msg.type === 'triggered' && msg.siren) {
            applyTriggered(msg.siren, msg.history);
          } else if (msg.type === 'stopped') {
            applyStopped(msg.history);
          }
        };
      }
    } catch {
      // BroadcastChannel unavailable
    }

    // 2. localStorage storage event fallback across tabs
    const handleStorage = (evt: StorageEvent) => {
      if (evt.key === 'ro_kabo_active_siren') {
        if (!evt.newValue) {
          stopSirenSound();
          setActiveSiren(null);
        } else {
          try {
            const parsed = JSON.parse(evt.newValue);
            if (parsed && parsed.active) {
              applyTriggered(parsed);
            }
          } catch {
            // ignore
          }
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    // 3. Server SSE real-time stream across devices (with backoff to avoid rate-limiting)
    let sseOpen = false;
    let sseFailCount = 0;

    const connect = () => {
      if (closed) return;
      if (typeof document !== 'undefined' && document.hidden) {
        retryTimer = window.setTimeout(connect, 15000);
        return;
      }
      try {
        es = new EventSource('/api/siren/stream');

        es.onopen = () => {
          sseOpen = true;
          sseFailCount = 0;
        };

        es.addEventListener('init', (evt) => {
          sseOpen = true;
          sseFailCount = 0;
          try {
            const payload = JSON.parse((evt as MessageEvent).data);
            if (payload.activeSiren) {
              applyTriggered(payload.activeSiren, payload.history);
            } else if (Array.isArray(payload.history) && payload.history.length > 0) {
              setSirenHistory(payload.history);
            }
          } catch {
            // Ignore malformed payload
          }
        });

        es.addEventListener('siren:triggered', (evt) => {
          try {
            const payload = JSON.parse((evt as MessageEvent).data);
            applyTriggered(payload.activeSiren || null, payload.history);
          } catch {
            // Ignore malformed payload
          }
        });

        es.addEventListener('siren:stopped', (evt) => {
          try {
            const payload = JSON.parse((evt as MessageEvent).data);
            applyStopped(payload.history);
          } catch {
            applyStopped();
          }
        });

        es.onerror = () => {
          sseOpen = false;
          sseFailCount += 1;
          if (es) {
            es.close();
            es = null;
          }
          if (!closed && sseFailCount <= 5) {
            const backoffMs = Math.min(60000, 10000 * Math.pow(2, sseFailCount - 1));
            retryTimer = window.setTimeout(connect, backoffMs);
          }
        };
      } catch {
        sseOpen = false;
        sseFailCount += 1;
        if (!closed && sseFailCount <= 5) {
          const backoffMs = Math.min(60000, 10000 * Math.pow(2, sseFailCount - 1));
          retryTimer = window.setTimeout(connect, backoffMs);
        }
      }
    };

    connect();

    // 4. Gentle polling fallback only when SSE is disconnected and tab is visible
    const pollTimer = window.setInterval(() => {
      if (closed || sseOpen) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      fetch('/api/siren/current')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data || closed) return;
          if (data.activeSiren && data.activeSiren.active) {
            applyTriggered(data.activeSiren, Array.isArray(data.history) ? data.history : undefined);
          } else {
            if (Array.isArray(data.history) && data.history.length > 0) {
              setSirenHistory(data.history);
            }
            if (data.activeSiren === null && !auth.currentUser) {
              applyStopped(Array.isArray(data.history) ? data.history : undefined);
            }
          }
        })
        .catch(() => undefined);
    }, 30000);

    return () => {
      closed = true;
      window.clearInterval(pollTimer);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (es) es.close();
      if (bc) bc.close();
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Real-time Firestore siren listener across ALL devices & authenticated members (including guests)
  useEffect(() => {
    const activeFb = fbUser;
    if (!authReady || !activeFb || !isUserAuthorizedForSync(activeFb)) return;

    let firstSnap = true;
    const unsubscribe = subscribeToPlantSiren(
      (payload) => {
        if (Array.isArray(payload.history) && payload.history.length > 0) {
          setSirenHistory(payload.history);
          try {
            localStorage.setItem('ro_kabo_siren_history', JSON.stringify(payload.history.slice(0, 30)));
          } catch {
            // ignore
          }
        }
        if (payload.activeSiren && payload.activeSiren.active) {
          const incoming = payload.activeSiren;
          let storedDismissed: string | null = null;
          try {
            storedDismissed = localStorage.getItem('ro_kabo_dismissed_siren');
            localStorage.setItem('ro_kabo_active_siren', JSON.stringify(incoming));
          } catch {
            // ignore
          }
          setActiveSiren((prev) => (prev?.id === incoming.id ? prev : incoming));
          if (storedDismissed === incoming.id) {
            setDismissedSirenId(incoming.id);
          } else {
            setDismissedSirenId((prev) => (prev === incoming.id ? prev : null));
            try {
              localStorage.removeItem('ro_kabo_dismissed_siren');
            } catch {
              // ignore
            }
          }
        } else if (!firstSnap || payload.activeSiren === null) {
          stopSirenSound();
          setActiveSiren(null);
          try {
            localStorage.removeItem('ro_kabo_active_siren');
          } catch {
            // ignore
          }
        }
        firstSnap = false;
      },
      (err) => {
        const msg = formatFirestoreErrorMessage(err);
        if (!/quota|offline/i.test(msg)) {
          console.warn('Siren cloud listener error:', msg);
        }
      }
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, fbUser]);

  // Keep currentUser synced with live users state
  const activeUser = users.find((u) => u.id === currentUser.id) || users[0] || currentUser;
  const userPermissions = getUserPermissions(activeUser, roles);
  const can = (perm: PermissionKey) => hasPermission(activeUser, roles, perm);
  const canAccessAllDepts = canAccessAllDepartments(activeUser, roles);
  const allowedDeptIds = getAllowedDepartmentIds(activeUser, roles, departments);
  const visibleDepartments = canAccessAllDepts
    ? departments
    : departments.filter((d) => allowedDeptIds.has(d.id));
  const canViewDesign =
    can('inventory.manage') && (canAccessAllDepts || allowedDeptIds.has('design'));
  const visibleReadings = canAccessAllDepts
    ? readings
    : readings.filter((r) => allowedDeptIds.has(r.departmentId));
  const visibleAlerts = canAccessAllDepts
    ? alerts
    : alerts.filter((a) => allowedDeptIds.has(a.departmentId));
  const visibleArchivedTables = canAccessAllDepts
    ? archivedTables
    : archivedTables.filter((a) => a.departmentId === 'all' || allowedDeptIds.has(a.departmentId));
  const visibleCustomTables = canAccessAllDepts
    ? customTables
    : customTables.filter((t) => t.targetDepartmentId === 'all' || allowedDeptIds.has(t.targetDepartmentId));
  const canManageSettings = activeUser.role === 'founder' || can('settings.manage');
  const canViewSettings = canManageSettings || can('settings.view');
  const canTrainAi = activeUser.role === 'founder' || can('ai.training');
  const isFounderActor = activeUser.role === 'founder';
  const canViewFounder = isFounderActor || can('founder.view');
  const founderUsersList = users.filter((u) => u.role === 'founder');
  const founderIdSet = new Set(founderUsersList.map((u) => u.id));
  const founderTokens = Array.from(
    new Set(
      founderUsersList.flatMap((u) =>
        [u.name, u.email, u.username]
          .filter((v): v is string => typeof v === 'string' && v.trim().length >= 3)
          .map((v) => v.trim().toLowerCase())
      )
    )
  );
  const maskFounderText = (val: string | undefined): string => {
    const s = String(val || '');
    if (canViewFounder || !s) return s;
    const withoutBrand = s.toLowerCase().replace(/ro[\s._-]*kabo/g, '');
    return founderTokens.some((tok) => withoutBrand.includes(tok))
      ? (lang === 'en' ? 'Plant Management' : 'إدارة المحطة')
      : s;
  };
  const visibleUsersForStaff = canViewFounder
    ? users
    : users.filter((u) => u.role !== 'founder');
  const canSeePendingApprovals =
    isFounderActor ||
    can('users.view') ||
    can('users.assign_role') ||
    can('users.edit');
  const pendingApprovalCount = canSeePendingApprovals
    ? visibleUsersForStaff.filter(
        (u) => Boolean(u.pendingApproval && u.role === 'guest' && u.status !== 'disabled')
      ).length
    : 0;
  const visibleRolesForStaff = canViewFounder
    ? roles
    : roles.filter((r) => r.id !== 'founder');
  const visibleAuditLogsForStaff = canViewFounder
    ? auditLogs
    : auditLogs.filter((l) => {
        if (founderIdSet.has(l.actorId)) return false;
        const hay = `${l.actorName} ${l.action} ${l.details}`.toLowerCase().replace(/ro[\s._-]*kabo/g, '');
        return !founderTokens.some((tok) => hay.includes(tok));
      });
  const displayLibraryItems = canViewFounder
    ? libraryItems
    : libraryItems.map((item) => ({ ...item, author: maskFounderText(item.author) }));
  const displayReadings = canViewFounder
    ? visibleReadings
    : visibleReadings.map((r) => ({ ...r, recordedBy: maskFounderText(r.recordedBy) }));
  const displayCustomTables = canViewFounder
    ? visibleCustomTables
    : visibleCustomTables.map((t) => ({ ...t, createdBy: maskFounderText(t.createdBy) }));
  const displayArchivedTables = canViewFounder
    ? visibleArchivedTables
    : visibleArchivedTables.map((a) => ({
        ...a,
        createdBy: maskFounderText(a.createdBy),
        ...(a.approvedBy ? { approvedBy: maskFounderText(a.approvedBy) } : {}),
      }));
  const displayHandovers = canViewFounder
    ? handovers
    : handovers.map((h) => ({
        ...h,
        fromUser: maskFounderText(h.fromUser),
        ...(h.acceptedBy ? { acceptedBy: maskFounderText(h.acceptedBy) } : {}),
      }));
  const canBroadcastSiren =
    activeUser.role === 'founder' ||
    activeUser.role === 'manager' ||
    can('data.approve') ||
    can('settings.manage');

  // Deep-link support for unit QR codes (?dept=...&unit=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const deptParam = params.get('dept');
      if (deptParam && departments.some((d) => d.id === deptParam)) {
        if (canAccessAllDepts || allowedDeptIds.has(deptParam)) {
          setActiveDepartmentId(deptParam);
          setActiveView('department');
          window.history.replaceState({ view: 'department', deptId: deptParam }, '', window.location.pathname);
        }
      }
    } catch {
      // Ignore URL parsing errors in restricted environments
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleWorkOrders = canAccessAllDepts
    ? workOrders
    : workOrders.filter((w) => allowedDeptIds.has(w.departmentId));
  const displayWorkOrders = canViewFounder
    ? visibleWorkOrders
    : visibleWorkOrders.map((w) => ({
        ...w,
        reportedBy: maskFounderText(w.reportedBy),
        ...(w.assignedTo ? { assignedTo: maskFounderText(w.assignedTo) } : {}),
      }));

  const livePlantContextPayload = {
    plantSnapshot: buildPlantIntelligenceSnapshot({
      departments: visibleDepartments,
      readings: displayReadings,
      customTables: displayCustomTables,
      alerts: visibleAlerts,
      workOrders: displayWorkOrders,
      handovers: displayHandovers,
      maintenanceTasks,
      thresholds,
      energyConfig,
      lang,
    }),
    trainedRulesCount: aiBrain.lessons.length,
    learnedControlScreensCount: aiBrain.screenProfiles.length,
    trainedKnowledgeLines: aiBrain.lessons
      .slice(0, 12)
      .map((l) => `[${l.category}] ${l.title}: ${l.content}`),
    controlScreenProfiles: aiBrain.screenProfiles.slice(0, 8).map((s) => ({
      screenName: s.screenName,
      departmentId: s.departmentId,
      detectedTags: s.detectedTags.slice(0, 8),
    })),
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        void unlockAudio().then(() => playAlertSound('test'));
      } else {
        stopSirenSound();
      }
      return next;
    });
  };

  const handleTriggerSiren = async (message: string, severity: SirenSeverity): Promise<boolean> => {
    void unlockAudio();

    const localSiren: SirenBroadcast = {
      id: `siren-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      message: message.trim().slice(0, 600),
      severity,
      senderName: activeUser.name,
      senderRole: activeUser.role,
      senderId: activeUser.id,
      triggeredAt: new Date().toISOString(),
      active: true,
    };

    // Immediately show locally & broadcast across open tabs (works on static Vercel AND Express!)
    const nextHistory = [localSiren, ...sirenHistory].slice(0, 30);
    setActiveSiren(localSiren);
    setSirenHistory(nextHistory);
    setDismissedSirenId(null);
    try {
      localStorage.setItem('ro_kabo_active_siren', JSON.stringify(localSiren));
      localStorage.setItem('ro_kabo_siren_history', JSON.stringify(nextHistory));
      localStorage.removeItem('ro_kabo_dismissed_siren');
    } catch {
      // Ignore storage error
    }
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('ro_kabo_siren');
        bc.postMessage({ type: 'triggered', siren: localSiren, history: nextHistory });
        bc.close();
      }
    } catch {
      // Ignore BroadcastChannel error
    }
    logAudit('بث سرينة طوارئ', 'system', `[${severity}] ${message.slice(0, 120)}`);

    // Broadcast in real time to ALL devices via Firestore (cross-instance, PWA & mobile reliable)
    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      pushPlantSiren(localSiren, nextHistory).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Cloud siren broadcast failed' : 'فشل بث السرينة عبر السحابة');
      });
    }

    // Also broadcast to Express SSE backend with the exact same ID (fallback for local non-cloud sessions)
    try {
      await fetch('/api/siren/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: localSiren.id,
          triggeredAt: localSiren.triggeredAt,
          message: localSiren.message,
          severity: localSiren.severity,
          senderName: localSiren.senderName,
          senderRole: localSiren.senderRole,
          senderId: localSiren.senderId,
        }),
      });
    } catch {
      // Offline / static host fallback already succeeded above!
    }
    return true;
  };

  const handleStopSirenForAll = async () => {
    stopSirenSound();
    const stoppedAt = new Date().toISOString();
    const updatedHistory = sirenHistory.map((h) =>
      activeSiren && h.id === activeSiren.id
        ? { ...h, active: false, stoppedBy: activeUser.name, stoppedAt }
        : h
    );
    setActiveSiren(null);
    setSirenHistory(updatedHistory);
    try {
      localStorage.removeItem('ro_kabo_active_siren');
      localStorage.setItem('ro_kabo_siren_history', JSON.stringify(updatedHistory.slice(0, 30)));
    } catch {
      // ignore
    }
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('ro_kabo_siren');
        bc.postMessage({ type: 'stopped', history: updatedHistory });
        bc.close();
      }
    } catch {
      // ignore
    }
    logAudit('إيقاف سرينة الطوارئ', 'system', `تم إيقاف السرينة للجميع بواسطة ${activeUser.name}`);

    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      pushPlantSiren(null, updatedHistory).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Cloud siren stop failed' : 'فشل إيقاف السرينة عبر السحابة');
      });
    }

    try {
      await fetch('/api/siren/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stoppedBy: activeUser.name }),
      });
    } catch {
      // Static host fallback already stopped locally & across tabs!
    }
  };

  const handleDismissSirenLocal = () => {
    stopSirenSound();
    if (activeSiren) {
      setDismissedSirenId(activeSiren.id);
      try {
        localStorage.setItem('ro_kabo_dismissed_siren', activeSiren.id);
      } catch {
        // Ignore storage error
      }
    }
  };

  const logAudit = (
    action: string,
    category: AuditLogEntry['category'],
    details: string
  ) => {
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorId: activeUser.id,
      actorName: activeUser.name,
      action,
      category,
      details,
    };
    setAuditLogs((prev) => [entry, ...prev].slice(0, 300));
  };

  const syncActiveDeptForUser = (targetUser: User) => {
    if (canAccessDepartment(targetUser, roles, activeDepartmentId)) return;
    const nextAllowed = getAllowedDepartmentIds(targetUser, roles, departments);
    const firstAllowed = departments.find((d) => nextAllowed.has(d.id));
    if (firstAllowed) {
      setActiveDepartmentId(firstAllowed.id);
    } else if (activeView === 'department') {
      setActiveView('dashboard');
    }
  };

  const [showUserSwitcherModal, setShowUserSwitcherModal] = useState<boolean>(false);
  const [userSwitchSearch, setUserSwitchSearch] = useState<string>('');

  // Universal phone back button bindings for top-level modals
  useEffect(() => {
    if (!mobileMenuOpen) return;
    return registerBackHandler(() => setMobileMenuOpen(false));
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!showAlertsModal) return;
    return registerBackHandler(() => setShowAlertsModal(false));
  }, [showAlertsModal]);

  useEffect(() => {
    if (!showSirenModal) return;
    return registerBackHandler(() => setShowSirenModal(false));
  }, [showSirenModal]);

  useEffect(() => {
    if (!showQrModal) return;
    return registerBackHandler(() => setShowQrModal(false));
  }, [showQrModal]);

  useEffect(() => {
    if (!showWhatsAppModal) return;
    return registerBackHandler(() => setShowWhatsAppModal(false));
  }, [showWhatsAppModal]);

  useEffect(() => {
    if (!showUserSwitcherModal) return;
    return registerBackHandler(() => setShowUserSwitcherModal(false));
  }, [showUserSwitcherModal]);

  // Open searchable staff switcher modal
  const handleSwitchUser = () => {
    if (activeUser.role === 'guest' && !fbAdmin) {
      setSyncMessage(
        lang === 'en'
          ? 'Your account is read-only Guest pending admin approval. Account switching is disabled.'
          : 'حسابك حالياً بصلاحية ضيف (قراءة فقط) وبانتظار موافقة المسؤول؛ لا يمكن التبديل إلى حساب آخر.'
      );
      return;
    }
    setUserSwitchSearch('');
    setShowUserSwitcherModal(true);
  };

  const navigateTo = (view: string, deptId?: string) => {
    let targetView = view;
    let targetDeptId = deptId;
    if ((targetView === 'department' && targetDeptId === 'design') || targetView === 'design') {
      setReportsRequestedTab('data-management');
      targetView = 'reports';
      targetDeptId = undefined;
    }
    const isSameView = targetView === activeView;
    const isSameDept = targetView !== 'department' || !targetDeptId || targetDeptId === activeDepartmentId;
    if (!isSameView || !isSameDept) {
      try {
        window.history.pushState({ view: targetView, deptId: targetDeptId }, '');
      } catch {
        // Ignore history API restrictions
      }
    }
    setActiveView(targetView);
    if (targetDeptId) setActiveDepartmentId(targetDeptId);
    setMobileMenuOpen(false);
  };

  const handleUpdateDepartment = (
    deptId: string,
    updates: { name: string; code?: string; description?: string }
  ) => {
    if (!can('departments.manage')) return;
    const trimmedName = updates.name.trim();
    if (!trimmedName) return;
    const prevDept = departments.find((d) => d.id === deptId);
    if (!prevDept) return;
    const nextCode = updates.code !== undefined ? updates.code.trim() || prevDept.code : prevDept.code;
    const nextDesc =
      updates.description !== undefined ? updates.description.trim() : prevDept.description;

    setDepartments((prev) =>
      prev.map((d) =>
        d.id === deptId ? { ...d, name: trimmedName, code: nextCode, description: nextDesc } : d
      )
    );
    setArchivedTables((prev) =>
      prev.map((a) => (a.departmentId === deptId ? { ...a, departmentName: trimmedName } : a))
    );
    logAudit(
      'تعديل اسم قسم',
      'system',
      `تم تعديل القسم "${prevDept.name}" إلى "${trimmedName}" (${nextCode})`
    );
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushDepartment({ ...prevDept, name: trimmedName, code: nextCode, description: nextDesc }).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Department update failed' : 'فشل تحديث القسم في Firestore');
      });
    }
  };

  const handleUpdateDepartmentImage = (deptId: string, imageDataUrl?: string) => {
    if (!can('departments.image')) return;
    const prevDept = departments.find((d) => d.id === deptId);
    if (!prevDept) return;
    setDepartments((prev) =>
      prev.map((d) => (d.id === deptId ? { ...d, image: imageDataUrl || undefined } : d))
    );
    logAudit(
      imageDataUrl ? 'تحديث صورة قسم' : 'إزالة صورة قسم',
      'system',
      imageDataUrl
        ? `تم إضافة/تغيير صورة القسم "${prevDept.name}"`
        : `تم حذف صورة القسم "${prevDept.name}"`
    );
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushDepartmentImage(deptId, imageDataUrl).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Department image upload failed' : 'فشل حفظ صورة القسم في Firestore');
      });
      void pushDepartment({ ...prevDept, image: imageDataUrl || undefined }).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Department update failed' : 'فشل تحديث القسم في Firestore');
      });
    }
  };

  const handleMergeDepartments = (
    sourceIds: string[],
    targetId: string,
    newName?: string,
    newDesc?: string
  ) => {
    if (!can('departments.manage')) return;
    const validSources = sourceIds.filter((id) => id !== targetId && id !== 'design');
    const targetDept = departments.find((d) => d.id === targetId);
    if (!targetDept || validSources.length === 0) return;

    const sourceSet = new Set(validSources);
    const mergedDepts = departments.filter((d) => sourceSet.has(d.id));
    if (mergedDepts.length === 0) return;

    const finalName = newName && newName.trim() ? newName.trim() : targetDept.name;
    const finalDesc =
      newDesc !== undefined && newDesc.trim() ? newDesc.trim() : targetDept.description;
    const combinedMembers = Array.from(
      new Set([...(targetDept.memberIds || []), ...mergedDepts.flatMap((d) => d.memberIds || [])])
    );
    const addedUnits = mergedDepts.reduce((acc, d) => acc + (d.unitCount || 1), 0);

    setDepartments((prev) =>
      prev
        .filter((d) => !sourceSet.has(d.id))
        .map((d) =>
          d.id === targetId
            ? {
                ...d,
                name: finalName,
                description: finalDesc,
                memberIds: combinedMembers,
                unitCount: (d.unitCount || 1) + addedUnits,
              }
            : d
        )
    );

    setReadings((prev) =>
      prev.map((r) => (sourceSet.has(r.departmentId) ? { ...r, departmentId: targetId } : r))
    );
    setAlerts((prev) =>
      prev.map((a) => (sourceSet.has(a.departmentId) ? { ...a, departmentId: targetId } : a))
    );
    setCustomTables((prev) =>
      prev.map((t) =>
        sourceSet.has(t.targetDepartmentId) ? { ...t, targetDepartmentId: targetId } : t
      )
    );
    setArchivedTables((prev) =>
      prev.map((a) =>
        sourceSet.has(a.departmentId)
          ? { ...a, departmentId: targetId, departmentName: finalName }
          : a.departmentId === targetId
          ? { ...a, departmentName: finalName }
          : a
      )
    );

    setUsers((prev) =>
      prev.map((u) => {
        const nextPrimary =
          u.departmentId && sourceSet.has(u.departmentId) ? targetId : u.departmentId;
        const nextAllowed = Array.isArray(u.allowedDepartmentIds)
          ? Array.from(
              new Set(u.allowedDepartmentIds.map((id) => (sourceSet.has(id) ? targetId : id)))
            )
          : u.allowedDepartmentIds;
        if (nextPrimary === u.departmentId && nextAllowed === u.allowedDepartmentIds) return u;
        return { ...u, departmentId: nextPrimary, allowedDepartmentIds: nextAllowed };
      })
    );

    if (sourceSet.has(activeDepartmentId)) {
      setActiveDepartmentId(targetId);
    }

    logAudit(
      'دمج أقسام',
      'system',
      `تم دمج (${mergedDepts.map((d) => d.name).join('، ')}) داخل القسم "${finalName}"`
    );
  };

  const handleRestoreDefaultDepartments = () => {
    if (!can('departments.manage')) return;
    setDepartments(INITIAL_DEPARTMENTS);
    logAudit('استعادة الأقسام الافتراضية', 'system', 'تمت إعادة قائمة الأقسام إلى الوضع الافتراضي');
  };

  const handleAddReading = (newReadingData: Omit<MeterReading, 'id' | 'timestamp'>) => {
    // Evaluate safe thresholds automatically before saving
    const violations = evaluateReadingThresholds(newReadingData, thresholds);
    const derivedStatus: MeterReading['status'] =
      violations.some((v) => v.level === 'critical')
        ? 'critical'
        : violations.some((v) => v.level === 'warning') || newReadingData.status === 'warning'
        ? 'warning'
        : newReadingData.status;

    const newReading: MeterReading = {
      ...newReadingData,
      status: derivedStatus,
      id: `rd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    setReadings((prev) => [newReading, ...prev]);

    const deptName = departments.find((d) => d.id === newReading.departmentId)?.name || 'القسم';
    logAudit('إضافة قراءة جديدة', 'data', `${deptName}: ${newReading.notes.slice(0, 120)}`);

    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushReading(newReading).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Reading sync failed' : 'فشل حفظ القراءة في Firestore');
      });
    }

    // Automatic threshold alert or warning/critical reading alert
    if (violations.length > 0) {
      const summary = violations
        .map((v) => `${v.labelAr}: ${v.value} ${v.unit} (${v.direction === 'high' ? '>' : '<'} ${v.limit})`)
        .join(' • ');
      const autoAlert: PlantAlert = {
        id: `alt-th-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        departmentId: newReading.departmentId,
        level: derivedStatus === 'critical' ? 'critical' : 'warning',
        message: `تنبيه تجاوز الحدود في ${deptName}: ${summary}`,
        resolved: false,
      };
      setAlerts((prev) => [autoAlert, ...prev]);
      if (fbUser && isUserAuthorizedForSync(fbUser)) {
        void pushAlert(autoAlert).catch((err) => {
          reportFirestoreError(err, lang === 'en' ? 'Alert sync failed' : 'فشل حفظ التنبيه في Firestore');
        });
      }
    } else if (newReading.status !== 'normal') {
      const newAlert: PlantAlert = {
        id: `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        departmentId: newReading.departmentId,
        level: newReading.status,
        message: `تنبيه في ${deptName} (${newReading.unitIndex ? `وحدة ${newReading.unitIndex}` : 'رئيسي'}): ${newReading.notes}`,
        resolved: false,
      };
      setAlerts((prev) => [newAlert, ...prev]);
      if (fbUser && isUserAuthorizedForSync(fbUser)) {
        void pushAlert(newAlert).catch((err) => {
          reportFirestoreError(err, lang === 'en' ? 'Alert sync failed' : 'فشل حفظ التنبيه في Firestore');
        });
      }
    }
  };

  const handlePushPlantAlert = (alertData: Omit<PlantAlert, 'id' | 'timestamp'>) => {
    const entry: PlantAlert = {
      ...alertData,
      id: `alt-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    setAlerts((prev) => [entry, ...prev]);
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushAlert(entry).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Alert sync failed' : 'فشل حفظ التنبيه في Firestore');
      });
    }
  };

  // ---- Thresholds, Handovers, Maintenance/CIP & Inventory Handlers ----
  const handleUpdateThreshold = (deptId: string, metric: MetricKey, next: MetricThreshold) => {
    setThresholds((prev) => ({
      ...prev,
      [deptId]: {
        ...(prev[deptId] || {}),
        [metric]: next,
      },
    }));
  };

  const handleCreateHandover = (data: Omit<ShiftHandover, 'id' | 'status' | 'createdAt'>) => {
    const entry: ShiftHandover = {
      ...data,
      id: `ho-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
      ownerId: fbUser?.uid,
    };
    setHandovers((prev) => [entry, ...prev]);
    logAudit('تسليم وردية', 'data', `تم تسجيل تسليم وردية جديد من ${entry.fromUser}`);
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushHandoverCreate(entry).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Handover sync failed' : 'فشل حفظ تسليم الوردية في Firestore');
      });
    }
  };

  const handleAcceptHandover = (handoverId: string, acceptedBy: string, acceptedNote?: string) => {
    const acceptedAt = new Date().toISOString();
    setHandovers((prev) =>
      prev.map((h) =>
        h.id === handoverId && h.status !== 'accepted'
          ? { ...h, status: 'accepted', acceptedBy, acceptedNote, acceptedAt }
          : h
      )
    );
    logAudit('استلام وتوقيع وردية', 'data', `تم استلام الوردية بواسطة ${acceptedBy}`);
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushHandoverAccept(handoverId, acceptedBy, acceptedNote).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Handover accept failed' : 'فشل اعتماد تسليم الوردية في Firestore');
      });
    }
  };

  const handleAddMaintenanceTask = (task: Omit<MaintenanceTask, 'id'>) => {
    const created: MaintenanceTask = {
      ...task,
      id: `mt-${Date.now()}`,
      ownerId: fbUser?.uid,
    };
    setMaintenanceTasks((prev) => [created, ...prev]);
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushMaintenanceTask(created).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Maintenance save failed' : 'فشل حفظ مهمة الصيانة في Firestore');
      });
    }
  };

  const handleCompleteMaintenanceTask = (taskId: string, completedBy: string) => {
    const task = maintenanceTasks.find((t) => t.id === taskId);
    if (!task) return;
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const nextDate = new Date(today);
    nextDate.setDate(nextDate.getDate() + Math.max(1, task.intervalDays));
    const nextDueAt = nextDate.toISOString().slice(0, 10);

    const updatedTask: MaintenanceTask = {
      ...task,
      lastDoneAt: todayStr,
      nextDueAt,
      lastCompletedBy: completedBy,
    };
    setMaintenanceTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushMaintenanceTask(updatedTask).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Maintenance update failed' : 'فشل تحديث مهمة الصيانة في Firestore');
      });
    }

    // Auto-deduct linked spare part from warehouse inventory
    if (task.sparePartId && task.sparePartQty && task.sparePartQty > 0) {
      const targetItem = inventoryItems.find((i) => i.id === task.sparePartId);
      if (targetItem) {
        const nextQty = Math.max(0, Math.round((targetItem.quantity - task.sparePartQty) * 100) / 100);
        const updatedItem: InventoryItem = { ...targetItem, quantity: nextQty };
        setInventoryItems((prev) => prev.map((i) => (i.id === targetItem.id ? updatedItem : i)));
        if (fbUser && isUserAuthorizedForSync(fbUser)) {
          void pushInventoryItem(updatedItem).catch((err) => {
            reportFirestoreError(err, lang === 'en' ? 'Inventory update failed' : 'فشل تحديث المخزون في Firestore');
          });
        }
        if (nextQty <= targetItem.minQuantity) {
          const lowAlert: PlantAlert = {
            id: `alt-inv-${Date.now()}`,
            timestamp: new Date().toISOString(),
            departmentId: task.departmentId,
            level: nextQty === 0 ? 'critical' : 'warning',
            message: `نقص مخزون: الصنف "${targetItem.name}" وصل إلى ${nextQty} ${targetItem.unit} (الحد الأدنى ${targetItem.minQuantity})`,
            resolved: false,
          };
          setAlerts((prev) => [lowAlert, ...prev]);
          if (fbUser && isUserAuthorizedForSync(fbUser)) {
            void pushAlert(lowAlert).catch((err) => {
              reportFirestoreError(err, lang === 'en' ? 'Alert sync failed' : 'فشل حفظ التنبيه في Firestore');
            });
          }
        }
      }
    }
    logAudit('تنفيذ صيانة دورية / CIP', 'inventory', `تم تنفيذ "${task.title}" بواسطة ${completedBy}`);
  };

  const handleDeleteMaintenanceTask = (taskId: string) => {
    setMaintenanceTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void removeMaintenanceTask(taskId).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Maintenance delete failed' : 'فشل حذف مهمة الصيانة من Firestore');
      });
    }
  };

  const handleAddInventoryItem = (item: Omit<InventoryItem, 'id'>) => {
    const created: InventoryItem = {
      ...item,
      id: `inv-${Date.now()}`,
      ownerId: fbUser?.uid,
    };
    setInventoryItems((prev) => [created, ...prev]);
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushInventoryItem(created).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Inventory save failed' : 'فشل حفظ صنف المخزون في Firestore');
      });
    }
  };

  const handleAdjustInventory = (itemId: string, delta: number) => {
    const item = inventoryItems.find((i) => i.id === itemId);
    if (!item) return;
    const nextQty = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    const updated: InventoryItem = { ...item, quantity: nextQty };
    setInventoryItems((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void pushInventoryItem(updated).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Inventory adjust failed' : 'فشل تعديل المخزون في Firestore');
      });
    }
  };

  const handleDeleteInventoryItem = (itemId: string) => {
    setInventoryItems((prev) => prev.filter((i) => i.id !== itemId));
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      void removeInventoryItem(itemId).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Inventory delete failed' : 'فشل حذف صنف المخزون من Firestore');
      });
    }
  };

  // ---- Work Orders, Public Library & Energy Config Handlers ----
  const handleCreateWorkOrder = (data: Omit<WorkOrder, 'id' | 'status' | 'createdAt'>) => {
    const created: WorkOrder = {
      ...data,
      id: `wo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    setWorkOrders((prev) => [created, ...prev]);
    logAudit('بلاغ عطل جديد', 'data', `تم تسجيل بلاغ: ${created.title}`);
  };

  const handleStartWorkOrder = (id: string, assignedTo: string) => {
    setWorkOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'in_progress',
              assignedTo,
              startedAt: o.startedAt || new Date().toISOString(),
            }
          : o
      )
    );
  };

  const handleResolveWorkOrder = (id: string, resolutionNotes: string) => {
    setWorkOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'resolved',
              resolvedAt: new Date().toISOString(),
              resolutionNotes,
            }
          : o
      )
    );
  };

  const handleDeleteWorkOrder = (id: string) => {
    setWorkOrders((prev) => prev.filter((o) => o.id !== id));
  };

  const handleAddLibraryItem = (item: Omit<LibraryItem, 'id' | 'createdAt'>) => {
    const createdAt = new Date().toISOString().slice(0, 10);
    setLibraryItems((prev) => {
      let id = `lib-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      while (prev.some((existing) => existing.id === id)) {
        id = `lib-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      }
      const created: LibraryItem = {
        ...item,
        id,
        createdAt,
      };
      return [created, ...prev];
    });
  };

  const handleToggleLibraryBookmark = (itemId: string) => {
    setLibraryItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, bookmarked: !item.bookmarked } : item
      )
    );
  };

  const handleDeleteLibraryItem = (itemId: string) => {
    const target = libraryItems.find((item) => item.id === itemId);
    if (target?.fileStorageKey) {
      void deleteLibraryFileBlob(target.fileStorageKey).catch(() => {});
    }
    setLibraryItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleUpdateEnergyConfig = (next: EnergyCostConfig) => {
    setEnergyConfig(next);
  };

  // ---- Google Sign-In & Cloud Sync Actions ----
  const handleSignInGoogle = async () => {
    setSyncError(null);
    setSyncMessage(null);
    setCloudSyncing(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setFbUser(cred.user);
      const admin = await isFirebaseAdmin(cred.user);
      setFbAdmin(admin);

      autoPulledUidRef.current = cred.user.uid;
      const resolvedUser = await resolveAndBindPlantUser(cred.user, { allowMissingForAdmin: admin });
      if (resolvedUser) {
        applyResolvedPlantUser(resolvedUser, true);
      }
      const snap = await pullCloudWorkspace(cred.user, admin, resolvedUser);
      applyCloudSnapshotRef.current?.(snap);
      cloudHydratedRef.current = true;
      setLastSyncedAt(new Date().toLocaleTimeString(getLocale(lang), { hour: '2-digit', minute: '2-digit' }));
      if (resolvedUser?.role === 'guest' && resolvedUser?.pendingApproval) {
        setSyncMessage(
          lang === 'en'
            ? 'Signed in as read-only Guest pending administrator approval and role assignment.'
            : 'تم تسجيل الدخول بحساب Google بصلاحية ضيف (قراءة فقط) — بانتظار موافقة المسؤول وتعيين دورك والأقسام المسموحة لك.'
        );
      } else {
        setSyncMessage(lang === 'en' ? 'Connected to Google Cloud Sync.' : 'تم ربط حساب Google ومزامنة البيانات بنجاح.');
      }
    } catch (err: any) {
      autoPulledUidRef.current = null;
      cloudHydratedRef.current = false;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/unauthorized-domain')) {
        setSyncError(
          lang === 'en'
            ? 'Domain not authorized in Firebase Console. Please add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.'
            : 'النطاق (Domain) غير مرخص في منصة Firebase. يرجى إضافته في لوحة تحكم Firebase > Authentication > Settings > Authorized domains.'
        );
      } else {
        const formatted = reportFirestoreError(err, lang === 'en' ? 'Google sign-in / Firestore sync failed' : 'فشل تسجيل الدخول أو المزامنة مع Firestore');
        if (formatted.includes('تعطيل') || formatted.includes('disabled') || formatted.includes('لا يوجد مستخدم مطابق')) {
          await signOut(auth).catch(() => {});
        }
      }
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleSignOutGoogle = async () => {
    try {
      await signOut(auth);
      setFbUser(null);
      setFbAdmin(false);
      autoPulledUidRef.current = null;
      cloudHydratedRef.current = false;
      lastPushedStateRef.current = {};
      setSyncMessage(lang === 'en' ? 'Disconnected from cloud sync.' : 'تم فصل المزامنة السحابية.');
    } catch (err) {
      reportFirestoreError(err, lang === 'en' ? 'Sign out error' : 'خطأ في تسجيل الخروج');
    }
  };

  const handlePullFromCloud = async () => {
    if (!fbUser) return;
    setCloudSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const admin = await isFirebaseAdmin(fbUser);
      setFbAdmin(admin);
      const resolvedUser = await resolveAndBindPlantUser(fbUser, { allowMissingForAdmin: admin });
      if (resolvedUser) {
        applyResolvedPlantUser(resolvedUser, true);
      }
      const snap = await pullCloudWorkspace(fbUser, admin, resolvedUser);
      applyCloudSnapshot(snap);
      cloudHydratedRef.current = true;
      setLastSyncedAt(new Date().toLocaleTimeString(getLocale(lang), { hour: '2-digit', minute: '2-digit' }));
      setSyncMessage(
        lang === 'en'
          ? 'Synced latest app data, tables, settings, users, roles, and passwords from cloud.'
          : 'تم سحب أحدث بيانات التطبيق والجداول والأرشيف والإعدادات والمستخدمين والأدوار وكلمات المرور من السحابة بنجاح.'
      );
    } catch (err) {
      cloudHydratedRef.current = false;
      reportFirestoreError(err, lang === 'en' ? 'Cloud pull failed' : 'فشل سحب البيانات من Firestore');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handlePushAllToCloud = async () => {
    if (!fbUser) {
      setSyncError(lang === 'en' ? 'Please sign in first.' : 'يرجى تسجيل الدخول أولاً للمزامنة السحابية.');
      return;
    }
    setCloudSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const sanitizedUsers = await Promise.all(usersRef.current.map((u) => sanitizeUserWithHash(u)));
      persistUsersNow(sanitizedUsers);
      setUsers(sanitizedUsers);

      const appStateEntries: Array<[string, unknown]> = [
        ['workOrders', workOrders],
        ['libraryItems', libraryItems],
        ['auditLogs', auditLogs.slice(0, 150)],
        ['thresholds', thresholds],
        ['energyConfig', energyConfig],
        ['branding', sanitizeBrandingForCloud(branding)],
        [
          'uiPrefs',
          {
            lang,
            currentMode,
            currentTheme,
            currentStyle,
            aiEnabled,
            launcherId,
            launcherLayout,
          },
        ],
      ];

      const tasks: Promise<unknown>[] = [
        ...sanitizedUsers.map((u) => pushPlantUser(u)),
        ...roles.map((r) => pushPlantRole(r)),
        ...customTablesRef.current.map((t) => pushCustomTable(t)),
        ...archivedTablesRef.current.slice(0, 60).map((a) => pushArchivedTable(a)),
        ...departments.map((d) => pushDepartment(d)),
        ...departments.filter((d) => Boolean(d.image)).map((d) => pushDepartmentImage(d.id, d.image)),
        ...readings.slice(0, 40).map((r) => pushReading(r)),
        ...handovers.slice(0, 30).map((h) => (h.status === 'pending' ? pushHandoverCreate(h) : Promise.resolve())),
        ...maintenanceTasks.map((t) => pushMaintenanceTask(t)),
        ...inventoryItems.map((i) => pushInventoryItem(i)),
        ...alerts.slice(0, 40).map((a) => pushAlert(a)),
        ...appStateEntries.map(([key, val]) => {
          const serialized = JSON.stringify(val ?? null);
          return pushAppState(key, val).then(() => {
            lastPushedStateRef.current[key] = serialized;
          });
        }),
        pushPlantMeta(launcherId, launcherLayout),
      ];

      const results = await Promise.allSettled(tasks);
      const successes = results.filter((r) => r.status === 'fulfilled').length;
      const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');

      cloudHydratedRef.current = true;
      setLastSyncedAt(new Date().toLocaleTimeString(getLocale(lang), { hour: '2-digit', minute: '2-digit' }));

      if (failures.length === 0) {
        setSyncMessage(
          lang === 'en'
            ? `Successfully uploaded ${successes} items and media to cloud.`
            : `تم رفع جميع البيانات والإعدادات والصور (${successes} عنصراً) إلى السحابة بنجاح.`
        );
      } else if (successes > 0) {
        const firstReason = formatFirestoreErrorMessage(failures[0].reason);
        setSyncMessage(
          lang === 'en'
            ? `Uploaded ${successes} items to cloud (${failures.length} items skipped).`
            : `تم رفع ${successes} عنصراً بنجاح، وتخطي ${failures.length} عناصر.`
        );
        if (firstReason) setSyncError(firstReason);
      } else {
        const firstErr = failures[0].reason;
        throw firstErr instanceof Error ? firstErr : new Error('Upload failed');
      }
    } catch (err) {
      reportFirestoreError(err, lang === 'en' ? 'Cloud upload failed' : 'فشل الرفع إلى Firestore');
    } finally {
      setCloudSyncing(false);
    }
  };

  const syncUserToCloudIfReady = async (userObj: User): Promise<{ synced: boolean; error?: string }> => {
    const activeFb = auth.currentUser || fbUser;
    if (!activeFb || !isUserAuthorizedForSync(activeFb)) {
      return { synced: false };
    }
    try {
      await pushPlantUser(userObj);
      return { synced: true };
    } catch (err) {
      const msg = reportFirestoreError(err, lang === 'en' ? 'User sync failed' : 'فشل مزامنة المستخدم');
      return { synced: false, error: msg };
    }
  };

  const syncRoleToCloudIfReady = (roleObj: RoleDefinition) => {
    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      pushPlantRole(roleObj).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Role sync failed' : 'فشل مزامنة الدور');
      });
    }
  };

  const handleAddUser = async (newUser: User): Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }> => {
    try {
      if (newUser.role === 'founder' && !isFounderActor) {
        return {
          ok: false,
          error: lang === 'en' ? 'Only the Founder can assign the Founder role.' : 'لا يمكن تعيين دور المؤسس إلا من قِبل المؤسس فقط.',
        };
      }
      const sanitized = await sanitizeUserWithHash(newUser);
      const next = [sanitized, ...usersRef.current];
      const savedLocal = persistUsersNow(next);
      setUsers(next);
      const cloud = await syncUserToCloudIfReady(sanitized);
      logAudit('إضافة مستخدم', 'users', `تم إضافة "${sanitized.name}" (${sanitized.email}) بدور ${sanitized.role}`);
      if (!savedLocal && !cloud.synced) {
        return {
          ok: false,
          syncedCloud: false,
          error:
            cloud.error ||
            (lang === 'en'
              ? 'Could not save user to local storage or cloud.'
              : 'تعذّر حفظ المستخدم محلياً أو في السحابة.'),
        };
      }
      return { ok: true, syncedCloud: cloud.synced, error: cloud.error };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to hash/save user password';
      setSyncError(msg);
      return { ok: false, error: msg };
    }
  };

  const handleUpdateUser = async (updatedUser: User): Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }> => {
    try {
      const existing = usersRef.current.find((u) => u.id === updatedUser.id);
      if (existing?.role === 'founder' && !isFounderActor) {
        return {
          ok: false,
          error: lang === 'en' ? 'Only the Founder can modify the Founder account.' : 'لا يمكن تعديل حساب المؤسس إلا من قِبل المؤسس فقط.',
        };
      }
      if (updatedUser.role === 'founder' && existing?.role !== 'founder' && !isFounderActor) {
        return {
          ok: false,
          error: lang === 'en' ? 'Only the Founder can assign the Founder role.' : 'لا يمكن تعيين دور المؤسس إلا من قِبل المؤسس فقط.',
        };
      }
      const mergedInput: User = {
        ...updatedUser,
        passwordHash: updatedUser.passwordHash || existing?.passwordHash,
        authUid: updatedUser.authUid || existing?.authUid,
        ...(existing?.pendingApproval && updatedUser.role !== 'guest'
          ? { pendingApproval: false }
          : existing?.pendingApproval !== undefined && updatedUser.pendingApproval === undefined
          ? { pendingApproval: existing.pendingApproval }
          : {}),
      };
      const sanitized = await sanitizeUserWithHash(mergedInput);
      const next = usersRef.current.map((u) => (u.id === sanitized.id ? sanitized : u));
      const savedLocal = persistUsersNow(next);
      setUsers(next);
      setCurrentUser((prev) => (prev.id === sanitized.id ? sanitized : prev));
      const cloud = await syncUserToCloudIfReady(sanitized);
      logAudit('تعديل مستخدم', 'users', `تم تحديث بيانات "${sanitized.name}"`);
      if (!savedLocal && !cloud.synced) {
        return {
          ok: false,
          syncedCloud: false,
          error:
            cloud.error ||
            (lang === 'en'
              ? 'Could not save changes to local storage or cloud.'
              : 'تعذّر حفظ التعديلات محلياً أو في السحابة.'),
        };
      }
      return { ok: true, syncedCloud: cloud.synced, error: cloud.error };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update user password';
      setSyncError(msg);
      return { ok: false, error: msg };
    }
  };

  const handleUpdateOwnProfile = async (
    updatedUser: User
  ): Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }> => {
    try {
      const existing = usersRef.current.find((u) => u.id === updatedUser.id);
      const mergedInput: User = {
        ...updatedUser,
        passwordHash: updatedUser.passwordHash || existing?.passwordHash,
        authUid: updatedUser.authUid || existing?.authUid,
      };
      const sanitized = await sanitizeUserWithHash(mergedInput);
      const next = usersRef.current.map((u) => (u.id === sanitized.id ? sanitized : u));
      const savedLocal = persistUsersNow(next);
      setUsers(next);
      setCurrentUser((prev) => (prev.id === sanitized.id ? sanitized : prev));

      let syncedCloud = false;
      let cloudError: string | undefined;
      const activeFb = auth.currentUser || fbUser;
      if (activeFb && isUserAuthorizedForSync(activeFb)) {
        try {
          if (fbAdmin && sanitized.email !== existing?.email) {
            await pushPlantUser(sanitized);
            syncedCloud = true;
          } else {
            syncedCloud = await pushOwnProfileUpdate(sanitized);
          }
        } catch (err) {
          cloudError = reportFirestoreError(
            err,
            lang === 'en' ? 'Profile cloud sync failed' : 'فشل مزامنة الملف الشخصي'
          );
        }
      }

      logAudit('تحديث الملف الشخصي', 'users', `قام "${sanitized.name}" بتحديث بياناته الشخصية`);
      if (!savedLocal && !syncedCloud) {
        return {
          ok: false,
          syncedCloud: false,
          error:
            cloudError ||
            (lang === 'en'
              ? 'Could not save profile changes locally or to cloud.'
              : 'تعذّر حفظ تعديلات الملف الشخصي محلياً أو سحابياً.'),
        };
      }
      return { ok: true, syncedCloud, error: cloudError };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile';
      setSyncError(msg);
      return { ok: false, error: msg };
    }
  };

  const handleToggleUserStatus = (userId: string) => {
    const target = usersRef.current.find((u) => u.id === userId);
    if (!target) return;
    if (target.role === 'founder' && !isFounderActor) return;
    const nextStatus: 'active' | 'disabled' = target.status === 'disabled' ? 'active' : 'disabled';
    const nextUser: User = { ...target, status: nextStatus };
    const next = usersRef.current.map((u) => (u.id === userId ? nextUser : u));
    persistUsersNow(next);
    setUsers(next);
    void syncUserToCloudIfReady(nextUser);
    logAudit(
      nextStatus === 'disabled' ? 'تعطيل حساب' : 'تفعيل حساب',
      'users',
      `${nextStatus === 'disabled' ? 'تم إيقاف' : 'تم تفعيل'} حساب "${target.name}"`
    );
  };

  const handleDeleteUser = (userId: string) => {
    const target = usersRef.current.find((u) => u.id === userId);
    if (target?.role === 'founder' && !isFounderActor) return;
    const next = usersRef.current.filter((u) => u.id !== userId);
    persistUsersNow(next);
    setUsers(next);
    try {
      const deleted = safeLoadArray<string>('ro_kabo_deleted_user_ids', []);
      if (!deleted.includes(userId)) {
        localStorage.setItem('ro_kabo_deleted_user_ids', JSON.stringify([...deleted, userId]));
      }
    } catch {
      // ignore storage errors
    }
    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      removePlantUser(userId).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Cloud user delete failed' : 'فشل حذف المستخدم من Firestore');
      });
    }
    if (target) {
      logAudit('حذف مستخدم', 'users', `تم حذف حساب "${target.name}" نهائياً`);
    }
  };

  const handleAssignRole = (userId: string, roleId: string) => {
    const target = usersRef.current.find((u) => u.id === userId);
    const roleName = roles.find((r) => r.id === roleId)?.name || roleId;
    if (!target) return;
    if ((target.role === 'founder' || roleId === 'founder') && !isFounderActor) return;
    const isApproving = Boolean(target.pendingApproval && roleId !== 'guest');
    const nextUser: User = {
      ...target,
      role: roleId,
      ...(isApproving ? { pendingApproval: false } : {}),
    };
    const next = usersRef.current.map((u) => (u.id === userId ? nextUser : u));
    persistUsersNow(next);
    setUsers(next);
    void syncUserToCloudIfReady(nextUser);
    logAudit(
      isApproving ? 'اعتماد وتعيين دور' : 'تعيين دور',
      'roles',
      isApproving
        ? `تمت الموافقة على "${target.name}" وتعيين دوره إلى "${roleName}"`
        : `تم تغيير دور "${target.name}" إلى "${roleName}"`
    );
  };

  const handleResetPassword = async (
    userId: string,
    newPassword?: string
  ): Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }> => {
    const target = usersRef.current.find((u) => u.id === userId);
    if (!target) {
      return { ok: false, error: lang === 'en' ? 'Account not found.' : 'الحساب غير موجود.' };
    }
    if (target.role === 'founder' && !isFounderActor) {
      return { ok: false, error: lang === 'en' ? 'Only the Founder can reset this password.' : 'لا يمكن إعادة تعيين كلمة مرور المؤسس إلا من قِبل المؤسس فقط.' };
    }
    const finalPassword = newPassword && newPassword.trim() ? newPassword.trim() : '123456';
    try {
      const sanitized = await sanitizeUserWithHash(
        {
          ...target,
          passwordResetRequested: false,
          passwordUpdatedAt: new Date().toISOString(),
        },
        finalPassword
      );
      const next = usersRef.current.map((u) => (u.id === userId ? sanitized : u));
      const savedLocal = persistUsersNow(next);
      setUsers(next);
      setCurrentUser((prev) => (prev.id === userId ? sanitized : prev));
      const cloud = await syncUserToCloudIfReady(sanitized);
      logAudit(
        'تحديث كلمة المرور',
        'users',
        `تم تحديث/إعادة تعيين كلمة مرور حساب "${target.name}" وتشفيرها وحفظها${cloud.synced ? ' سحابياً' : ' محلياً'}`
      );
      if (!savedLocal && !cloud.synced) {
        return {
          ok: false,
          syncedCloud: false,
          error:
            cloud.error ||
            (lang === 'en'
              ? 'Could not save the new password to local storage or cloud.'
              : 'تعذّر حفظ كلمة المرور الجديدة محلياً أو في السحابة.'),
        };
      }
      return { ok: true, syncedCloud: cloud.synced, error: cloud.error };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to hash/save password';
      setSyncError(msg);
      return { ok: false, error: msg };
    }
  };

  const handleSaveRole = (role: RoleDefinition) => {
    if (role.id === 'founder' && !isFounderActor) return;
    const prevRole = roles.find((r) => r.id === role.id);
    let safePerms = [...role.permissions];
    if (!isFounderActor) {
      const prevHasFounderView = Boolean(prevRole?.permissions.includes('founder.view'));
      safePerms = safePerms.filter((p) => p !== 'founder.view');
      if (prevHasFounderView) safePerms.push('founder.view');
    }
    const safeRole: RoleDefinition = { ...role, permissions: safePerms };
    const exists = roles.some((r) => r.id === safeRole.id);
    setRoles((prev) => (exists ? prev.map((r) => (r.id === safeRole.id ? safeRole : r)) : [...prev, safeRole]));
    syncRoleToCloudIfReady(safeRole);
    logAudit(
      exists ? 'تعديل دور' : 'إنشاء دور',
      'roles',
      `${exists ? 'تحديث صلاحيات' : 'إنشاء'} دور "${safeRole.name}" (${safeRole.permissions.length} صلاحية)`
    );
  };

  const handleDeleteRole = (roleId: string) => {
    if (roleId === 'founder') return;
    const target = roles.find((r) => r.id === roleId);
    const affected = users.filter((u) => u.role === roleId).map((u) => ({ ...u, role: 'member' }));
    setRoles((prev) => prev.filter((r) => r.id !== roleId));
    setUsers((prev) => prev.map((u) => (u.role === roleId ? { ...u, role: 'member' } : u)));
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      removePlantRole(roleId).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Cloud role delete failed' : 'فشل حذف الدور من Firestore');
      });
      affected.forEach((u) => syncUserToCloudIfReady(u));
    }
    if (target) {
      logAudit('حذف دور', 'roles', `تم حذف الدور "${target.name}"`);
    }
  };

  const activeDept =
    departments.find((d) => d.id === activeDepartmentId) || visibleDepartments[0] || departments[0];
  const activeAlertsCount = visibleAlerts.filter((a) => !a.resolved).length;

  const renderAccessDenied = (permLabel: string) => (
    <div className="max-w-lg mx-auto mt-16 p-8 rounded-2xl border border-dashed text-center space-y-2" style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}>
      <Lock className="w-10 h-10 mx-auto opacity-50" style={{ color: activeTheme.accent }} />
      <div className="font-bold text-sm" style={{ color: activeTheme.text }}>
        {lang === 'en' ? 'This page is locked for your account permissions' : 'هذه الصفحة مقفلة حسب صلاحيات حسابك'}
      </div>
      <p className="text-xs" style={{ color: activeTheme.muted }}>
        {lang === 'en' ? (
          <>Requires permission <strong>{permLabel}</strong> from Users &amp; Roles.</>
        ) : (
          <>تحتاج صلاحية <strong>{permLabel}</strong> من قسم المستخدمين والأدوار.</>
        )}
      </p>
    </div>
  );

  const handleLoginSuccess = (user: User, rememberMe: boolean) => {
    setCurrentUser(user);
    syncActiveDeptForUser(user);
    setIsAuthenticated(true);
    setActiveView('dashboard');
    try {
      if (rememberMe) {
        localStorage.setItem('ro_kabo_auth_session', user.id);
        sessionStorage.removeItem('ro_kabo_auth_session');
      } else {
        sessionStorage.setItem('ro_kabo_auth_session', user.id);
        localStorage.removeItem('ro_kabo_auth_session');
      }
    } catch {
      // ignore storage errors
    }
    setAuditLogs((prev) =>
      [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          actorId: user.id,
          actorName: user.name,
          action: 'تسجيل دخول',
          category: 'users' as const,
          details: `تم تسجيل دخول "${user.name}"${rememberMe ? ' (تذكرني)' : ''}`,
        },
        ...prev,
      ].slice(0, 300)
    );
    if (branding.welcomeEnabled) {
      setShowWelcome(true);
    }
  };

  const handleLogout = () => {
    logAudit('تسجيل خروج', 'users', `تم تسجيل خروج "${activeUser.name}"`);
    try {
      localStorage.removeItem('ro_kabo_auth_session');
      sessionStorage.removeItem('ro_kabo_auth_session');
    } catch {
      // ignore storage errors
    }
    setShowWelcome(false);
    setIsAuthenticated(false);
    if (auth.currentUser) {
      autoPulledUidRef.current = null;
      cloudHydratedRef.current = false;
      void signOut(auth).catch((err) => {
        reportFirestoreError(err, lang === 'en' ? 'Firebase sign out failed' : 'فشل تسجيل الخروج من Firebase');
      });
    }
  };

  const handleRequestPasswordReset = (userId: string) => {
    const target = usersRef.current.find((u) => u.id === userId);
    if (target) {
      const nextUser: User = { ...target, passwordResetRequested: true };
      const next = usersRef.current.map((u) => (u.id === userId ? nextUser : u));
      persistUsersNow(next);
      setUsers(next);
      void syncUserToCloudIfReady(nextUser);
    }
    if (target) {
      setAuditLogs((prev) =>
        [
          {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
            actorId: target.id,
            actorName: target.name,
            action: 'طلب استعادة كلمة المرور',
            category: 'users' as const,
            details: `طلب "${target.name}" (${target.email}) إعادة تعيين كلمة المرور من صفحة الدخول`,
          },
          ...prev,
        ].slice(0, 300)
      );
    }
  };

  if (!isAuthenticated) {
    return (
      <>
        <LoginView
          users={users}
          branding={branding}
          activeTheme={activeTheme}
          lang={lang}
          onToggleLang={toggleLang}
          onLoginSuccess={handleLoginSuccess}
          onRequestPasswordReset={handleRequestPasswordReset}
          onGoogleLogin={handleSignInGoogle}
          cloudError={syncError}
          cloudLoading={cloudSyncing}
        />
        {activeSiren && dismissedSirenId !== activeSiren.id && (
          <SirenOverlay
            siren={activeSiren}
            lang={lang}
            soundEnabled={soundEnabled}
            canStopForAll={false}
            onDismissLocal={handleDismissSirenLocal}
            onStopForAll={handleStopSirenForAll}
          />
        )}
      </>
    );
  }

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen w-full flex justify-center font-['Cairo'] select-none transition-colors duration-300"
      style={{ backgroundColor: activeTheme.cardAlt, color: activeTheme.text }}
    >
      <div
        className="w-full max-w-[430px] min-h-screen flex flex-col relative shadow-2xl sm:border-x overflow-x-hidden"
        style={{ backgroundColor: activeTheme.bg, borderColor: activeTheme.border }}
      >
        {/* Top Navbar */}
        <Navbar
          currentUser={activeUser}
          onSwitchUser={handleSwitchUser}
          onLogout={handleLogout}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          alertCount={activeAlertsCount}
          onOpenAlerts={() => setShowAlertsModal(true)}
          onTriggerBackup={() => navigateTo('backup')}
          onToggleMobileMenu={() => setMobileMenuOpen(prev => !prev)}
          activeTheme={activeTheme}
          appLogo={branding.appLogo}
          lang={lang}
          onToggleLang={toggleLang}
          canBroadcastSiren={canBroadcastSiren}
          onOpenSiren={() => {
            void unlockAudio();
            setShowSirenModal(true);
          }}
          hasActiveSiren={Boolean(activeSiren)}
          aiEnabled={aiEnabled}
          onToggleAi={() => setAiEnabled(prev => !prev)}
        />

        {/* Main Body */}
        <div className="flex flex-1 overflow-x-hidden relative">
          {/* Mobile Drawer Overlay & Slide-over Sidebar (always mobile drawer inside frame) */}
          <div className={`fixed inset-0 z-50 flex justify-center ${mobileMenuOpen ? '' : 'pointer-events-none'}`}>
            <div className="w-full max-w-[430px] h-full relative overflow-hidden">
              {mobileMenuOpen && (
                <div
                  onClick={() => setMobileMenuOpen(false)}
                  className="absolute inset-0 bg-black/60 backdrop-blur-xs pointer-events-auto"
                />
              )}
              <div
                className={`absolute inset-y-0 ${lang === 'ar' ? 'right-0' : 'left-0'} z-10 h-full shadow-2xl pointer-events-auto transform ${
                  mobileMenuOpen
                    ? 'translate-x-0'
                    : lang === 'ar'
                    ? 'translate-x-full'
                    : '-translate-x-full'
                } transition-transform duration-300 ease-in-out`}
              >
                <Sidebar
                  departments={visibleDepartments}
                  activeView={activeView}
                  onSelectView={(v) => navigateTo(v)}
                  activeDepartmentId={activeDepartmentId}
                  onSelectDepartment={(id) => navigateTo('department', id)}
                  activeTheme={activeTheme}
                  userPermissions={userPermissions}
                  canViewDesign={canViewDesign}
                  canViewSettings={canViewSettings}
                  canTrainAi={canTrainAi}
                  isFounder={activeUser.role === 'founder'}
                  pendingApprovalCount={pendingApprovalCount}
                  userAvatar={activeUser.avatar}
                  userName={activeUser.name}
                  lang={lang}
                  onCloseMobile={() => setMobileMenuOpen(false)}
                />
              </div>
            </div>
          </div>

          {/* Content Area */}
          <main
            className="flex-1 min-w-0 overflow-y-auto pb-16 transition-colors duration-300"
            style={{ backgroundColor: activeTheme.bg }}
          >
          {activeUser.role === 'guest' && activeUser.pendingApproval && (
            <div
              role="status"
              className="mx-3 mt-3 p-3 rounded-xl border border-amber-500/50 bg-amber-950/60 text-amber-100 text-xs flex flex-col gap-2 shadow-lg"
            >
              <div className="flex items-start gap-2 min-w-0">
                <Clock className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                <div className="min-w-0 leading-relaxed">
                  <div className="font-bold text-amber-200 mb-0.5">
                    {lang === 'en' ? 'Read-Only Guest — Pending Approval' : 'صلاحية ضيف (قراءة فقط) — بانتظار موافقة المسؤول'}
                  </div>
                  <div className="text-[11px] opacity-95">
                    {lang === 'en'
                      ? 'Your Google account is active with read-only guest access until an administrator approves your account and assigns a role and departments.'
                      : 'تم تسجيل دخولك بحساب Google بصلاحية ضيف (قراءة فقط) لحين موافقة مسؤول المحطة على حسابك وتعيين الدور والأقسام المسموحة لك.'}
                  </div>
                </div>
              </div>
              {fbUser && (
                <button
                  type="button"
                  disabled={cloudSyncing}
                  onClick={() => void handlePullFromCloud()}
                  className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-100 font-bold text-[11px] transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                  <span>{lang === 'en' ? 'Check Approval Status' : 'تحديث حالة الصلاحية'}</span>
                </button>
              )}
            </div>
          )}
          {syncError && (
            <div
              role="alert"
              className="mx-3 mt-3 sm:mx-5 p-3 rounded-xl border border-rose-500/50 bg-rose-950/70 text-rose-100 text-xs flex items-start justify-between gap-3 shadow-lg"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <div className="min-w-0 break-words">
                  <div className="font-bold text-rose-200 mb-0.5">
                    {lang === 'en' ? 'Firestore Sync Error' : 'خطأ في المزامنة مع قاعدة البيانات (Firestore)'}
                  </div>
                  <div className="opacity-95">{syncError}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                className="p-1 rounded-lg hover:bg-rose-900/50 text-rose-200 shrink-0"
                aria-label={lang === 'en' ? 'Dismiss error' : 'إغلاق الخطأ'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {activeView === 'dashboard' && (
            <ExecutiveDashboard
              currentUser={activeUser}
              departments={visibleDepartments}
              readings={displayReadings}
              customTables={displayCustomTables}
              alerts={visibleAlerts}
              onSelectDepartment={(id) => navigateTo('department', id)}
              onNavigate={(v) => navigateTo(v)}
              activeTheme={activeTheme}
              currentStyle={currentStyle}
              lang={lang}
              savedLauncherId={launcherId}
              launcherLayout={launcherLayout}
              canViewReports={can('data.view')}
              canViewDesign={canViewDesign}
              canViewUsers={can('users.view') || can('roles.view') || can('logs.view') || can('departments.manage')}
              pendingApprovalCount={pendingApprovalCount}
              canViewBackup={can('system.backup')}
              canViewSettings={canViewSettings}
              canTrainAi={canTrainAi}
              openWorkOrdersCount={visibleWorkOrders.filter((o) => o.status !== 'resolved').length}
              overdueMaintenanceCount={maintenanceTasks.filter((t) => {
                if (!t.nextDueAt) return false;
                return t.nextDueAt <= new Date().toISOString().slice(0, 10);
              }).length}
              pendingHandoversCount={handovers.filter((h) => h.status === 'pending').length}
              onOpenQrCenter={() => setShowQrModal(true)}
              onOpenWhatsAppSummary={() => setShowWhatsAppModal(true)}
              aiEnabled={aiEnabled}
              onToggleAi={() => setAiEnabled((prev) => !prev)}
            />
          )}

          {activeView === 'department' && activeDepartmentId !== 'design' && (
            canAccessAllDepts || allowedDeptIds.has(activeDepartmentId) ? (
              <DepartmentView
                department={activeDept}
                users={visibleUsersForStaff}
                readings={displayReadings}
                onAddReading={handleAddReading}
                soundEnabled={soundEnabled}
                customTables={displayCustomTables}
                onUpdateCustomTable={(tbl) => {
                  const stamped: CustomTable = {
                    ...tbl,
                    operationalDay: tbl.operationalDay || getOperationalDayKey(),
                    updatedAt: new Date().toISOString(),
                  };
                  const next = customTablesRef.current.map((t) => (t.id === stamped.id ? stamped : t));
                  persistCustomTablesNow(next);
                  setCustomTables(next);
                  syncCustomTableToCloud(stamped);
                }}
                onAddTableForDepartment={(deptId) => {
                  setDesignTargetDeptId(deptId);
                  setReportsRequestedTab('data-management');
                  navigateTo('reports');
                }}
                activeTheme={activeTheme}
                canCreateReading={can('data.create')}
                canExportReports={can('reports.export')}
                canManageWarehouse={canViewDesign}
                canManageDepartment={can('departments.manage')}
                canEditDepartmentImage={can('departments.image')}
                onRenameDepartment={(newName) =>
                  handleUpdateDepartment(activeDept.id, { name: newName })
                }
                onUpdateDepartmentImage={(img) =>
                  handleUpdateDepartmentImage(activeDept.id, img)
                }
                thresholds={thresholds}
                onUpdateThreshold={handleUpdateThreshold}
                handovers={handovers}
                onCreateHandover={handleCreateHandover}
                onAcceptHandover={handleAcceptHandover}
                onCreateWorkOrder={handleCreateWorkOrder}
                onPushAlert={handlePushPlantAlert}
                currentUserName={activeUser.name}
                aiEnabled={aiEnabled}
                aiBrain={aiBrain}
                lang={lang}
              />
            ) : (
              renderAccessDenied(
                lang === 'en' ? 'Department access' : 'صلاحية الوصول لهذا القسم'
              )
            )
          )}

          {activeView === 'maintenance' && (
            <MaintenanceCipView
              departments={visibleDepartments}
              tasks={maintenanceTasks}
              inventory={inventoryItems}
              currentUserName={activeUser.name}
              onAddTask={handleAddMaintenanceTask}
              onCompleteTask={handleCompleteMaintenanceTask}
              onDeleteTask={handleDeleteMaintenanceTask}
              onAddInventoryItem={handleAddInventoryItem}
              onAdjustInventory={handleAdjustInventory}
              onDeleteInventoryItem={handleDeleteInventoryItem}
              canManage={can('inventory.manage') || can('departments.manage') || activeUser.role === 'founder'}
              activeTheme={activeTheme}
              lang={lang}
            />
          )}

          {activeView === 'work-orders' && (
            <WorkOrdersView
              departments={visibleDepartments}
              orders={visibleWorkOrders}
              currentUserName={activeUser.name}
              onCreateOrder={handleCreateWorkOrder}
              onStartOrder={handleStartWorkOrder}
              onResolveOrder={handleResolveWorkOrder}
              onDeleteOrder={handleDeleteWorkOrder}
              canManage={
                can('inventory.manage') ||
                can('departments.manage') ||
                activeUser.role === 'founder' ||
                activeUser.role === 'manager'
              }
              canCreate={can('data.create')}
              activeTheme={activeTheme}
              lang={lang}
            />
          )}

          {activeView === 'energy-cost' && (
            <EnergyCostView
              departments={visibleDepartments}
              readings={displayReadings}
              config={energyConfig}
              onUpdateConfig={handleUpdateEnergyConfig}
              canEdit={
                can('settings.manage') ||
                can('departments.manage') ||
                activeUser.role === 'founder' ||
                activeUser.role === 'manager'
              }
              activeTheme={activeTheme}
              lang={lang}
            />
          )}

          {activeView === 'library' && (
            <PublicLibraryView
              items={displayLibraryItems}
              currentUserName={activeUser.name}
              onAddItem={handleAddLibraryItem}
              onToggleBookmark={handleToggleLibraryBookmark}
              onDeleteItem={handleDeleteLibraryItem}
              canManage={
                can('inventory.manage') ||
                can('departments.manage') ||
                activeUser.role === 'founder' ||
                activeUser.role === 'manager'
              }
              activeTheme={activeTheme}
              lang={lang}
              aiEnabled={aiEnabled}
            />
          )}

          {activeView === 'ai-assistant' && (
            <AiAssistant
              departments={visibleDepartments}
              readings={displayReadings}
              plantContextPayload={livePlantContextPayload}
              lang={lang}
            />
          )}

          {activeView === 'ai-training' && (
            canTrainAi ? (
              <AiTrainingCenterView
                departments={visibleDepartments}
                readings={displayReadings}
                customTables={displayCustomTables}
                alerts={visibleAlerts}
                workOrders={displayWorkOrders}
                handovers={displayHandovers}
                maintenanceTasks={maintenanceTasks}
                thresholds={thresholds}
                energyConfig={energyConfig}
                aiBrain={aiBrain}
                onUpdateAiBrain={(updater) => {
                  if (!canTrainAi || activeUser.role === 'guest') return;
                  setAiBrain((prev) => updater(prev));
                }}
                onDispatchReportAlert={(summaryMsg, level) => {
                  if (!canTrainAi || activeUser.role === 'guest') return;
                  handlePushPlantAlert({
                    departmentId: 'all',
                    level,
                    message: summaryMsg,
                    resolved: false,
                  });
                  logAudit('إرسال تقرير حالة المحطة', 'reports', summaryMsg.slice(0, 120));
                }}
                currentUserName={activeUser.name}
                activeTheme={activeTheme}
                lang={lang}
              />
            ) : (
              <div
                className="mx-3 my-8 p-8 rounded-2xl border border-dashed text-center space-y-3"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              >
                <Lock className="w-10 h-10 mx-auto opacity-40" style={{ color: activeTheme.accent }} />
                <div className="font-bold text-sm" style={{ color: activeTheme.text }}>
                  {lang === 'en'
                    ? 'No permission to access AI Assistant Training'
                    : 'ليس لديك صلاحية للوصول إلى تدريب المساعد الذكي'}
                </div>
                <p className="text-xs" style={{ color: activeTheme.muted }}>
                  {lang === 'en'
                    ? 'Ask the plant administrator to enable the AI Training permission for your role.'
                    : 'اطلب من مدير أو مؤسس المحطة تفعيل بند «تدريب المساعد الذكي وتقرير المحطة» لدورك من إدارة المستخدمين.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigateTo('dashboard')}
                  data-keep-white="true"
                  className="px-4 py-2 rounded-xl text-xs font-bold"
                  style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                >
                  {lang === 'en' ? 'Back to Dashboard' : 'العودة للرئيسية'}
                </button>
              </div>
            )
          )}

          {(activeView === 'reports' || (activeView === 'department' && activeDepartmentId === 'design')) && (
            can('data.view') || canViewDesign ? (
              <ReportsView
                departments={visibleDepartments}
                allDepartments={departments}
                readings={displayReadings}
                archivedTables={displayArchivedTables}
                onDeleteArchivedTable={(id) => {
                  const target = archivedTablesRef.current.find((a) => a.id === id);
                  const next = archivedTablesRef.current.filter((a) => a.id !== id);
                  persistArchivedTablesNow(next);
                  setArchivedTables(next);
                  const activeFb = auth.currentUser || fbUser;
                  if (activeFb && isUserAuthorizedForSync(activeFb)) {
                    removeArchivedTable(id).catch((err) => {
                      reportFirestoreError(err, lang === 'en' ? 'Archive delete failed' : 'فشل حذف الأرشيف من Firestore');
                    });
                  }
                  if (target) {
                    logAudit('حذف سجل مؤرشف', 'data', `تم حذف "${target.title}" ليوم ${target.operationalDay}`);
                  }
                }}
                onApproveArchivedTable={(id) => {
                  const target = archivedTablesRef.current.find((a) => a.id === id);
                  if (!target) return;
                  const updated: ArchivedTableRecord = {
                    ...target,
                    approved: true,
                    approvedBy: activeUser.name,
                    approvedAt: new Date().toISOString(),
                  };
                  const next = archivedTablesRef.current.map((a) => (a.id === id ? updated : a));
                  persistArchivedTablesNow(next);
                  setArchivedTables(next);
                  syncArchivedTableToCloud(updated);
                  logAudit('اعتماد وردية/تقرير', 'data', `تم اعتماد "${target.title}" ليوم ${target.operationalDay}`);
                }}
                onArchiveTodayNow={() => {
                  const cnt = runDailyArchiveCheck(true);
                  if (cnt > 0) {
                    logAudit('أرشفة يدوية', 'reports', `تمت أرشفة ${cnt} جدول ونقلها للأرشيف`);
                  }
                  return cnt;
                }}
                activeTheme={activeTheme}
                canExport={can('reports.export')}
                canDeleteArchive={can('data.delete')}
                canApproveArchive={can('data.approve')}
                canViewArchive={can('data.view')}
                canManageData={canViewDesign}
                customTables={customTables}
                onSaveCustomTable={(tbl) => {
                  const stamped: CustomTable = { ...tbl, updatedAt: new Date().toISOString() };
                  const next = [stamped, ...customTablesRef.current.filter((t) => t.id !== stamped.id)];
                  persistCustomTablesNow(next);
                  setCustomTables(next);
                  syncCustomTableToCloud(stamped);
                  logAudit('حفظ/إنزال جدول', 'inventory', `تم حفظ أو تحديث الجدول "${stamped.title}" (${stamped.targetDepartmentId})`);
                }}
                onDeleteCustomTable={(id) => {
                  const target = customTablesRef.current.find((t) => t.id === id);
                  const next = customTablesRef.current.filter((t) => t.id !== id);
                  persistCustomTablesNow(next);
                  setCustomTables(next);
                  const activeFb = auth.currentUser || fbUser;
                  if (activeFb && isUserAuthorizedForSync(activeFb)) {
                    removeCustomTable(id).catch((err) => {
                      reportFirestoreError(err, lang === 'en' ? 'Table delete failed' : 'فشل حذف الجدول من Firestore');
                    });
                  }
                  if (target) {
                    logAudit('حذف جدول', 'inventory', `تم حذف الجدول "${target.title}"`);
                  }
                }}
                currentUser={activeUser}
                requestedTab={
                  activeView === 'department' && activeDepartmentId === 'design'
                    ? 'data-management'
                    : reportsRequestedTab
                }
                onConsumeRequestedTab={() => setReportsRequestedTab(null)}
                initialTargetDeptId={designTargetDeptId}
                onConsumeInitialTarget={() => setDesignTargetDeptId(null)}
                aiEnabled={aiEnabled}
                lang={lang}
              />
            ) : (
              renderAccessDenied('data.view')
            )
          )}

          {activeView === 'profile' && (
            <ProfileView
              currentUser={activeUser}
              departments={departments}
              roles={visibleRolesForStaff}
              isCloudConnected={Boolean(fbUser && isUserAuthorizedForSync(fbUser))}
              isCloudAdmin={fbAdmin}
              onUpdateProfile={handleUpdateOwnProfile}
              activeTheme={activeTheme}
              lang={lang}
            />
          )}

          {(activeView === 'settings' || activeView === 'users' || activeView === 'backup') && (
            canViewSettings || can('users.view') || can('system.backup') ? (
              <SettingsView
                currentMode={currentMode}
                onSelectMode={(m) => {
                  setCurrentMode(m);
                  logAudit('تغيير وضع الواجهة', 'settings', `تم التبديل إلى الوضع ${m === 'light' ? 'النهاري' : 'الليلي'}`);
                }}
                currentTheme={activeTheme.id}
                onSelectTheme={(t) => {
                  setCurrentTheme(t);
                  logAudit('تغيير ألوان الواجهة', 'settings', `تم اختيار الثيم ${t}`);
                }}
                currentStyle={currentStyle}
                onSelectStyle={(s) => {
                  setCurrentStyle(s);
                  const stName = STYLES.find((x) => x.id === s)?.name || s;
                  logAudit('تغيير استايل العرض', 'settings', `تم تطبيق استايل العرض "${stName}"`);
                }}
                onApplyThemeStyle={(preset: ThemeStylePreset) => {
                  setCurrentMode(preset.mode);
                  setCurrentTheme(preset.themeId);
                  setCurrentStyle(preset.styleId);
                  logAudit('تطبيق ثيم استايل متكامل', 'settings', `تم تطبيق "${preset.name}" (${preset.subtitle})`);
                }}
                activeTheme={activeTheme}
                branding={branding}
                onUpdateBranding={(next) => {
                  setBranding(next);
                  logAudit('تحديث الشعارات والترحيب', 'settings', 'تم تحديث شعارات التطبيق أو رسالة الترحيب');
                }}
                onPreviewWelcome={() => setShowWelcome(true)}
                isFounder={activeUser.role === 'founder'}
                canManageSettings={canManageSettings}
                savedLauncherId={launcherId}
                onSaveLauncherId={(id) => {
                  handleSaveLauncherId(id);
                  logAudit('تغيير تصميم اللانشر', 'settings', `تم اختيار اللانشر رقم #${id}`);
                }}
                launcherLayout={launcherLayout}
                onSaveLauncherLayout={(layoutId) => {
                  handleSaveLauncherLayout(layoutId);
                  logAudit('تغيير شكل اللانشر', 'settings', `تم اعتماد شكل اللانشر "${layoutId}"`);
                }}
                cloudSyncSlot={
                  <CloudSyncBar
                    fbUser={fbUser}
                    fbAdmin={fbAdmin}
                    authReady={authReady}
                    syncing={cloudSyncing}
                    lastSyncedAt={lastSyncedAt}
                    syncMessage={syncMessage}
                    syncError={syncError}
                    onSignInGoogle={() => void handleSignInGoogle()}
                    onSignOutGoogle={() => void handleSignOutGoogle()}
                    onPullFromCloud={() => void handlePullFromCloud()}
                    onPushAllToCloud={() => void handlePushAllToCloud()}
                    activeTheme={activeTheme}
                    lang={lang}
                  />
                }
                users={visibleUsersForStaff}
                departments={departments}
                roles={visibleRolesForStaff}
                auditLogs={visibleAuditLogsForStaff}
                currentUser={activeUser}
                onAddUser={handleAddUser}
                onUpdateUser={handleUpdateUser}
                onToggleUserStatus={(userId) => {
                  const target = usersRef.current.find((u) => u.id === userId);
                  if (target?.role === 'founder' && !isFounderActor) return;
                  handleToggleUserStatus(userId);
                }}
                onDeleteUser={(userId) => {
                  const target = usersRef.current.find((u) => u.id === userId);
                  if (target?.role === 'founder' && !isFounderActor) return;
                  handleDeleteUser(userId);
                }}
                onAssignRole={(userId, roleId) => {
                  const target = usersRef.current.find((u) => u.id === userId);
                  if (target?.role === 'founder' && !isFounderActor) return;
                  if (roleId === 'founder' && !isFounderActor) return;
                  handleAssignRole(userId, roleId);
                }}
                onResetPassword={(userId, newPwd) => {
                  const target = usersRef.current.find((u) => u.id === userId);
                  if (target?.role === 'founder' && !isFounderActor) {
                    return Promise.resolve({
                      ok: false,
                      error: lang === 'en' ? 'Not permitted.' : 'ليس لديك صلاحية لهذا الإجراء.',
                    });
                  }
                  return handleResetPassword(userId, newPwd);
                }}
                onSaveRole={handleSaveRole}
                onDeleteRole={handleDeleteRole}
                onSwitchUser={(u) => {
                  if (u.status === 'disabled') return;
                  if (u.role === 'founder' && !isFounderActor) return;
                  setCurrentUser(u);
                  syncActiveDeptForUser(u);
                  logAudit('تبديل حساب', 'users', `تم التبديل إلى حساب "${u.name}"`);
                }}
                missingDefaultUsersCount={
                  INITIAL_USERS.filter(
                    (d) =>
                      (canViewFounder || d.role !== 'founder') &&
                      !users.some(
                        (u) =>
                          u.id === d.id ||
                          (u.email && d.email && u.email.toLowerCase() === d.email.toLowerCase())
                      )
                  ).length
                }
                onRestoreDefaultUsers={() => {
                  const existingIds = new Set(users.map((u) => u.id));
                  const existingEmails = new Set(
                    users.map((u) => (u.email || '').toLowerCase()).filter(Boolean)
                  );
                  const missing = INITIAL_USERS.filter(
                    (d) =>
                      (isFounderActor || d.role !== 'founder') &&
                      !existingIds.has(d.id) &&
                      !existingEmails.has((d.email || '').toLowerCase())
                  );
                  if (missing.length > 0) {
                    const next = [...usersRef.current, ...missing];
                    persistUsersNow(next);
                    setUsers(next);
                    missing.forEach((u) => {
                      void syncUserToCloudIfReady(u);
                    });
                    try {
                      localStorage.removeItem('ro_kabo_deleted_user_ids');
                    } catch {
                      // ignore
                    }
                    logAudit(
                      'استعادة المستخدمين الافتراضيين',
                      'users',
                      `تمت إضافة ${missing.length} مستخدم من قائمة طاقم المحطة الافتراضية`
                    );
                  }
                  return missing.length;
                }}
                onUpdateDepartment={handleUpdateDepartment}
                onMergeDepartments={handleMergeDepartments}
                onRestoreDefaultDepartments={handleRestoreDefaultDepartments}
                readings={readings}
                initialTab={activeView === 'users' ? 'users' : activeView === 'backup' ? 'backup' : 'appearance'}
                pendingApprovalCount={pendingApprovalCount}
                aiEnabled={aiEnabled}
                onToggleAi={(next) => setAiEnabled(next)}
                lang={lang}
              />
            ) : (
              renderAccessDenied('settings.view')
            )
          )}
        </main>
      </div>

      {/* Post-login Welcome Splash designed by Founder */}
      {showWelcome && (
        <WelcomeOverlay
          user={activeUser}
          branding={branding}
          activeTheme={activeTheme}
          lang={lang}
          onEnter={() => setShowWelcome(false)}
        />
      )}

      {/* Alerts Modal */}
      {showAlertsModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div
            className="border rounded-2xl max-w-[400px] w-full p-4 shadow-2xl space-y-3"
            style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}44` }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: activeTheme.border }}>
              <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: activeTheme.text }}>
                <Bell className="w-5 h-5" style={{ color: activeTheme.accent }} />
                <span>{lang === 'en' ? 'RO. KABO Plant Alerts & Faults' : 'تنبيهات وأخطاء محطة RO. KABO'}</span>
              </h3>
              <button onClick={() => setShowAlertsModal(false)} className="hover:opacity-80" style={{ color: activeTheme.muted }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {visibleAlerts.length === 0 ? (
                <div className="text-center py-8 text-xs" style={{ color: activeTheme.muted }}>
                  {lang === 'en'
                    ? 'No active alerts. All plant departments are operating normally.'
                    : 'لا توجد أي تنبيهات حالية. جميع الأقسام تعمل بكفاءة تامة.'}
                </div>
              ) : (
                visibleAlerts.map(alt => {
                  const dept = departments.find(d => d.id === alt.departmentId);
                  return (
                    <div
                      key={alt.id}
                      className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                        alt.level === 'critical'
                          ? 'bg-red-950/40 border-red-900/60 text-red-200'
                          : alt.level === 'warning'
                          ? 'bg-amber-950/40 border-amber-900/60 text-amber-200'
                          : 'bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className={`w-5 h-5 shrink-0 ${alt.level === 'critical' ? 'text-red-400 animate-bounce' : 'text-amber-400'}`} />
                        <div>
                          <div className="font-bold text-xs">
                            {dept ? getDeptDisplayName(dept, lang) : lang === 'en' ? 'General' : 'قسم عام'} - {new Date(alt.timestamp).toLocaleTimeString(getLocale(lang))}
                          </div>
                          <p className="text-xs mt-1 leading-relaxed">{alt.message}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setAlerts(prev => prev.map(a => a.id === alt.id ? { ...a, resolved: true } : a));
                          if (fbUser && isUserAuthorizedForSync(fbUser)) {
                            void pushAlertResolved(alt.id, true).catch((err) => {
                              reportFirestoreError(err, lang === 'en' ? 'Alert resolve failed' : 'فشل تحديث حالة التنبيه في Firestore');
                            });
                          }
                        }}
                        className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-[10px] rounded-lg border border-slate-700 shrink-0 transition"
                      >
                        {alt.resolved
                          ? lang === 'en' ? 'Resolved' : 'محلول'
                          : lang === 'en' ? 'Mark Resolved' : 'تم الحل'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: activeTheme.border }}>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void unlockAudio().then(() => playAlertSound('test'));
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition hover:opacity-90"
                  style={{
                    backgroundColor: activeTheme.cardAlt,
                    borderColor: activeTheme.border,
                    color: activeTheme.accent,
                  }}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Test Sound' : 'تجربة الصوت'}</span>
                </button>
                {canBroadcastSiren && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAlertsModal(false);
                      void unlockAudio();
                      setShowSirenModal(true);
                    }}
                    data-keep-white="true"
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 transition shadow"
                  >
                    <Siren className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'Broadcast Siren' : 'بث سرينة للجميع'}</span>
                  </button>
                )}
              </div>
              <button
                onClick={() => setShowAlertsModal(false)}
                className="btn-accent px-4 py-2 rounded-xl text-xs font-bold transition shadow"
                style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
              >
                {lang === 'en' ? 'Close' : 'إغلاق'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manager Siren Broadcast Modal */}
      {showSirenModal && canBroadcastSiren && (
        <SirenBroadcastModal
          currentUser={activeUser}
          activeSiren={activeSiren}
          history={sirenHistory}
          activeTheme={activeTheme}
          lang={lang}
          onTriggerSiren={handleTriggerSiren}
          onStopSiren={handleStopSirenForAll}
          onClose={() => setShowSirenModal(false)}
        />
      )}

      {/* Unit QR Label Center Modal */}
      {showQrModal && (
        <QrCenterModal
          departments={visibleDepartments}
          initialDeptId={activeView === 'department' ? activeDepartmentId : undefined}
          onJumpToDepartment={(deptId) => navigateTo('department', deptId)}
          onClose={() => setShowQrModal(false)}
          activeTheme={activeTheme}
          lang={lang}
        />
      )}

      {/* Daily WhatsApp Summary Modal */}
      {showWhatsAppModal && (
        <WhatsAppSummaryModal
          readings={displayReadings}
          alerts={visibleAlerts}
          workOrders={displayWorkOrders}
          maintenanceTasks={maintenanceTasks}
          inventory={inventoryItems}
          handovers={displayHandovers}
          onClose={() => setShowWhatsAppModal(false)}
          activeTheme={activeTheme}
          lang={lang}
        />
      )}

      {/* Global Full-Screen Emergency Siren Overlay for ALL users */}
      {activeSiren && dismissedSirenId !== activeSiren.id && (
        <SirenOverlay
          siren={canViewFounder ? activeSiren : { ...activeSiren, senderName: maskFounderText(activeSiren.senderName) }}
          lang={lang}
          soundEnabled={soundEnabled}
          canStopForAll={canBroadcastSiren}
          onDismissLocal={handleDismissSirenLocal}
          onStopForAll={handleStopSirenForAll}
        />
      )}

      {/* Global Floating AI Assistant Widget (accessible in every nook & cranny of the app) */}
      <FloatingAiWidget
        departments={visibleDepartments}
        readings={displayReadings}
        activeTheme={activeTheme}
        aiEnabled={aiEnabled}
        plantContextPayload={livePlantContextPayload}
        onOpenAiTraining={canTrainAi ? () => navigateTo('ai-training') : undefined}
        lang={lang}
      />

      {/* Searchable Staff Switcher & Quick Directory Modal */}
      {showUserSwitcherModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div
            className="border rounded-2xl max-w-[400px] w-full p-3.5 shadow-2xl space-y-3 max-h-[85vh] flex flex-col"
            style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: activeTheme.border }}>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5" style={{ color: activeTheme.accent }} />
                <div>
                  <h3 className="text-sm sm:text-base font-bold" style={{ color: activeTheme.text }}>
                    {lang === 'en'
                      ? `Switch Account / Plant Staff Directory (${visibleUsersForStaff.filter((u) => (u.status || 'active') === 'active').length})`
                      : `دليل الطاقم وتبديل الحساب السريع (${visibleUsersForStaff.filter((u) => (u.status || 'active') === 'active').length} مستخدم نشط)`}
                  </h3>
                  <p className="text-[11px]" style={{ color: activeTheme.muted }}>
                    {lang === 'en'
                      ? 'Search by name, department, or role to switch immediately.'
                      : 'ابحث بالاسم أو القسم أو الدور للتبديل المباشر.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUserSwitcherModal(false)}
                className="p-1 opacity-75 hover:opacity-100"
                style={{ color: activeTheme.muted }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search
                className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 ${lang === 'ar' ? 'right-3' : 'left-3'}`}
                style={{ color: activeTheme.muted }}
              />
              <input
                type="text"
                autoFocus
                value={userSwitchSearch}
                onChange={(e) => setUserSwitchSearch(e.target.value)}
                placeholder={lang === 'en' ? 'Search staff name or department...' : 'ابحث باسم المستخدم أو القسم...'}
                className={`w-full py-2 rounded-xl border text-xs focus:outline-none ${lang === 'ar' ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>

            <div className="overflow-y-auto space-y-1.5 flex-1 pr-1">
              {visibleUsersForStaff
                .filter((u) => (u.status || 'active') === 'active')
                .filter((u) => {
                  const q = userSwitchSearch.trim().toLowerCase();
                  if (!q) return true;
                  const deptName = u.departmentId
                    ? getDeptDisplayName(departments.find((d) => d.id === u.departmentId) || { id: u.departmentId, name: u.departmentId, code: '', icon: '', description: '', unitCount: 1, supervisorId: '', memberIds: [] }, lang)
                    : '';
                  return `${u.name} ${u.title} ${u.email} ${u.role} ${deptName}`.toLowerCase().includes(q);
                })
                .map((u) => {
                  const isMe = u.id === activeUser.id;
                  const deptObj = u.departmentId ? departments.find((d) => d.id === u.departmentId) : undefined;
                  const deptLabel = deptObj ? getDeptDisplayName(deptObj, lang) : (lang === 'en' ? 'General Management' : 'الإدارة العامة');
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        if (u.role === 'founder' && !isFounderActor) return;
                        setCurrentUser(u);
                        syncActiveDeptForUser(u);
                        setShowUserSwitcherModal(false);
                        logAudit('تبديل حساب', 'users', `تم التبديل إلى حساب "${u.name}"`);
                      }}
                      className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 transition ${lang === 'ar' ? 'text-right' : 'text-left'} hover:opacity-90`}
                      style={{
                        backgroundColor: isMe ? `${activeTheme.accent}18` : activeTheme.cardAlt,
                        borderColor: isMe ? activeTheme.accent : activeTheme.border,
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="btn-accent w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden"
                          style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                        >
                          {u.avatar ? (
                            <img
                              src={u.avatar}
                              alt={u.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            u.name.charAt(0)
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-xs truncate" style={{ color: activeTheme.text }}>
                            {u.name}
                          </div>
                          <div className="text-[10px] truncate" style={{ color: activeTheme.muted }}>
                            {u.title} • {deptLabel}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${isMe ? 'btn-accent' : ''}`}
                        style={
                          isMe
                            ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText, borderColor: activeTheme.accent }
                            : { backgroundColor: activeTheme.card, color: activeTheme.accent, borderColor: activeTheme.border }
                        }
                      >
                        {isMe ? (lang === 'en' ? 'Active' : 'نشط حالياً') : (lang === 'en' ? 'Switch' : 'تبديل')}
                      </span>
                    </button>
                  );
                })}
            </div>

            {(can('users.view') || canViewSettings) && (
              <div className="pt-2 border-t flex justify-end" style={{ borderColor: activeTheme.border }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowUserSwitcherModal(false);
                    navigateTo('users');
                  }}
                  data-keep-white={pendingApprovalCount > 0 ? 'true' : undefined}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition hover:opacity-90 ${
                    pendingApprovalCount > 0
                      ? 'bg-orange-500 hover:bg-orange-600 text-white border-orange-400 shadow-md shadow-orange-500/30'
                      : ''
                  }`}
                  style={
                    pendingApprovalCount > 0
                      ? undefined
                      : { backgroundColor: activeTheme.cardAlt, borderColor: `${activeTheme.accent}55`, color: activeTheme.accent }
                  }
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Open Full Users & Permissions Manager' : 'فتح صفحة إدارة المستخدمين والصلاحيات الكاملة'}</span>
                  {pendingApprovalCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-white text-[10px] font-black leading-none">
                      {pendingApprovalCount}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
