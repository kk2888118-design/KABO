import React, { useState, useEffect } from 'react';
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
} from './types';
import { getOperationalDayKey, playAlertSound, resolveTableEntryConfig, stopSirenSound, unlockAudio } from './utils/plantUtils';
import {
  DEFAULT_ROLES,
  canAccessAllDepartments,
  canAccessDepartment,
  getAllowedDepartmentIds,
  getUserPermissions,
  hasPermission,
} from './utils/permissions';
import { DEFAULT_BRANDING, Lang, getDeptDisplayName, getLocale } from './utils/i18n';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { DepartmentView } from './components/DepartmentView';
import { DesignDepartmentView } from './components/DesignDepartmentView';
import { AiAssistant } from './components/AiAssistant';
import { UserManagement } from './components/UserManagement';
import { BackupManager } from './components/BackupManager';
import { ReportsView } from './components/ReportsView';
import { SettingsView, THEMES, STYLES, ThemeMode, DARK_THEMES, LIGHT_THEMES, ThemeStylePreset } from './components/SettingsView';
import { LoginView } from './components/LoginView';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { SirenOverlay } from './components/SirenOverlay';
import { SirenBroadcastModal } from './components/SirenBroadcastModal';
import { AlertTriangle, Bell, Lock, Siren, Volume2, X } from 'lucide-react';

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
      };
    });
}

export default function App() {
  const [departments] = useState<Department[]>(INITIAL_DEPARTMENTS);
  const [users, setUsers] = useState<User[]>(() => {
    const loaded = safeLoadArray<User>('ro_kabo_users', INITIAL_USERS).filter(
      (u) => typeof u.id === 'string' && typeof u.name === 'string'
    );
    return loaded.length > 0 ? loaded : INITIAL_USERS;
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
      if ((r.id === 'founder' || r.id === 'manager') && !r.permissions.includes('departments.view_all')) {
        return { ...r, permissions: [...r.permissions, 'departments.view_all' as PermissionKey] };
      }
      return r;
    });
    const existingIds = new Set(upgraded.map((r) => r.id));
    const missingDefaults = DEFAULT_ROLES.filter((dr) => !existingIds.has(dr.id));
    return missingDefaults.length > 0 ? [...upgraded, ...missingDefaults] : upgraded;
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    safeLoadArray<AuditLogEntry>('ro_kabo_audit_logs', []).filter(
      (l) => typeof l.id === 'string' && typeof l.action === 'string'
    )
  );

  useEffect(() => {
    localStorage.setItem('ro_kabo_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_readings', JSON.stringify(readings));
  }, [readings]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_alerts', JSON.stringify(alerts));
  }, [alerts]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_custom_tables', JSON.stringify(customTables));
  }, [customTables]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_archived_tables', JSON.stringify(archivedTables));
  }, [archivedTables]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_roles', JSON.stringify(roles));
  }, [roles]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_audit_logs', JSON.stringify(auditLogs));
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
      setArchivedTables((prev) => [...newArchives, ...prev]);
    }
    if (changed) {
      setCustomTables(updatedTables);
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
    const saved = localStorage.getItem('ro_kabo_lang');
    return saved === 'en' ? 'en' : 'ar';
  });

  useEffect(() => {
    localStorage.setItem('ro_kabo_lang', lang);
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
    const remembered = localStorage.getItem('ro_kabo_auth_session');
    const sessionOnly = sessionStorage.getItem('ro_kabo_auth_session');
    return Boolean(remembered || sessionOnly);
  });
  const [showWelcome, setShowWelcome] = useState<boolean>(false);

  // Current logged in user (restored from session if Remember Me / active tab)
  const [currentUser, setCurrentUser] = useState<User>(() => {
    const sessionId =
      localStorage.getItem('ro_kabo_auth_session') ||
      sessionStorage.getItem('ro_kabo_auth_session');
    if (sessionId) {
      const found = safeLoadArray<User>('ro_kabo_users', INITIAL_USERS).find(
        (u) => u.id === sessionId && u.status !== 'disabled'
      );
      if (found) return found;
    }
    return INITIAL_USERS[0];
  });

  // Navigation state
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [activeDepartmentId, setActiveDepartmentId] = useState<string>('swro');
  const [designTargetDeptId, setDesignTargetDeptId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Settings: Mode (Dark/Light), Themes (10 each), and Styles (Persisted in localStorage)
  const [currentMode, setCurrentMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('ro_kabo_mode');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });
  const [currentTheme, setCurrentTheme] = useState<string>(() => {
    const saved = localStorage.getItem('ro_kabo_theme');
    if (saved && THEMES.some((t) => t.id === saved)) return saved;
    return 'sea';
  });
  const [currentStyle, setCurrentStyle] = useState<string>(() => {
    const saved = localStorage.getItem('ro_kabo_style');
    if (saved && STYLES.some((s) => s.id === saved)) return saved;
    return 'compact';
  });

  const activeTheme =
    THEMES.find((t) => t.id === currentTheme) ||
    (currentMode === 'light' ? LIGHT_THEMES[0] : DARK_THEMES[0]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_mode', activeTheme.mode);
    if (currentMode !== activeTheme.mode) {
      setCurrentMode(activeTheme.mode);
    }
  }, [activeTheme.mode, currentMode]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_theme', activeTheme.id);
  }, [activeTheme.id]);

  useEffect(() => {
    localStorage.setItem('ro_kabo_style', currentStyle);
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

  // Phone / browser back button support
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (e.state && e.state.view) {
        setActiveView(e.state.view);
      } else {
        setActiveView('dashboard');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sound settings & alerts modal
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showAlertsModal, setShowAlertsModal] = useState<boolean>(false);
  const [showSirenModal, setShowSirenModal] = useState<boolean>(false);
  const [activeSiren, setActiveSiren] = useState<SirenBroadcast | null>(null);
  const [sirenHistory, setSirenHistory] = useState<SirenBroadcast[]>([]);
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

  // Subscribe to real-time server-authoritative Siren Broadcasts via SSE
  useEffect(() => {
    let es: EventSource | null = null;
    let closed = false;
    let retryTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      try {
        es = new EventSource('/api/siren/stream');

        es.addEventListener('init', (evt) => {
          try {
            const payload = JSON.parse((evt as MessageEvent).data);
            setActiveSiren(payload.activeSiren || null);
            if (Array.isArray(payload.history)) setSirenHistory(payload.history);
          } catch {
            // Ignore malformed payload
          }
        });

        es.addEventListener('siren:triggered', (evt) => {
          try {
            const payload = JSON.parse((evt as MessageEvent).data);
            const nextSiren: SirenBroadcast | null = payload.activeSiren || null;
            setActiveSiren(nextSiren);
            if (Array.isArray(payload.history)) setSirenHistory(payload.history);
            if (nextSiren) {
              setDismissedSirenId((prev) => (prev === nextSiren.id ? prev : null));
              try {
                localStorage.removeItem('ro_kabo_dismissed_siren');
              } catch {
                // Ignore storage errors
              }
            }
          } catch {
            // Ignore malformed payload
          }
        });

        es.addEventListener('siren:stopped', (evt) => {
          try {
            const payload = JSON.parse((evt as MessageEvent).data);
            stopSirenSound();
            setActiveSiren(null);
            if (Array.isArray(payload.history)) setSirenHistory(payload.history);
          } catch {
            stopSirenSound();
            setActiveSiren(null);
          }
        });

        es.onerror = () => {
          if (es) {
            es.close();
            es = null;
          }
          if (!closed) {
            retryTimer = window.setTimeout(connect, 4000);
          }
        };
      } catch {
        if (!closed) {
          retryTimer = window.setTimeout(connect, 4000);
        }
      }
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (es) es.close();
    };
  }, []);

  // Keep currentUser synced with live users state
  const activeUser = users.find((u) => u.id === currentUser.id) || currentUser;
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
  const canBroadcastSiren =
    activeUser.role === 'founder' ||
    activeUser.role === 'manager' ||
    can('data.approve') ||
    can('settings.manage');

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
    try {
      await unlockAudio();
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
      if (!res.ok) return false;
      const data = await res.json();
      if (data.activeSiren) {
        setActiveSiren(data.activeSiren);
        setDismissedSirenId(null);
        try {
          localStorage.removeItem('ro_kabo_dismissed_siren');
        } catch {
          // Ignore storage error
        }
        logAudit('بث سرينة طوارئ', 'system', `[${severity}] ${message.slice(0, 120)}`);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleStopSirenForAll = async () => {
    try {
      stopSirenSound();
      await fetch('/api/siren/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stoppedBy: activeUser.name }),
      });
      setActiveSiren(null);
      logAudit('إيقاف سرينة الطوارئ', 'system', `تم إيقاف السرينة للجميع بواسطة ${activeUser.name}`);
    } catch {
      stopSirenSound();
      setActiveSiren(null);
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

  // Switch user handler (skips disabled accounts)
  const handleSwitchUser = () => {
    const activePool = users.filter((u) => (u.status || 'active') === 'active');
    if (activePool.length === 0) return;
    const currentIndex = activePool.findIndex((u) => u.id === activeUser.id);
    const nextIndex = (currentIndex + 1) % activePool.length;
    const nextUser = activePool[nextIndex];
    setCurrentUser(nextUser);
    syncActiveDeptForUser(nextUser);
  };

  const navigateTo = (view: string, deptId?: string) => {
    window.history.pushState({ view, deptId }, '');
    setActiveView(view);
    if (deptId) setActiveDepartmentId(deptId);
    setMobileMenuOpen(false);
  };

  const handleAddReading = (newReadingData: Omit<MeterReading, 'id' | 'timestamp'>) => {
    const newReading: MeterReading = {
      ...newReadingData,
      id: `rd-${Date.now()}`,
      timestamp: new Date().toISOString(),
    };
    setReadings((prev) => [newReading, ...prev]);

    const deptName = departments.find((d) => d.id === newReading.departmentId)?.name || 'القسم';
    logAudit('إضافة قراءة جديدة', 'data', `${deptName}: ${newReading.notes.slice(0, 120)}`);

    // If warning or critical, add alert
    if (newReading.status !== 'normal') {
      const newAlert: PlantAlert = {
        id: `alt-${Date.now()}`,
        timestamp: new Date().toISOString(),
        departmentId: newReading.departmentId,
        level: newReading.status,
        message: `تنبيه في ${deptName} (${newReading.unitIndex ? `وحدة ${newReading.unitIndex}` : 'رئيسي'}): ${newReading.notes}`,
        resolved: false,
      };
      setAlerts((prev) => [newAlert, ...prev]);
    }
  };

  const handleAddUser = (newUser: User) => {
    setUsers((prev) => [newUser, ...prev]);
    logAudit('إضافة مستخدم', 'users', `تم إضافة "${newUser.name}" (${newUser.email}) بدور ${newUser.role}`);
  };

  const handleUpdateUser = (updatedUser: User) => {
    setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    logAudit('تعديل مستخدم', 'users', `تم تحديث بيانات "${updatedUser.name}"`);
  };

  const handleToggleUserStatus = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextStatus: 'active' | 'disabled' = target.status === 'disabled' ? 'active' : 'disabled';
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)));
    logAudit(
      nextStatus === 'disabled' ? 'تعطيل حساب' : 'تفعيل حساب',
      'users',
      `${nextStatus === 'disabled' ? 'تم إيقاف' : 'تم تفعيل'} حساب "${target.name}"`
    );
  };

  const handleDeleteUser = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (target) {
      logAudit('حذف مستخدم', 'users', `تم حذف حساب "${target.name}" نهائياً`);
    }
  };

  const handleAssignRole = (userId: string, roleId: string) => {
    const target = users.find((u) => u.id === userId);
    const roleName = roles.find((r) => r.id === roleId)?.name || roleId;
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: roleId } : u)));
    if (target) {
      logAudit('تعيين دور', 'roles', `تم تغيير دور "${target.name}" إلى "${roleName}"`);
    }
  };

  const handleResetPassword = (userId: string, newPassword?: string) => {
    const target = users.find((u) => u.id === userId);
    const finalPassword = newPassword && newPassword.trim() ? newPassword.trim() : '123456';
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              password: finalPassword,
              passwordResetRequested: false,
              passwordUpdatedAt: new Date().toISOString(),
            }
          : u
      )
    );
    if (target) {
      logAudit(
        'تحديث كلمة المرور',
        'users',
        `تم تحديث/إعادة تعيين كلمة مرور حساب "${target.name}" وربطها بصفحة الدخول`
      );
    }
  };

  const handleSaveRole = (role: RoleDefinition) => {
    const exists = roles.some((r) => r.id === role.id);
    setRoles((prev) => (exists ? prev.map((r) => (r.id === role.id ? role : r)) : [...prev, role]));
    logAudit(
      exists ? 'تعديل دور' : 'إنشاء دور',
      'roles',
      `${exists ? 'تحديث صلاحيات' : 'إنشاء'} دور "${role.name}" (${role.permissions.length} صلاحية)`
    );
  };

  const handleDeleteRole = (roleId: string) => {
    const target = roles.find((r) => r.id === roleId);
    setRoles((prev) => prev.filter((r) => r.id !== roleId));
    setUsers((prev) => prev.map((u) => (u.role === roleId ? { ...u, role: 'member' } : u)));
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
    if (rememberMe) {
      localStorage.setItem('ro_kabo_auth_session', user.id);
      sessionStorage.removeItem('ro_kabo_auth_session');
    } else {
      sessionStorage.setItem('ro_kabo_auth_session', user.id);
      localStorage.removeItem('ro_kabo_auth_session');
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
    localStorage.removeItem('ro_kabo_auth_session');
    sessionStorage.removeItem('ro_kabo_auth_session');
    setShowWelcome(false);
    setIsAuthenticated(false);
  };

  const handleRequestPasswordReset = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, passwordResetRequested: true } : u))
    );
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
            />
          )}

          {activeView === 'department' && activeDepartmentId === 'design' && (
            canViewDesign ? (
              <DesignDepartmentView
                department={activeDept}
                departments={departments}
                customTables={customTables}
                onSaveCustomTable={(tbl) => {
                  setCustomTables((prev) => [tbl, ...prev.filter((t) => t.id !== tbl.id)]);
                  logAudit('حفظ/إنزال جدول', 'inventory', `تم حفظ أو تحديث الجدول "${tbl.title}" (${tbl.targetDepartmentId})`);
                }}
                onDeleteCustomTable={(id) => {
                  const target = customTables.find((t) => t.id === id);
                  setCustomTables((prev) => prev.filter((t) => t.id !== id));
                  if (target) {
                    logAudit('حذف جدول', 'inventory', `تم حذف الجدول "${target.title}"`);
                  }
                }}
                currentUser={activeUser}
                activeTheme={activeTheme}
                initialTargetDeptId={designTargetDeptId}
                onConsumeInitialTarget={() => setDesignTargetDeptId(null)}
                lang={lang}
              />
            ) : (
              renderAccessDenied(
                can('inventory.manage')
                  ? lang === 'en'
                    ? 'Design Department access'
                    : 'صلاحية الوصول لقسم التصميم'
                  : 'inventory.manage'
              )
            )
          )}

          {activeView === 'department' && activeDepartmentId !== 'design' && (
            canAccessAllDepts || allowedDeptIds.has(activeDepartmentId) ? (
              <DepartmentView
                department={activeDept}
                users={users}
                readings={readings}
                onAddReading={handleAddReading}
                soundEnabled={soundEnabled}
                customTables={customTables}
                onUpdateCustomTable={(tbl) =>
                  setCustomTables((prev) =>
                    prev.map((t) =>
                      t.id === tbl.id
                        ? { ...tbl, operationalDay: tbl.operationalDay || getOperationalDayKey() }
                        : t
                    )
                  )
                }
                onAddTableForDepartment={(deptId) => {
                  setDesignTargetDeptId(deptId);
                  navigateTo('department', 'design');
                }}
                activeTheme={activeTheme}
                canCreateReading={can('data.create')}
                canExportReports={can('reports.export')}
                canManageWarehouse={canViewDesign}
                lang={lang}
              />
            ) : (
              renderAccessDenied(
                lang === 'en' ? 'Department access' : 'صلاحية الوصول لهذا القسم'
              )
            )
          )}

          {activeView === 'ai-assistant' && (
            <AiAssistant departments={visibleDepartments} readings={visibleReadings} lang={lang} />
          )}

          {activeView === 'reports' && (
            can('data.view') ? (
              <ReportsView
                departments={visibleDepartments}
                readings={visibleReadings}
                archivedTables={visibleArchivedTables}
                onDeleteArchivedTable={(id) => {
                  const target = archivedTables.find((a) => a.id === id);
                  setArchivedTables((prev) => prev.filter((a) => a.id !== id));
                  if (target) {
                    logAudit('حذف سجل مؤرشف', 'data', `تم حذف "${target.title}" ليوم ${target.operationalDay}`);
                  }
                }}
                onApproveArchivedTable={(id) => {
                  const target = archivedTables.find((a) => a.id === id);
                  setArchivedTables((prev) =>
                    prev.map((a) =>
                      a.id === id
                        ? { ...a, approved: true, approvedBy: activeUser.name, approvedAt: new Date().toISOString() }
                        : a
                    )
                  );
                  if (target) {
                    logAudit('اعتماد وردية/تقرير', 'data', `تم اعتماد "${target.title}" ليوم ${target.operationalDay}`);
                  }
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
                lang={lang}
              />
            ) : (
              renderAccessDenied('data.view')
            )
          )}

          {activeView === 'users' && (
            <UserManagement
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
              activeTheme={activeTheme}
              lang={lang}
            />
          )}

          {activeView === 'backup' && (
            can('system.backup') ? (
              <BackupManager readings={readings} departments={departments} users={users} lang={lang} />
            ) : (
              renderAccessDenied('system.backup')
            )
          )}

          {activeView === 'settings' && (
            can('settings.manage') ? (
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
                lang={lang}
              />
            ) : (
              renderAccessDenied('settings.manage')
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
                data-keep-white="true"
                className="px-4 py-2 text-white rounded-xl text-xs font-bold transition shadow"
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
    </div>
  );
}
