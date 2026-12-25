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
} from './types';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  CloudSnapshotPayload,
  isFirebaseAdmin,
  isUserAuthorizedForSync,
  pullCloudWorkspace,
  pushAlert,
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
  pushReading,
  removeArchivedTable,
  removeCustomTable,
  removeInventoryItem,
  removeMaintenanceTask,
  removePlantRole,
  removePlantUser,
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
import { UserManagement } from './components/UserManagement';
import { BackupManager } from './components/BackupManager';
import { ReportsView } from './components/ReportsView';
import { SettingsView, THEMES, STYLES, ThemeMode, DARK_THEMES, LIGHT_THEMES, ThemeStylePreset } from './components/SettingsView';
import { LoginView } from './components/LoginView';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { SirenOverlay } from './components/SirenOverlay';
import { SirenBroadcastModal } from './components/SirenBroadcastModal';
import { AlertTriangle, Bell, Lock, Search, Siren, Users, Volume2, X } from 'lucide-react';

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
        targetDepartmentId: typeof tbl.targetDepartmentId === 'string' && tbl.targetDepartmentId.trim() ? tbl.targetDepartmentId : 'all',
        columns: finalCols,
        rows: safeRows,
        createdBy: typeof tbl.createdBy === 'string' ? tbl.createdBy : 'قسم التصميم',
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
      return sanitizeCustomTables(parsed);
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
      if (remoteTs > localTs) {
        map.set(remote.id, remote);
      } else if (remoteTs === localTs && hasHash(remote) && !hasHash(local)) {
        map.set(remote.id, remote);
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

  const syncCustomTableToCloud = (tbl: CustomTable) => {
    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      pushCustomTable(tbl).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Cloud table sync failed');
      });
    }
  };

  const syncArchivedTableToCloud = (rec: ArchivedTableRecord) => {
    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      pushArchivedTable(rec).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Cloud archive sync failed');
      });
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        const admin = await isFirebaseAdmin(user);
        setFbAdmin(admin);
        if (isUserAuthorizedForSync(user) && autoPulledUidRef.current !== user.uid) {
          autoPulledUidRef.current = user.uid;
          try {
            const snap = await pullCloudWorkspace(user, admin);
            applyCloudSnapshotRef.current?.(snap);
            cloudHydratedRef.current = true;
            setLastSyncedAt(new Date().toLocaleTimeString(document.documentElement.lang === 'en' ? 'en-US' : 'ar-SA', { hour: '2-digit', minute: '2-digit' }));
          } catch (err) {
            autoPulledUidRef.current = null;
            setSyncError(err instanceof Error ? err.message : 'Initial cloud sync failed');
          }
        }
      } else {
        setFbAdmin(false);
        autoPulledUidRef.current = null;
        cloudHydratedRef.current = false;
        lastPushedStateRef.current = {};
      }
    });
    return () => unsub();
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
    if (snap.roles.length > 0) setRoles(snap.roles);
    if (snap.users.length > 0) {
      setUsers((prev) => {
        const merged = mergeUsersPreferNewest(prev, snap.users);
        persistUsersNow(merged);
        setCurrentUser((cur) => merged.find((u) => u.id === cur.id) || merged[0] || cur);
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

  const workOrdersJson = JSON.stringify(workOrders);
  const libraryItemsJson = JSON.stringify(libraryItems);
  const auditLogsJson = JSON.stringify(trimmedAuditLogs);
  const thresholdsJson = JSON.stringify(thresholds);
  const energyConfigJson = JSON.stringify(energyConfig);
  const brandingJson = JSON.stringify(sanitizedBranding);
  const uiPrefsJson = JSON.stringify(uiPrefsPayload);

  useEffect(() => {
    const activeFb = auth.currentUser || fbUser;
    if (!activeFb || !isUserAuthorizedForSync(activeFb) || !cloudHydratedRef.current) return;

    const entries: Array<[string, string, unknown]> = [
      ['workOrders', workOrdersJson, workOrders],
      ['libraryItems', libraryItemsJson, libraryItems],
      ['auditLogs', auditLogsJson, trimmedAuditLogs],
      ['thresholds', thresholdsJson, thresholds],
      ['energyConfig', energyConfigJson, energyConfig],
      ['branding', brandingJson, sanitizedBranding],
      ['uiPrefs', uiPrefsJson, uiPrefsPayload],
    ];

    const dirty = entries.filter(([id, json]) => lastPushedStateRef.current[id] !== json);
    if (dirty.length === 0) return;

    const timer = window.setTimeout(() => {
      const currentFb = auth.currentUser || fbUser;
      if (!currentFb || !isUserAuthorizedForSync(currentFb) || !cloudHydratedRef.current) return;
      dirty.forEach(([id, json, value]) => {
        pushAppState(id, value)
          .then(() => {
            lastPushedStateRef.current[id] = json;
          })
          .catch((err) => {
            setSyncError(err instanceof Error ? err.message : `Cloud sync failed (${id})`);
          });
      });
    }, 1800);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workOrdersJson, libraryItemsJson, auditLogsJson, thresholdsJson, energyConfigJson, brandingJson, uiPrefsJson, fbUser]);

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
        try {
          localStorage.setItem('ro_kabo_active_siren', JSON.stringify(nextSiren));
        } catch {
          // ignore
        }
        setDismissedSirenId((prev) => (prev === nextSiren.id ? prev : null));
        try {
          localStorage.removeItem('ro_kabo_dismissed_siren');
        } catch {
          // ignore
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
            setActiveSiren((prev) => {
              if (prev?.id === data.activeSiren.id) return prev;
              setDismissedSirenId((d) => (d === data.activeSiren.id ? d : null));
              return data.activeSiren;
            });
          }
          if (Array.isArray(data.history) && data.history.length > 0) {
            setSirenHistory(data.history);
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

    // Also broadcast to Express SSE backend for all other connected devices (non-blocking fallback)
    try {
      const res = await fetch('/api/siren/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          severity,
          senderName: activeUser.name,
          senderRole: activeUser.role,
          senderId: activeUser.id,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.activeSiren) {
          setActiveSiren(data.activeSiren);
          try {
            localStorage.setItem('ro_kabo_active_siren', JSON.stringify(data.activeSiren));
          } catch {
            // ignore
          }
        }
      }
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
    if (fbUser && fbUser.emailVerified) {
      void pushDepartment({ ...prevDept, name: trimmedName, code: nextCode, description: nextDesc }).catch(() => {});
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
    if (fbUser && fbUser.emailVerified) {
      void pushDepartmentImage(deptId, imageDataUrl).catch(() => {});
      void pushDepartment({ ...prevDept, image: imageDataUrl || undefined }).catch(() => {});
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

    if (fbUser && fbUser.emailVerified) {
      void pushReading(newReading).catch(() => {});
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
      if (fbUser && fbUser.emailVerified) {
        void pushAlert(autoAlert).catch(() => {});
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
      if (fbUser && fbUser.emailVerified) {
        void pushAlert(newAlert).catch(() => {});
      }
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
    if (fbUser && fbUser.emailVerified) {
      void pushHandoverCreate(entry).catch(() => {});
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
    if (fbUser && fbUser.emailVerified) {
      void pushHandoverAccept(handoverId, acceptedBy, acceptedNote).catch(() => {});
    }
  };

  const handleAddMaintenanceTask = (task: Omit<MaintenanceTask, 'id'>) => {
    const created: MaintenanceTask = {
      ...task,
      id: `mt-${Date.now()}`,
      ownerId: fbUser?.uid,
    };
    setMaintenanceTasks((prev) => [created, ...prev]);
    if (fbUser && fbUser.emailVerified) {
      void pushMaintenanceTask(created).catch(() => {});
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
    if (fbUser && fbUser.emailVerified) {
      void pushMaintenanceTask(updatedTask).catch(() => {});
    }

    // Auto-deduct linked spare part from warehouse inventory
    if (task.sparePartId && task.sparePartQty && task.sparePartQty > 0) {
      const targetItem = inventoryItems.find((i) => i.id === task.sparePartId);
      if (targetItem) {
        const nextQty = Math.max(0, Math.round((targetItem.quantity - task.sparePartQty) * 100) / 100);
        const updatedItem: InventoryItem = { ...targetItem, quantity: nextQty };
        setInventoryItems((prev) => prev.map((i) => (i.id === targetItem.id ? updatedItem : i)));
        if (fbUser && fbUser.emailVerified) {
          void pushInventoryItem(updatedItem).catch(() => {});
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
          if (fbUser && fbUser.emailVerified) {
            void pushAlert(lowAlert).catch(() => {});
          }
        }
      }
    }
    logAudit('تنفيذ صيانة دورية / CIP', 'inventory', `تم تنفيذ "${task.title}" بواسطة ${completedBy}`);
  };

  const handleDeleteMaintenanceTask = (taskId: string) => {
    setMaintenanceTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (fbUser && fbUser.emailVerified) {
      void removeMaintenanceTask(taskId).catch(() => {});
    }
  };

  const handleAddInventoryItem = (item: Omit<InventoryItem, 'id'>) => {
    const created: InventoryItem = {
      ...item,
      id: `inv-${Date.now()}`,
      ownerId: fbUser?.uid,
    };
    setInventoryItems((prev) => [created, ...prev]);
    if (fbUser && fbUser.emailVerified) {
      void pushInventoryItem(created).catch(() => {});
    }
  };

  const handleAdjustInventory = (itemId: string, delta: number) => {
    const item = inventoryItems.find((i) => i.id === itemId);
    if (!item) return;
    const nextQty = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    const updated: InventoryItem = { ...item, quantity: nextQty };
    setInventoryItems((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
    if (fbUser && fbUser.emailVerified) {
      void pushInventoryItem(updated).catch(() => {});
    }
  };

  const handleDeleteInventoryItem = (itemId: string) => {
    setInventoryItems((prev) => prev.filter((i) => i.id !== itemId));
    if (fbUser && fbUser.emailVerified) {
      void removeInventoryItem(itemId).catch(() => {});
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
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setFbUser(cred.user);
      const admin = await isFirebaseAdmin(cred.user);
      setFbAdmin(admin);
      setSyncMessage(lang === 'en' ? 'Connected to Google Cloud Sync.' : 'تم ربط حساب Google بنجاح.');
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/unauthorized-domain')) {
        setSyncError(
          lang === 'en'
            ? 'Domain not authorized in Firebase Console. Please add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.'
            : 'النطاق (Domain) غير مرخص في منصة Firebase. يرجى إضافته في لوحة تحكم Firebase > Authentication > Settings > Authorized domains.'
        );
      } else {
        setSyncError(msg);
      }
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
      setSyncError(err instanceof Error ? err.message : 'Sign out error');
    }
  };

  const handlePullFromCloud = async () => {
    if (!fbUser) return;
    setCloudSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const snap = await pullCloudWorkspace(fbUser, fbAdmin);
      applyCloudSnapshot(snap);
      cloudHydratedRef.current = true;
      setLastSyncedAt(new Date().toLocaleTimeString(getLocale(lang), { hour: '2-digit', minute: '2-digit' }));
      setSyncMessage(
        lang === 'en'
          ? 'Synced latest app data, tables, settings, users, roles, and passwords from cloud.'
          : 'تم سحب أحدث بيانات التطبيق والجداول والأرشيف والإعدادات والمستخدمين والأدوار وكلمات المرور من السحابة بنجاح.'
      );
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sync failed');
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
        const firstReason = failures[0].reason instanceof Error ? failures[0].reason.message : String(failures[0].reason || '');
        setSyncMessage(
          lang === 'en'
            ? `Uploaded ${successes} items to cloud (${failures.length} items skipped).`
            : `تم رفع ${successes} عنصراً بنجاح، وتخطي ${failures.length} عناصر.`
        );
        if (firstReason) setSyncError(firstReason.slice(0, 260));
      } else {
        const firstErr = failures[0].reason;
        throw firstErr instanceof Error ? firstErr : new Error('Upload failed');
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Upload failed');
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
      const msg = err instanceof Error ? err.message : 'Cloud user sync failed';
      setSyncError(msg);
      return { synced: false, error: msg };
    }
  };

  const syncRoleToCloudIfReady = (roleObj: RoleDefinition) => {
    const activeFb = auth.currentUser || fbUser;
    if (activeFb && isUserAuthorizedForSync(activeFb)) {
      pushPlantRole(roleObj).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Cloud role sync failed');
      });
    }
  };

  const handleAddUser = async (newUser: User): Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }> => {
    try {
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
      const mergedInput: User = {
        ...updatedUser,
        passwordHash: updatedUser.passwordHash || existing?.passwordHash,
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

  const handleToggleUserStatus = (userId: string) => {
    const target = usersRef.current.find((u) => u.id === userId);
    if (!target) return;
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
        setSyncError(err instanceof Error ? err.message : 'Cloud user delete failed');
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
    const nextUser: User = { ...target, role: roleId };
    const next = usersRef.current.map((u) => (u.id === userId ? nextUser : u));
    persistUsersNow(next);
    setUsers(next);
    void syncUserToCloudIfReady(nextUser);
    logAudit('تعيين دور', 'roles', `تم تغيير دور "${target.name}" إلى "${roleName}"`);
  };

  const handleResetPassword = async (
    userId: string,
    newPassword?: string
  ): Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }> => {
    const target = usersRef.current.find((u) => u.id === userId);
    if (!target) {
      return { ok: false, error: lang === 'en' ? 'Account not found.' : 'الحساب غير موجود.' };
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
    const exists = roles.some((r) => r.id === role.id);
    setRoles((prev) => (exists ? prev.map((r) => (r.id === role.id ? role : r)) : [...prev, role]));
    syncRoleToCloudIfReady(role);
    logAudit(
      exists ? 'تعديل دور' : 'إنشاء دور',
      'roles',
      `${exists ? 'تحديث صلاحيات' : 'إنشاء'} دور "${role.name}" (${role.permissions.length} صلاحية)`
    );
  };

  const handleDeleteRole = (roleId: string) => {
    const target = roles.find((r) => r.id === roleId);
    const affected = users.filter((u) => u.role === roleId).map((u) => ({ ...u, role: 'member' }));
    setRoles((prev) => prev.filter((r) => r.id !== roleId));
    setUsers((prev) => prev.map((u) => (u.role === roleId ? { ...u, role: 'member' } : u)));
    if (fbUser && isUserAuthorizedForSync(fbUser)) {
      removePlantRole(roleId).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Cloud role delete failed');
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
      className="min-h-screen flex flex-col font-['Cairo'] select-none transition-colors duration-300"
      style={{ backgroundColor: activeTheme.bg, color: activeTheme.text }}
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
      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile Sidebar Overlay */}
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-xs"
          ></div>
        )}

        {/* Sidebar */}
        <div className={`fixed lg:static inset-y-0 ${lang === 'ar' ? 'right-0' : 'left-0'} z-50 lg:z-auto h-full lg:h-auto shadow-2xl lg:shadow-none transform ${
          mobileMenuOpen
            ? 'translate-x-0'
            : lang === 'ar'
            ? 'translate-x-full lg:translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        } transition-transform duration-300 ease-in-out`}>
          <Sidebar
            departments={visibleDepartments}
            activeView={activeView}
            onSelectView={(v) => navigateTo(v)}
            activeDepartmentId={activeDepartmentId}
            onSelectDepartment={(id) => navigateTo('department', id)}
            activeTheme={activeTheme}
            userPermissions={userPermissions}
            canViewDesign={canViewDesign}
            lang={lang}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />
        </div>

        {/* Content Area */}
        <main
          className="flex-1 overflow-y-auto pb-16 transition-colors duration-300"
          style={{ backgroundColor: activeTheme.bg }}
        >
          {activeView === 'dashboard' && (
            <ExecutiveDashboard
              currentUser={activeUser}
              departments={visibleDepartments}
              readings={visibleReadings}
              customTables={visibleCustomTables}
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
              canViewBackup={can('system.backup')}
              canViewSettings={canViewSettings}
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
                users={users}
                readings={visibleReadings}
                onAddReading={handleAddReading}
                soundEnabled={soundEnabled}
                customTables={visibleCustomTables}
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
                currentUserName={activeUser.name}
                aiEnabled={aiEnabled}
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
              activeTheme={activeTheme}
              lang={lang}
            />
          )}

          {activeView === 'energy-cost' && (
            <EnergyCostView
              departments={visibleDepartments}
              readings={visibleReadings}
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
              items={libraryItems}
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
            <AiAssistant departments={visibleDepartments} readings={visibleReadings} lang={lang} />
          )}

          {(activeView === 'reports' || (activeView === 'department' && activeDepartmentId === 'design')) && (
            can('data.view') || canViewDesign ? (
              <ReportsView
                departments={visibleDepartments}
                allDepartments={departments}
                readings={visibleReadings}
                archivedTables={visibleArchivedTables}
                onDeleteArchivedTable={(id) => {
                  const target = archivedTablesRef.current.find((a) => a.id === id);
                  const next = archivedTablesRef.current.filter((a) => a.id !== id);
                  persistArchivedTablesNow(next);
                  setArchivedTables(next);
                  const activeFb = auth.currentUser || fbUser;
                  if (activeFb && isUserAuthorizedForSync(activeFb)) {
                    removeArchivedTable(id).catch((err) => {
                      setSyncError(err instanceof Error ? err.message : 'Cloud archive delete failed');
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
                      setSyncError(err instanceof Error ? err.message : 'Cloud table delete failed');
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
                users={users}
                departments={departments}
                roles={roles}
                auditLogs={auditLogs}
                currentUser={activeUser}
                onAddUser={handleAddUser}
                onUpdateUser={handleUpdateUser}
                onToggleUserStatus={handleToggleUserStatus}
                onDeleteUser={handleDeleteUser}
                onAssignRole={handleAssignRole}
                onResetPassword={handleResetPassword}
                onSaveRole={handleSaveRole}
                onDeleteRole={handleDeleteRole}
                onSwitchUser={(u) => {
                  if (u.status === 'disabled') return;
                  setCurrentUser(u);
                  syncActiveDeptForUser(u);
                  logAudit('تبديل حساب', 'users', `تم التبديل إلى حساب "${u.name}"`);
                }}
                missingDefaultUsersCount={
                  INITIAL_USERS.filter(
                    (d) =>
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="border rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4"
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
          readings={visibleReadings}
          alerts={visibleAlerts}
          workOrders={visibleWorkOrders}
          maintenanceTasks={maintenanceTasks}
          inventory={inventoryItems}
          handovers={handovers}
          onClose={() => setShowWhatsAppModal(false)}
          activeTheme={activeTheme}
          lang={lang}
        />
      )}

      {/* Global Full-Screen Emergency Siren Overlay for ALL users */}
      {activeSiren && dismissedSirenId !== activeSiren.id && (
        <SirenOverlay
          siren={activeSiren}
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
        readings={visibleReadings}
        activeTheme={activeTheme}
        aiEnabled={aiEnabled}
        lang={lang}
      />

      {/* Searchable Staff Switcher & Quick Directory Modal */}
      {showUserSwitcherModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="border rounded-2xl max-w-2xl w-full p-4 sm:p-5 shadow-2xl space-y-3.5 max-h-[88vh] flex flex-col"
            style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: activeTheme.border }}>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5" style={{ color: activeTheme.accent }} />
                <div>
                  <h3 className="text-sm sm:text-base font-bold" style={{ color: activeTheme.text }}>
                    {lang === 'en'
                      ? `Switch Account / Plant Staff Directory (${users.filter((u) => (u.status || 'active') === 'active').length})`
                      : `دليل الطاقم وتبديل الحساب السريع (${users.filter((u) => (u.status || 'active') === 'active').length} مستخدم نشط)`}
                  </h3>
                  <p className="text-[11px]" style={{ color: activeTheme.muted }}>
                    {lang === 'en'
                      ? 'Search by name, department, or role (e.g. KABO) to switch immediately.'
                      : 'ابحث بالاسم أو القسم أو الدور (مثل: KABO) للتبديل المباشر.'}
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
                placeholder={lang === 'en' ? 'Search staff name or department...' : 'ابحث باسم المستخدم أو القسم (مثل: KABO)...'}
                className={`w-full py-2 rounded-xl border text-xs focus:outline-none ${lang === 'ar' ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>

            <div className="overflow-y-auto space-y-1.5 flex-1 pr-1">
              {users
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
                          className="btn-accent w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0"
                          style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                        >
                          {u.name.charAt(0)}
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
                  className="px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition hover:opacity-90"
                  style={{ backgroundColor: activeTheme.cardAlt, borderColor: `${activeTheme.accent}55`, color: activeTheme.accent }}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Open Full Users & Permissions Manager' : 'فتح صفحة إدارة المستخدمين والصلاحيات الكاملة'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
