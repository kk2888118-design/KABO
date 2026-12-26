import React from 'react';
import { Department, PermissionKey } from '../types';
import { ThemeOption } from './SettingsView';
import { Lang, TEXTS } from '../utils/i18n';
import {
  Sparkles,
  FileSpreadsheet,
  Settings as SettingsIcon,
  ChevronLeft,
  ChevronRight,
  Home,
  X,
  BookOpen,
  UserCircle,
  Brain,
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
  canViewSettings?: boolean;
  canTrainAi?: boolean;
  isFounder?: boolean;
  pendingApprovalCount?: number;
  userAvatar?: string;
  userName?: string;
  lang?: Lang;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  activeDepartmentId,
  activeTheme,
  userPermissions,
  canViewSettings,
  canTrainAi,
  isFounder,
  pendingApprovalCount = 0,
  userAvatar,
  userName,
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
      className={`w-60 ${isRtl ? 'border-l' : 'border-r'} border-slate-800 text-slate-300 flex flex-col h-full overflow-y-auto text-xs transition-colors duration-300`}
      style={{ backgroundColor: cardBg }}
    >
      {/* Mobile Drawer Header (prevents top menu items from being hidden) */}
      <div
        className="sticky top-0 z-10 flex items-center justify-between px-3 py-2.5 border-b border-slate-800 shrink-0"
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

          {(canTrainAi ?? (Boolean(isFounder) || can('ai.training'))) && (
            <button
              onClick={() => onSelectView('ai-training')}
              data-keep-white={activeView === 'ai-training' ? 'true' : undefined}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
                activeView === 'ai-training'
                  ? 'text-white shadow-md'
                  : 'hover:bg-slate-800/80 text-slate-300'
              }`}
              style={activeView === 'ai-training' ? { backgroundColor: accentColor, color: accentText } : {}}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Brain className="w-4 h-4 shrink-0" style={{ color: activeView === 'ai-training' ? accentText : '#c084fc' }} />
                <span className="truncate">
                  {lang === 'en' ? 'AI Training & Plant Report' : 'تدريب المساعد وتقرير المحطة'}
                </span>
              </div>
              <NavChevron className="w-3.5 h-3.5 opacity-60 shrink-0" />
            </button>
          )}

          <button
            onClick={() => onSelectView('profile')}
            data-keep-white={activeView === 'profile' ? 'true' : undefined}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
              activeView === 'profile'
                ? 'text-white shadow-md'
                : 'hover:bg-slate-800/80 text-slate-300'
            }`}
            style={activeView === 'profile' ? { backgroundColor: accentColor, color: accentText } : {}}
          >
            <div className="flex items-center gap-2 min-w-0">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={userName || 'Profile'}
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full object-cover shrink-0"
                />
              ) : (
                <UserCircle
                  className="w-4 h-4 shrink-0"
                  style={{ color: activeView === 'profile' ? accentText : '#a78bfa' }}
                />
              )}
              <span className="truncate">{lang === 'en' ? 'My Profile' : 'الملف الشخصي'}</span>
            </div>
            <NavChevron className="w-3.5 h-3.5 opacity-60 shrink-0" />
          </button>

          {(isFounder || canViewSettings || can('settings.view') || can('settings.manage') || can('users.view') || can('roles.view') || can('logs.view') || can('departments.manage') || can('system.backup')) && (
            <button
              onClick={() => onSelectView('settings')}
              data-keep-white={
                activeView === 'settings' || activeView === 'users' || activeView === 'backup' || pendingApprovalCount > 0
                  ? 'true'
                  : undefined
              }
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-medium transition ${
                pendingApprovalCount > 0
                  ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-md shadow-orange-500/30'
                  : activeView === 'settings' || activeView === 'users' || activeView === 'backup'
                  ? 'text-white shadow-md'
                  : 'hover:bg-slate-800/80 text-slate-300'
              }`}
              style={
                pendingApprovalCount > 0
                  ? undefined
                  : activeView === 'settings' || activeView === 'users' || activeView === 'backup'
                  ? { backgroundColor: accentColor, color: accentText }
                  : {}
              }
            >
              <div className="flex items-center gap-2 min-w-0">
                <SettingsIcon className={`w-4 h-4 shrink-0 ${pendingApprovalCount > 0 ? 'text-white' : 'text-rose-400'}`} />
                <span className="truncate">{t.settings}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {pendingApprovalCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-white text-[10px] font-black leading-none">
                    {pendingApprovalCount}
                  </span>
                )}
                <NavChevron className="w-3.5 h-3.5 opacity-60" />
              </div>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
