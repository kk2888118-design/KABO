export type Role = string;

export type PermissionKey =
  | 'users.view'
  | 'users.create'
  | 'users.edit'
  | 'users.toggle_status'
  | 'users.delete'
  | 'users.reset_password'
  | 'roles.view'
  | 'roles.manage'
  | 'users.assign_role'
  | 'data.view'
  | 'data.create'
  | 'data.edit'
  | 'data.delete'
  | 'data.approve'
  | 'reports.export'
  | 'inventory.manage'
  | 'settings.manage'
  | 'system.backup'
  | 'logs.view'
  | 'departments.view_all';

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  permissions: PermissionKey[];
  isSystem?: boolean;
  color?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  action: string;
  category: 'users' | 'roles' | 'data' | 'reports' | 'inventory' | 'settings' | 'system';
  details: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  departmentId?: string; // Primary department for user
  allowedDepartmentIds?: string[]; // Departments the user is permitted to view (when lacking departments.view_all)
  title: string;
  avatar?: string;
  phone?: string;
  status?: 'active' | 'disabled';
  username?: string;
  password?: string;
  passwordUpdatedAt?: string;
  passwordResetRequested?: boolean;
}

export interface BrandingConfig {
  appLogo?: string;
  loginLogo?: string;
  welcomeImage?: string;
  welcomeTitleAr: string;
  welcomeTitleEn: string;
  welcomeMessageAr: string;
  welcomeMessageEn: string;
  welcomeEnabled: boolean;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  icon: string;
  description: string;
  unitCount: number; // e.g. 5 for MMF, 7 for SWRO, 1 for others
  supervisorId: string;
  memberIds: string[];
}

export interface MeterReading {
  id: string;
  departmentId: string;
  unitIndex?: number;
  timestamp: string;
  recordedBy: string;
  pressure?: number; // bar
  flow?: number; // m3/h
  tds?: number; // ppm
  ph?: number;
  temperature?: number; // °C
  power?: number; // kW
  recovery?: number; // %
  status: 'normal' | 'warning' | 'critical';
  notes: string;
  aiAnalyzed?: boolean;
  aiRecommendations?: string;
}

export interface PlantAlert {
  id: string;
  timestamp: string;
  departmentId: string;
  level: 'info' | 'warning' | 'critical';
  message: string;
  resolved: boolean;
}

export type SirenSeverity = 'emergency' | 'warning' | 'announcement';

export interface SirenBroadcast {
  id: string;
  message: string;
  severity: SirenSeverity;
  senderName: string;
  senderRole: string;
  senderId: string;
  triggeredAt: string;
  active: boolean;
  stoppedBy?: string;
  stoppedAt?: string;
}

export interface BackupRecord {
  id: string;
  timestamp: string;
  sizeKb: number;
  version: string;
  data: any;
}

export interface TableColumn {
  id: string;
  name: string;
  type: 'number' | 'text';
  formula?: string;
  recordedBy?: string;
  recordedAt?: string;
}

export interface CustomTable {
  id: string;
  title: string;
  targetDepartmentId: string; // 'all', 'warehouse', or specific department id
  columns: TableColumn[];
  rows: Record<string, any>[]; // row data keyed by column id
  createdBy: string;
  createdAt: string;
  operationalDay?: string; // YYYY-MM-DD anchored at 06:00 AM
  entryMode?: 'columns' | 'rows'; // 'columns': each reading = new row; 'rows': each reading = new time column
  paramColId?: string; // column holding element/parameter names when entryMode === 'rows'
  unitColId?: string; // optional column holding units when entryMode === 'rows'
}

export interface ArchivedTableRecord {
  id: string;
  tableId: string;
  title: string;
  departmentId: string;
  departmentName: string;
  operationalDay: string; // YYYY-MM-DD cycle that ended at 06:00 AM
  archivedAt: string; // ISO timestamp
  columns: TableColumn[];
  rows: Record<string, any>[];
  createdBy: string;
  approved?: boolean;
  approvedBy?: string;
  approvedAt?: string;
}

