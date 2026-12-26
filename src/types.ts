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
  | 'settings.view'
  | 'settings.manage'
  | 'system.backup'
  | 'logs.view'
  | 'departments.view_all'
  | 'departments.view_own_only'
  | 'departments.manage'
  | 'departments.image'
  | 'ai.training'
  | 'founder.view';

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
  passwordHash?: string;
  passwordUpdatedAt?: string;
  passwordResetRequested?: boolean;
  authUid?: string;
  pendingApproval?: boolean;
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
  image?: string;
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
  min?: number;
  max?: number;
  recordedBy?: string;
  recordedAt?: string;
  recordedUnit?: string;
}

export interface CustomTable {
  id: string;
  title: string;
  description?: string;
  targetDepartmentId: string; // 'all', 'warehouse', or specific department id
  columns: TableColumn[];
  rows: Record<string, any>[]; // row data keyed by column id
  createdBy: string;
  createdAt: string;
  operationalDay?: string; // YYYY-MM-DD anchored at 06:00 AM
  entryMode?: 'columns' | 'rows'; // 'columns': each reading = new row; 'rows': each reading = new time column
  paramColId?: string; // column holding element/parameter names when entryMode === 'rows'
  unitColId?: string; // optional column holding units when entryMode === 'rows'
  lockStructure?: boolean; // prevents operators from editing structure/parameter definitions
  updatedAt?: string; // ISO timestamp for cloud sync conflict resolution
  ownerId?: string;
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
  ownerId?: string;
}

export type ShiftType = 'morning' | 'evening' | 'night';

export interface ShiftHandover {
  id: string;
  departmentId: string;
  shift: ShiftType;
  fromUser: string;
  summary: string;
  openFaults: string;
  checklistDone: number;
  checklistTotal: number;
  status: 'pending' | 'accepted';
  createdAt: string; // ISO string for local UI
  acceptedBy?: string;
  acceptedNote?: string;
  acceptedAt?: string;
  ownerId?: string;
}

export type MaintenanceCategory = 'cip' | 'filter' | 'pump' | 'electrical' | 'calibration';

export interface MaintenanceTask {
  id: string;
  title: string;
  departmentId: string;
  category: MaintenanceCategory;
  intervalDays: number;
  lastDoneAt: string; // YYYY-MM-DD
  nextDueAt: string; // YYYY-MM-DD
  sparePartId?: string;
  sparePartQty?: number;
  notes: string;
  lastCompletedBy?: string;
  ownerId?: string;
}

export type InventoryCategory =
  | 'filters'
  | 'chemicals'
  | 'membranes'
  | 'mechanical'
  | 'electrical'
  | 'other';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  quantity: number;
  minQuantity: number;
  unit: string;
  location?: string;
  ownerId?: string;
}

export type MetricKey = 'tds' | 'pressure' | 'flow' | 'temperature' | 'power' | 'ph';

export interface MetricThreshold {
  min?: number;
  max?: number;
}

export type DepartmentThresholds = Record<string, Partial<Record<MetricKey, MetricThreshold>>>;

export type WorkOrderSeverity = 'low' | 'medium' | 'high' | 'critical';
export type WorkOrderStatus = 'open' | 'in_progress' | 'resolved';

export interface WorkOrder {
  id: string;
  departmentId: string;
  unitIndex?: number;
  title: string;
  description: string;
  severity: WorkOrderSeverity;
  status: WorkOrderStatus;
  reportedBy: string;
  assignedTo?: string;
  imageDataUrl?: string;
  createdAt: string;
  startedAt?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
}

export type LibraryItemType = 'book' | 'post';

export interface LibraryItem {
  id: string;
  type: LibraryItemType;
  title: string;
  author: string;
  category: string;
  summary: string;
  content: string;
  coverColor: string;
  readMinutes: number;
  pages?: number;
  externalUrl?: string;
  fileStorageKey?: string;
  fileName?: string;
  fileMimeType?: string;
  fileSizeBytes?: number;
  tags: string[];
  createdAt: string;
  bookmarked?: boolean;
}

export interface EnergyCostConfig {
  electricityTariff: number; // cost per kWh
  chemicalCostPerM3: number; // chemical cost per m3 produced
  laborCostPerM3: number; // ops & labor cost per m3
  currency: string; // e.g., 'ريال' or 'USD' or 'EGP'
  targetSec: number; // target kWh/m3
}

export type AiLessonCategory =
  | 'control_screen'
  | 'calibration'
  | 'cross_link'
  | 'fault_rule'
  | 'sop';

export interface AiKnowledgeLesson {
  id: string;
  title: string;
  category: AiLessonCategory;
  departmentId: string; // 'all' or specific department id
  content: string;
  source: 'manual' | 'course' | 'self_learned' | 'control_screen_study';
  confidence: number; // 0..100
  createdAt: string;
  createdBy: string;
}

export interface AiScreenTagMapping {
  tag: string;
  meaning: string;
  targetField?: string;
  lastValue?: string;
  unit?: string;
  normalRange?: string;
}

export interface AiControlScreenProfile {
  id: string;
  screenName: string;
  departmentId: string;
  detectedTags: AiScreenTagMapping[];
  visualNotes: string;
  calibrationHints: string;
  accuracyScore: number; // 0..100
  trainedAt: string;
  trainedBy: string;
}

export interface AiCourseProgress {
  courseId: string;
  title: string;
  status: 'not_started' | 'completed';
  score: number;
  completedAt?: string;
  keyLearnings: string[];
}

export interface StationDepartmentSummary {
  departmentId: string;
  departmentName: string;
  status: 'normal' | 'warning' | 'critical';
  keyMetrics: string;
  note: string;
}

export interface StationStatusReport {
  id: string;
  generatedAt: string;
  generatedBy: string;
  overallStatus: 'normal' | 'warning' | 'critical';
  healthScore: number;
  executiveSummary: string;
  crossDepartmentLinks: string[];
  departmentSummaries: StationDepartmentSummary[];
  criticalAlerts: string[];
  recommendations: string[];
  dispatchedToApp?: boolean;
}

export interface AiBrainState {
  autoLearnEnabled: boolean;
  lastSelfLearnAt?: string;
  lessons: AiKnowledgeLesson[];
  screenProfiles: AiControlScreenProfile[];
  courses: Record<string, AiCourseProgress>;
  reports: StationStatusReport[];
}
