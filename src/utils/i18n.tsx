import React from 'react';
import { Globe } from 'lucide-react';
import { BrandingConfig, Department } from '../types';

export type Lang = 'ar' | 'en';

export const DEFAULT_BRANDING: BrandingConfig = {
  welcomeTitleAr: 'مرحباً بك في محطة RO. KABO',
  welcomeTitleEn: 'Welcome to RO. KABO Plant',
  welcomeMessageAr: 'نتمنى لك وردية عمل آمنة ومثمرة. جميع مؤشرات التشغيل والجداول جاهزة الآن للمتابعة.',
  welcomeMessageEn: 'Wishing you a safe and productive shift. All operational metrics and logs are ready to monitor.',
  welcomeEnabled: true,
};

const DEPT_EN: Record<string, { name: string; description: string }> = {
  mmf: {
    name: 'MMF Sand Filters',
    description: 'Primary water filtration & suspended solids removal across 5 multimedia units',
  },
  swro: {
    name: 'SWRO Desalination',
    description: 'Seawater reverse osmosis across 7 high-pressure trains with ERD recovery',
  },
  bwro: {
    name: 'BWRO Brackish Water',
    description: 'Well water and brackish water treatment & desalination unit',
  },
  edi: {
    name: 'EDI & Mixed Bed',
    description: 'Ultrapure water production via electrodeionization & mixed bed polishing',
  },
  chem: {
    name: 'Chemicals & Summary',
    description: 'Chemical dosing, antiscalants, disinfection, and daily plant summary logs',
  },
  hr: {
    name: 'Human Resources (HR)',
    description: 'Staff affairs, attendance, payroll, and shift schedules',
  },
  design: {
    name: 'Design & Engineering',
    description: 'P&ID engineering drawings, hydraulic simulation, and table warehouse',
  },
  finance: {
    name: 'Finance & Accounting',
    description: 'Operational costs, revenues, budgets, and procurement records',
  },
  warehouse: {
    name: 'Warehouse & Spare Parts',
    description: 'Strategic inventory, chemicals stock, and mechanical spare parts',
  },
  maintenance: {
    name: 'Mechanical Maintenance',
    description: 'Preventive & corrective maintenance for pumps, valves, and piping',
  },
  electrical: {
    name: 'Electrical & Control',
    description: 'Transformers, VFD panels, HV motors, PLC & SCADA systems',
  },
};

export function getDeptDisplayName(dept: Department, lang: Lang): string {
  if (lang === 'en') {
    return DEPT_EN[dept.id]?.name || dept.name;
  }
  return dept.name;
}

export function getDeptDisplayDesc(dept: Department, lang: Lang): string {
  if (lang === 'en') {
    return DEPT_EN[dept.id]?.description || dept.description;
  }
  return dept.description;
}

export function getRoleDisplayName(role: string, lang: Lang): string {
  if (lang === 'en') {
    switch (role) {
      case 'founder': return 'Plant Founder';
      case 'manager': return 'Executive Manager';
      case 'dept_head': return 'Department Head';
      case 'shift_supervisor': return 'Shift Supervisor';
      case 'supervisor': return 'Dept. Supervisor';
      case 'electrical_engineer': return 'Electrical Engineer';
      case 'operator': return 'Operator';
      case 'technician': return 'Technician';
      default: return 'Team Member';
    }
  }
  switch (role) {
    case 'founder': return 'مؤسس المحطة';
    case 'manager': return 'مدير تنفيذي';
    case 'dept_head': return 'رئيس قسم';
    case 'shift_supervisor': return 'سوبر فايزر';
    case 'supervisor': return 'مشرف قسم';
    case 'electrical_engineer': return 'مهندس كهرباء';
    case 'operator': return 'مشغل';
    case 'technician': return 'فني';
    default: return 'عضو فريق';
  }
}

export function getLocale(lang: Lang): string {
  return lang === 'en' ? 'en-US' : 'ar-SA';
}

export function getDeptNameById(deptId: string, fallback: string, lang: Lang): string {
  if (lang === 'en') {
    if (deptId === 'all') return 'All Departments';
    if (deptId === 'warehouse') return 'Table Warehouse';
    return DEPT_EN[deptId]?.name || fallback;
  }
  return fallback;
}

const THEME_NAMES_EN: Record<string, string> = {
  // 20 Dark
  sea: 'Calm Ocean Blue',
  rose: 'Warm Night Rose',
  emerald: 'Deep Emerald Night',
  gold: 'Royal Dark Gold',
  navy: 'Industrial Navy',
  purple: 'Royal Night Purple',
  sunset: 'Warm Sunset Orange',
  silver: 'Sleek Metallic Slate',
  coffee: 'Dark Espresso',
  'teal-deep': 'Abyss Teal',
  'midnight-indigo': 'Midnight Indigo',
  'arctic-ice': 'Arctic Dark Ice',
  'crimson-noir': 'Crimson Noir',
  'forest-moss': 'Deep Forest Moss',
  'copper-forge': 'Copper Forge',
  'obsidian-lime': 'Obsidian Lime',
  'orchid-night': 'Orchid Night',
  'petrol-blue': 'Deep Petrol Blue',
  'volcano-ash': 'Volcanic Ash',
  'sapphire-steel': 'Sapphire Steel',
  // 20 Light
  'light-sea': 'Daylight Sea Breeze',
  'light-mint': 'Fresh Mint Green',
  'light-sky': 'Clear Sky Blue',
  'light-sand': 'Warm Desert Sand',
  'light-rose': 'Soft Pastel Rose',
  'light-lavender': 'Elegant Lavender',
  'light-peach': 'Bright Calm Peach',
  'light-slate': 'Clean Classic Slate',
  'light-teal': 'Pure Aqua Teal',
  'light-ivory': 'Luxury Ivory Gold',
  'light-indigo': 'Daylight Indigo',
  'light-emerald': 'Crisp Emerald',
  'light-coral': 'Soft Coral',
  'light-arctic': 'Pure Arctic White',
  'light-olive': 'Natural Olive',
  'light-plum': 'Soft Daylight Plum',
  'light-graphite': 'Pro Office Graphite',
  'light-amber': 'Bright Warm Amber',
  'light-cyan': 'Crystal Pure Cyan',
  'light-cream': 'Classic Honey Cream',
};

export function getThemeDisplayName(id: string, arName: string, lang: Lang): string {
  return lang === 'en' ? THEME_NAMES_EN[id] || arName : arName;
}

const STYLE_INFO_EN: Record<string, { name: string; desc: string }> = {
  compact: { name: 'Classic Compact', desc: 'Balanced spacing, soft edges, comfortable density' },
  modern: { name: 'Modern Sleek', desc: 'Wide rounded corners with smooth layered shadows' },
  industrial: { name: 'Industrial Grid', desc: 'Sharp edges, bold borders, top engineering rail' },
  cards: { name: '3D Raised Cards', desc: 'Elevated cards with thick tactile bottom depth' },
  minimal: { name: 'Minimal Flat', desc: 'Shadow-free clean hairlines and calm surfaces' },
  glass: { name: 'Frosted Glass', desc: 'Translucent blur with subtle glossy edge highlights' },
  grid: { name: 'High-Density Grid', desc: 'Compact telemetry density over a crisp dot matrix' },
  soft: { name: 'Soft Rounded', desc: 'Extra-rounded cards with friendly pill controls' },
  neon: { name: 'Operational Neon', desc: 'Crisp accent glow framing cards and actions' },
  executive: { name: 'Executive Luxury', desc: 'Refined accent top bar with deep executive shadow' },
  brutalist: { name: 'Neo-Brutalist', desc: 'Heavy solid outlines with bold offset shadows' },
  neumorphic: { name: 'Sculpted Neumorphic', desc: 'Soft inner and outer shadows like carved clay' },
  blueprint: { name: 'CAD Blueprint', desc: 'Engineering grid backdrop with dashed outlines' },
  cyber: { name: 'Cyber HUD', desc: 'Glowing side accent rail and angular tech corners' },
  terminal: { name: 'Command Terminal', desc: 'Sharp console aesthetic with crisp scanlines' },
  aurora: { name: 'Aurora Glow', desc: 'Ambient tinted gradients behind translucent cards' },
  magazine: { name: 'Editorial Wide', desc: 'Clean underlines and spacious reading rhythm' },
  carbon: { name: 'Carbon Fiber', desc: 'Diagonal industrial weave with metallic edges' },
  clay: { name: 'Soft Clay', desc: 'Plush puffy surfaces with glossy top highlight' },
  contrast: { name: 'High Contrast Pro', desc: 'Maximum clarity with bold high-contrast frames' },
  ribbon: { name: 'Side Ribbon Rail', desc: 'Bold accent bar along each card for fast scanning' },
  island: { name: 'Floating Islands', desc: 'Elevated airy cards with gentle hover lift' },
  chamfer: { name: 'Chamfer Tech', desc: 'Diagonal alternating sharp and rounded corners' },
  paper: { name: 'Warm Paper Sheet', desc: 'Layered paper shadow with calm lined canvas' },
  dotmatrix: { name: 'Dot Matrix Panel', desc: 'Digital dot grid with sharp technical framing' },
  frame: { name: 'Double Frame', desc: 'Classic twin-line gallery border on every panel' },
  capsule: { name: 'Capsule Flow', desc: 'Ultra-pill buttons, inputs, and curved cards' },
  wireframe: { name: 'Clean Wireframe', desc: 'Lightweight translucent outlined architecture' },
  split: { name: 'Asymmetric Split', desc: 'Opposite corner radii with strong bottom bar' },
  horizon: { name: 'Horizon Gradient', desc: 'Luminous top horizon glow across the canvas' },
  obsidian: { name: 'Sleek Monolith', desc: 'Polished panels with crisp specular edge light' },
  mosaic: { name: 'Geometric Mosaic', desc: 'Subtle diagonal pattern with crisp stepped shadow' },
};

export function getStyleDisplayInfo(
  id: string,
  arName: string,
  arDesc: string,
  lang: Lang
): { name: string; desc: string } {
  if (lang === 'en' && STYLE_INFO_EN[id]) {
    return STYLE_INFO_EN[id];
  }
  return { name: arName, desc: arDesc };
}

const PRESET_INFO_EN: Record<string, { name: string; subtitle: string }> = {
  'ts-marine-command': { name: 'Marine Control Room', subtitle: 'Ocean Blue × Operational Neon' },
  'ts-emerald-glass': { name: 'Emerald Glass', subtitle: 'Emerald Night × Frosted Glass' },
  'ts-royal-gold': { name: 'Royal Gold Luxury', subtitle: 'Royal Gold × Executive Luxury' },
  'ts-cyber-navy': { name: 'Plant Cyber Deck', subtitle: 'Industrial Navy × Cyber HUD' },
  'ts-aurora-violet': { name: 'Violet Aurora', subtitle: 'Royal Purple × Aurora Glow' },
  'ts-steel-carbon': { name: 'Industrial Carbon', subtitle: 'Metallic Slate × Carbon Fiber' },
  'ts-sunset-3d': { name: 'Sunset 3D Depth', subtitle: 'Sunset Orange × 3D Raised' },
  'ts-deep-terminal': { name: 'Deep Sea Console', subtitle: 'Abyss Teal × Terminal' },
  'ts-espresso-clay': { name: 'Warm Espresso', subtitle: 'Dark Espresso × Soft Clay' },
  'ts-rose-brutal': { name: 'Rose Brutalist', subtitle: 'Night Rose × Neo-Brutalist' },
  'ts-day-blueprint': { name: 'Daylight Blueprint', subtitle: 'Sea Breeze × CAD Blueprint' },
  'ts-mint-modern': { name: 'Fresh Modern Mint', subtitle: 'Mint Green × Modern Sleek' },
  'ts-sky-glass': { name: 'Clear Sky Glass', subtitle: 'Sky Blue × Frosted Glass' },
  'ts-sand-editorial': { name: 'Sand Editorial', subtitle: 'Desert Sand × Editorial Wide' },
  'ts-rose-soft': { name: 'Soft Pastel Rose', subtitle: 'Pastel Rose × Soft Rounded' },
  'ts-lavender-neu': { name: 'Sculpted Lavender', subtitle: 'Lavender × Neumorphic' },
  'ts-peach-clay': { name: 'Warm Peach Clay', subtitle: 'Bright Peach × Soft Clay' },
  'ts-slate-contrast': { name: 'High Contrast Slate', subtitle: 'Classic Slate × High Contrast' },
  'ts-aqua-grid': { name: 'Aqua Precision Grid', subtitle: 'Aqua Teal × High Density' },
  'ts-ivory-exec': { name: 'Executive Ivory', subtitle: 'Ivory Gold × Executive Luxury' },
  'ts-indigo-island': { name: 'Midnight Islands', subtitle: 'Midnight Indigo × Floating Islands' },
  'ts-arctic-horizon': { name: 'Arctic Horizon', subtitle: 'Arctic Ice × Horizon Gradient' },
  'ts-crimson-ribbon': { name: 'Crimson Ribbon', subtitle: 'Crimson Noir × Side Ribbon' },
  'ts-forest-frame': { name: 'Framed Forest', subtitle: 'Forest Moss × Double Frame' },
  'ts-copper-mosaic': { name: 'Copper Mosaic', subtitle: 'Copper Forge × Geometric Mosaic' },
  'ts-lime-dotmatrix': { name: 'Lime Dot Matrix', subtitle: 'Obsidian Lime × Dot Matrix' },
  'ts-orchid-chamfer': { name: 'Orchid Chamfer', subtitle: 'Orchid Night × Chamfer Tech' },
  'ts-petrol-obsidian': { name: 'Petrol Monolith', subtitle: 'Petrol Blue × Sleek Monolith' },
  'ts-volcano-split': { name: 'Volcano Split', subtitle: 'Volcanic Ash × Asymmetric Split' },
  'ts-sapphire-wire': { name: 'Sapphire Wireframe', subtitle: 'Sapphire Steel × Wireframe' },
  'ts-lindigo-capsule': { name: 'Indigo Capsule', subtitle: 'Daylight Indigo × Capsule Flow' },
  'ts-lemerald-ribbon': { name: 'Emerald Ribbon', subtitle: 'Crisp Emerald × Side Ribbon' },
  'ts-lcoral-island': { name: 'Coral Islands', subtitle: 'Soft Coral × Floating Islands' },
  'ts-larctic-horizon': { name: 'Arctic Clear Horizon', subtitle: 'Pure Arctic × Horizon Gradient' },
  'ts-lolive-paper': { name: 'Olive Paper Sheet', subtitle: 'Natural Olive × Warm Paper' },
  'ts-lplum-chamfer': { name: 'Plum Chamfer', subtitle: 'Soft Plum × Chamfer Tech' },
  'ts-lgraphite-frame': { name: 'Graphite Gallery', subtitle: 'Office Graphite × Double Frame' },
  'ts-lamber-split': { name: 'Amber Split Edge', subtitle: 'Warm Amber × Asymmetric Split' },
  'ts-lcyan-dotmatrix': { name: 'Cyan Dot Matrix', subtitle: 'Crystal Cyan × Dot Matrix' },
  'ts-lcream-mosaic': { name: 'Cream Mosaic', subtitle: 'Honey Cream × Geometric Mosaic' },
};

export function getPresetDisplayInfo(
  id: string,
  arName: string,
  arSubtitle: string,
  lang: Lang
): { name: string; subtitle: string } {
  if (lang === 'en' && PRESET_INFO_EN[id]) {
    return PRESET_INFO_EN[id];
  }
  return { name: arName, subtitle: arSubtitle };
}

const PERM_GROUPS_EN: Record<string, string> = {
  users: '1. User Management',
  roles: '2. Roles & Permissions',
  data: '3. Data Entry & Operations',
  system: '4. Reports, Warehouse & System',
};

export function getPermGroupTitle(id: string, arTitle: string, lang: Lang): string {
  return lang === 'en' ? PERM_GROUPS_EN[id] || arTitle : arTitle;
}

const PERM_INFO_EN: Record<string, { label: string; description: string }> = {
  'users.view': { label: 'View Users List', description: 'View names, roles, and assigned permissions.' },
  'users.create': { label: 'Create New User', description: 'Register a new plant staff account.' },
  'users.edit': { label: 'Edit User Details', description: 'Modify name, email, department, or status.' },
  'users.toggle_status': { label: 'Disable / Block Account', description: 'Temporarily suspend sign-in without deleting.' },
  'users.delete': { label: 'Delete User Permanently', description: 'Completely remove the account from the system.' },
  'users.reset_password': { label: 'Reset Password', description: 'Update password or fulfill a reset request.' },
  'roles.view': { label: 'View Roles', description: 'Browse job roles and permission matrices.' },
  'roles.manage': { label: 'Create / Edit Roles', description: 'Add custom roles and configure permissions.' },
  'users.assign_role': { label: 'Assign User Role', description: 'Promote or change a user’s role.' },
  'data.view': { label: 'View Data & Reports', description: 'Read daily and archived operational logs.' },
  'data.create': { label: 'Add Readings / Data Entry', description: 'Log shift readings and inspection records.' },
  'data.edit': { label: 'Edit Readings', description: 'Correct mistakes in previously entered logs.' },
  'data.delete': { label: 'Delete Reading Record', description: 'Remove an erroneous or archived log entry.' },
  'data.approve': { label: 'Approve Reports / Shift', description: 'Sign off and finalize operational reports.' },
  'reports.export': { label: 'Export Data (Excel / PDF)', description: 'Download tables and reports as Excel or PDF.' },
  'inventory.manage': { label: 'Manage Warehouse & Tables', description: 'Design, deploy, or recall tables and stock.' },
  'settings.view': { label: 'View Settings Page', description: 'Show the Settings page and allow viewing appearance and launcher options.' },
  'settings.manage': { label: 'Manage System Settings & Launcher', description: 'Change the 50-launcher preset, themes, styles, and options.' },
  'system.backup': { label: 'Backup & Restore', description: 'Create and download system database backups.' },
  'logs.view': { label: 'View Audit Log', description: 'Track who changed or deleted records and when.' },
  'departments.view_all': { label: 'View All Departments', description: 'Access all plant departments instead of assigned ones only.' },
  'departments.view_own_only': { label: 'View Own Department Only', description: 'Restrict member to their assigned primary department only (overridden by View All Departments).' },
  'departments.manage': { label: 'Manage Departments (Merge & Rename)', description: 'Rename departments and merge multiple departments while moving readings, tables, alerts, and staff.' },
  'departments.image': { label: 'Upload & Change Unit Images', description: 'Add, replace, or remove a custom image next to each unit or department name (Founder by default).' },
};

export function getPermDisplayInfo(
  key: string,
  arLabel: string,
  arDesc: string,
  lang: Lang
): { label: string; description: string } {
  if (lang === 'en' && PERM_INFO_EN[key]) {
    return PERM_INFO_EN[key];
  }
  return { label: arLabel, description: arDesc };
}

const ROLE_DESC_EN: Record<string, string> = {
  founder: 'Full access to users, roles, data, settings, branding, and backups.',
  manager: 'Manage daily operations, staff, reports, warehouse, and audit logs.',
  dept_head: 'Full control within assigned departments, approving readings and exporting reports.',
  shift_supervisor: 'Oversee shift operations, enter, edit, and approve readings in assigned departments.',
  supervisor: 'Enter, edit, and approve department readings, export reports, and view logs.',
  electrical_engineer: 'Monitor, record, and edit electrical & assigned department readings and export reports.',
  operator: 'View and submit daily shift readings within assigned departments.',
  technician: 'Record and edit operational & maintenance readings within assigned departments.',
  member: 'View daily readings and submit shift entries only.',
};

const SYSTEM_ROLE_IDS = [
  'founder',
  'manager',
  'dept_head',
  'shift_supervisor',
  'supervisor',
  'electrical_engineer',
  'operator',
  'technician',
  'member',
];

export function getRoleDisplayInfo(
  roleId: string,
  arName: string,
  arDesc: string,
  lang: Lang
): { name: string; description: string } {
  if (lang === 'en') {
    const isSystem = SYSTEM_ROLE_IDS.includes(roleId);
    return {
      name: isSystem ? getRoleDisplayName(roleId, 'en') : arName,
      description: ROLE_DESC_EN[roleId] || arDesc,
    };
  }
  return { name: arName, description: arDesc };
}

export const TEXTS = {
  ar: {
    plantBadge: 'محطة المياه',
    appSubtitle: 'نظام إدارة وتحليل العدادات',
    backupActive: 'نسخ احتياطي نشط',
    backupTitle: 'نسخ احتياطي تلقائي كل ساعة',
    soundMute: 'كتم إشعارات الصوت',
    soundEnable: 'تفعيل إشعارات الصوت',
    switchUser: 'تبديل',
    logout: 'خروج',
    logoutTitle: 'تسجيل الخروج',
    mainMenu: 'القائمة الرئيسية',
    dashboard: 'الشاشة الرئيسية',
    homePage: 'الصفحة الرئيسية',
    aiAssistant: 'المساعد الذكي',
    reports: 'التقارير والجداول',
    designWarehouse: 'التصميم والهندسة (المخزن)',
    usersPermissions: 'المستخدمون والصلاحيات',
    backupHourly: 'النسخ الاحتياطي (ساعي)',
    settings: 'الإعدادات',
    otherDepts: 'باقي الأقسام التشغيلية',
    unitWord: 'قسم',
    unitsWord: 'وحدات',
    dashSubtitle: 'محطة RO. KABO للتحلية • مؤشرات حقيقية محسوبة من الجداول',
    reportsArchive: 'التقارير والأرشيف',
    kpiProduction: 'إجمالي الإنتاج',
    kpiSalinity: 'الملوحة / التوصيلية',
    kpiEnergy: 'الطاقة / الأمبير',
    kpiAlerts: 'التنبيهات',
    alertWord: 'تنبيه',
    noProdReading: 'لا توجد قراءة إنتاج مسجلة',
    noSalinityReading: 'لا توجد قراءة ملوحة مسجلة',
    noEnergyReading: 'لا توجد قراءة طاقة مسجلة',
    fromLabel: 'من:',
    excellent: 'ممتاز',
    actualReading: 'قراءة فعلية',
    maintenanceFollow: 'متابعة الصيانة',
    criticalAlert: 'تنبيه حرج:',
    aiBtn: 'الذكاء الاصطناعي',
    plantDepts: 'أقسام المحطة',
    deptWordCount: 'قسم',
    twoColView: 'عرض بـ عمودين',
    lastReading: 'آخر قراءة:',
    noReadings: 'لا توجد قراءات',
    normal: 'طبيعي',
    warning: 'تنبيه',
    active: 'نشط',
    enterDashboard: 'دخول إلى الصفحة الرئيسية',
    welcomeTag: 'رسالة ترحيبية',
    // Login
    loginTitle: 'تسجيل الدخول',
    loginSubtitle: 'نظام إدارة وتشغيل محطة تحلية المياه RO. KABO',
    usernameLabel: 'اسم المستخدم',
    usernamePlaceholder: 'أدخل اسم المستخدم أو البريد الإلكتروني',
    passwordLabel: 'الرقم السري',
    passwordPlaceholder: 'أدخل الرقم السري',
    rememberMe: 'تذكرني على هذا الجهاز',
    loginBtn: 'دخول',
    forgotPassword: 'نسيت كلمة المرور؟',
    backToLogin: 'العودة لتسجيل الدخول',
    forgotTitle: 'استعادة كلمة المرور',
    forgotSubtitle: 'أدخل اسم المستخدم أو البريد الإلكتروني لإرسال طلب إعادة التعيين لمؤسس المحطة.',
    sendRequestBtn: 'إرسال طلب الاستعادة',
    forgotSuccess: 'تم إرسال طلب إعادة تعيين كلمة المرور بنجاح إلى إدارة المحطة.',
    forgotNotFound: 'لم يتم العثور على حساب مطابق لاسم المستخدم المدخل.',
    invalidCreds: 'اسم المستخدم أو الرقم السري غير صحيح.',
    disabledAccount: 'هذا الحساب معطّل حالياً. يرجى التواصل مع إدارة المحطة.',
    emptyFields: 'يرجى إدخال اسم المستخدم والرقم السري.',
    demoHintToggle: 'بيانات الدخول الافتراضية للتجربة',
    // Branding settings
    brandingTitle: 'الشعارات والرسالة الترحيبية للمؤسس',
    brandingSubtitle: 'تظهر الشعارات على صفحة الدخول والبرنامج، وتظهر رسالة وصورة الترحيب عند كل تسجيل دخول.',
    founderOnlyBadge: 'خاص بالمؤسس',
    readOnlyBranding: 'للمشاهدة فقط — التعديل متاح لحساب المؤسس',
    loginLogoLabel: 'لوجو صفحة تسجيل الدخول',
    appLogoLabel: 'لوجو البرنامج (الشريط العلوي)',
    welcomeImageLabel: 'صورة رسالة الترحيب (بعد الدخول)',
    uploadImage: 'رفع / تغيير',
    removeImage: 'إزالة',
    welcomeEnabledLabel: 'تفعيل رسالة الترحيب عند الدخول',
    welcomeTitleArLabel: 'عنوان الترحيب (عربي)',
    welcomeTitleEnLabel: 'عنوان الترحيب (إنجليزي)',
    welcomeMsgArLabel: 'نص الترحيب (عربي)',
    welcomeMsgEnLabel: 'نص الترحيب (إنجليزي)',
    previewWelcome: 'معاينة الترحيب الآن',
    brandingSavedHint: 'يتم حفظ الشعارات ورسالة الترحيب تلقائياً.',
  },
  en: {
    plantBadge: 'Water Plant',
    appSubtitle: 'Meter Management & Analytics',
    backupActive: 'Auto Backup On',
    backupTitle: 'Automatic hourly backup',
    soundMute: 'Mute sound alerts',
    soundEnable: 'Enable sound alerts',
    switchUser: 'Switch',
    logout: 'Logout',
    logoutTitle: 'Sign out',
    mainMenu: 'Main Menu',
    dashboard: 'Dashboard',
    homePage: 'Home Page',
    aiAssistant: 'AI Assistant',
    reports: 'Reports & Tables',
    designWarehouse: 'Design & Warehouse',
    usersPermissions: 'Users & Roles',
    backupHourly: 'Backups (Hourly)',
    settings: 'Settings',
    otherDepts: 'Plant Departments',
    unitWord: 'Dept',
    unitsWord: 'Units',
    dashSubtitle: 'RO. KABO Desalination • Real metrics calculated from live tables',
    reportsArchive: 'Reports & Archive',
    kpiProduction: 'Total Production',
    kpiSalinity: 'Salinity / Cond.',
    kpiEnergy: 'Energy / Amps',
    kpiAlerts: 'Alerts',
    alertWord: 'alerts',
    noProdReading: 'No production reading logged',
    noSalinityReading: 'No salinity reading logged',
    noEnergyReading: 'No energy reading logged',
    fromLabel: 'From:',
    excellent: 'Optimal',
    actualReading: 'Live reading',
    maintenanceFollow: 'Maintenance tracking',
    criticalAlert: 'Active alert:',
    aiBtn: 'AI Assistant',
    plantDepts: 'Plant Departments',
    deptWordCount: 'depts',
    twoColView: '2-column grid',
    lastReading: 'Last:',
    noReadings: 'No readings',
    normal: 'Normal',
    warning: 'Alert',
    active: 'Active',
    enterDashboard: 'Enter Dashboard',
    welcomeTag: 'Welcome Message',
    // Login
    loginTitle: 'Sign In',
    loginSubtitle: 'RO. KABO Water Desalination Management System',
    usernameLabel: 'Username',
    usernamePlaceholder: 'Enter username or email',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter password',
    rememberMe: 'Remember me',
    loginBtn: 'Sign In',
    forgotPassword: 'Forgot password?',
    backToLogin: 'Back to Sign In',
    forgotTitle: 'Reset Password',
    forgotSubtitle: 'Enter your username or email to submit a reset request to the plant founder.',
    sendRequestBtn: 'Submit Request',
    forgotSuccess: 'Your password reset request has been sent to plant administration.',
    forgotNotFound: 'No matching account found for that username.',
    invalidCreds: 'Invalid username or password.',
    disabledAccount: 'This account is currently disabled. Please contact plant administration.',
    emptyFields: 'Please enter both username and password.',
    demoHintToggle: 'Default demo credentials',
    // Branding settings
    brandingTitle: 'Founder Branding & Welcome Screen',
    brandingSubtitle: 'Logos appear on the login page and app header; the welcome banner appears right after sign in.',
    founderOnlyBadge: 'Founder Only',
    readOnlyBranding: 'View only — editing is reserved for the Founder account',
    loginLogoLabel: 'Login Page Logo',
    appLogoLabel: 'App Logo (Navbar)',
    welcomeImageLabel: 'Welcome Screen Image',
    uploadImage: 'Upload / Change',
    removeImage: 'Remove',
    welcomeEnabledLabel: 'Show welcome screen after login',
    welcomeTitleArLabel: 'Welcome Title (Arabic)',
    welcomeTitleEnLabel: 'Welcome Title (English)',
    welcomeMsgArLabel: 'Welcome Message (Arabic)',
    welcomeMsgEnLabel: 'Welcome Message (English)',
    previewWelcome: 'Preview Welcome',
    brandingSavedHint: 'Logos and welcome settings are saved automatically.',
  },
} as const;

interface LanguageToggleProps {
  lang: Lang;
  onToggle: () => void;
  accentColor?: string;
  className?: string;
}

/** Ultra-compact AR/EN toggle icon usable across login, home, and all departments */
export const LanguageToggle: React.FC<LanguageToggleProps> = ({
  lang,
  onToggle,
  accentColor = '#00b4d8',
  className = '',
}) => (
  <button
    type="button"
    onClick={onToggle}
    title={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
    aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
    className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-lg border text-[10px] font-bold leading-none transition hover:opacity-90 shrink-0 bg-slate-800 border-slate-700 text-slate-200 ${className}`}
    style={{ borderColor: `${accentColor}55` }}
  >
    <Globe className="w-3 h-3 shrink-0" style={{ color: accentColor }} />
    <span>{lang === 'ar' ? 'EN' : 'ع'}</span>
  </button>
);

/** Compresses an uploaded image file into a compact data URL suitable for localStorage */
export function compressImageToDataUrl(
  file: File,
  maxWidth = 800,
  maxHeight = 800,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image data'));
        return;
      }
      // Keep SVG/small PNG logos sharp directly if tiny
      if (file.type === 'image/svg+xml' || (file.type === 'image/png' && file.size < 180_000)) {
        resolve(src);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outType, quality));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
