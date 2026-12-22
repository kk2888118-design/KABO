import { PermissionKey, RoleDefinition, User } from '../types';

export interface PermissionItem {
  key: PermissionKey;
  label: string;
  description: string;
}

export interface PermissionGroup {
  id: string;
  title: string;
  items: PermissionItem[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'users',
    title: '1. إدارة المستخدمين',
    items: [
      {
        key: 'users.view',
        label: 'عرض قائمة المستخدمين',
        description: 'رؤية الأسماء والأدوار والصلاحيات.',
      },
      {
        key: 'users.create',
        label: 'إضافة مستخدم جديد',
        description: 'تسجيل حساب جديد لطاقم المحطة.',
      },
      {
        key: 'users.edit',
        label: 'تعديل بيانات مستخدم',
        description: 'تغيير الاسم، البريد، القسم، أو الحالة.',
      },
      {
        key: 'users.toggle_status',
        label: 'تعطيل / حظر حساب',
        description: 'إيقاف الدخول مؤقتاً دون حذف الحساب.',
      },
      {
        key: 'users.delete',
        label: 'حذف مستخدم نهائياً',
        description: 'إزالة الحساب تماماً من النظام.',
      },
      {
        key: 'users.reset_password',
        label: 'إعادة تعيين كلمة المرور',
        description: 'تغيير كلمة المرور أو إرسال رابط جديد.',
      },
    ],
  },
  {
    id: 'roles',
    title: '2. إدارة الأدوار والصلاحيات',
    items: [
      {
        key: 'roles.view',
        label: 'عرض الأدوار',
        description: 'الاطلاع على المسميات الوظيفية والأدوار.',
      },
      {
        key: 'roles.manage',
        label: 'إنشاء / تعديل الأدوار',
        description: 'إضافة دور جديد وتحديد صلاحياته.',
      },
      {
        key: 'users.assign_role',
        label: 'تعيين دور لمستخدم',
        description: 'ترقية أو تغيير صلاحية شخص.',
      },
      {
        key: 'departments.view_all',
        label: 'رؤية جميع الأقسام',
        description: 'الوصول لجميع أقسام المحطة بدلاً من الأقسام المحددة فقط.',
      },
    ],
  },
  {
    id: 'data',
    title: '3. إدخال البيانات والتشغيل',
    items: [
      {
        key: 'data.view',
        label: 'عرض البيانات والتقارير',
        description: 'قراءة القراءات اليومية والقديمة فقط.',
      },
      {
        key: 'data.create',
        label: 'إضافة قراءات / إدخال بيانات',
        description: 'تسجيل بيانات الوردية أو الفحص.',
      },
      {
        key: 'data.edit',
        label: 'تعديل القراءات',
        description: 'تصحيح خطأ في إدخال سابق.',
      },
      {
        key: 'data.delete',
        label: 'حذف سجل قراءات',
        description: 'مسح إدخال خاطئ أو سجل مؤرشف.',
      },
      {
        key: 'data.approve',
        label: 'اعتماد التقارير / الوردية',
        description: 'توقيع أو إغلاق التقرير نهائياً.',
      },
    ],
  },
  {
    id: 'system',
    title: '4. التقارير، المخزن والنظام',
    items: [
      {
        key: 'reports.export',
        label: 'تصدير البيانات (Excel / PDF)',
        description: 'تحميل الجداول والتقارير بصيغة Excel أو PDF.',
      },
      {
        key: 'inventory.manage',
        label: 'إدارة المخزن / قطع الغيار',
        description: 'إضافة أو سحب أصناف وجداول من المخزن.',
      },
      {
        key: 'settings.manage',
        label: 'تعديل إعدادات النظام والتنبيهات',
        description: 'تغيير حدود الإنذار أو شكل وألوان الواجهة.',
      },
      {
        key: 'system.backup',
        label: 'النسخ الاحتياطي والاستعادة (Backup)',
        description: 'حفظ أو استرجاع قاعدة البيانات.',
      },
      {
        key: 'logs.view',
        label: 'عرض سجل النشاطات (Audit Log)',
        description: 'معرفة من عدّل أو حذّف ومتى.',
      },
    ],
  },
];

export const ALL_PERMISSIONS: PermissionKey[] = PERMISSION_GROUPS.flatMap((g) =>
  g.items.map((item) => item.key)
);

export const DEFAULT_ROLES: RoleDefinition[] = [
  {
    id: 'founder',
    name: 'مؤسس المحطة',
    description: 'صلاحيات كاملة لإدارة المستخدمين والأدوار والبيانات والإعدادات والنسخ الاحتياطي.',
    permissions: [...ALL_PERMISSIONS],
    isSystem: true,
    color: '#f59e0b',
  },
  {
    id: 'manager',
    name: 'مدير تنفيذي',
    description: 'إدارة العمليات اليومية والمستخدمين والتقارير والمخزن وسجل النشاطات.',
    permissions: [
      'users.view',
      'users.create',
      'users.edit',
      'users.toggle_status',
      'users.reset_password',
      'roles.view',
      'users.assign_role',
      'data.view',
      'data.create',
      'data.edit',
      'data.delete',
      'data.approve',
      'reports.export',
      'inventory.manage',
      'settings.manage',
      'logs.view',
      'departments.view_all',
    ],
    isSystem: true,
    color: '#06b6d4',
  },
  {
    id: 'dept_head',
    name: 'رئيس قسم',
    description: 'إدارة كاملة داخل الأقسام المسموحة له واعتماد القراءات والتقارير وتصديرها.',
    permissions: [
      'users.view',
      'roles.view',
      'data.view',
      'data.create',
      'data.edit',
      'data.delete',
      'data.approve',
      'reports.export',
      'inventory.manage',
      'logs.view',
    ],
    isSystem: true,
    color: '#8b5cf6',
  },
  {
    id: 'shift_supervisor',
    name: 'سوبر فايزر',
    description: 'متابعة الوردية وإدخال وتعديل واعتماد القراءات في الأقسام المحددة له.',
    permissions: [
      'users.view',
      'roles.view',
      'data.view',
      'data.create',
      'data.edit',
      'data.approve',
      'reports.export',
      'logs.view',
    ],
    isSystem: true,
    color: '#0ea5e9',
  },
  {
    id: 'supervisor',
    name: 'مشرف قسم',
    description: 'إدخال وتعديل واعتماد قراءات القسم وتصدير التقارير ومتابعة السجلات.',
    permissions: [
      'users.view',
      'roles.view',
      'data.view',
      'data.create',
      'data.edit',
      'data.approve',
      'reports.export',
      'inventory.manage',
      'logs.view',
    ],
    isSystem: true,
    color: '#6366f1',
  },
  {
    id: 'electrical_engineer',
    name: 'مهندس كهرباء',
    description: 'متابعة وتسجيل وتعديل قراءات الكهرباء والأقسام المخصصة وتصدير التقارير.',
    permissions: [
      'roles.view',
      'data.view',
      'data.create',
      'data.edit',
      'reports.export',
      'logs.view',
    ],
    isSystem: true,
    color: '#eab308',
  },
  {
    id: 'operator',
    name: 'مشغل',
    description: 'عرض وإضافة القراءات اليومية للوردية داخل الأقسام المسموحة له.',
    permissions: ['roles.view', 'data.view', 'data.create'],
    isSystem: true,
    color: '#10b981',
  },
  {
    id: 'technician',
    name: 'فني',
    description: 'تسجيل وتعديل قراءات التشغيل والصيانة داخل الأقسام المسموحة له.',
    permissions: ['roles.view', 'data.view', 'data.create', 'data.edit'],
    isSystem: true,
    color: '#f97316',
  },
  {
    id: 'member',
    name: 'عضو فريق',
    description: 'عرض القراءات اليومية وإضافة قراءات الوردية فقط.',
    permissions: ['roles.view', 'data.view', 'data.create'],
    isSystem: true,
    color: '#64748b',
  },
];

export function getRoleDefinition(roleId: string, roles: RoleDefinition[]): RoleDefinition | undefined {
  return roles.find((r) => r.id === roleId);
}

export function getUserPermissions(user: User, roles: RoleDefinition[]): Set<PermissionKey> {
  if (user.status === 'disabled') {
    return new Set<PermissionKey>();
  }
  const roleDef = getRoleDefinition(user.role, roles);
  if (!roleDef) {
    return new Set<PermissionKey>();
  }
  return new Set<PermissionKey>(roleDef.permissions);
}

export function hasPermission(
  user: User,
  roles: RoleDefinition[],
  permission: PermissionKey
): boolean {
  return getUserPermissions(user, roles).has(permission);
}

export function canAccessAllDepartments(user: User, roles: RoleDefinition[]): boolean {
  if (user.status === 'disabled') return false;
  if (user.role === 'founder') return true;
  return hasPermission(user, roles, 'departments.view_all');
}

export function getAllowedDepartmentIds(
  user: User,
  roles: RoleDefinition[],
  allDepartments: { id: string }[]
): Set<string> {
  if (user.status === 'disabled') {
    return new Set<string>();
  }
  if (canAccessAllDepartments(user, roles)) {
    return new Set<string>(allDepartments.map((d) => d.id));
  }
  if (Array.isArray(user.allowedDepartmentIds) && user.allowedDepartmentIds.length > 0) {
    return new Set<string>(user.allowedDepartmentIds);
  }
  if (user.departmentId) {
    return new Set<string>([user.departmentId]);
  }
  return new Set<string>();
}

export function canAccessDepartment(
  user: User,
  roles: RoleDefinition[],
  deptId: string
): boolean {
  if (user.status === 'disabled') return false;
  if (canAccessAllDepartments(user, roles)) return true;
  if (Array.isArray(user.allowedDepartmentIds) && user.allowedDepartmentIds.length > 0) {
    return user.allowedDepartmentIds.includes(deptId);
  }
  return user.departmentId === deptId;
}

