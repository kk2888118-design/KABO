import React, { useMemo, useState } from 'react';
import {
  AuditLogEntry,
  Department,
  PermissionKey,
  RoleDefinition,
  User,
} from '../types';
import {
  ALL_PERMISSIONS,
  PERMISSION_GROUPS,
  canAccessAllDepartments,
  getRoleDefinition,
  hasPermission,
  isOwnDepartmentOnly,
} from '../utils/permissions';
import { ThemeOption } from './SettingsView';
import {
  Lang,
  getDeptDisplayName,
  getLocale,
  getPermDisplayInfo,
  getPermGroupTitle,
  getRoleDisplayInfo,
} from '../utils/i18n';
import {
  Users,
  Shield,
  Plus,
  UserCheck,
  Phone,
  Mail,
  Edit3,
  Trash2,
  KeyRound,
  Ban,
  CheckCircle2,
  AlertCircle,
  Search,
  History,
  Lock,
  X,
  Save,
  Eye,
  EyeOff,
  AtSign,
  Building2,
  UserPlus,
  GitMerge,
  RotateCcw,
} from 'lucide-react';

interface UserManagementProps {
  users: User[];
  departments: Department[];
  roles: RoleDefinition[];
  auditLogs: AuditLogEntry[];
  currentUser: User;
  onAddUser: (user: User) => void | Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }>;
  onUpdateUser: (user: User) => void | Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }>;
  onToggleUserStatus: (userId: string) => void;
  onDeleteUser: (userId: string) => void;
  onAssignRole: (userId: string, roleId: string) => void;
  onResetPassword: (userId: string, newPassword?: string) => void | Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }>;
  onSaveRole: (role: RoleDefinition) => void;
  onDeleteRole: (roleId: string) => void;
  onSwitchUser: (user: User) => void;
  missingDefaultUsersCount?: number;
  onRestoreDefaultUsers?: () => number;
  onUpdateDepartment?: (
    deptId: string,
    updates: { name: string; code?: string; description?: string }
  ) => void;
  onMergeDepartments?: (
    sourceIds: string[],
    targetId: string,
    newName?: string,
    newDesc?: string
  ) => void;
  onRestoreDefaultDepartments?: () => void;
  activeTheme?: ThemeOption;
  lang?: Lang;
}

export const UserManagement: React.FC<UserManagementProps> = ({
  users,
  departments,
  roles,
  auditLogs,
  currentUser,
  onAddUser,
  onUpdateUser,
  onToggleUserStatus,
  onDeleteUser,
  onAssignRole,
  onResetPassword,
  onSaveRole,
  onDeleteRole,
  onSwitchUser,
  missingDefaultUsersCount = 0,
  onRestoreDefaultUsers,
  onUpdateDepartment,
  onMergeDepartments,
  onRestoreDefaultDepartments,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const locale = getLocale(lang);

  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const cardAltBg = activeTheme ? activeTheme.cardAlt : '#0e1724';
  const borderCol = activeTheme ? activeTheme.border : '#1f3347';
  const textCol = activeTheme ? activeTheme.text : '#f1f5f9';
  const mutedCol = activeTheme ? activeTheme.muted : '#94a3b8';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme ? activeTheme.accentText : '#ffffff';

  const can = (perm: PermissionKey) => hasPermission(currentUser, roles, perm);

  const canUsersView = can('users.view');
  const canUsersCreate = can('users.create');
  const canUsersEdit = can('users.edit');
  const canUsersToggle = can('users.toggle_status');
  const canUsersDelete = can('users.delete');
  const canUsersResetPwd = can('users.reset_password');
  const canUsersAssignRole = can('users.assign_role');
  const canRolesView = can('roles.view');
  const canRolesManage = can('roles.manage');
  const canLogsView = can('logs.view');
  const canDeptsManage = can('departments.manage');
  const isFounderActor = currentUser.role === 'founder';
  const canViewFounder = isFounderActor || can('founder.view');

  const visibleUsers = useMemo(
    () => (canViewFounder ? users : users.filter((u) => u.role !== 'founder')),
    [users, canViewFounder]
  );
  const visibleRoles = useMemo(
    () => (canViewFounder ? roles : roles.filter((r) => r.id !== 'founder')),
    [roles, canViewFounder]
  );
  const assignableRoles = useMemo(
    () => (isFounderActor ? visibleRoles : visibleRoles.filter((r) => r.id !== 'founder')),
    [isFounderActor, visibleRoles]
  );
  const founderIdSet = useMemo(
    () => new Set(users.filter((u) => u.role === 'founder').map((u) => u.id)),
    [users]
  );
  const founderTokens = useMemo(() => {
    const out: string[] = [];
    users
      .filter((u) => u.role === 'founder')
      .forEach((u) => {
        [u.name, u.email, u.username]
          .filter((v): v is string => typeof v === 'string' && v.trim().length >= 3)
          .forEach((v) => out.push(v.trim().toLowerCase()));
      });
    return Array.from(new Set(out));
  }, [users]);

  const initialTab: 'users' | 'roles' | 'logs' | 'departments' = canUsersView
    ? 'users'
    : canRolesView
    ? 'roles'
    : canDeptsManage
    ? 'departments'
    : 'logs';
  const [activeTab, setActiveTab] = useState<'users' | 'roles' | 'logs' | 'departments'>(initialTab);

  // Department Rename & Merge local state
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [deptNameDraft, setDeptNameDraft] = useState('');
  const [deptCodeDraft, setDeptCodeDraft] = useState('');
  const [deptDescDraft, setDeptDescDraft] = useState('');
  const [mergeSourceIds, setMergeSourceIds] = useState<string[]>([]);
  const [mergeTargetId, setMergeTargetId] = useState<string>('');
  const [mergeNewName, setMergeNewName] = useState('');
  const [mergeNewDesc, setMergeNewDesc] = useState('');
  const [confirmMerge, setConfirmMerge] = useState(false);
  const [confirmRestoreDepts, setConfirmRestoreDepts] = useState(false);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'disabled'>('all');
  const [approvalRoleDrafts, setApprovalRoleDrafts] = useState<Record<string, string>>({});
  const [logSearch, setLogSearch] = useState('');
  const [logCategory, setLogCategory] = useState<string>('all');

  // Notices & inline confirmations
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [confirmDeleteRoleId, setConfirmDeleteRoleId] = useState<string | null>(null);
  const [resetPwdUser, setResetPwdUser] = useState<User | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [resetPwdError, setResetPwdError] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  // Add / Edit User Modal state
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [uName, setUName] = useState('');
  const [uUsername, setUUsername] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [showUPassword, setShowUPassword] = useState(false);
  const [uFormError, setUFormError] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uTitle, setUTitle] = useState('');
  const [uRole, setURole] = useState<string>(roles[roles.length - 1]?.id || 'member');
  const [uDeptId, setUDeptId] = useState(departments[0]?.id || '');
  const [uAllowedDepts, setUAllowedDepts] = useState<string[]>([]);
  const [uPhone, setUPhone] = useState('');
  const [uStatus, setUStatus] = useState<'active' | 'disabled'>('active');

  // Add / Edit Role Modal state
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);
  const [rName, setRName] = useState('');
  const [rDesc, setRDesc] = useState('');
  const [rColor, setRColor] = useState('#06b6d4');
  const [rPerms, setRPerms] = useState<PermissionKey[]>([]);

  const deptMap = useMemo(
    () => new Map(departments.map((d) => [d.id, getDeptDisplayName(d, lang)])),
    [departments, lang]
  );

  const flash = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  const normalizeDigits = (val: string) =>
    val
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

  const getDisplayUsername = (u: User) =>
    (u.username && u.username.trim()) || (u.email.split('@')[0] || u.id);

  const openAddUser = () => {
    const defaultDept = departments[0]?.id || '';
    setEditingUser(null);
    setUName('');
    setUUsername('');
    setUPassword('123456');
    setShowUPassword(false);
    setUFormError('');
    setUEmail('');
    setUTitle('');
    setURole('operator');
    setUDeptId(defaultDept);
    setUAllowedDepts(defaultDept ? [defaultDept] : []);
    setUPhone('');
    setUStatus('active');
    setShowUserModal(true);
  };

  const openEditUser = (u: User) => {
    const initialAllowed =
      Array.isArray(u.allowedDepartmentIds) && u.allowedDepartmentIds.length > 0
        ? [...u.allowedDepartmentIds]
        : u.departmentId
        ? [u.departmentId]
        : [];
    setEditingUser(u);
    setUName(u.name);
    setUUsername(getDisplayUsername(u));
    setUPassword('');
    setShowUPassword(false);
    setUFormError('');
    setUEmail(u.email);
    setUTitle(u.title);
    setURole(u.role);
    setUDeptId(u.departmentId || departments[0]?.id || '');
    setUAllowedDepts(initialAllowed);
    setUPhone(u.phone || '');
    setUStatus(u.status || 'active');
    setShowUserModal(true);
  };

  const toggleAllowedDept = (deptId: string) => {
    setUAllowedDepts((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const handleSaveUserForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingUser) return;
    setUFormError('');
    if (!uName.trim() || !uEmail.trim()) return;

    const cleanUsername = normalizeDigits(uUsername || uEmail.split('@')[0] || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '');

    if (!cleanUsername) {
      setUFormError(isEn ? 'Please enter a valid login username.' : 'يرجى إدخال اسم مستخدم صالح للدخول.');
      return;
    }

    const duplicate = users.find(
      (u) =>
        u.id !== editingUser?.id &&
        getDisplayUsername(u).toLowerCase() === cleanUsername
    );
    if (duplicate) {
      setUFormError(
        isEn
          ? `Username "@${cleanUsername}" is already used by "${duplicate.name}".`
          : `اسم المستخدم "@${cleanUsername}" مستخدم بالفعل لحساب "${duplicate.name}".`
      );
      return;
    }

    const cleanPwd = normalizeDigits(uPassword).trim();

    const selectedRoleForSave = getRoleDefinition(uRole, roles);
    const roleRestrictsToOwn =
      uRole !== 'founder' &&
      !selectedRoleForSave?.permissions.includes('departments.view_all') &&
      Boolean(selectedRoleForSave?.permissions.includes('departments.view_own_only'));

    const finalAllowedDepts = roleRestrictsToOwn
      ? uDeptId
        ? [uDeptId]
        : uAllowedDepts.slice(0, 1)
      : uAllowedDepts.length > 0
      ? Array.from(new Set(uAllowedDepts))
      : uDeptId
      ? [uDeptId]
      : [];

    setSavingUser(true);
    try {
      if (editingUser) {
        const res = await onUpdateUser({
          ...editingUser,
          name: uName.trim(),
          username: cleanUsername,
          ...(cleanPwd
            ? {
                password: cleanPwd,
                passwordUpdatedAt: new Date().toISOString(),
                passwordResetRequested: false,
              }
            : {}),
          email: uEmail.trim(),
          title: uTitle.trim() || editingUser.title,
          role: canUsersAssignRole ? uRole : editingUser.role,
          departmentId: uDeptId || undefined,
          allowedDepartmentIds: finalAllowedDepts,
          phone: uPhone.trim(),
          status: canUsersToggle ? uStatus : editingUser.status || 'active',
        });
        if (res && res.ok === false) {
          setUFormError(res.error || (isEn ? 'Failed to save changes.' : 'فشل حفظ التعديلات.'));
          return;
        }
        const cloudNote =
          res && res.syncedCloud === true
            ? isEn ? ' (Synced to cloud)' : ' (تمت المزامنة سحابياً)'
            : res && res.error
            ? isEn ? ' (Saved locally only)' : ' (حُفظ محلياً فقط)'
            : '';
        flash(
          'success',
          (cleanPwd
            ? isEn
              ? `Updated profile & password for "${uName.trim()}" (@${cleanUsername}).`
              : `تم تحديث بيانات وكلمة مرور "${uName.trim()}" (@${cleanUsername}) بنجاح.`
            : isEn
            ? `Updated profile for "${uName.trim()}" (@${cleanUsername}).`
            : `تم تحديث بيانات "${uName.trim()}" (@${cleanUsername}) بنجاح.`) + cloudNote
        );
      } else {
        const initialPassword = cleanPwd || '123456';
        const res = await onAddUser({
          id: `usr-${Date.now()}`,
          name: uName.trim(),
          username: cleanUsername,
          password: initialPassword,
          passwordUpdatedAt: new Date().toISOString(),
          email: uEmail.trim(),
          title: uTitle.trim() || (isEn ? 'Plant Staff' : 'موظف في المحطة'),
          role: uRole,
          departmentId: uDeptId || undefined,
          allowedDepartmentIds: finalAllowedDepts,
          phone: uPhone.trim() || '+966 50 000 0000',
          status: 'active',
        });
        if (res && res.ok === false) {
          setUFormError(res.error || (isEn ? 'Failed to add user.' : 'فشل إضافة المستخدم.'));
          return;
        }
        const cloudNote =
          res && res.syncedCloud === true
            ? isEn ? ' (Synced to cloud)' : ' (تمت المزامنة سحابياً)'
            : '';
        flash(
          'success',
          (isEn
            ? `Registered "${uName.trim()}" with username "@${cleanUsername}".`
            : `تم تسجيل المستخدم "${uName.trim()}" باسم دخول "@${cleanUsername}" بنجاح.`) + cloudNote
        );
      }
      setShowUserModal(false);
    } finally {
      setSavingUser(false);
    }
  };

  const openAddRole = () => {
    setEditingRole(null);
    setRName('');
    setRDesc('');
    setRColor('#06b6d4');
    setRPerms(['data.view']);
    setShowRoleModal(true);
  };

  const openEditRole = (role: RoleDefinition) => {
    if (role.id === 'founder' && !isFounderActor) return;
    setEditingRole(role);
    setRName(role.name);
    setRDesc(role.description);
    setRColor(role.color || '#06b6d4');
    setRPerms([...role.permissions]);
    setShowRoleModal(true);
  };

  const toggleRolePerm = (key: PermissionKey) => {
    if (key === 'founder.view' && !isFounderActor) return;
    setRPerms((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const toggleGroupPerms = (keys: PermissionKey[]) => {
    const mutableKeys = isFounderActor ? keys : keys.filter((k) => k !== 'founder.view');
    if (mutableKeys.length === 0) return;
    const allChecked = mutableKeys.every((k) => rPerms.includes(k));
    if (allChecked) {
      setRPerms((prev) => prev.filter((k) => !mutableKeys.includes(k)));
    } else {
      setRPerms((prev) => Array.from(new Set([...prev, ...mutableKeys])));
    }
  };

  const handleSaveRoleForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rName.trim()) return;
    if (editingRole?.id === 'founder' && !isFounderActor) return;
    let finalPerms = [...rPerms];
    if (!isFounderActor) {
      const hadFounderView = Boolean(editingRole?.permissions.includes('founder.view'));
      finalPerms = finalPerms.filter((p) => p !== 'founder.view');
      if (hadFounderView) finalPerms.push('founder.view');
    }
    const savedRole: RoleDefinition = {
      id: editingRole?.id || `role_${Date.now().toString().slice(-6)}`,
      name: rName.trim(),
      description: rDesc.trim() || (isEn ? 'Custom plant role' : 'دور مخصص داخل المحطة'),
      permissions: finalPerms,
      isSystem: editingRole?.isSystem,
      color: rColor,
    };
    onSaveRole(savedRole);
    setShowRoleModal(false);
    flash(
      'success',
      editingRole
        ? isEn
          ? `Updated permissions for "${savedRole.name}"`
          : `تم تحديث صلاحيات دور "${savedRole.name}"`
        : isEn
        ? `Created role "${savedRole.name}"`
        : `تم إنشاء دور "${savedRole.name}"`
    );
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return visibleUsers.filter((u) => {
      const st = u.status || 'active';
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (deptFilter !== 'all') {
        if (deptFilter === 'none') {
          const hasAny =
            Boolean(u.departmentId) ||
            (Array.isArray(u.allowedDepartmentIds) && u.allowedDepartmentIds.length > 0);
          if (hasAny) return false;
        } else {
          const matchesPrimary = u.departmentId === deptFilter;
          const matchesAllowed =
            Array.isArray(u.allowedDepartmentIds) && u.allowedDepartmentIds.includes(deptFilter);
          if (!matchesPrimary && !matchesAllowed) return false;
        }
      }
      if (statusFilter === 'pending' && !(u.pendingApproval && u.role === 'guest')) return false;
      if ((statusFilter === 'active' || statusFilter === 'disabled') && st !== statusFilter) return false;
      if (q) {
        const deptName = u.departmentId ? deptMap.get(u.departmentId) || '' : '';
        const allowedNames = (u.allowedDepartmentIds || [])
          .map((id) => deptMap.get(id) || id)
          .join(' ');
        const uname = getDisplayUsername(u);
        const hay = `${u.name} ${uname} ${u.email} ${u.title} ${deptName} ${allowedNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleUsers, userSearch, roleFilter, deptFilter, statusFilter, deptMap]);

  const visibleLogs = useMemo(() => {
    if (canViewFounder) return auditLogs;
    return auditLogs.filter((l) => {
      if (founderIdSet.has(l.actorId)) return false;
      const hay = `${l.actorName} ${l.action} ${l.details}`.toLowerCase().replace(/ro[\s._-]*kabo/g, '');
      if (founderTokens.some((tok) => hay.includes(tok))) return false;
      return true;
    });
  }, [auditLogs, canViewFounder, founderIdSet, founderTokens]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return visibleLogs.filter((l) => {
      if (logCategory !== 'all' && l.category !== logCategory) return false;
      if (q) {
        const hay = `${l.actorName} ${l.action} ${l.details}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleLogs, logSearch, logCategory]);

  const activeUsersCount = visibleUsers.filter((u) => (u.status || 'active') === 'active').length;
  const disabledUsersCount = visibleUsers.length - activeUsersCount;
  const pendingUsersCount = visibleUsers.filter((u) => Boolean(u.pendingApproval && u.role === 'guest')).length;

  const categoryLabels: Record<string, string> = isEn
    ? {
        users: 'Users',
        roles: 'Roles',
        data: 'Data',
        reports: 'Reports',
        inventory: 'Warehouse',
        settings: 'Settings',
        system: 'System',
      }
    : {
        users: 'المستخدمون',
        roles: 'الأدوار',
        data: 'البيانات',
        reports: 'التقارير',
        inventory: 'المخزن',
        settings: 'الإعدادات',
        system: 'النظام',
      };

  const roleLabel = (r: RoleDefinition) => getRoleDisplayInfo(r.id, r.name, r.description, lang);

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-6 space-y-5 text-xs">
      {/* Header */}
      <div
        className="p-5 sm:p-6 rounded-2xl border shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-semibold border"
              style={{ backgroundColor: `${accentColor}22`, borderColor: `${accentColor}66`, color: accentColor }}
            >
              {isEn ? 'Users • Roles & Permissions • Audit Log' : 'إدارة المستخدمين • الأدوار والصلاحيات • سجل النشاطات'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold" style={{ color: textCol }}>
            {isEn ? 'RO. KABO Staff & Access Control' : 'طاقم محطة RO. KABO والتحكم بالصلاحيات'}
          </h2>
          <p className="text-xs sm:text-sm mt-1" style={{ color: mutedCol }}>
            {isEn
              ? `${activeUsersCount} active • ${disabledUsersCount} disabled • ${visibleRoles.length} roles • ${ALL_PERMISSIONS.length} granular permissions`
              : `${activeUsersCount} نشط • ${disabledUsersCount} معطّل • ${visibleRoles.length} أدوار • ${ALL_PERMISSIONS.length} صلاحية دقيقة`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRolesManage && activeTab === 'roles' && (
            <button
              onClick={openAddRole}
              data-keep-white="true"
              className="btn-accent px-4 py-2.5 text-xs font-bold rounded-xl shadow flex items-center gap-2 hover:opacity-90"
              style={{ backgroundColor: accentColor, color: accentText }}
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Create New Role' : 'إنشاء دور جديد'}</span>
            </button>
          )}
          {canUsersCreate && (
            <button
              onClick={openAddUser}
              data-keep-white="true"
              className="btn-accent px-4 py-2.5 text-xs font-bold rounded-xl shadow flex items-center gap-2 hover:opacity-90"
              style={{ backgroundColor: accentColor, color: accentText }}
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Add New User' : 'إضافة مستخدم جديد'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Notice */}
      {notice && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-950/80 border-emerald-700 text-emerald-200'
              : 'bg-rose-950/80 border-rose-700 text-rose-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{notice.text}</span>
          <button
            onClick={() => setNotice(null)}
            className={`${isRtl ? 'mr-auto' : 'ml-auto'} opacity-75 hover:opacity-100`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {canUsersView && (
          <button
            onClick={() => setActiveTab('users')}
            data-keep-white={activeTab === 'users' || pendingUsersCount > 0 ? 'true' : undefined}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-2 ${
              pendingUsersCount > 0 ? 'shadow-md shadow-orange-500/30' : ''
            }`}
            style={
              pendingUsersCount > 0
                ? { backgroundColor: '#f97316', color: '#ffffff', borderColor: '#fb923c' }
                : activeTab === 'users'
                ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
            }
          >
            <Users className="w-4 h-4" />
            <span>{isEn ? `Users (${visibleUsers.length})` : `المستخدمون (${visibleUsers.length})`}</span>
            {pendingUsersCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-white text-[10px] font-black leading-none">
                {pendingUsersCount}
              </span>
            )}
          </button>
        )}

        {canRolesView && (
          <button
            onClick={() => setActiveTab('roles')}
            data-keep-white={activeTab === 'roles' ? 'true' : undefined}
            className="px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-2"
            style={
              activeTab === 'roles'
                ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
            }
          >
            <Shield className="w-4 h-4" />
            <span>{isEn ? `Roles & Permissions (${visibleRoles.length})` : `الأدوار والصلاحيات (${visibleRoles.length})`}</span>
          </button>
        )}

        {canDeptsManage && (
          <button
            onClick={() => setActiveTab('departments')}
            data-keep-white={activeTab === 'departments' ? 'true' : undefined}
            className="px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-2"
            style={
              activeTab === 'departments'
                ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
            }
          >
            <GitMerge className="w-4 h-4" />
            <span>
              {isEn
                ? `Departments (${departments.length})`
                : `الأقسام: تعديل / دمج (${departments.length})`}
            </span>
          </button>
        )}

        {canLogsView && (
          <button
            onClick={() => setActiveTab('logs')}
            data-keep-white={activeTab === 'logs' ? 'true' : undefined}
            className="px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-2"
            style={
              activeTab === 'logs'
                ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
            }
          >
            <History className="w-4 h-4" />
            <span>{isEn ? `Audit Log (${visibleLogs.length})` : `سجل النشاطات (${visibleLogs.length})`}</span>
          </button>
        )}
      </div>

      {/* No Access Fallback */}
      {!canUsersView && !canRolesView && !canLogsView && !canDeptsManage && (
        <div
          className="p-10 rounded-2xl border border-dashed text-center space-y-2"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <Lock className="w-10 h-10 mx-auto opacity-40" style={{ color: accentColor }} />
          <div className="font-bold text-sm" style={{ color: textCol }}>
            {isEn ? 'No permission to access Users, Roles, or Departments' : 'ليس لديك صلاحية للوصول إلى إدارة المستخدمين أو الأدوار أو الأقسام'}
          </div>
          <p className="text-xs" style={{ color: mutedCol }}>
            {isEn
              ? 'Ask the Founder or Manager to grant users.view, roles.view, departments.manage, or logs.view.'
              : 'اطلب من المؤسس أو المدير منحك صلاحية users.view أو roles.view أو departments.manage أو logs.view.'}
          </p>
        </div>
      )}

      {/* TAB 1: USERS */}
      {activeTab === 'users' && canUsersView && (
        <div className="space-y-4">
          {pendingUsersCount > 0 && (
            <div className="p-3.5 rounded-2xl border border-amber-500/50 bg-amber-950/40 text-amber-100 flex flex-wrap items-center justify-between gap-2.5 shadow-lg">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold">
                  {isEn
                    ? `${pendingUsersCount} Google guest account(s) awaiting approval & role assignment.`
                    : `يوجد ${pendingUsersCount} حساب ضيف جديد عبر Google بانتظار موافقتك وتعيين الدور.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}
                className="px-3 py-1 rounded-xl border border-amber-400/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-[11px] font-bold transition"
              >
                {statusFilter === 'pending'
                  ? (isEn ? 'Show All' : 'عرض الكل')
                  : (isEn ? 'Review Pending' : 'عرض الطلبات')}
              </button>
            </div>
          )}
          <div
            className="p-3.5 rounded-2xl border flex flex-wrap items-center gap-2.5"
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
          >
            <div className="relative flex-1 min-w-[180px]">
              <Search
                className={`w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 ${isRtl ? 'right-3' : 'left-3'}`}
                style={{ color: mutedCol }}
              />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={isEn ? 'Search by name, email, or dept...' : 'بحث بالاسم أو البريد أو القسم...'}
                className={`w-full rounded-xl py-1.5 text-xs border focus:outline-none ${isRtl ? 'pr-8 pl-3' : 'pl-8 pr-3'}`}
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl px-3 py-1.5 text-xs border focus:outline-none"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            >
              <option value="all">{isEn ? 'All Roles' : 'كل الأدوار'}</option>
              {visibleRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {roleLabel(r).name}
                </option>
              ))}
            </select>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-xl px-3 py-1.5 text-xs border focus:outline-none"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            >
              <option value="all">{isEn ? 'All Departments' : 'كل الأقسام'}</option>
              <option value="none">{isEn ? 'General Management' : 'الإدارة العامة'}</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {getDeptDisplayName(d, lang)}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'pending' | 'disabled')}
              className="rounded-xl px-3 py-1.5 text-xs border focus:outline-none"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            >
              <option value="all">{isEn ? 'All Statuses' : 'كل الحالات'}</option>
              <option value="active">{isEn ? 'Active only' : 'نشط فقط'}</option>
              <option value="pending">
                {isEn ? `Pending Approval (${pendingUsersCount})` : `بانتظار الموافقة (${pendingUsersCount})`}
              </option>
              <option value="disabled">{isEn ? 'Disabled / Blocked' : 'معطّل / محظور'}</option>
            </select>

            <div className={`flex items-center gap-2 ${isRtl ? 'mr-auto' : 'ml-auto'}`}>
              <span className="text-[11px] font-semibold" style={{ color: mutedCol }}>
                {isEn
                  ? `${filteredUsers.length} of ${visibleUsers.length}`
                  : `${filteredUsers.length} من ${visibleUsers.length}`}
              </span>
              {canUsersCreate && missingDefaultUsersCount > 0 && onRestoreDefaultUsers && (
                <button
                  type="button"
                  onClick={() => {
                    const added = onRestoreDefaultUsers();
                    if (added > 0) {
                      flash(
                        'success',
                        isEn
                          ? `Added ${added} missing default staff account(s).`
                          : `تمت إضافة ${added} مستخدم من قائمة طاقم المحطة بنجاح.`
                      );
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition hover:opacity-90"
                  style={{
                    backgroundColor: `${accentColor}18`,
                    borderColor: `${accentColor}55`,
                    color: accentColor,
                  }}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {isEn
                      ? `Restore Staff (+${missingDefaultUsersCount})`
                      : `إضافة كل المستخدمين (+${missingDefaultUsersCount})`}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredUsers.map((u) => {
              const roleDef = getRoleDefinition(u.role, roles);
              const roleDisplay = roleDef ? roleLabel(roleDef) : { name: u.role, description: '' };
              const isMe = currentUser.id === u.id;
              const isDisabled = u.status === 'disabled';
              const isPendingGuest = Boolean(u.pendingApproval && u.role === 'guest' && !isDisabled);
              const canModifyTarget = u.role !== 'founder' || isFounderActor;
              const roleColor = roleDef?.color || accentColor;

              return (
                <div
                  key={u.id}
                  className="border p-4 rounded-2xl shadow-lg flex flex-col justify-between gap-3 transition"
                  style={{
                    backgroundColor: cardBg,
                    borderColor: isMe ? accentColor : isDisabled ? '#ef444466' : isPendingGuest ? '#f59e0b88' : borderCol,
                    opacity: isDisabled ? 0.78 : 1,
                  }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          data-keep-white="true"
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-base shadow shrink-0 overflow-hidden"
                          style={{ backgroundColor: isDisabled ? '#64748b' : roleColor }}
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
                          <h3 className="font-bold text-sm flex items-center gap-1.5 truncate" style={{ color: textCol }}>
                            <span className="truncate">{u.name}</span>
                            {isMe && (
                              <span
                                className="text-[9px] px-1.5 py-0.5 rounded border shrink-0"
                                style={{ backgroundColor: `${accentColor}22`, color: accentColor, borderColor: `${accentColor}66` }}
                              >
                                {isEn ? 'You' : 'أنت'}
                              </span>
                            )}
                          </h3>
                          <div className="text-[11px] truncate mt-0.5" style={{ color: mutedCol }}>
                            {u.title}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[9px] px-2 py-0.5 rounded-full border font-bold shrink-0 ${
                          isDisabled
                            ? 'bg-rose-500/15 text-rose-500 border-rose-500/40'
                            : isPendingGuest
                            ? 'bg-amber-500/15 text-amber-500 border-amber-500/40'
                            : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40'
                        }`}
                      >
                        {isDisabled
                          ? (isEn ? 'Disabled' : 'معطّل')
                          : isPendingGuest
                          ? (isEn ? 'Pending' : 'بانتظار الموافقة')
                          : isEn ? 'Active' : 'نشط'}
                      </span>
                    </div>

                    <div className="space-y-2 text-[11px] pt-2.5 border-t" style={{ borderColor: borderCol, color: mutedCol }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 shrink-0" style={{ color: roleColor }} />
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold border"
                            style={{ backgroundColor: `${roleColor}22`, borderColor: `${roleColor}66`, color: roleColor }}
                          >
                            {roleDisplay.name}
                          </span>
                        </span>
                        <span className="text-[10px] font-semibold">
                          {roleDef?.permissions.length ?? 0}/{ALL_PERMISSIONS.length}{' '}
                          {isEn ? 'perms' : 'صلاحية'}
                        </span>
                      </div>

                      {canUsersAssignRole && !isMe && isPendingGuest && (
                        <div className="p-2 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-1.5">
                          <div className="text-[10px] font-bold text-amber-500">
                            {isEn ? 'Approve & assign role:' : 'موافقة وتعيين الدور:'}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={approvalRoleDrafts[u.id] || 'operator'}
                              onChange={(e) =>
                                setApprovalRoleDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                              }
                              className="flex-1 rounded-lg px-2 py-1 text-[10px] border focus:outline-none"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                            >
                              {assignableRoles
                                .filter((r) => r.id !== 'guest')
                                .map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {roleLabel(r).name}
                                  </option>
                                ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const targetRole = approvalRoleDrafts[u.id] || 'operator';
                                onAssignRole(u.id, targetRole);
                                flash(
                                  'success',
                                  isEn
                                    ? `Approved "${u.name}" and assigned role.`
                                    : `تمت الموافقة على "${u.name}" وتعيين دوره بنجاح. يُفضّل تحديد الأقسام من (تعديل).`
                                );
                              }}
                              data-keep-white="true"
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold shrink-0"
                            >
                              {isEn ? 'Approve' : 'موافقة'}
                            </button>
                          </div>
                        </div>
                      )}

                      {canUsersAssignRole && canModifyTarget && !isMe && !isPendingGuest && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] shrink-0">{isEn ? 'Role:' : 'تغيير الدور:'}</span>
                          <select
                            value={u.role}
                            onChange={(e) => {
                              onAssignRole(u.id, e.target.value);
                              flash('success', isEn ? `Updated role for "${u.name}"` : `تم تغيير دور "${u.name}"`);
                            }}
                            className="flex-1 rounded-lg px-2 py-1 text-[10px] border focus:outline-none"
                            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                          >
                            {assignableRoles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {roleLabel(r).name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {(() => {
                        const seesAll = canAccessAllDepartments(u, roles);
                        const ownOnly = isOwnDepartmentOnly(u, roles);
                        const userAllowedList = ownOnly
                          ? u.departmentId
                            ? [u.departmentId]
                            : Array.isArray(u.allowedDepartmentIds) && u.allowedDepartmentIds.length > 0
                            ? [u.allowedDepartmentIds[0]]
                            : []
                          : Array.isArray(u.allowedDepartmentIds) && u.allowedDepartmentIds.length > 0
                          ? u.allowedDepartmentIds
                          : u.departmentId
                          ? [u.departmentId]
                          : [];
                        return (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Building2 className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                              <span className="text-[10px] font-semibold">
                                {isEn ? 'Allowed Depts:' : 'الأقسام المسموحة:'}
                              </span>
                              {seesAll && (
                                <span
                                  className="text-[10px] px-2 py-0.5 rounded-full border font-bold"
                                  style={{ backgroundColor: `${accentColor}20`, borderColor: `${accentColor}55`, color: accentColor }}
                                >
                                  {isEn ? 'All Departments' : 'جميع الأقسام'}
                                </span>
                              )}
                              {ownOnly && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 font-bold">
                                  {isEn ? 'Own dept only' : 'قسمه فقط'}
                                </span>
                              )}
                              {!seesAll && userAllowedList.length === 0 && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-500 font-bold">
                                  {isEn ? 'None assigned' : 'غير محدد'}
                                </span>
                              )}
                            </div>
                            {!seesAll && userAllowedList.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {userAllowedList.map((deptId) => (
                                  <span
                                    key={deptId}
                                    className="text-[10px] px-2 py-0.5 rounded-lg border font-medium"
                                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                                  >
                                    {deptMap.get(deptId) || deptId}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      <div className="flex items-center gap-1.5 truncate">
                        <AtSign className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                        <span className="truncate font-mono font-bold" style={{ color: textCol }}>
                          {getDisplayUsername(u)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{u.email}</span>
                      </div>
                      {u.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span dir="ltr">{u.phone}</span>
                        </div>
                      )}
                      {u.passwordResetRequested && (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-amber-500/40 bg-amber-500/15 text-[10px] text-amber-500 font-bold">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{isEn ? 'Password reset requested from login page' : 'طلب استعادة كلمة المرور من صفحة الدخول'}</span>
                        </div>
                      )}
                      {!u.passwordResetRequested && u.passwordUpdatedAt && (
                        <div className="text-[10px] opacity-75">
                          {isEn ? 'Password updated:' : 'آخر تحديث لكلمة المرور:'}{' '}
                          {new Date(u.passwordUpdatedAt).toLocaleDateString(locale)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons gated by real permissions */}
                  {canModifyTarget ? (
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: borderCol }}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {canUsersEdit && (
                        <button
                          onClick={() => openEditUser(u)}
                          className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                        >
                          <Edit3 className="w-3 h-3" style={{ color: accentColor }} />
                          <span>{isEn ? 'Edit' : 'تعديل'}</span>
                        </button>
                      )}
                      {canUsersResetPwd && (
                        <button
                          onClick={() => {
                            setResetPwdUser(u);
                            setNewPasswordInput('');
                            setShowResetPwd(false);
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                          title={isEn ? 'Reset password' : 'إعادة تعيين كلمة المرور'}
                        >
                          <KeyRound className="w-3 h-3 text-amber-500" />
                          <span>{isEn ? 'Password' : 'كلمة المرور'}</span>
                        </button>
                      )}
                      {canUsersToggle && !isMe && (
                        <button
                          onClick={() => {
                            onToggleUserStatus(u.id);
                            flash(
                              'success',
                              isDisabled
                                ? isEn
                                  ? `Enabled account "${u.name}"`
                                  : `تم تفعيل حساب "${u.name}"`
                                : isEn
                                ? `Temporarily disabled "${u.name}"`
                                : `تم تعطيل/حظر حساب "${u.name}" مؤقتاً`
                            );
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition ${
                            isDisabled
                              ? 'border-emerald-600/40 text-emerald-500 bg-emerald-500/10'
                              : 'border-amber-600/40 text-amber-500 bg-amber-500/10'
                          }`}
                        >
                          <Ban className="w-3 h-3" />
                          <span>{isDisabled ? (isEn ? 'Enable' : 'تفعيل') : isEn ? 'Disable' : 'تعطيل'}</span>
                        </button>
                      )}
                      {canUsersDelete && !isMe && (
                        confirmDeleteUserId === u.id ? (
                          <div className={`flex items-center gap-1 ${isRtl ? 'mr-auto' : 'ml-auto'}`}>
                            <button
                              onClick={() => {
                                onDeleteUser(u.id);
                                setConfirmDeleteUserId(null);
                                flash('success', isEn ? `Deleted account "${u.name}".` : `تم حذف حساب "${u.name}" نهائياً.`);
                              }}
                              data-keep-white="true"
                              className="px-2 py-1 bg-rose-600 text-white rounded-lg text-[10px] font-bold"
                            >
                              {isEn ? 'Confirm' : 'تأكيد'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteUserId(null)}
                              className="px-2 py-1 border rounded-lg text-[10px]"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                            >
                              {isEn ? 'Cancel' : 'إلغاء'}
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteUserId(u.id)}
                            className={`p-1.5 rounded-lg border border-rose-500/40 text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 ${isRtl ? 'mr-auto' : 'ml-auto'}`}
                            title={isEn ? 'Delete permanently' : 'حذف نهائي'}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )
                      )}
                    </div>

                    {!isMe && !isDisabled && (
                      <button
                        onClick={() => onSwitchUser(u)}
                        className="w-full py-1.5 rounded-xl text-[11px] font-semibold transition border flex items-center justify-center gap-1.5"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Switch to this account (preview permissions)' : 'التبديل إلى هذا الحساب (لتجربة صلاحياته)'}</span>
                      </button>
                    )}
                  </div>
                  ) : (
                    <div className="pt-2 border-t flex items-center justify-center gap-1.5 text-[10px] font-bold text-amber-500" style={{ borderColor: borderCol }}>
                      <Lock className="w-3 h-3" />
                      <span>{isEn ? 'Read-only (Founder account)' : 'للعرض فقط — حساب المؤسس'}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: ROLES & PERMISSIONS */}
      {activeTab === 'roles' && canRolesView && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleRoles.map((role) => {
              const userCount = visibleUsers.filter((u) => u.role === role.id).length;
              const roleColor = role.color || accentColor;
              const rd = roleLabel(role);
              return (
                <div
                  key={role.id}
                  className="p-4 sm:p-5 rounded-2xl border shadow-lg space-y-3"
                  style={{ backgroundColor: cardBg, borderColor: borderCol }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
                          style={{ backgroundColor: `${roleColor}22`, borderColor: `${roleColor}66`, color: roleColor }}
                        >
                          {rd.name}
                        </span>
                        <span className="text-[10px]" style={{ color: mutedCol }}>
                          {isEn
                            ? `${userCount} user(s) • ${role.permissions.length}/${ALL_PERMISSIONS.length} perms`
                            : `${userCount} مستخدم • ${role.permissions.length}/${ALL_PERMISSIONS.length} صلاحية`}
                        </span>
                        {role.isSystem && (
                          <span
                            className="text-[9px] px-1.5 py-0.5 rounded border"
                            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                          >
                            {isEn ? 'System' : 'أساسي'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px]" style={{ color: mutedCol }}>
                        {rd.description}
                      </p>
                    </div>

                    {canRolesManage && (role.id !== 'founder' || isFounderActor) && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => openEditRole(role)}
                          className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border flex items-center gap-1"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{isEn ? 'Edit Permissions' : 'تعديل الصلاحيات'}</span>
                        </button>
                        {!role.isSystem && (
                          confirmDeleteRoleId === role.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => {
                                  onDeleteRole(role.id);
                                  setConfirmDeleteRoleId(null);
                                  flash('success', isEn ? `Deleted role "${rd.name}"` : `تم حذف الدور "${role.name}"`);
                                }}
                                data-keep-white="true"
                                className="px-2 py-1 bg-rose-600 text-white rounded-lg text-[10px] font-bold"
                              >
                                {isEn ? 'Delete' : 'حذف'}
                              </button>
                              <button
                                onClick={() => setConfirmDeleteRoleId(null)}
                                className="px-2 py-1 border rounded-lg text-[10px]"
                                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                              >
                                {isEn ? 'Cancel' : 'إلغاء'}
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteRoleId(role.id)}
                              className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 bg-rose-500/10"
                              title={isEn ? 'Delete role' : 'حذف الدور'}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {/* Permission Badges grouped */}
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: borderCol }}>
                    {PERMISSION_GROUPS.map((grp) => {
                      const activeInGrp = grp.items.filter((it) => role.permissions.includes(it.key));
                      if (activeInGrp.length === 0) return null;
                      return (
                        <div key={grp.id} className="space-y-1">
                          <div className="text-[10px] font-bold" style={{ color: textCol }}>
                            {getPermGroupTitle(grp.id, grp.title, lang)}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeInGrp.map((it) => {
                              const pInfo = getPermDisplayInfo(it.key, it.label, it.description, lang);
                              return (
                                <span
                                  key={it.key}
                                  title={`${it.key} — ${pInfo.description}`}
                                  className="text-[10px] px-2 py-0.5 rounded-lg border font-medium"
                                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                                >
                                  {pInfo.label}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                    {role.permissions.length === 0 && (
                      <div className="text-[11px]" style={{ color: mutedCol }}>
                        {isEn ? 'No permissions enabled for this role.' : 'لا توجد صلاحيات مفعّلة لهذا الدور حالياً.'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT LOG */}
      {activeTab === 'logs' && canLogsView && (
        <div className="space-y-4">
          <div
            className="p-3.5 rounded-2xl border flex flex-wrap items-center gap-2.5"
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
          >
            <div className="relative flex-1 min-w-[180px]">
              <Search
                className={`w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 ${isRtl ? 'right-3' : 'left-3'}`}
                style={{ color: mutedCol }}
              />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder={isEn ? 'Search audit log...' : 'بحث في سجل النشاطات...'}
                className={`w-full rounded-xl py-1.5 text-xs border focus:outline-none ${isRtl ? 'pr-8 pl-3' : 'pl-8 pr-3'}`}
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              />
            </div>

            <select
              value={logCategory}
              onChange={(e) => setLogCategory(e.target.value)}
              className="rounded-xl px-3 py-1.5 text-xs border focus:outline-none"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            >
              <option value="all">{isEn ? 'All Categories' : 'كل التصنيفات'}</option>
              {Object.entries(categoryLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <span className={`text-xs ${isRtl ? 'mr-auto' : 'ml-auto'}`} style={{ color: mutedCol }}>
              {isEn ? `${filteredLogs.length} events` : `${filteredLogs.length} عملية مسجلة`}
            </span>
          </div>

          <div
            className="border rounded-2xl overflow-hidden shadow-xl"
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
          >
            <div className="overflow-x-auto max-h-[65vh]">
              <table className={`w-full text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                <thead className="sticky top-0 border-b" style={{ backgroundColor: cardAltBg, color: mutedCol, borderColor: borderCol }}>
                  <tr>
                    <th className="p-3 whitespace-nowrap">{isEn ? 'Date & Time' : 'الوقت والتاريخ'}</th>
                    <th className="p-3 whitespace-nowrap">{isEn ? 'User' : 'المستخدم'}</th>
                    <th className="p-3 whitespace-nowrap">{isEn ? 'Category' : 'التصنيف'}</th>
                    <th className="p-3 whitespace-nowrap">{isEn ? 'Action' : 'العملية'}</th>
                    <th className="p-3">{isEn ? 'Details' : 'التفاصيل'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: borderCol, color: textCol }}>
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8" style={{ color: mutedCol }}>
                        {isEn ? 'No matching audit events found.' : 'لا توجد نشاطات مسجلة مطابقة للبحث.'}
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-3 whitespace-nowrap tabular-nums" style={{ color: mutedCol }}>
                          {new Date(log.timestamp).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="p-3 font-bold whitespace-nowrap">{log.actorName}</td>
                        <td className="p-3 whitespace-nowrap">
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-semibold border"
                            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                          >
                            {categoryLabels[log.category] || log.category}
                          </span>
                        </td>
                        <td className="p-3 font-semibold whitespace-nowrap">{log.action}</td>
                        <td className="p-3" style={{ color: mutedCol }}>
                          {log.details}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DEPARTMENTS (RENAME & MERGE) */}
      {activeTab === 'departments' && canDeptsManage && (
        <div className="space-y-4">
          {/* Merge Departments Card */}
          <div
            className="p-4 sm:p-5 rounded-2xl border shadow-lg space-y-4"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: borderCol }}>
              <div className="flex items-center gap-2">
                <GitMerge className="w-5 h-5" style={{ color: accentColor }} />
                <div>
                  <h3 className="font-bold text-sm" style={{ color: textCol }}>
                    {isEn ? 'Merge Departments' : 'دمج الأقسام'}
                  </h3>
                  <p className="text-[11px]" style={{ color: mutedCol }}>
                    {isEn
                      ? 'Select one or more source departments to merge into a target department. Readings, tables, alerts, and staff move automatically.'
                      : 'اختر قسماً أو أكثر للدمج داخل القسم المستهدف. تُنقل جميع القراءات والجداول والتنبيهات والأعضاء تلقائياً.'}
                  </p>
                </div>
              </div>
              {onRestoreDefaultDepartments && (
                confirmRestoreDepts ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreDefaultDepartments();
                        setConfirmRestoreDepts(false);
                        setMergeSourceIds([]);
                        setMergeTargetId('');
                        setNotice({
                          type: 'success',
                          text: isEn ? 'Default departments restored.' : 'تمت استعادة الأقسام الافتراضية.',
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold"
                    >
                      {isEn ? 'Confirm Reset' : 'تأكيد الاستعادة'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRestoreDepts(false)}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px]"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                    >
                      {isEn ? 'Cancel' : 'إلغاء'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRestoreDepts(true)}
                    className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition hover:opacity-90"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Restore Defaults' : 'استعادة الافتراضي'}</span>
                  </button>
                )
              )}
            </div>

            {(() => {
              const mergeable = departments.filter((d) => d.id !== 'design');
              const targetValid = mergeTargetId && mergeable.some((d) => d.id === mergeTargetId);
              const validSources = mergeSourceIds.filter(
                (id) => id !== mergeTargetId && mergeable.some((d) => d.id === id)
              );
              return (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold mb-1.5" style={{ color: textCol }}>
                        {isEn ? '1. Select source departments to merge' : '1. اختر الأقسام المراد دمجها (المصدر)'}
                      </label>
                      <div
                        className="p-2.5 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                      >
                        {mergeable.map((d) => {
                          const checked = mergeSourceIds.includes(d.id);
                          const isTarget = d.id === mergeTargetId;
                          return (
                            <label
                              key={d.id}
                              className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition ${
                                isTarget ? 'opacity-40 cursor-not-allowed' : ''
                              }`}
                              style={{
                                backgroundColor: checked ? `${accentColor}1f` : 'transparent',
                                borderColor: checked ? accentColor : borderCol,
                                color: textCol,
                              }}
                            >
                              <input
                                type="checkbox"
                                disabled={isTarget}
                                checked={checked && !isTarget}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setMergeSourceIds((prev) => [...prev, d.id]);
                                  } else {
                                    setMergeSourceIds((prev) => prev.filter((id) => id !== d.id));
                                  }
                                  setConfirmMerge(false);
                                }}
                                className="accent-cyan-500"
                              />
                              <span className="truncate font-semibold">{d.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold mb-1.5" style={{ color: textCol }}>
                          {isEn ? '2. Target department (kept)' : '2. القسم المستهدف (الذي سيبقى ويضم الباقي)'}
                        </label>
                        <select
                          value={mergeTargetId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setMergeTargetId(nextId);
                            setMergeSourceIds((prev) => prev.filter((id) => id !== nextId));
                            const found = mergeable.find((d) => d.id === nextId);
                            setMergeNewName(found?.name || '');
                            setMergeNewDesc(found?.description || '');
                            setConfirmMerge(false);
                          }}
                          className="w-full px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                        >
                          <option value="">
                            {isEn ? 'Choose target department...' : 'اختر القسم المستهدف...'}
                          </option>
                          {mergeable.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name} ({d.code})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: mutedCol }}>
                          {isEn ? 'New name after merge (optional)' : 'الاسم الجديد بعد الدمج (اختياري)'}
                        </label>
                        <input
                          type="text"
                          value={mergeNewName}
                          onChange={(e) => setMergeNewName(e.target.value)}
                          placeholder={isEn ? 'Leave as target name or type new name' : 'اتركه كما هو أو اكتب اسم القسم المدمج'}
                          className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: mutedCol }}>
                          {isEn ? 'Description after merge (optional)' : 'الوصف بعد الدمج (اختياري)'}
                        </label>
                        <input
                          type="text"
                          value={mergeNewDesc}
                          onChange={(e) => setMergeNewDesc(e.target.value)}
                          placeholder={isEn ? 'Optional description' : 'وصف مختصر للقسم بعد الدمج'}
                          className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: borderCol }}>
                    <span className="text-[11px]" style={{ color: mutedCol }}>
                      {validSources.length > 0 && targetValid
                        ? isEn
                          ? `Ready to merge ${validSources.length} department(s) into "${mergeable.find((d) => d.id === mergeTargetId)?.name}".`
                          : `جاهز لدمج ${validSources.length} قسم داخل "${mergeable.find((d) => d.id === mergeTargetId)?.name}".`
                        : isEn
                        ? 'Select at least 1 source department and 1 target department.'
                        : 'اختر قسم مصدر واحد على الأقل وقسماً مستهدفاً لإتمام الدمج.'}
                    </span>

                    {confirmMerge && validSources.length > 0 && targetValid ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onMergeDepartments?.(
                              validSources,
                              mergeTargetId,
                              mergeNewName,
                              mergeNewDesc
                            );
                            setNotice({
                              type: 'success',
                              text: isEn
                                ? 'Departments merged successfully!'
                                : 'تم دمج الأقسام ونقل جميع البيانات والأعضاء بنجاح!',
                            });
                            setMergeSourceIds([]);
                            setMergeTargetId('');
                            setMergeNewName('');
                            setMergeNewDesc('');
                            setConfirmMerge(false);
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow transition"
                        >
                          {isEn ? 'Confirm Merge' : 'تأكيد الدمج النهائي'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmMerge(false)}
                          className="px-3 py-2 rounded-xl border text-xs"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                        >
                          {isEn ? 'Cancel' : 'إلغاء'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!targetValid || validSources.length === 0}
                        onClick={() => setConfirmMerge(true)}
                        data-keep-white="true"
                        className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow transition ${
                          !targetValid || validSources.length === 0
                            ? 'opacity-45 cursor-not-allowed'
                            : 'hover:opacity-90'
                        }`}
                        style={{ backgroundColor: accentColor, color: accentText }}
                      >
                        <GitMerge className="w-4 h-4" />
                        <span>{isEn ? 'Merge Selected' : 'دمج الأقسام المحددة'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Rename & Edit Departments List */}
          <div
            className="p-4 sm:p-5 rounded-2xl border shadow-lg space-y-3"
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
          >
            <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: textCol }}>
              <Building2 className="w-4 h-4" style={{ color: accentColor }} />
              <span>{isEn ? 'Rename & Edit Departments' : 'تعديل أسماء وبيانات الأقسام'}</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {departments.map((dept) => {
                const isEditing = editingDeptId === dept.id;
                return (
                  <div
                    key={dept.id}
                    className="p-3 rounded-xl border space-y-2"
                    style={{ backgroundColor: cardAltBg, borderColor: isEditing ? accentColor : borderCol }}
                  >
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!deptNameDraft.trim()) return;
                          onUpdateDepartment?.(dept.id, {
                            name: deptNameDraft.trim(),
                            code: deptCodeDraft.trim(),
                            description: deptDescDraft.trim(),
                          });
                          setEditingDeptId(null);
                          setNotice({
                            type: 'success',
                            text: isEn ? 'Department updated.' : 'تم تعديل اسم وبيانات القسم بنجاح.',
                          });
                        }}
                        className="space-y-2"
                      >
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={deptNameDraft}
                            onChange={(e) => setDeptNameDraft(e.target.value)}
                            placeholder={isEn ? 'Department name' : 'اسم القسم'}
                            className="col-span-2 px-2.5 py-1.5 rounded-lg border text-xs font-bold focus:outline-none"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                          />
                          <input
                            type="text"
                            value={deptCodeDraft}
                            onChange={(e) => setDeptCodeDraft(e.target.value)}
                            placeholder={isEn ? 'Code' : 'الكود'}
                            className="px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                          />
                        </div>
                        <input
                          type="text"
                          value={deptDescDraft}
                          onChange={(e) => setDeptDescDraft(e.target.value)}
                          placeholder={isEn ? 'Description' : 'الوصف'}
                          className="w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                          style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingDeptId(null)}
                            className="px-2.5 py-1 rounded-lg border text-[11px]"
                            style={{ borderColor: borderCol, color: mutedCol }}
                          >
                            {isEn ? 'Cancel' : 'إلغاء'}
                          </button>
                          <button
                            type="submit"
                            data-keep-white="true"
                            className="px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1"
                            style={{ backgroundColor: accentColor, color: accentText }}
                          >
                            <Save className="w-3 h-3" />
                            <span>{isEn ? 'Save' : 'حفظ'}</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs" style={{ color: textCol }}>
                              {dept.name}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded text-[9px] font-mono border"
                              style={{ backgroundColor: `${accentColor}1a`, borderColor: `${accentColor}44`, color: accentColor }}
                            >
                              {dept.code}
                            </span>
                          </div>
                          <p className="text-[11px] mt-0.5 line-clamp-1" style={{ color: mutedCol }}>
                            {dept.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDeptId(dept.id);
                            setDeptNameDraft(dept.name);
                            setDeptCodeDraft(dept.code);
                            setDeptDescDraft(dept.description);
                          }}
                          className="p-1.5 rounded-lg border shrink-0 hover:opacity-90 transition"
                          style={{ backgroundColor: cardBg, borderColor: borderCol, color: accentColor }}
                          title={isEn ? 'Edit department' : 'تعديل اسم القسم'}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT USER MODAL */}
      {showUserModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="border rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: borderCol }}>
              <h3 className="text-base sm:text-lg font-bold" style={{ color: textCol }}>
                {editingUser
                  ? isEn ? 'Edit User Profile' : 'تعديل بيانات المستخدم'
                  : isEn ? 'Add New Plant User' : 'إضافة مستخدم جديد لطاقم المحطة'}
              </h3>
              <button onClick={() => setShowUserModal(false)} style={{ color: mutedCol }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUserForm} className="space-y-3.5">
              {uFormError && (
                <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-950/40 text-rose-200 text-[11px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{uFormError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                  {isEn ? 'Full Name' : 'الاسم الكامل'}
                </label>
                <input
                  type="text"
                  required
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {isEn ? 'Username (for login)' : 'اسم المستخدم (لتسجيل الدخول)'}
                  </label>
                  <div className="relative">
                    <AtSign className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" style={{ color: accentColor }} />
                    <input
                      type="text"
                      dir="ltr"
                      value={uUsername}
                      onChange={(e) => setUUsername(e.target.value)}
                      placeholder={uEmail ? uEmail.split('@')[0] : isEn ? 'e.g. ahmed.ro' : 'مثال: ahmed.ro'}
                      className="w-full rounded-xl pl-8 pr-3 py-2 text-xs border focus:outline-none font-mono"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {editingUser
                      ? isEn ? 'New Password (optional)' : 'كلمة مرور جديدة (اختياري)'
                      : isEn ? 'Login Password' : 'كلمة المرور للدخول'}
                  </label>
                  <div className="relative">
                    <input
                      type={showUPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={uPassword}
                      onChange={(e) => setUPassword(e.target.value)}
                      placeholder={
                        editingUser
                          ? isEn ? 'Leave blank to keep current' : 'اتركه فارغاً للإبقاء على الحالية'
                          : isEn ? 'Default: 123456' : 'الافتراضي: 123456'
                      }
                      className="w-full rounded-xl pl-8 pr-3 py-2 text-xs border focus:outline-none font-mono"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowUPassword((p) => !p)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100"
                      style={{ color: mutedCol }}
                    >
                      {showUPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                  {isEn ? 'Email Address' : 'البريد الإلكتروني'}
                </label>
                <input
                  type="email"
                  required
                  value={uEmail}
                  onChange={(e) => setUEmail(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                  {isEn ? 'Job Title' : 'المسمى الوظيفي'}
                </label>
                <input
                  type="text"
                  value={uTitle}
                  onChange={(e) => setUTitle(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {isEn ? 'Role / Permissions' : 'الدور / الصلاحية'}
                  </label>
                  <select
                    value={uRole}
                    disabled={!!editingUser && !canUsersAssignRole}
                    onChange={(e) => setURole(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none disabled:opacity-50"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    {assignableRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {roleLabel(r).name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {isEn ? 'Primary Department' : 'القسم الرئيسي'}
                  </label>
                  <select
                    value={uDeptId}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      setUDeptId(nextDept);
                      if (nextDept) {
                        setUAllowedDepts((prev) =>
                          prev.includes(nextDept) ? prev : [...prev, nextDept]
                        );
                      }
                    }}
                    className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    <option value="">{isEn ? 'General Management (No dept)' : 'إدارة عامة (بدون قسم محدد)'}</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {getDeptDisplayName(d, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Allowed Departments Multi-Select */}
              {(() => {
                const selectedRoleDef = getRoleDefinition(uRole, roles);
                const roleGrantsAllDepts =
                  uRole === 'founder' ||
                  Boolean(selectedRoleDef?.permissions.includes('departments.view_all'));
                const roleRestrictsOwnDeptOnly =
                  !roleGrantsAllDepts &&
                  Boolean(selectedRoleDef?.permissions.includes('departments.view_own_only'));
                return (
                  <div
                    className="p-3 rounded-xl border space-y-2.5"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold" style={{ color: textCol }}>
                        <Building2 className="w-3.5 h-3.5" style={{ color: accentColor }} />
                        <span>
                          {roleRestrictsOwnDeptOnly
                            ? isEn
                              ? 'Allowed Department (Own department only)'
                              : 'القسم المسموح به (قسمه الأساسي فقط)'
                            : isEn
                            ? `Allowed Departments (${uAllowedDepts.length}/${departments.length})`
                            : `الأقسام المسموح للمستخدم برؤيتها (${uAllowedDepts.length}/${departments.length})`}
                        </span>
                      </label>
                      {!roleGrantsAllDepts && !roleRestrictsOwnDeptOnly && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setUAllowedDepts(departments.map((d) => d.id))}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-lg border transition"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: accentColor }}
                          >
                            {isEn ? 'All' : 'الكل'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setUAllowedDepts(uDeptId ? [uDeptId] : [])}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-lg border transition"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
                          >
                            {isEn ? 'Primary only' : 'الرئيسي فقط'}
                          </button>
                        </div>
                      )}
                    </div>

                    {roleGrantsAllDepts ? (
                      <div
                        className="text-[11px] px-2.5 py-2 rounded-lg border"
                        style={{ backgroundColor: `${accentColor}15`, borderColor: `${accentColor}44`, color: textCol }}
                      >
                        {isEn
                          ? 'This role has "View All Departments" permission, so this user automatically sees every department.'
                          : 'هذا الدور يملك صلاحية "رؤية جميع الأقسام"، لذلك يمكن لهذا المستخدم رؤية كل أقسام المحطة تلقائياً.'}
                      </div>
                    ) : roleRestrictsOwnDeptOnly ? (
                      <div
                        className="text-[11px] px-2.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10"
                        style={{ color: textCol }}
                      >
                        {isEn
                          ? 'This role has "View Own Department Only" permission. This user can only see their selected primary department above.'
                          : 'هذا الدور مفعّل عليه صلاحية "رؤية القسم التابع له فقط"، لذلك لن يرى هذا العضو إلا القسم الأساسي المحدد له أعلاه.'}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                        {departments.map((d) => {
                          const checked = uAllowedDepts.includes(d.id);
                          const isPrimary = uDeptId === d.id;
                          return (
                            <label
                              key={d.id}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer transition text-[11px]"
                              style={{
                                backgroundColor: checked ? `${accentColor}18` : cardBg,
                                borderColor: checked ? accentColor : borderCol,
                                color: textCol,
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAllowedDept(d.id)}
                                className="accent-cyan-500 shrink-0"
                              />
                              <span className="truncate flex-1">{getDeptDisplayName(d, lang)}</span>
                              {isPrimary && (
                                <span
                                  className="text-[9px] px-1.5 py-0.5 rounded border shrink-0 font-bold"
                                  style={{ backgroundColor: `${accentColor}22`, borderColor: `${accentColor}55`, color: accentColor }}
                                >
                                  {isEn ? 'Main' : 'رئيسي'}
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {isEn ? 'Phone Number' : 'رقم الجوال'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={uPhone}
                    onChange={(e) => setUPhone(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  />
                </div>
                {editingUser && canUsersToggle && (
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                      {isEn ? 'Account Status' : 'حالة الحساب'}
                    </label>
                    <select
                      value={uStatus}
                      onChange={(e) => setUStatus(e.target.value as 'active' | 'disabled')}
                      className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                    >
                      <option value="active">{isEn ? 'Active' : 'نشط'}</option>
                      <option value="disabled">{isEn ? 'Disabled / Blocked' : 'معطّل / محظور'}</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: borderCol }}>
                <button
                  type="button"
                  onClick={() => setShowUserModal(false)}
                  className="px-4 py-2 text-xs rounded-xl border"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  data-keep-white="true"
                  className="btn-accent px-5 py-2 text-xs font-bold rounded-xl shadow flex items-center gap-1.5 disabled:opacity-60"
                  style={{ backgroundColor: accentColor, color: accentText }}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {savingUser
                      ? isEn ? 'Saving...' : 'جاري الحفظ...'
                      : editingUser
                      ? isEn ? 'Save Changes' : 'حفظ التعديلات'
                      : isEn ? 'Add User' : 'إضافة المستخدم'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetPwdUser && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="border rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: borderCol }}>
              <h3 className="text-base font-bold flex items-center gap-2" style={{ color: textCol }}>
                <KeyRound className="w-4 h-4 text-amber-500" />
                <span>{isEn ? 'Reset Password' : 'إعادة تعيين كلمة المرور'}</span>
              </h3>
              <button onClick={() => setResetPwdUser(null)} style={{ color: mutedCol }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: mutedCol }}>
              {isEn ? 'Account:' : 'للحساب:'}{' '}
              <strong style={{ color: textCol }}>{resetPwdUser.name}</strong>{' '}
              (<span className="font-mono">@{getDisplayUsername(resetPwdUser)}</span>)
            </p>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                {isEn ? 'New Password' : 'كلمة المرور الجديدة'}
              </label>
              <div className="relative">
                <input
                  type={showResetPwd ? 'text' : 'password'}
                  dir="ltr"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder={isEn ? 'Leave blank to reset to default (123456)' : 'اتركه فارغاً لإعادتها إلى الافتراضي (123456)'}
                  className="w-full rounded-xl pl-9 pr-3 py-2 text-xs border focus:outline-none font-mono"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPwd((p) => !p)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100"
                  style={{ color: mutedCol }}
                >
                  {showResetPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[10px] mt-1" style={{ color: mutedCol }}>
                {isEn
                  ? 'The new password takes effect immediately on the login page and clears any reset request.'
                  : 'يتم ربط كلمة المرور الجديدة فوراً بصفحة تسجيل الدخول وتصفية طلب الاستعادة.'}
              </p>
              {resetPwdError && (
                <div className="mt-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">
                  {resetPwdError}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: borderCol }}>
              <button
                type="button"
                disabled={savingPwd}
                onClick={() => {
                  setResetPwdUser(null);
                  setResetPwdError('');
                }}
                className="px-3.5 py-2 text-xs rounded-xl border disabled:opacity-50"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="button"
                disabled={savingPwd}
                onClick={async () => {
                  if (savingPwd) return;
                  setResetPwdError('');
                  setSavingPwd(true);
                  try {
                    const cleanPwd = normalizeDigits(newPasswordInput).trim();
                    const res = await onResetPassword(resetPwdUser.id, cleanPwd || '123456');
                    if (res && res.ok === false) {
                      setResetPwdError(
                        res.error || (isEn ? 'Failed to update password.' : 'فشل تحديث كلمة المرور.')
                      );
                      return;
                    }
                    const cloudNote =
                      res && res.syncedCloud === true
                        ? isEn ? ' (Synced to cloud)' : ' (وتمت المزامنة سحابياً)'
                        : res && res.syncedCloud === false
                        ? isEn ? ' (Saved on this device only)' : ' (حُفظت على هذا الجهاز فقط - اربط Google للمزامنة)'
                        : '';
                    flash(
                      'success',
                      (cleanPwd
                        ? isEn
                          ? `Password updated for "${resetPwdUser.name}".`
                          : `تم تحديث كلمة المرور لحساب "${resetPwdUser.name}" وربطها بصفحة الدخول.`
                        : isEn
                        ? `Password reset to default (123456) for "${resetPwdUser.name}".`
                        : `تمت إعادة كلمة مرور "${resetPwdUser.name}" إلى الافتراضي (123456).`) + cloudNote
                    );
                    setResetPwdUser(null);
                    setNewPasswordInput('');
                    setResetPwdError('');
                  } finally {
                    setSavingPwd(false);
                  }
                }}
                data-keep-white="true"
                className="btn-accent px-4 py-2 text-xs font-bold rounded-xl shadow disabled:opacity-60"
                style={{ backgroundColor: accentColor, color: accentText }}
              >
                {savingPwd
                  ? isEn ? 'Saving...' : 'جاري الحفظ...'
                  : isEn ? 'Save Password' : 'حفظ كلمة المرور'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT ROLE MODAL */}
      {showRoleModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="border rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: borderCol }}>
              <div>
                <h3 className="text-base sm:text-lg font-bold" style={{ color: textCol }}>
                  {editingRole
                    ? isEn
                      ? `Edit Role Permissions: ${roleLabel(editingRole).name}`
                      : `تعديل صلاحيات الدور: ${editingRole.name}`
                    : isEn
                    ? 'Create New Job Role'
                    : 'إنشاء دور وظيفي جديد'}
                </h3>
                <p className="text-[11px] mt-0.5" style={{ color: mutedCol }}>
                  {isEn
                    ? `${rPerms.length} of ${ALL_PERMISSIONS.length} permissions enabled`
                    : `تم تفعيل ${rPerms.length} من أصل ${ALL_PERMISSIONS.length} صلاحية`}
                </p>
              </div>
              <button onClick={() => setShowRoleModal(false)} style={{ color: mutedCol }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRoleForm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {isEn ? 'Role Name' : 'اسم الدور'}
                  </label>
                  <input
                    type="text"
                    required
                    value={rName}
                    onChange={(e) => setRName(e.target.value)}
                    placeholder={isEn ? 'e.g. Quality Inspector, Shift Engineer...' : 'مثال: مراقب جودة، مهندس وردية...'}
                    className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {isEn ? 'Badge Color' : 'لون الشارة'}
                  </label>
                  <input
                    type="color"
                    value={rColor}
                    onChange={(e) => setRColor(e.target.value)}
                    className="w-full h-9 rounded-xl border cursor-pointer p-1"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                  {isEn ? 'Description' : 'وصف الدور'}
                </label>
                <input
                  type="text"
                  value={rDesc}
                  onChange={(e) => setRDesc(e.target.value)}
                  placeholder={isEn ? 'Brief description of responsibilities...' : 'وصف مختصر لمسؤوليات هذا الدور...'}
                  className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                />
              </div>

              {/* 4 Permission Groups Matrix */}
              <div className="space-y-3">
                {PERMISSION_GROUPS.map((grp) => {
                  const grpKeys = grp.items.map((it) => it.key);
                  const mutableGrpKeys = isFounderActor ? grpKeys : grpKeys.filter((k) => k !== 'founder.view');
                  const allChecked = mutableGrpKeys.length > 0 && mutableGrpKeys.every((k) => rPerms.includes(k));
                  return (
                    <div
                      key={grp.id}
                      className="p-3.5 rounded-xl border space-y-2.5"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs" style={{ color: accentColor }}>
                          {getPermGroupTitle(grp.id, grp.title, lang)}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleGroupPerms(grpKeys)}
                          className="text-[10px] font-bold px-2.5 py-1 rounded-lg border transition"
                          style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                        >
                          {allChecked ? (isEn ? 'Clear All' : 'إلغاء الكل') : isEn ? 'Select All' : 'تحديد الكل'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {grp.items.map((item) => {
                          const checked = rPerms.includes(item.key);
                          const pInfo = getPermDisplayInfo(item.key, item.label, item.description, lang);
                          const isFounderOnlyPerm = item.key === 'founder.view';
                          const isLockedPerm = isFounderOnlyPerm && !isFounderActor;
                          return (
                            <label
                              key={item.key}
                              className={`flex items-start gap-2 p-2.5 rounded-lg border transition ${
                                isLockedPerm ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                              }`}
                              style={{
                                backgroundColor: checked ? `${accentColor}15` : cardBg,
                                borderColor: isFounderOnlyPerm ? '#f59e0b88' : checked ? accentColor : borderCol,
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isLockedPerm}
                                onChange={() => toggleRolePerm(item.key)}
                                className="mt-0.5 accent-cyan-500 disabled:opacity-50"
                              />
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold flex flex-wrap items-center gap-1.5" style={{ color: textCol }}>
                                  <span>{pInfo.label}</span>
                                  {isFounderOnlyPerm && (
                                    <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full border border-amber-500/50 bg-amber-500/15 text-amber-500 font-bold shrink-0">
                                      <Lock className="w-2.5 h-2.5" />
                                      <span>{isEn ? 'Founder only' : 'يمنحها المؤسس فقط'}</span>
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px]" style={{ color: mutedCol }}>
                                  {pInfo.description}
                                </div>
                                <div className="text-[9px] font-mono opacity-70 mt-0.5" style={{ color: accentColor }}>
                                  {item.key}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: borderCol }}>
                <button
                  type="button"
                  onClick={() => setShowRoleModal(false)}
                  className="px-4 py-2 text-xs rounded-xl border"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  data-keep-white="true"
                  className="btn-accent px-5 py-2 text-xs font-bold rounded-xl shadow flex items-center gap-1.5"
                  style={{ backgroundColor: accentColor, color: accentText }}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {editingRole
                      ? isEn ? 'Save Permissions' : 'حفظ صلاحيات الدور'
                      : isEn ? 'Create Role' : 'إنشاء الدور'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
