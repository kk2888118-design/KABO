import React, { useMemo, useState } from 'react';
import { Lang } from '../utils/i18n';
import { Palette, Check, Lock } from 'lucide-react';
import {
  EncyclopediaAppItem,
  getEncyclopediaColor,
  LAUNCHER_LAYOUTS,
  LauncherEncyclopediaStage,
  LauncherLayoutId,
} from './LauncherEncyclopedia';

export interface AppLauncherModule {
  id: string;
  title: string;
  desc: string;
  icon: React.ReactNode | string;
  badge?: string;
  statusLabel?: string;
  statusTone?: 'normal' | 'warning' | 'critical';
  allowedRoles?: string[];
  onClick: () => void;
}

export interface LauncherPreset {
  id: number;
  nameAr: string;
  nameEn: string;
  layout: 'grid-2' | 'grid-3' | 'grid-4' | 'grid-5' | 'list' | 'compact-list' | 'masonry';
  cardStyle: 'rounded' | 'sharp' | 'pill' | 'glass' | 'outline' | 'flat' | 'shadow-lg';
  themeBg: string;
  cardBg: string;
  textColor: string;
  accentColor: string;
  fontSize: 'text-sm' | 'text-base' | 'text-lg';
}

const LAYOUTS: LauncherPreset['layout'][] = [
  'grid-2',
  'grid-3',
  'grid-4',
  'grid-5',
  'list',
  'compact-list',
  'masonry',
];

const CARD_STYLES: LauncherPreset['cardStyle'][] = [
  'rounded',
  'sharp',
  'pill',
  'glass',
  'outline',
  'flat',
  'shadow-lg',
];

const LAUNCHER_THEMES = [
  { nameAr: 'أصفر دافئ', nameEn: 'Warm Sand', bg: '#FAF6E6', card: '#FFFFFF', text: '#1F2937', accent: '#B45309' },
  { nameAr: 'فاتح كلاسيكي', nameEn: 'Classic Light', bg: '#F3F4F6', card: '#FFFFFF', text: '#111827', accent: '#2563EB' },
  { nameAr: 'داكن ليلي', nameEn: 'Night Dark', bg: '#0F172A', card: '#1E293B', text: '#F8FAFC', accent: '#38BDF8' },
  { nameAr: 'أخضر صناعي', nameEn: 'Industrial Green', bg: '#ECFDF5', card: '#FFFFFF', text: '#064E3B', accent: '#059669' },
  { nameAr: 'رمادي فولاذي', nameEn: 'Steel Slate', bg: '#E5E7EB', card: '#F9FAFB', text: '#1F2937', accent: '#374151' },
  { nameAr: 'كحلي رسمي', nameEn: 'Official Navy', bg: '#EFF6FF', card: '#FFFFFF', text: '#1E3A8A', accent: '#1D4ED8' },
  { nameAr: 'كريمي مريح', nameEn: 'Soft Cream', bg: '#FFFBEB', card: '#FEF3C7', text: '#451A03', accent: '#D97706' },
  { nameAr: 'أسود عالي التباين', nameEn: 'High Contrast', bg: '#000000', card: '#111111', text: '#FFFFFF', accent: '#FACC15' },
];

export const LAUNCHER_50_PRESETS: LauncherPreset[] = Array.from({ length: 50 }, (_, i) => {
  const layout = LAYOUTS[i % LAYOUTS.length];
  const cardStyle = CARD_STYLES[Math.floor(i / 2) % CARD_STYLES.length];
  const theme = LAUNCHER_THEMES[i % LAUNCHER_THEMES.length];
  const fontSize: LauncherPreset['fontSize'] =
    i % 3 === 0 ? 'text-lg' : i % 3 === 1 ? 'text-base' : 'text-sm';

  return {
    id: i + 1,
    nameAr: `لانشر #${i + 1} - ${theme.nameAr} (${layout})`,
    nameEn: `Launcher #${i + 1} - ${theme.nameEn} (${layout})`,
    layout,
    cardStyle,
    themeBg: theme.bg,
    cardBg: theme.card,
    textColor: theme.text,
    accentColor: theme.accent,
    fontSize,
  };
});

const getLayoutClass = (layout: LauncherPreset['layout']): string => {
  switch (layout) {
    case 'grid-2':
      return 'grid grid-cols-1 sm:grid-cols-2 gap-3.5';
    case 'grid-3':
      return 'grid grid-cols-2 md:grid-cols-3 gap-3.5';
    case 'grid-4':
      return 'grid grid-cols-2 md:grid-cols-4 gap-3';
    case 'grid-5':
      return 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5';
    case 'list':
      return 'flex flex-col gap-2.5';
    case 'compact-list':
      return 'flex flex-col gap-1.5';
    case 'masonry':
      return 'columns-1 sm:columns-2 md:columns-3 gap-3.5 space-y-3.5';
  }
};

const getCardClass = (style: LauncherPreset['cardStyle']): string => {
  switch (style) {
    case 'rounded':
      return 'rounded-2xl border border-black/10 shadow-sm';
    case 'sharp':
      return 'rounded-none border-2 border-black/20';
    case 'pill':
      return 'rounded-full px-5 border border-black/10 shadow';
    case 'glass':
      return 'rounded-xl backdrop-blur-md border border-white/25 shadow-md';
    case 'outline':
      return 'rounded-xl border-2 bg-transparent';
    case 'flat':
      return 'rounded-lg border border-transparent';
    case 'shadow-lg':
      return 'rounded-2xl shadow-xl border border-black/10';
  }
};

import type { ThemeOption } from './SettingsView';

interface Launcher50SystemProps {
  currentUserRole: string;
  modules: AppLauncherModule[];
  savedLauncherId?: number;
  launcherLayout?: string;
  activeTheme?: ThemeOption;
  lang?: Lang;
  headerSlot?: React.ReactNode;
}

export const Launcher50System: React.FC<Launcher50SystemProps> = ({
  currentUserRole,
  modules,
  savedLauncherId = 1,
  launcherLayout = 'preset',
  activeTheme,
  lang = 'ar',
  headerSlot,
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const isFounder = currentUserRole === 'founder';

  const activeEncyclopediaLayout = useMemo(
    () =>
      launcherLayout && launcherLayout !== 'preset'
        ? LAUNCHER_LAYOUTS.find((l) => l.id === launcherLayout) || null
        : null,
    [launcherLayout]
  );

  const activePreset = useMemo(
    () => LAUNCHER_50_PRESETS.find((p) => p.id === savedLauncherId) || LAUNCHER_50_PRESETS[0],
    [savedLauncherId]
  );

  const visibleModules = useMemo(() => {
    return modules.filter((m) => {
      return (
        isFounder || !m.allowedRoles || m.allowedRoles.length === 0 || m.allowedRoles.includes(currentUserRole)
      );
    });
  }, [modules, currentUserRole, isFounder]);

  const isListMode =
    activePreset.layout === 'list' || activePreset.layout === 'compact-list';

  // Always honor the user's active App Theme (Light/Dark + accent) when provided so switching themes never leaves dark/invisible mismatches
  const canvasBg = activeTheme ? activeTheme.bg : activePreset.themeBg;
  const cardSurface = activeTheme ? activeTheme.card : activePreset.cardBg;
  const stageSurface = activeTheme ? activeTheme.cardAlt : '#0f172a';
  const textCol = activeTheme ? activeTheme.text : activePreset.textColor;
  const mutedCol = activeTheme ? activeTheme.muted : activePreset.textColor;
  const borderCol = activeTheme ? activeTheme.border : 'rgba(148,163,184,0.28)';
  const accentCol = activeTheme ? activeTheme.accent : activePreset.accentColor;
  const isDarkCanvas = activeTheme
    ? activeTheme.mode === 'dark'
    : activePreset.themeBg === '#0F172A' || activePreset.themeBg === '#000000';

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-full p-3 sm:p-5 transition-colors duration-300 space-y-4 rounded-2xl"
      style={{
        backgroundColor: canvasBg,
        color: textCol,
      }}
    >
      {/* Optional KPIs / Alerts slot above launcher */}
      {headerSlot && <div className="max-w-7xl mx-auto">{headerSlot}</div>}

      {/* Modules Grid / List */}
      {visibleModules.length === 0 ? (
        <div
          className="max-w-7xl mx-auto p-10 rounded-2xl border border-dashed text-center text-xs opacity-75"
          style={{ borderColor: accentCol, color: mutedCol }}
        >
          {isEn
            ? 'No modules available for your permissions.'
            : 'لا توجد أقسام أو أدوات متاحة لصلاحيات حسابك.'}
        </div>
      ) : activeEncyclopediaLayout ? (
        <div
          className="max-w-7xl mx-auto p-4 sm:p-5 rounded-2xl border shadow-xl transition-colors duration-300"
          style={{
            backgroundColor: stageSurface,
            borderColor: borderCol,
            color: textCol,
          }}
        >
          <LauncherEncyclopediaStage
            layoutId={activeEncyclopediaLayout.id as Exclude<LauncherLayoutId, 'preset'>}
            items={visibleModules.map<EncyclopediaAppItem>((mod, idx) => ({
              id: mod.id,
              name: mod.title,
              cat: mod.badge || (isEn ? 'Module' : 'قسم'),
              icon: mod.icon,
              color: getEncyclopediaColor(idx),
              desc: mod.desc,
              badge: mod.badge,
              statusLabel: mod.statusLabel,
              statusTone: mod.statusTone,
              onClick: mod.onClick,
            }))}
            lang={lang}
            accentColor={accentCol}
            activeTheme={activeTheme}
          />
        </div>
      ) : (
        <div className={`max-w-7xl mx-auto ${getLayoutClass(activePreset.layout)}`}>
          {visibleModules.map((mod) => {
            const isOutline = activePreset.cardStyle === 'outline';
            const statusColor =
              mod.statusTone === 'critical'
                ? '#ef4444'
                : mod.statusTone === 'warning'
                ? '#f59e0b'
                : '#10b981';
            return (
              <button
                key={mod.id}
                type="button"
                onClick={mod.onClick}
                className={`w-full ${isRtl ? 'text-right' : 'text-left'} p-3.5 sm:p-4 transition transform hover:scale-[1.015] break-inside-avoid ${getCardClass(
                  activePreset.cardStyle
                )} ${
                  isListMode ? 'flex items-center gap-3.5' : 'flex flex-col items-start gap-2.5'
                }`}
                style={{
                  backgroundColor: isOutline
                    ? 'transparent'
                    : activePreset.cardStyle === 'glass'
                    ? isDarkCanvas
                      ? 'rgba(30,41,59,0.72)'
                      : 'rgba(255,255,255,0.82)'
                    : cardSurface,
                  color: textCol,
                  borderColor: isOutline ? accentCol : borderCol,
                }}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className={`flex items-center gap-3 min-w-0 ${isListMode ? 'flex-1' : ''}`}>
                    {(() => {
                      const isImageIcon =
                        typeof mod.icon === 'string' &&
                        (mod.icon.startsWith('http') || mod.icon.startsWith('data:'));
                      return (
                        <div
                          className="flex items-center justify-center rounded-xl shrink-0 overflow-hidden"
                          style={{
                            width: isImageIcon ? (isListMode ? 52 : 62) : isListMode ? 40 : 46,
                            height: isImageIcon ? (isListMode ? 52 : 62) : isListMode ? 40 : 46,
                            backgroundColor: isImageIcon ? 'transparent' : `${accentCol}22`,
                            color: accentCol,
                          }}
                        >
                          {typeof mod.icon === 'string' ? (
                            isImageIcon ? (
                              <img src={mod.icon} alt={mod.title} className="w-full h-full rounded-xl object-cover" />
                            ) : (
                              <span className="text-xl">{mod.icon}</span>
                            )
                          ) : (
                            mod.icon
                          )}
                        </div>
                      );
                    })()}
                    {isListMode && (
                      <div className="min-w-0 flex-1">
                        <div className={`font-bold truncate ${activePreset.fontSize}`} style={{ color: textCol }}>
                          {mod.title}
                        </div>
                        {activePreset.layout !== 'compact-list' && (
                          <p className="text-[11px] line-clamp-1 mt-0.5" style={{ color: mutedCol }}>
                            {mod.desc}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {mod.badge && (
                      <span
                        className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${accentCol}1E`,
                          color: accentCol,
                        }}
                      >
                        {mod.badge}
                      </span>
                    )}
                    {mod.statusLabel && (
                      <span
                        className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${statusColor}22`,
                          color: statusColor,
                        }}
                      >
                        {mod.statusLabel}
                      </span>
                    )}
                  </div>
                </div>

                {!isListMode && (
                  <div className="w-full">
                    <div className={`font-bold leading-snug ${activePreset.fontSize}`} style={{ color: textCol }}>
                      {mod.title}
                    </div>
                    <p className="text-[11px] mt-1 line-clamp-2" style={{ color: mutedCol }}>
                      {mod.desc}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface LauncherSettingsCardProps {
  savedLauncherId: number;
  onSaveLauncherId?: (id: number) => void;
  canManage?: boolean;
  activeTheme: {
    card: string;
    cardAlt: string;
    border: string;
    text: string;
    muted: string;
    accent: string;
    accentText: string;
  };
  lang?: Lang;
}

const LAYOUT_LABELS: Record<LauncherPreset['layout'], { ar: string; en: string }> = {
  'grid-2': { ar: 'شبكة 2', en: 'Grid 2' },
  'grid-3': { ar: 'شبكة 3', en: 'Grid 3' },
  'grid-4': { ar: 'شبكة 4', en: 'Grid 4' },
  'grid-5': { ar: 'شبكة 5', en: 'Grid 5' },
  list: { ar: 'قائمة', en: 'List' },
  'compact-list': { ar: 'قائمة مدمجة', en: 'Compact' },
  masonry: { ar: 'متدرج', en: 'Masonry' },
};

export const LauncherSettingsCard: React.FC<LauncherSettingsCardProps> = ({
  savedLauncherId,
  onSaveLauncherId,
  canManage = false,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [layoutFilter, setLayoutFilter] = useState<'all' | LauncherPreset['layout']>('all');

  const activePreset = useMemo(
    () => LAUNCHER_50_PRESETS.find((p) => p.id === savedLauncherId) || LAUNCHER_50_PRESETS[0],
    [savedLauncherId]
  );

  const filteredPresets = useMemo(
    () =>
      layoutFilter === 'all'
        ? LAUNCHER_50_PRESETS
        : LAUNCHER_50_PRESETS.filter((p) => p.layout === layoutFilter),
    [layoutFilter]
  );

  const handleSelect = (id: number) => {
    if (!canManage || !onSaveLauncherId) return;
    onSaveLauncherId(id);
  };

  return (
    <div
      className="space-y-4 border p-4 sm:p-5 rounded-2xl shadow-lg transition-all duration-300"
      style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
    >
      {/* Header */}
      <div
        className="flex flex-wrap items-start sm:items-center justify-between gap-3 border-b pb-3"
        style={{ borderColor: activeTheme.border }}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Palette className="w-5 h-5" style={{ color: activeTheme.accent }} />
            <h3 className="font-bold text-sm sm:text-base" style={{ color: activeTheme.text }}>
              {isEn
                ? 'Home Screen Launcher (50 Presets)'
                : 'لانشر الشاشة الرئيسية (50 تصميماً جاهزاً)'}
            </h3>
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-bold"
              style={{ backgroundColor: `${activeTheme.accent}22`, color: activeTheme.accent }}
            >
              #{activePreset.id} • {isEn ? LAYOUT_LABELS[activePreset.layout].en : LAYOUT_LABELS[activePreset.layout].ar}
            </span>
          </div>
          <p className="text-[11px]" style={{ color: activeTheme.muted }}>
            {isEn
              ? `Current: ${activePreset.nameEn}. Changes apply immediately to the home dashboard.`
              : `اللانشر النشط حالياً: ${activePreset.nameAr}. يُطبّق التغيير فوراً على الشاشة الرئيسية.`}
          </p>
        </div>

        {!canManage && (
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold"
            style={{
              backgroundColor: activeTheme.cardAlt,
              borderColor: activeTheme.border,
              color: activeTheme.muted,
            }}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{isEn ? 'View only (needs Edit Settings)' : 'عرض فقط (يتطلب صلاحية تعديل الإعدادات)'}</span>
          </span>
        )}
      </div>

      {/* Live Mini Preview of Active Launcher */}
      <div
        className="p-3 rounded-xl border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
        style={{
          backgroundColor: activePreset.themeBg,
          color: activePreset.textColor,
          borderColor: `${activePreset.accentColor}55`,
        }}
      >
        <div className="space-y-0.5">
          <div className="text-[10px] font-bold uppercase opacity-75">
            {isEn ? 'Active Launcher Preview' : 'معاينة اللانشر النشط'}
          </div>
          <div className="text-xs font-extrabold">
            {isEn ? activePreset.nameEn : activePreset.nameAr}
          </div>
          <div className="text-[10px] opacity-75">
            {isEn
              ? `Style: ${activePreset.cardStyle} • Font: ${activePreset.fontSize}`
              : `نمط البطاقة: ${activePreset.cardStyle} • الخط: ${activePreset.fontSize}`}
          </div>
        </div>
        <div
          className={`min-w-[160px] ${
            activePreset.layout === 'list' || activePreset.layout === 'compact-list'
              ? 'flex flex-col gap-1'
              : activePreset.layout === 'grid-2'
              ? 'grid grid-cols-2 gap-1'
              : activePreset.layout === 'grid-3'
              ? 'grid grid-cols-3 gap-1'
              : 'grid grid-cols-4 gap-1'
          }`}
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-5 px-1.5 flex items-center gap-1 ${
                activePreset.cardStyle === 'sharp'
                  ? 'rounded-none border border-black/30'
                  : activePreset.cardStyle === 'pill'
                  ? 'rounded-full border border-black/15'
                  : 'rounded-md border border-black/15'
              }`}
              style={{
                backgroundColor:
                  activePreset.cardStyle === 'outline' ? 'transparent' : activePreset.cardBg,
                borderColor:
                  activePreset.cardStyle === 'outline' ? activePreset.accentColor : undefined,
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activePreset.accentColor }}
              />
              <span
                className="h-1 flex-1 rounded-full opacity-50"
                style={{ backgroundColor: activePreset.textColor }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Layout Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setLayoutFilter('all')}
          className="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition"
          style={
            layoutFilter === 'all'
              ? {
                  backgroundColor: activeTheme.accent,
                  color: activeTheme.accentText,
                  borderColor: activeTheme.accent,
                }
              : {
                  backgroundColor: activeTheme.cardAlt,
                  color: activeTheme.muted,
                  borderColor: activeTheme.border,
                }
          }
        >
          {isEn ? `All (${LAUNCHER_50_PRESETS.length})` : `الكل (${LAUNCHER_50_PRESETS.length})`}
        </button>
        {LAYOUTS.map((layout) => {
          const isActive = layoutFilter === layout;
          return (
            <button
              key={layout}
              type="button"
              onClick={() => setLayoutFilter(layout)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition"
              style={
                isActive
                  ? {
                      backgroundColor: activeTheme.accent,
                      color: activeTheme.accentText,
                      borderColor: activeTheme.accent,
                    }
                  : {
                      backgroundColor: activeTheme.cardAlt,
                      color: activeTheme.muted,
                      borderColor: activeTheme.border,
                    }
              }
            >
              {isEn ? LAYOUT_LABELS[layout].en : LAYOUT_LABELS[layout].ar}
            </button>
          );
        })}
      </div>

      {/* 50 Launcher Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-10 gap-2 max-h-80 overflow-y-auto p-1">
        {filteredPresets.map((preset) => {
          const isSelected = preset.id === activePreset.id;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={!canManage}
              onClick={() => handleSelect(preset.id)}
              title={isEn ? preset.nameEn : preset.nameAr}
              className={`relative p-2.5 rounded-xl text-xs font-bold border-2 transition ${
                canManage ? 'hover:scale-[1.03] cursor-pointer' : 'opacity-80 cursor-not-allowed'
              } ${isSelected ? 'ring-2 ring-offset-1' : 'border-black/15'}`}
              style={{
                backgroundColor: preset.themeBg,
                color: preset.textColor,
                borderColor: isSelected ? preset.accentColor : undefined,
              }}
            >
              {isSelected && (
                <span
                  className="absolute -top-1.5 -end-1.5 w-4 h-4 rounded-full flex items-center justify-center text-white shadow"
                  style={{ backgroundColor: preset.accentColor }}
                >
                  <Check className="w-2.5 h-2.5" />
                </span>
              )}
              <div className="font-black">#{preset.id}</div>
              <div className="text-[9px] opacity-80 truncate">
                {isEn ? LAYOUT_LABELS[preset.layout].en : LAYOUT_LABELS[preset.layout].ar}
              </div>
              <div
                className="h-1 rounded-full mt-1.5"
                style={{ backgroundColor: preset.accentColor }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

