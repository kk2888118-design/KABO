import React from 'react';
import { Department, PermissionKey } from '../types';
import { ThemeOption } from './SettingsView';
import { getDeptDisplayName, Lang, TEXTS } from '../utils/i18n';
import {
  LayoutDashboard,
  FlaskConical,
  Filter,
  Waves,
  Cpu,
  Droplets,
  Users,
  PenTool,
  Receipt,
  Warehouse,
  Wrench,
  Zap,
  Sparkles,
  Database,
  FileSpreadsheet,
  Settings as SettingsIcon,
  ChevronLeft,
  ChevronRight,
  Home,
  Lock,
  X,
  BookOpen,
  AlertTriangle,
} from 'lucide-react';

interface SidebarProps {
  departments: Department[];
  activeView: string;
  onSelectView: (view: string) => void;
  activeDepartmentId?: string;
  onSelectDepartment: (deptId: string) => void;
  activeTheme?: ThemeOption;
  userPermissions?: Set<PermissionKey>;
  canViewDesign?: boolean;
  lang?: Lang;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  departments,
  activeView,
  onSelectView,
  activeDepartmentId,
  onSelectDepartment,
  activeTheme,
  userPermissions,
  canViewDesign,
  lang = 'ar',
  onCloseMobile,
}) => {
  const t = TEXTS[lang];
  const isRtl = lang === 'ar';
  const NavChevron = isRtl ? ChevronLeft : ChevronRight;
  const can = (perm: PermissionKey) => !userPermissions || userPermissions.has(perm);
  const getDeptIcon = (iconName: string) => {
    switch (iconName) {
      case 'FlaskConical': return <FlaskConical className="w-3.5 h-3.5" />;
      case 'Filter': return <Filter className="w-3.5 h-3.5" />;
      case 'Waves': return <Waves className="w-3.5 h-3.5" />;
      case 'Cpu': return <Cpu className="w-3.5 h-3.5" />;
      case 'Droplets': return <Droplets className="w-3.5 h-3.5" />;
      case 'Users': return <Users className="w-3.5 h-3.5" />;
      case 'PenTool': return <PenTool className="w-3.5 h-3.5" />;
      case 'Receipt': return <Receipt className="w-3.5 h-3.5" />;
      case 'Warehouse': return <Warehouse className="w-3.5 h-3.5" />;
      case 'Wrench': return <Wrench className="w-3.5 h-3.5" />;
      case 'Zap': return <Zap className="w-3.5 h-3.5" />;
      default: return <FlaskConical className="w-3.5 h-3.5" />;
    }
  };

  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const cardAltBg = activeTheme ? activeTheme.cardAlt : '#1e293b';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme?.accentText || '#ffffff';
  const textColor = activeTheme ? activeTheme.text : '#f1f5f9';

  // Filter out design from the departments list below if we feature it right under reports, or keep remaining 10 departments
  const otherDepartments = departments.filter(d => d.id !== 'design');

  return (
    <aside
      className={`w-64 ${isRtl ? 'border-l' : 'border-r'} border-slate-800 text-slate-300 flex flex-col h-full lg:h-[calc(100vh-3.75rem)] overflow-y-auto text-xs transition-colors duration-300`}
      style={{ backgroundColor: cardBg }}
    >
      {/* Mobile Drawer Header (prevents top menu items from being hidden) */}
      <div
        className="lg:hidden sticky top-0 z-10 flex items-center justify-between px-3 py-3 border-b border-slate-800 shrink-0"
        style={{ backgroundColor: cardBg }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: accentColor }} />
          <span className="font-bold text-sm tracking-wide" style={{ color: accentColor }}>
            RO. KABO
          </span>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={isRtl ? 'إغلاق القائمة' : 'Close menu'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-3 space-y-4">
        {/* Main navigation */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2 mb-1">
            {t.mainMenu}
          </div>

          <button
            onClick={() => onSelectView('dashboard')}
            data-keep-white={activeView === 'dashboard' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'dashboard'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'dashboard' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <Home className="w-4 h-4" style={{ color: activeView === 'dashboard' ? accentText : accentColor }} />
              <span>{t.dashboard}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            onClick={() => onSelectView('ai-assistant')}
            data-keep-white={activeView === 'ai-assistant' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'ai-assistant'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'ai-assistant' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>{t.aiAssistant}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            onClick={() => onSelectView('reports')}
            data-keep-white={activeView === 'reports' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'reports'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'reports' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>{t.reports}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60" />
          </button>

          {(canViewDesign ?? can('inventory.manage')) && (
            <button
              onClick={() => {
                onSelectDepartment('design');
                onSelectView('department');
              }}
              data-keep-white={activeView === 'department' && activeDepartmentId === 'design' ? 'true' : undefined}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
                activeView === 'department' && activeDepartmentId === 'design'
                  ? 'text-white shadow-md'
                  : 'hover:bg-slate-800/80 text-slate-300'
              }`}
              style={activeView === 'department' && activeDepartmentId === 'design' ? { backgroundColor: accentColor, color: accentText } : {}}
            >
              <div className="flex items-center gap-2">
                <PenTool className="w-4 h-4 text-cyan-400" />
                <span>{t.designWarehouse}</span>
              </div>
              <NavChevron className="w-3.5 h-3.5 opacity-60" />
            </button>
          )}

          <button
            onClick={() => onSelectView('maintenance')}
            data-keep-white={activeView === 'maintenance' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'maintenance'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'maintenance' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>{lang === 'en' ? 'Maintenance & CIP' : 'الصيانة والـ CIP'}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            onClick={() => onSelectView('work-orders')}
            data-keep-white={activeView === 'work-orders' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'work-orders'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'work-orders' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-400" />
              <span>{lang === 'en' ? 'Fault Tickets' : 'بلاغات الأعطال'}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            onClick={() => onSelectView('energy-cost')}
            data-keep-white={activeView === 'energy-cost' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'energy-cost'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'energy-cost' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400" />
              <span>{lang === 'en' ? 'Energy & Cost' : 'الطاقة والتكلفة'}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            onClick={() => onSelectView('library')}
            data-keep-white={activeView === 'library' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'library'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'library' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-sky-400" />
              <span>{lang === 'en' ? 'Public Library' : 'المكتبة العامة'}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            onClick={() => onSelectView('users')}
            data-keep-white={activeView === 'users' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'users'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'users' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-400" />
              <span>{t.usersPermissions}</span>
            </div>
            {can('users.view') || can('roles.view') || can('logs.view') || can('departments.manage') ? <NavChevron className="w-3.5 h-3.5 opacity-60" /> : <Lock className="w-3 h-3 opacity-60" />}
          </button>

          <button
            onClick={() => onSelectView('backup')}
            data-keep-white={activeView === 'backup' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'backup'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'backup' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-purple-400" />
              <span>{t.backupHourly}</span>
            </div>
            {can('system.backup') ? <NavChevron className="w-3.5 h-3.5 opacity-60" /> : <Lock className="w-3 h-3 opacity-60" />}
          </button>

          {(can('settings.view') || can('settings.manage')) && (
            <button
              onClick={() => onSelectView('settings')}
              data-keep-white={activeView === 'settings' ? 'true' : undefined}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
                activeView === 'settings'
                  ? 'text-white shadow-md'
                  : 'hover:bg-slate-800/80 text-slate-300'
              }`}
              style={activeView === 'settings' ? { backgroundColor: accentColor, color: accentText } : {}}
            >
              <div className="flex items-center gap-2">
                <SettingsIcon className="w-4 h-4 text-rose-400" />
                <span>{t.settings}</span>
              </div>
              <NavChevron className="w-3.5 h-3.5 opacity-60" />
            </button>
          )}
        </div>

        {/* Departments list */}
        <div className="space-y-1 pt-2 border-t border-slate-800">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2 mb-1 flex items-center justify-between">
            <span>{t.otherDepts}</span>
          </div>

          {otherDepartments.map((dept) => {
            const isActive = activeView === 'department' && activeDepartmentId === dept.id;
            return (
              <button
                key={dept.id}
                onClick={() => {
                  onSelectDepartment(dept.id);
                  onSelectView('department');
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
                  isActive
                    ? 'border shadow-sm'
                    : 'hover:bg-slate-800/70 text-slate-300'
                }`}
                style={isActive ? { backgroundColor: `${accentColor}22`, borderColor: accentColor, color: textColor } : {}}
              >
                <div className="flex items-center gap-2 truncate">
                  <div
                    data-keep-white={isActive ? 'true' : undefined}
                    className={`${dept.image ? 'w-8 h-8 overflow-hidden p-0 rounded-lg' : 'p-1 rounded'} shrink-0 flex items-center justify-center`}
                    style={{
                      backgroundColor: isActive ? accentColor : cardAltBg,
                      color: isActive ? accentText : accentColor,
                    }}
                  >
                    {dept.image ? (
                      <img src={dept.image} alt="" className="w-full h-full object-cover" />
                    ) : (
                      getDeptIcon(dept.icon)
                    )}
                  </div>
                  <span className="truncate">{getDeptDisplayName(dept, lang)}</span>
                </div>
                <span className="text-[9px] bg-slate-800 text-slate-400 px-1 py-0.5 rounded shrink-0">
                  {dept.unitCount > 1 ? `${dept.unitCount}` : t.unitWord}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
