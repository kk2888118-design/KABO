import React from 'react';
import { User } from '../types';
import { ThemeOption } from './SettingsView';
import { getRoleDisplayName, Lang, LanguageToggle, TEXTS } from '../utils/i18n';
import { Bell, Volume2, VolumeX, UserCheck, Sparkles, Menu, LogOut, Siren, Bot } from 'lucide-react';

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
  aiEnabled?: boolean;
  onToggleAi?: () => void;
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
  aiEnabled = true,
  onToggleAi,
}) => {
  const t = TEXTS[lang];
  const isRtl = lang === 'ar';

  const isLight = activeTheme?.mode === 'light';

  const getRoleBadge = (role: string) => {
    const label = getRoleDisplayName(role, lang);
    if (isLight) {
      switch (role) {
        case 'founder': return { label, bg: 'bg-amber-100 text-amber-800 border-amber-300' };
        case 'manager': return { label, bg: 'bg-cyan-100 text-cyan-800 border-cyan-300' };
        case 'dept_head': return { label, bg: 'bg-violet-100 text-violet-800 border-violet-300' };
        case 'shift_supervisor': return { label, bg: 'bg-sky-100 text-sky-800 border-sky-300' };
        case 'supervisor': return { label, bg: 'bg-indigo-100 text-indigo-800 border-indigo-300' };
        case 'electrical_engineer': return { label, bg: 'bg-yellow-100 text-yellow-800 border-yellow-300' };
        case 'operator': return { label, bg: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
        case 'technician': return { label, bg: 'bg-orange-100 text-orange-800 border-orange-300' };
        case 'guest': return { label, bg: 'bg-zinc-100 text-zinc-700 border-zinc-300' };
        default: return { label, bg: 'bg-slate-100 text-slate-700 border-slate-300' };
      }
    }
    switch (role) {
      case 'founder': return { label, bg: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
      case 'manager': return { label, bg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' };
      case 'dept_head': return { label, bg: 'bg-violet-500/20 text-violet-300 border-violet-500/40' };
      case 'shift_supervisor': return { label, bg: 'bg-sky-500/20 text-sky-300 border-sky-500/40' };
      case 'supervisor': return { label, bg: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' };
      case 'electrical_engineer': return { label, bg: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40' };
      case 'operator': return { label, bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
      case 'technician': return { label, bg: 'bg-orange-500/20 text-orange-300 border-orange-500/40' };
      case 'guest': return { label, bg: 'bg-zinc-500/20 text-zinc-300 border-zinc-500/40' };
      default: return { label, bg: 'bg-slate-700 text-slate-300 border-slate-600' };
    }
  };

  const badge = getRoleBadge(currentUser.role);
  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const cardAltBg = activeTheme ? activeTheme.cardAlt : '#1e293b';
  const borderCol = activeTheme ? activeTheme.border : '#1e293b';
  const textCol = activeTheme ? activeTheme.text : '#f1f5f9';
  const mutedCol = activeTheme ? activeTheme.muted : '#94a3b8';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme?.accentText || '#ffffff';

  return (
    <header
      className="border-b sticky top-0 z-30 px-2 py-1.5 shadow-md transition-colors duration-300"
      style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
    >
      <div className="w-full flex items-center justify-between gap-1 min-h-[2.25rem]">
        {/* Logo & Mobile Menu Toggle */}
        <div className="flex items-center gap-1.5 min-w-0 shrink">
          <button
            onClick={onToggleMobileMenu}
            aria-label={isRtl ? 'فتح القائمة' : 'Open menu'}
            className="p-1.5 rounded-lg border transition shrink-0"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
          >
            <Menu className="w-4 h-4" />
          </button>

          {appLogo ? (
            <div
              className="w-7 h-7 rounded-lg border p-0.5 flex items-center justify-center shadow shrink-0 overflow-hidden"
              style={{ borderColor: `${accentColor}55`, backgroundColor: cardAltBg }}
            >
              <img src={appLogo} alt="RO. KABO" className="w-full h-full object-contain" />
            </div>
          ) : (
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center shadow shrink-0"
              style={{ backgroundColor: accentColor, color: accentText }}
            >
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            </div>
          )}
          <div className="min-w-0">
            <h1
              className="text-xs font-extrabold tracking-tight whitespace-nowrap leading-none truncate"
              style={{ color: accentColor }}
            >
              RO. KABO
            </h1>
          </div>
        </div>

        {/* Actions & Profile */}
        <div className="flex items-center gap-1 shrink-0">
          {onToggleLang && (
            <LanguageToggle
              lang={lang}
              onToggle={onToggleLang}
              accentColor={accentColor}
            />
          )}

          {/* Sound Toggle */}
          <button
            onClick={onToggleSound}
            title={soundEnabled ? t.soundMute : t.soundEnable}
            className="p-1.5 rounded-lg border transition shrink-0"
            style={{
              backgroundColor: cardAltBg,
              borderColor: soundEnabled ? accentColor : borderCol,
              color: soundEnabled ? accentColor : mutedCol,
            }}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          {/* Manager Emergency Siren Broadcast Button */}
          {canBroadcastSiren && onOpenSiren && (
            <button
              onClick={onOpenSiren}
              title={isRtl ? 'بث سرينة طوارئ للجميع' : 'Broadcast Emergency Siren'}
              aria-label={isRtl ? 'بث سرينة طوارئ للجميع' : 'Broadcast Emergency Siren'}
              className={`p-1.5 rounded-lg border transition shrink-0 ${
                hasActiveSiren
                  ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                  : isLight
                  ? 'bg-rose-50 border-rose-300 text-rose-600 hover:bg-rose-100'
                  : 'bg-rose-600/15 border-rose-500/50 text-rose-400 hover:bg-rose-600/25'
              }`}
            >
              <Siren className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Alerts Bell */}
          <button
            onClick={onOpenAlerts}
            className="relative p-1.5 rounded-lg border transition shrink-0"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
            title={isRtl ? 'التنبيهات' : 'Alerts'}
          >
            <Bell className="w-3.5 h-3.5" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-rose-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center animate-bounce">
                {alertCount}
              </span>
            )}
          </button>

          {/* User Switcher Quick Icon */}
          <button
            type="button"
            onClick={onSwitchUser}
            title={`${currentUser.name} — ${badge.label} (${t.switchUser})`}
            aria-label={t.switchUser}
            className="p-1.5 rounded-lg border transition shrink-0"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
          >
            <UserCheck className="w-3.5 h-3.5" />
          </button>

          {/* AI Assistant Quick Toggle Button (Two Colors: Emerald for Open, Rose for Closed) */}
          {onToggleAi && (
            <button
              type="button"
              onClick={onToggleAi}
              className={`relative flex items-center justify-center p-1.5 rounded-lg text-xs font-bold shadow-sm transition shrink-0 ${
                aiEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-1 ring-emerald-400/50'
                  : 'bg-rose-600 hover:bg-rose-500 text-white ring-1 ring-rose-400/50'
              }`}
              title={
                lang === 'en'
                  ? (aiEnabled ? 'AI Assistant is Open (click to close)' : 'AI Assistant is Closed (click to open)')
                  : (aiEnabled ? 'المساعد الذكي: مفتوح (انقر للقفل)' : 'المساعد الذكي: مقفل (انقر للفتح)')
              }
            >
              {aiEnabled ? (
                <Sparkles className="w-3.5 h-3.5 text-emerald-100 animate-pulse" />
              ) : (
                <Bot className="w-3.5 h-3.5 text-rose-100" />
              )}
              <span
                className={`absolute -top-0.5 -end-0.5 w-1.5 h-1.5 rounded-full ${
                  aiEnabled ? 'bg-white animate-ping' : 'bg-rose-200 opacity-70'
                }`}
              />
            </button>
          )}

          {onLogout && (
            <button
              onClick={onLogout}
              title={t.logoutTitle}
              aria-label={t.logoutTitle}
              className={`p-1.5 rounded-lg border transition shrink-0 ${
                isLight
                  ? 'border-rose-300 bg-rose-50 text-rose-600 hover:bg-rose-100'
                  : 'border-rose-500/40 bg-rose-600/15 text-rose-400 hover:bg-rose-600/25'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
