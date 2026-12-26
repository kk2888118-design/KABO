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
      {
        key: 'departments.view_own_only',
        label: 'رؤية القسم التابع له فقط',
        description: 'تقييد العضو برؤية قسمه الأساسي فقط ومنعه من رؤية أي قسم آخر (تُتجاوز تلقائياً عند وجود صلاحية رؤية جميع الأقسام).',
      },
      {
        key: 'departments.manage',
        label: 'إدارة الأقسام (دمج الأقسام وتعديل الاسم)',
        description: 'تعديل أسماء وأكواد ووصف الأقسام ودمج قسمين أو أكثر مع نقل جميع القراءات والجداول والأعضاء تلقائياً.',
      },
      {
        key: 'departments.image',
        label: 'إضافة وتغيير صور الوحدات والأقسام',
        description: 'رفع أو تغيير أو حذف صورة مخصصة بجانب اسم الوحدة أو القسم (صلاحية المؤسس افتراضياً).',
      },
      {
        key: 'founder.view',
        label: 'رؤية حساب المؤسس ومعلوماته (يمنحها المؤسس فقط)',
        description: 'لا يستطيع أي مستخدم رؤية حساب المؤسس أو بياناته أو نشاطاته ما لم يمنحه المؤسس هذه الصلاحية بنفسه.',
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
        key: 'settings.view',
        label: 'عرض صفحة الإعدادات',
        description: 'السماح بظهور صفحة الإعدادات والدخول إليها للاطلاع على المظهر واللانشر.',
      },
      {
        key: 'settings.manage',
        label: 'تعديل إعدادات النظام واللانشر',
        description: 'اختيار وتعديل اللانشر (50 نمط) والثيمات وألوان الواجهة والتنبيهات.',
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
      {
        key: 'ai.training',
        label: 'تدريب المساعد الذكي وتقرير المحطة',
        description: 'الدخول إلى مركز تدريب المساعد الصناعي، إضافة الدروس وربط الأقسام وشاشات التحكم، وإرسال تقارير حالة المحطة (صلاحية المؤسس افتراضياً).',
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
      'settings.view',
      'settings.manage',
      'logs.view',
      'departments.view_all',
      'departments.manage',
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
    description: 'عرض وإضافة القراءات اليومية للوردية داخل قسمه الأساسي فقط.',
    permissions: ['roles.view', 'data.view', 'data.create', 'departments.view_own_only'],
    isSystem: true,
    color: '#10b981',
  },
  {
    id: 'technician',
    name: 'فني',
    description: 'تسجيل وتعديل قراءات التشغيل والصيانة داخل قسمه الأساسي فقط.',
    permissions: ['roles.view', 'data.view', 'data.create', 'data.edit', 'departments.view_own_only'],
    isSystem: true,
    color: '#f97316',
  },
  {
    id: 'member',
    name: 'عضو فريق',
    description: 'عرض القراءات اليومية وإضافة قراءات الوردية داخل قسمه فقط.',
    permissions: ['roles.view', 'data.view', 'data.create', 'departments.view_own_only'],
    isSystem: true,
    color: '#64748b',
  },
  {
    id: 'guest',
    name: 'ضيف',
    description: 'صلاحية قراءة فقط للاطلاع على البيانات والتقارير والأقسام المخصصة له دون أي إضافة أو تعديل أو حذف.',
    permissions: ['data.view'],
    isSystem: true,
    color: '#94a3b8',
  },
];

export function getRoleDefinition(roleId: string, roles: RoleDefinition[]): RoleDefinition | undefined {
  return roles.find((r) => r.id === roleId);
}

export function getUserPermissions(user: User, roles: RoleDefinition[]): Set<PermissionKey> {
  if (user.status === 'disabled') {
    return new Set<PermissionKey>();
  }
  if (user.role === 'founder') {
    return new Set<PermissionKey>(ALL_PERMISSIONS);
  }
  const roleDef =
    getRoleDefinition(user.role, roles) || getRoleDefinition(user.role, DEFAULT_ROLES);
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

export function isOwnDepartmentOnly(user: User, roles: RoleDefinition[]): boolean {
  if (user.status === 'disabled') return false;
  if (canAccessAllDepartments(user, roles)) return false;
  return hasPermission(user, roles, 'departments.view_own_only');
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
  if (isOwnDepartmentOnly(user, roles)) {
    if (user.departmentId) {
      return new Set<string>([user.departmentId]);
    }
    if (Array.isArray(user.allowedDepartmentIds) && user.allowedDepartmentIds.length > 0) {
      return new Set<string>([user.allowedDepartmentIds[0]]);
    }
    return new Set<string>();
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
  if (isOwnDepartmentOnly(user, roles)) {
    if (user.departmentId) return user.departmentId === deptId;
    if (Array.isArray(user.allowedDepartmentIds) && user.allowedDepartmentIds.length > 0) {
      return user.allowedDepartmentIds[0] === deptId;
    }
    return false;
  }
  if (Array.isArray(user.allowedDepartmentIds) && user.allowedDepartmentIds.length > 0) {
    return user.allowedDepartmentIds.includes(deptId);
  }
  return user.departmentId === deptId;
}

