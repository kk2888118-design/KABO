import React from 'react';
import { User } from '../types';
import { ThemeOption } from './SettingsView';
import { getRoleDisplayName, Lang, LanguageToggle, TEXTS } from '../utils/i18n';
import { Bell, Volume2, VolumeX, UserCheck, RefreshCw, Sparkles, Menu, LogOut, Siren } from 'lucide-react';

interface NavbarProps {
  currentUser: User;
  onSwitchUser: () => void;
  onLogout?: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  alertCount: number;
  onOpenAlerts: () => void;
  onTriggerBackup: () => void;
  onToggleMobileMenu: () => void;
  activeTheme?: ThemeOption;
  appLogo?: string;
  lang?: Lang;
  onToggleLang?: () => void;
  canBroadcastSiren?: boolean;
  onOpenSiren?: () => void;
  hasActiveSiren?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  onSwitchUser,
  onLogout,
  soundEnabled,
  onToggleSound,
  alertCount,
  onOpenAlerts,
  onTriggerBackup,
  onToggleMobileMenu,
  activeTheme,
  appLogo,
  lang = 'ar',
  onToggleLang,
  canBroadcastSiren = false,
  onOpenSiren,
  hasActiveSiren = false,
}) => {
  const t = TEXTS[lang];
  const isRtl = lang === 'ar';

  const getRoleBadge = (role: string) => {
    const label = getRoleDisplayName(role, lang);
    switch (role) {
      case 'founder': return { label, bg: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
      case 'manager': return { label, bg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' };
      case 'dept_head': return { label, bg: 'bg-violet-500/20 text-violet-300 border-violet-500/40' };
      case 'shift_supervisor': return { label, bg: 'bg-sky-500/20 text-sky-300 border-sky-500/40' };
      case 'supervisor': return { label, bg: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' };
      case 'electrical_engineer': return { label, bg: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40' };
      case 'operator': return { label, bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
      case 'technician': return { label, bg: 'bg-orange-500/20 text-orange-300 border-orange-500/40' };
      default: return { label, bg: 'bg-slate-700 text-slate-300 border-slate-600' };
    }
  };

  const badge = getRoleBadge(currentUser.role);
  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme?.accentText || '#ffffff';

  return (
    <header
      className="border-b border-slate-800 text-white sticky top-0 z-30 lg:z-50 px-2.5 sm:px-4 py-2 sm:py-2.5 shadow-md transition-colors duration-300"
      style={{ backgroundColor: cardBg }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2 min-h-[2.5rem]">
        {/* Logo & Mobile Menu Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink">
          <button
            onClick={onToggleMobileMenu}
            aria-label={isRtl ? 'فتح القائمة' : 'Open menu'}
            className="lg:hidden p-1.5 sm:p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          {appLogo ? (
            <div
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl border p-0.5 sm:p-1 flex items-center justify-center shadow-lg shrink-0 overflow-hidden bg-slate-900"
              style={{ borderColor: `${accentColor}55` }}
            >
              <img src={appLogo} alt="RO. KABO" className="w-full h-full object-contain" />
            </div>
          ) : (
            <div
              data-keep-white="true"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-lg shrink-0 text-white"
              style={{ backgroundColor: accentColor, color: accentText }}
            >
              <Sparkles className="w-4 h-4 sm:w-6 sm:h-6 animate-pulse" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1
                className="text-sm sm:text-xl font-bold tracking-wide whitespace-nowrap leading-none"
                style={{ color: accentColor }}
              >
                RO. KABO
              </h1>
              <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-semibold shrink-0">
                {t.plantBadge}
              </span>
            </div>
            <p className="hidden sm:block text-[10px] sm:text-xs text-slate-400 truncate mt-0.5">{t.appSubtitle}</p>
          </div>
        </div>

        {/* Actions & Profile */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          {/* Ultra-compact AR/EN language toggle icon (visible on Home & all departments) */}
          {onToggleLang && (
            <LanguageToggle
              lang={lang}
              onToggle={onToggleLang}
              accentColor={accentColor}
            />
          )}

          {/* Backup indicator */}
          <button
            onClick={onTriggerBackup}
            title={t.backupTitle}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-xs text-slate-300 border border-slate-700 transition"
          >
            <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ color: accentColor, animationDuration: '10s' }} />
            <span>{t.backupActive}</span>
          </button>

          {/* Sound Toggle */}
          <button
            onClick={onToggleSound}
            title={soundEnabled ? t.soundMute : t.soundEnable}
            className="p-1.5 sm:p-2 rounded-xl border transition bg-slate-800 border-slate-700 text-slate-300 shrink-0"
            style={soundEnabled ? { borderColor: accentColor, color: accentColor } : {}}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Manager Emergency Siren Broadcast Button */}
          {canBroadcastSiren && onOpenSiren && (
            <button
              onClick={onOpenSiren}
              title={isRtl ? 'بث سرينة طوارئ للجميع' : 'Broadcast Emergency Siren'}
              aria-label={isRtl ? 'بث سرينة طوارئ للجميع' : 'Broadcast Emergency Siren'}
              className={`p-1.5 sm:p-2 rounded-xl border transition shrink-0 ${
                hasActiveSiren
                  ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                  : 'bg-rose-600/15 border-rose-500/50 text-rose-400 hover:bg-rose-600/25'
              }`}
              data-keep-white={hasActiveSiren ? 'true' : undefined}
            >
              <Siren className="w-4 h-4" />
            </button>
          )}

          {/* Alerts Bell */}
          <button
            onClick={onOpenAlerts}
            className="relative p-1.5 sm:p-2 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-300 transition shrink-0"
          >
            <Bell className="w-4 h-4" />
            {alertCount > 0 && (
              <span
                data-keep-white="true"
                className="absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 bg-rose-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center animate-bounce"
              >
                {alertCount}
              </span>
            )}
          </button>

          {/* User Profile & Switcher */}
          <div className={`flex items-center gap-1 sm:gap-2 ${isRtl ? 'pr-1.5 sm:pr-2 border-r' : 'pl-1.5 sm:pl-2 border-l'} border-slate-800`}>
            <div className={`${isRtl ? 'text-right' : 'text-left'} hidden sm:block`}>
              <div className="text-xs sm:text-sm font-semibold text-slate-100 truncate max-w-[110px]">{currentUser.name}</div>
              <span className={`inline-block text-[9px] px-1.5 py-0.2 rounded border ${badge.bg}`}>
                {badge.label}
              </span>
            </div>
            <button
              onClick={onSwitchUser}
              data-keep-white="true"
              className="flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-white text-xs font-medium shadow transition shrink-0"
              style={{ backgroundColor: accentColor, color: accentText }}
              title={t.switchUser}
            >
              <UserCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">{t.switchUser}</span>
            </button>
            {onLogout && (
              <button
                onClick={onLogout}
                title={t.logoutTitle}
                aria-label={t.logoutTitle}
                className="p-1.5 sm:p-2 rounded-xl border border-rose-500/40 bg-rose-600/15 text-rose-400 hover:bg-rose-600/25 transition shrink-0"
              >
                <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
