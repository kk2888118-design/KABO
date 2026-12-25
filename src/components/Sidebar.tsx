import React from 'react';
import { Department, PermissionKey } from '../types';
import { ThemeOption } from './SettingsView';
import { Lang, TEXTS } from '../utils/i18n';
import {
  Wrench,
  Zap,
  Sparkles,
  FileSpreadsheet,
  Settings as SettingsIcon,
  ChevronLeft,
  ChevronRight,
  Home,
  X,
  BookOpen,
  AlertTriangle,
} from 'lucide-react';

interface SidebarProps {
  departments?: Department[];
  activeView: string;
  onSelectView: (view: string) => void;
  activeDepartmentId?: string;
  onSelectDepartment?: (deptId: string) => void;
  activeTheme?: ThemeOption;
  userPermissions?: Set<PermissionKey>;
  canViewDesign?: boolean;
  lang?: Lang;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  activeDepartmentId,
  activeTheme,
  userPermissions,
  lang = 'ar',
  onCloseMobile,
}) => {
  const t = TEXTS[lang];
  const isRtl = lang === 'ar';
  const NavChevron = isRtl ? ChevronLeft : ChevronRight;
  const can = (perm: PermissionKey) => !userPermissions || userPermissions.has(perm);

  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme?.accentText || '#ffffff';
  const isArchiveActive =
    activeView === 'reports' || (activeView === 'department' && activeDepartmentId === 'design');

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
            onClick={() => onSelectView('reports')}
            data-keep-white={isArchiveActive ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              isArchiveActive
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={isArchiveActive ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>{t.reports}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60" />
          </button>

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

          {(can('settings.view') || can('settings.manage') || can('users.view') || can('roles.view') || can('logs.view') || can('departments.manage') || can('system.backup')) && (
            <button
              onClick={() => onSelectView('settings')}
              data-keep-white={activeView === 'settings' || activeView === 'users' || activeView === 'backup' ? 'true' : undefined}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
                activeView === 'settings' || activeView === 'users' || activeView === 'backup'
                  ? 'text-white shadow-md'
                  : 'hover:bg-slate-800/80 text-slate-300'
              }`}
              style={activeView === 'settings' || activeView === 'users' || activeView === 'backup' ? { backgroundColor: accentColor, color: accentText } : {}}
            >
              <div className="flex items-center gap-2">
                <SettingsIcon className="w-4 h-4 text-rose-400" />
                <span>{t.settings}</span>
              </div>
              <NavChevron className="w-3.5 h-3.5 opacity-60" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
