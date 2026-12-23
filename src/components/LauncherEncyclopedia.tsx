import React, { useMemo, useState } from 'react';
import { Lang } from '../utils/i18n';
import { Check, ChevronLeft, ChevronRight, Lock, Search, Terminal as TerminalIcon } from 'lucide-react';

export type LauncherLayoutId =
  | 'preset'
  | 'classic'
  | 'bento'
  | 'spotlight'
  | 'sidebar'
  | 'dock'
  | 'tabs'
  | 'metro'
  | 'ios'
  | 'minimal'
  | 'terminal'
  | 'radial'
  | 'kanban'
  | 'carousel'
  | 'glass'
  | 'senior'
  | 'windows'
  | 'compact'
  | 'cards_detail'
  | 'neumorphic'
  | 'brutal'
  | 'cyber';

export interface LauncherLayoutDef {
  id: Exclude<LauncherLayoutId, 'preset'>;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

export const LAUNCHER_LAYOUTS: LauncherLayoutDef[] = [
  { id: 'classic', titleAr: '1. الشبكي الكلاسيكي (Classic Grid)', titleEn: '1. Classic Grid', descAr: 'مصفوفة أيقونات متساوية سهلة التصفح', descEn: 'Balanced grid of icons easy to browse' },
  { id: 'bento', titleAr: '2. بطاقات بينتو (Bento Grid)', titleEn: '2. Bento Grid', descAr: 'بطاقات بأحجام متفاوتة لإبراز الأدوات الأهم', descEn: 'Varied card sizes highlighting key modules' },
  { id: 'spotlight', titleAr: '3. لوحة الأوامر السريعة (Command Palette)', titleEn: '3. Command Palette', descAr: 'واجهة بحث فوري مع اختصارات لوحة المفاتيح', descEn: 'Instant command search with shortcuts' },
  { id: 'sidebar', titleAr: '4. الشريط الجانبي (Sidebar + View)', titleEn: '4. Sidebar + View', descAr: 'قائمة تنقل جانبية مع منطقة عرض رئيسية', descEn: 'Side navigation list with main preview panel' },
  { id: 'dock', titleAr: '5. الشريط السفلي العائم (macOS Dock)', titleEn: '5. Floating Dock', descAr: 'شريط أيقونات سفلي يتكبر عند التمرير', descEn: 'Floating bottom icon dock with hover zoom' },
  { id: 'tabs', titleAr: '6. التبويبات المصنفة (Categorized Tabs)', titleEn: '6. Categorized Tabs', descAr: 'تصفية الأدوات حسب القسم', descEn: 'Filter modules by category tabs' },
  { id: 'metro', titleAr: '7. المربعات الحية (Windows Metro Tiles)', titleEn: '7. Metro Tiles', descAr: 'مربعات ملونة متلاصقة بنمط ويندوز', descEn: 'Colorful tiled blocks in Metro style' },
  { id: 'ios', titleAr: '8. أسلوب iOS (Squircle Icons)', titleEn: '8. iOS Squircle Icons', descAr: 'أيقونات دائرية الحواف بخلفية ملونة', descEn: 'Rounded squircle app icons with color fills' },
  { id: 'minimal', titleAr: '9. القائمة العمودية البسيطة (Minimalist List)', titleEn: '9. Minimalist List', descAr: 'قائمة طولية نظيفة للوصول السريع', descEn: 'Clean vertical list for fast access' },
  { id: 'terminal', titleAr: '10. واجهة سطر الأوامر (CLI Terminal)', titleEn: '10. CLI Terminal', descAr: 'تشغيل التطبيقات بكتابة الرقم أو الأمر', descEn: 'Launch modules by typing number or command' },
  { id: 'radial', titleAr: '11. القائمة الدائرية (Radial Wheel)', titleEn: '11. Radial Wheel', descAr: 'توزيع الأيقونات حول نقطة مركزية', descEn: 'Icons arranged around a central hub' },
  { id: 'kanban', titleAr: '12. أعمدة كانبان (Kanban Columns)', titleEn: '12. Kanban Columns', descAr: 'تجميع التطبيقات في أعمدة حسب التصنيف', descEn: 'Modules grouped into columns by category' },
  { id: 'carousel', titleAr: '13. البطاقات الأفقية (Horizontal Carousel)', titleEn: '13. Horizontal Carousel', descAr: 'تمرير أفقي لبطاقات كبيرة بتفاصيل كاملة', descEn: 'Horizontally scrollable detail cards' },
  { id: 'glass', titleAr: '14. التصميم الزجاجي (Glassmorphism)', titleEn: '14. Glassmorphism', descAr: 'بطاقات شفافة ضبابية فوق خلفية متدرجة', descEn: 'Frosted glass cards over a gradient backdrop' },
  { id: 'senior', titleAr: '15. أزرار كبيرة عالية التباين (Accessible)', titleEn: '15. Accessible Large Buttons', descAr: 'أزرار ضخمة واضحة وسهلة الضغط', descEn: 'Oversized high-contrast buttons' },
  { id: 'windows', titleAr: '16. سطح مكتب ويندوز (Start Menu)', titleEn: '16. Windows Start Menu', descAr: 'قائمة ابدأ مع شريط مهام سفلي', descEn: 'Start menu panel with bottom taskbar' },
  { id: 'compact', titleAr: '17. القائمة المدمجة (Compact Pills)', titleEn: '17. Compact Pills', descAr: 'أزرار صغيرة لاستيعاب عشرات الروابط', descEn: 'Compact pill buttons for high density' },
  { id: 'cards_detail', titleAr: '18. بطاقات وصفية (Service Cards)', titleEn: '18. Service Cards', descAr: 'كل أداة مع شرح وظيفتها وزر تشغيل', descEn: 'Detailed cards with description and launch button' },
  { id: 'neumorphic', titleAr: '19. التصميم الناعم البارز (Neumorphism)', titleEn: '19. Neumorphism', descAr: 'بطاقات ناعمة بظلال بارزة وغائرة مريحة', descEn: 'Soft extruded cards with dual shadows' },
  { id: 'brutal', titleAr: '20. الجريء الحاد (Neo-Brutalism)', titleEn: '20. Neo-Brutalism', descAr: 'ألوان قوية وإطارات سوداء سميكة مع ظل صلب', descEn: 'Bold yellow cards with thick black borders' },
  { id: 'cyber', titleAr: '21. السايبر المستقبلي (Cyberpunk HUD)', titleEn: '21. Cyberpunk HUD', descAr: 'إطارات متوهجة وزوايا مقصوصة بنمط خيال علمي', descEn: 'Glowing cyan clipped cards in HUD style' },
];

export interface EncyclopediaAppItem {
  id: string;
  name: string;
  cat: string;
  icon: React.ReactNode | string;
  color: string;
  desc: string;
  badge?: string;
  statusLabel?: string;
  statusTone?: 'normal' | 'warning' | 'critical';
  onClick: () => void;
}

const PREVIEW_COLORS = [
  '#0284c7',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#dc2626',
  '#2563eb',
  '#db2777',
  '#475569',
  '#0d9488',
  '#6366f1',
  '#ea580c',
  '#16a34a',
];

export const ENCYCLOPEDIA_SAMPLE_APPS: Array<{
  id: string;
  nameAr: string;
  nameEn: string;
  catAr: string;
  catEn: string;
  icon: string;
  color: string;
  descAr: string;
  descEn: string;
}> = [
  { id: 's-1', nameAr: 'المراقبة', nameEn: 'Monitoring', catAr: 'تشغيل', catEn: 'Ops', icon: '📊', color: '#0284c7', descAr: 'لوحة المؤشرات الحية', descEn: 'Live KPI dashboard' },
  { id: 's-2', nameAr: 'المحاكاة', nameEn: 'Simulation', catAr: 'هندسة', catEn: 'Eng', icon: '🧪', color: '#7c3aed', descAr: 'حسابات الضغوط والتدفق', descEn: 'Pressure & flow calcs' },
  { id: 's-3', nameAr: 'التقارير', nameEn: 'Reports', catAr: 'إدارة', catEn: 'Admin', icon: '📑', color: '#059669', descAr: 'سجلات التشغيل اليومية', descEn: 'Daily operational logs' },
  { id: 's-4', nameAr: 'الصيانة', nameEn: 'Maintenance', catAr: 'تشغيل', catEn: 'Ops', icon: '🛠️', color: '#d97706', descAr: 'جدولة الفحص الدوري', descEn: 'Periodic checks schedule' },
  { id: 's-5', nameAr: 'المخزون', nameEn: 'Inventory', catAr: 'إدارة', catEn: 'Admin', icon: '📦', color: '#dc2626', descAr: 'قطع الغيار والمواد', descEn: 'Spare parts & stock' },
  { id: 's-6', nameAr: 'المكتبة الرقمية', nameEn: 'Digital Library', catAr: 'معرفة', catEn: 'Knowledge', icon: '📚', color: '#f59e0b', descAr: 'كتب ومراجع التحلية', descEn: 'Desalination manuals & books' },
  { id: 's-7', nameAr: 'التنبيهات', nameEn: 'Alerts', catAr: 'نظام', catEn: 'System', icon: '🔔', color: '#db2777', descAr: 'سجل الأعطال والإنذار', descEn: 'Faults & alarm log' },
  { id: 's-8', nameAr: 'الإعدادات', nameEn: 'Settings', catAr: 'نظام', catEn: 'System', icon: '⚙️', color: '#475569', descAr: 'تهيئة الخادم والربط', descEn: 'System configuration' },
  { id: 's-9', nameAr: 'الخرائط', nameEn: 'Maps', catAr: 'تشغيل', catEn: 'Ops', icon: '🗺️', color: '#0d9488', descAr: 'تتبع المواقع الميدانية', descEn: 'Field sites tracking' },
  { id: 's-10', nameAr: 'الأرشفة', nameEn: 'Archive', catAr: 'إدارة', catEn: 'Admin', icon: '🗄️', color: '#6366f1', descAr: 'مستندات وملفات النظام', descEn: 'System documents' },
  { id: 's-11', nameAr: 'الدعم الفني', nameEn: 'Support', catAr: 'نظام', catEn: 'System', icon: '🎧', color: '#ea580c', descAr: 'تذاكر المساعدة الفورية', descEn: 'Live support tickets' },
  { id: 's-12', nameAr: 'التحليلات', nameEn: 'Analytics', catAr: 'هندسة', catEn: 'Eng', icon: '📈', color: '#16a34a', descAr: 'رسوم بيانية متقدمة', descEn: 'Advanced charts' },
];

export const getEncyclopediaColor = (idx: number) => PREVIEW_COLORS[idx % PREVIEW_COLORS.length];

import type { ThemeOption } from './SettingsView';

interface LauncherEncyclopediaStageProps {
  layoutId: Exclude<LauncherLayoutId, 'preset'>;
  items: EncyclopediaAppItem[];
  lang?: Lang;
  accentColor?: string;
  activeTheme?: ThemeOption;
}

export const LauncherEncyclopediaStage: React.FC<LauncherEncyclopediaStageProps> = ({
  layoutId,
  items,
  lang = 'ar',
  accentColor = '#38bdf8',
  activeTheme,
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const isLight = activeTheme?.mode === 'light';
  const surface = activeTheme?.card || '#0f172a';
  const surfaceAlt = activeTheme?.cardAlt || '#020617';
  const textCol = activeTheme?.text || '#f1f5f9';
  const mutedCol = activeTheme?.muted || '#94a3b8';
  const borderCol = activeTheme?.border || 'rgba(255,255,255,0.12)';
  const accCol = activeTheme?.accent || accentColor;
  const accText = activeTheme?.accentText || '#ffffff';

  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [sidebarActiveId, setSidebarActiveId] = useState<string>(items[0]?.id || '');
  const [terminalCmd, setTerminalCmd] = useState('');
  const [terminalMsg, setTerminalMsg] = useState('');

  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.cat))),
    [items]
  );

  const renderIcon = (icon: React.ReactNode | string, sizeClass = 'text-2xl') => {
    if (typeof icon === 'string') {
      if (icon.startsWith('http') || icon.startsWith('data:')) {
        return <img src={icon} alt="" className="w-12 h-12 rounded-xl object-cover" />;
      }
      return <span className={sizeClass}>{icon}</span>;
    }
    return <span className="flex items-center justify-center">{icon}</span>;
  };

  if (items.length === 0) {
    return (
      <div
        className="py-12 text-center text-xs border border-dashed rounded-xl"
        style={{ borderColor: borderCol, color: mutedCol }}
      >
        {isEn ? 'No matching modules found.' : 'لا توجد تطبيقات أو أقسام مطابقة للبحث.'}
      </div>
    );
  }

  switch (layoutId) {
    case 'classic':
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 text-center">
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className="border rounded-xl p-4 transition hover:-translate-y-1 flex flex-col items-center gap-2"
              style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${app.color}26`, color: app.color }}
              >
                {renderIcon(app.icon)}
              </div>
              <div className="font-bold text-xs leading-snug" style={{ color: textCol }}>{app.name}</div>
              <div className="text-[10px]" style={{ color: mutedCol }}>{app.cat}</div>
            </button>
          ))}
        </div>
      );

    case 'bento':
      return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {items.map((app, i) => {
            const isHero = i === 0;
            const isWide = i === 3;
            return (
              <button
                key={app.id}
                type="button"
                onClick={app.onClick}
                className={`border rounded-2xl p-4 transition hover:-translate-y-0.5 flex flex-col justify-between gap-2 ${
                  isRtl ? 'text-right' : 'text-left'
                } ${isHero ? 'col-span-2 row-span-2 justify-center' : isWide ? 'col-span-2' : ''}`}
                style={{
                  backgroundColor: isHero ? `${app.color}18` : surface,
                  borderColor: isHero ? `${app.color}66` : borderCol,
                  color: textCol,
                }}
              >
                <div
                  className={`${isHero ? 'w-14 h-14' : 'w-10 h-10'} rounded-xl flex items-center justify-center`}
                  style={{ backgroundColor: `${app.color}28`, color: app.color }}
                >
                  {renderIcon(app.icon, isHero ? 'text-3xl' : 'text-xl')}
                </div>
                <div>
                  <div className={`font-extrabold ${isHero ? 'text-lg' : 'text-xs'}`} style={{ color: textCol }}>
                    {app.name}
                  </div>
                  <div className="text-[11px] line-clamp-2 mt-0.5" style={{ color: mutedCol }}>
                    {app.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      );

    case 'spotlight':
      return (
        <div
          className="max-w-xl mx-auto border rounded-2xl overflow-hidden shadow-xl"
          style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
        >
          <div
            className="px-4 py-2.5 border-b flex items-center justify-between text-[11px]"
            style={{ borderColor: borderCol, color: mutedCol }}
          >
            <span>{isEn ? 'Quick Command Palette' : 'لوحة الأوامر السريعة'}</span>
            <span
              className="px-2 py-0.5 rounded font-mono text-[10px]"
              style={{ backgroundColor: surfaceAlt, color: textCol }}
            >
              Ctrl + K
            </span>
          </div>
          <div className="divide-y max-h-80 overflow-y-auto" style={{ borderColor: borderCol }}>
            {items.map((app, i) => (
              <button
                key={app.id}
                type="button"
                onClick={app.onClick}
                className={`w-full px-4 py-3 flex items-center justify-between gap-3 transition hover:opacity-90 ${
                  isRtl ? 'text-right' : 'text-left'
                }`}
                style={{ color: textCol, borderColor: borderCol }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span style={{ color: app.color }}>{renderIcon(app.icon, 'text-xl')}</span>
                  <div className="min-w-0">
                    <div className="font-bold text-xs truncate" style={{ color: textCol }}>{app.name}</div>
                    <div className="text-[10px] truncate" style={{ color: mutedCol }}>{app.desc}</div>
                  </div>
                </div>
                <span
                  className="px-2 py-0.5 rounded border text-[10px] font-mono shrink-0"
                  style={{ borderColor: borderCol, color: mutedCol }}
                >
                  ⌘{i + 1}
                </span>
              </button>
            ))}
          </div>
        </div>
      );

    case 'sidebar': {
      const current = items.find((a) => a.id === sidebarActiveId) || items[0];
      return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 min-h-[300px]">
          <div
            className="border rounded-xl p-2 flex flex-col gap-1 max-h-80 overflow-y-auto"
            style={{ backgroundColor: surface, borderColor: borderCol }}
          >
            {items.map((app) => {
              const isAct = app.id === current.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSidebarActiveId(app.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition border ${
                    isRtl ? 'text-right' : 'text-left'
                  }`}
                  style={
                    isAct
                      ? { backgroundColor: `${accCol}22`, color: accCol, borderColor: `${accCol}66` }
                      : { color: mutedCol, borderColor: 'transparent' }
                  }
                >
                  <span style={{ color: app.color }}>{renderIcon(app.icon, 'text-base')}</span>
                  <span className="truncate">{app.name}</span>
                </button>
              );
            })}
          </div>
          <div
            className="md:col-span-3 border rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3"
            style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg"
              style={{ backgroundColor: `${current.color}28`, color: current.color }}
            >
              {renderIcon(current.icon, 'text-4xl')}
            </div>
            <h4 className="text-lg font-extrabold" style={{ color: textCol }}>{current.name}</h4>
            <p className="text-xs max-w-md" style={{ color: mutedCol }}>{current.desc}</p>
            <button
              type="button"
              onClick={current.onClick}
              className="px-5 py-2 rounded-xl font-bold text-xs text-white shadow-lg transition hover:opacity-90"
              style={{ backgroundColor: current.color || accCol }}
              data-keep-white="true"
            >
              {isEn ? 'Open Module' : 'فتح القسم / الأداة'}
            </button>
          </div>
        </div>
      );
    }

    case 'dock':
      return (
        <div className="flex flex-col justify-between items-center min-h-[300px] gap-6 py-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full">
            {items.slice(0, 4).map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={app.onClick}
                className="p-3 rounded-xl border text-xs font-bold transition hover:opacity-90"
                style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
              >
                {app.name}
              </button>
            ))}
          </div>
          <div
            className="flex flex-wrap items-center justify-center gap-3 backdrop-blur-md border px-5 py-3.5 rounded-3xl shadow-xl"
            style={{
              backgroundColor: isLight ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.08)',
              borderColor: borderCol,
            }}
          >
            {items.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={app.onClick}
                title={app.name}
                className="group flex flex-col items-center gap-1 transition-transform duration-200 hover:scale-125 hover:-translate-y-2"
              >
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-md"
                  style={{ backgroundColor: app.color }}
                  data-keep-white="true"
                >
                  {renderIcon(app.icon, 'text-xl')}
                </div>
                <span className="text-[9px] max-w-[54px] truncate font-semibold" style={{ color: textCol }}>
                  {app.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      );

    case 'tabs': {
      const effectiveCat = selectedCat === 'ALL' || categories.includes(selectedCat) ? selectedCat : 'ALL';
      const filtered = effectiveCat === 'ALL' ? items : items.filter((a) => a.cat === effectiveCat);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCat('ALL')}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold border transition"
              style={
                effectiveCat === 'ALL'
                  ? { backgroundColor: accCol, color: accText, borderColor: accCol }
                  : { backgroundColor: surface, color: textCol, borderColor: borderCol }
              }
            >
              {isEn ? `All (${items.length})` : `الكل (${items.length})`}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold border transition"
                style={
                  effectiveCat === cat
                    ? { backgroundColor: accCol, color: accText, borderColor: accCol }
                    : { backgroundColor: surface, color: textCol, borderColor: borderCol }
                }
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filtered.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={app.onClick}
                className="border rounded-xl p-4 text-center flex flex-col items-center gap-2 transition hover:-translate-y-0.5"
                style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
              >
                <span style={{ color: app.color }}>{renderIcon(app.icon)}</span>
                <span className="font-bold text-xs" style={{ color: textCol }}>{app.name}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }

    case 'metro':
      return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {items.map((app, i) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              data-keep-white="true"
              className={`min-h-[96px] p-4 rounded-sm text-white font-bold flex flex-col justify-between transition hover:brightness-110 ${
                isRtl ? 'text-right' : 'text-left'
              } ${i === 1 || i === 4 ? 'col-span-2' : ''}`}
              style={{ backgroundColor: app.color }}
            >
              <div className="opacity-95">{renderIcon(app.icon)}</div>
              <div className="text-xs font-extrabold">{app.name}</div>
            </button>
          ))}
        </div>
      );

    case 'ios':
      return (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4 text-center">
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className="flex flex-col items-center gap-2 group"
            >
              <div
                className="w-16 h-16 rounded-[20px] flex items-center justify-center text-white shadow-lg transition group-hover:scale-105"
                style={{ backgroundColor: app.color }}
                data-keep-white="true"
              >
                {renderIcon(app.icon, 'text-3xl')}
              </div>
              <span className="text-xs font-semibold line-clamp-1" style={{ color: textCol }}>
                {app.name}
              </span>
            </button>
          ))}
        </div>
      );

    case 'minimal':
      return (
        <div
          className="max-w-2xl mx-auto divide-y rounded-2xl border overflow-hidden"
          style={{ backgroundColor: surface, borderColor: borderCol }}
        >
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className={`w-full px-4 py-3 flex items-center justify-between gap-3 transition hover:opacity-90 ${
                isRtl ? 'text-right' : 'text-left'
              }`}
              style={{ color: textCol, borderColor: borderCol }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span style={{ color: app.color }}>{renderIcon(app.icon, 'text-lg')}</span>
                <div className="min-w-0">
                  <div className="font-bold text-xs truncate" style={{ color: textCol }}>{app.name}</div>
                  <div className="text-[10px] truncate" style={{ color: mutedCol }}>{app.desc}</div>
                </div>
              </div>
              <span
                className="text-[10px] px-2 py-0.5 rounded border shrink-0"
                style={{ backgroundColor: surfaceAlt, borderColor: borderCol, color: mutedCol }}
              >
                {app.cat}
              </span>
            </button>
          ))}
        </div>
      );

    case 'terminal': {
      const handleTerminalSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const raw = terminalCmd.trim();
        const num = Number(raw);
        if (Number.isInteger(num) && num >= 1 && num <= items.length) {
          const target = items[num - 1];
          setTerminalMsg(`> Launching [${num}] ${target.name}...`);
          target.onClick();
        } else {
          const found = items.find((a) => a.name.toLowerCase().includes(raw.toLowerCase()));
          if (found) {
            setTerminalMsg(`> Launching ${found.name}...`);
            found.onClick();
          } else {
            setTerminalMsg(`> Command not found: "${raw}"`);
          }
        }
        setTerminalCmd('');
      };
      return (
        <div
          dir="ltr"
          className="bg-slate-950 border border-emerald-700/70 rounded-xl p-4 font-mono text-xs text-emerald-400 space-y-3"
          style={{ backgroundColor: '#020617', color: '#34d399' }}
        >
          <div className="flex items-center gap-2 text-emerald-300 font-bold border-b border-emerald-900/70 pb-2">
            <TerminalIcon className="w-4 h-4" />
            <span>RO.KABO@launcher:~$ list --modules</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto">
            {items.map((app, i) => (
              <button
                key={app.id}
                type="button"
                onClick={app.onClick}
                className="text-left px-2 py-1 rounded hover:bg-emerald-950/70 transition flex items-center gap-2"
              >
                <span className="text-emerald-600">[{String(i + 1).padStart(2, '0')}]</span>
                <span className="text-emerald-300 font-bold truncate">{app.name}</span>
                <span className="text-emerald-700 truncate text-[10px]">— {app.cat}</span>
              </button>
            ))}
          </div>
          {terminalMsg && <div className="text-amber-300 text-[11px]">{terminalMsg}</div>}
          <form onSubmit={handleTerminalSubmit} className="flex items-center gap-2 border-t border-emerald-900/70 pt-2">
            <span className="text-emerald-500">&gt;</span>
            <input
              type="text"
              value={terminalCmd}
              onChange={(e) => setTerminalCmd(e.target.value)}
              placeholder={isEn ? 'Type number (1-12) or name and press Enter' : 'Type number or name & press Enter'}
              className="flex-1 bg-transparent text-emerald-200 focus:outline-none text-xs placeholder:text-emerald-800"
            />
          </form>
        </div>
      );
    }

    case 'radial': {
      const wheelItems = items.slice(0, 10);
      return (
        <div className="flex flex-col items-center py-4">
          <div
            className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-full border border-dashed flex items-center justify-center"
            style={{ borderColor: borderCol }}
          >
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center font-extrabold text-xs shadow-xl z-10 text-center px-1"
              style={{ backgroundColor: accCol, color: accText }}
            >
              RO. KABO
            </div>
            {wheelItems.map((app, i) => {
              const angle = (i / wheelItems.length) * Math.PI * 2 - Math.PI / 2;
              const x = 50 + Math.cos(angle) * 41;
              const y = 50 + Math.sin(angle) * 41;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={app.onClick}
                  title={app.name}
                  className="absolute w-12 h-12 -translate-x-1/2 -translate-y-1/2 rounded-full border hover:scale-115 flex items-center justify-center shadow-lg transition"
                  style={{ left: `${x}%`, top: `${y}%`, color: app.color, backgroundColor: surface, borderColor: borderCol }}
                >
                  {renderIcon(app.icon, 'text-xl')}
                </button>
              );
            })}
          </div>
          {items.length > 10 && (
            <div className="flex flex-wrap justify-center gap-1.5 mt-4">
              {items.slice(10).map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={app.onClick}
                  className="px-2.5 py-1 rounded-full border text-[11px] font-semibold"
                  style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
                >
                  {app.name}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    case 'kanban':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {categories.map((cat) => {
            const colApps = items.filter((a) => a.cat === cat);
            return (
              <div
                key={cat}
                className="border rounded-xl p-3 flex flex-col gap-2"
                style={{ backgroundColor: surface, borderColor: borderCol }}
              >
                <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: borderCol }}>
                  <span className="font-bold text-xs" style={{ color: accCol }}>{cat}</span>
                  <span
                    className="text-[10px] px-1.5 py-0.5 rounded font-bold"
                    style={{ backgroundColor: surfaceAlt, color: mutedCol }}
                  >
                    {colApps.length}
                  </span>
                </div>
                {colApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={app.onClick}
                    className={`p-2.5 rounded-lg border flex items-center gap-2.5 transition hover:opacity-90 ${
                      isRtl ? 'text-right' : 'text-left'
                    }`}
                    style={{ backgroundColor: surfaceAlt, borderColor: borderCol, color: textCol }}
                  >
                    <span style={{ color: app.color }}>{renderIcon(app.icon, 'text-lg')}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-xs truncate" style={{ color: textCol }}>{app.name}</div>
                      <div className="text-[10px] truncate" style={{ color: mutedCol }}>{app.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      );

    case 'carousel':
      return (
        <div className="flex gap-3.5 overflow-x-auto pb-3 snap-x">
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className={`min-w-[230px] max-w-[250px] shrink-0 snap-start border rounded-2xl p-5 flex flex-col justify-between gap-4 transition ${
                isRtl ? 'text-right' : 'text-left'
              }`}
              style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
            >
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white"
                style={{ backgroundColor: app.color }}
                data-keep-white="true"
              >
                {renderIcon(app.icon)}
              </div>
              <div>
                <div className="font-extrabold text-sm" style={{ color: textCol }}>{app.name}</div>
                <p className="text-[11px] mt-1 line-clamp-2" style={{ color: mutedCol }}>{app.desc}</p>
              </div>
              <span
                className="text-[10px] font-bold px-2.5 py-1 rounded-full self-start"
                style={{ backgroundColor: `${app.color}22`, color: app.color }}
              >
                {isEn ? 'Open' : 'فتح'}
              </span>
            </button>
          ))}
        </div>
      );

    case 'glass':
      return (
        <div
          className="p-5 rounded-2xl grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5"
          style={{ background: 'linear-gradient(135deg, #1d4ed8, #7e22ce, #db2777)' }}
          data-keep-white="true"
        >
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className="bg-white/15 backdrop-blur-md border border-white/30 hover:bg-white/25 rounded-2xl p-4 text-center flex flex-col items-center gap-2 text-white shadow-lg transition"
            >
              <span>{renderIcon(app.icon)}</span>
              <span className="font-bold text-xs">{app.name}</span>
              <span className="text-[10px] opacity-80">{app.cat}</span>
            </button>
          ))}
        </div>
      );

    case 'senior':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className="p-5 rounded-2xl bg-slate-950 text-white border-2 border-yellow-400 hover:bg-yellow-400 hover:text-black flex items-center gap-4 transition font-black text-base sm:text-lg"
              style={isLight ? { backgroundColor: '#111827', color: '#ffffff' } : undefined}
            >
              <span>{renderIcon(app.icon, 'text-3xl')}</span>
              <span className="truncate">{app.name}</span>
            </button>
          ))}
        </div>
      );

    case 'windows':
      return (
        <div
          className="border rounded-2xl overflow-hidden shadow-xl"
          style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
        >
          <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {items.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={app.onClick}
                className="p-3 rounded-xl flex flex-col items-center gap-2 text-center transition hover:opacity-90"
                style={{ color: textCol }}
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white"
                  style={{ backgroundColor: app.color }}
                  data-keep-white="true"
                >
                  {renderIcon(app.icon, 'text-lg')}
                </div>
                <span className="text-[11px] font-semibold line-clamp-1" style={{ color: textCol }}>{app.name}</span>
              </button>
            ))}
          </div>
          <div
            className="px-4 py-2.5 border-t flex items-center justify-between gap-2 text-[11px]"
            style={{ backgroundColor: surfaceAlt, borderColor: borderCol, color: mutedCol }}
          >
            <span className="font-bold" style={{ color: accCol }}>
              ⊞ {isEn ? 'Start • RO. KABO' : 'ابدأ • RO. KABO'}
            </span>
            <div className="flex items-center gap-2 overflow-hidden">
              {items.slice(0, 5).map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={app.onClick}
                  className="hover:scale-110 transition"
                  title={app.name}
                  style={{ color: app.color }}
                >
                  {renderIcon(app.icon, 'text-base')}
                </button>
              ))}
            </div>
          </div>
        </div>
      );

    case 'compact':
      return (
        <div className="flex flex-wrap gap-2">
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className="px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-2 transition hover:opacity-90"
              style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
            >
              <span style={{ color: app.color }}>{renderIcon(app.icon, 'text-sm')}</span>
              <span>{app.name}</span>
            </button>
          ))}
        </div>
      );

    case 'cards_detail':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {items.map((app) => (
            <div
              key={app.id}
              className="border rounded-2xl p-4 flex flex-col justify-between gap-3"
              style={{ backgroundColor: surface, borderColor: borderCol, color: textCol }}
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: app.color }}
                  data-keep-white="true"
                >
                  {renderIcon(app.icon, 'text-xl')}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs" style={{ color: textCol }}>{app.name}</div>
                  <p className="text-[11px] mt-0.5 line-clamp-2" style={{ color: mutedCol }}>{app.desc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={app.onClick}
                className="w-full py-1.5 rounded-lg text-[11px] font-bold border transition hover:opacity-90"
                style={{ backgroundColor: surfaceAlt, borderColor: borderCol, color: accCol }}
              >
                {isEn ? 'Launch Module' : 'تشغيل'}
              </button>
            </div>
          ))}
        </div>
      );

    case 'neumorphic':
      return (
        <div
          className="p-5 rounded-2xl grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4"
          style={{ backgroundColor: isLight ? surfaceAlt : '#1e293b' }}
        >
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className="p-4 rounded-2xl flex flex-col items-center gap-2 transition hover:scale-[1.03]"
              style={{
                backgroundColor: isLight ? surface : '#1e293b',
                color: textCol,
                boxShadow: isLight
                  ? '6px 6px 14px rgba(15,23,42,0.09), -5px -5px 12px rgba(255,255,255,0.95)'
                  : '6px 6px 12px #0f172a, -6px -6px 12px #2d3d57',
              }}
            >
              <span style={{ color: app.color }}>{renderIcon(app.icon)}</span>
              <span className="font-bold text-xs" style={{ color: textCol }}>{app.name}</span>
            </button>
          ))}
        </div>
      );

    case 'brutal':
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className="bg-yellow-400 text-black border-[3px] border-black p-4 font-black text-center flex flex-col items-center gap-2 transition hover:-translate-y-0.5"
              style={{ boxShadow: '5px 5px 0 #000', color: '#000000' }}
            >
              <span>{renderIcon(app.icon)}</span>
              <span className="text-xs" style={{ color: '#000000' }}>{app.name}</span>
            </button>
          ))}
        </div>
      );

    case 'cyber':
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
          {items.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={app.onClick}
              className="border p-4 font-bold text-center flex flex-col items-center gap-2 transition hover:scale-[1.03]"
              style={{
                backgroundColor: isLight ? surface : '#090d16',
                borderColor: accCol,
                color: isLight ? textCol : '#67e8f9',
                boxShadow: `0 0 12px ${accCol}38`,
                clipPath: 'polygon(0 0, 92% 0, 100% 25%, 100% 100%, 8% 100%, 0 75%)',
              }}
            >
              <span style={{ color: isLight ? accCol : undefined }}>{renderIcon(app.icon)}</span>
              <span className="text-xs">{app.name}</span>
            </button>
          ))}
        </div>
      );
  }
};

interface LauncherEncyclopediaPanelProps {
  savedLayoutId: LauncherLayoutId;
  onSaveLayoutId?: (layoutId: LauncherLayoutId) => void;
  canManage?: boolean;
  activeTheme: {
    bg: string;
    card: string;
    cardAlt: string;
    border: string;
    text: string;
    muted: string;
    inputBg: string;
    accent: string;
    accentText: string;
  };
  lang?: Lang;
}

export const LauncherEncyclopediaPanel: React.FC<LauncherEncyclopediaPanelProps> = ({
  savedLayoutId,
  onSaveLayoutId,
  canManage = false,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const initialIdx = Math.max(
    0,
    LAUNCHER_LAYOUTS.findIndex((l) => l.id === savedLayoutId)
  );
  const [selectedIdx, setSelectedIdx] = useState<number>(initialIdx);
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const activeLayout = LAUNCHER_LAYOUTS[selectedIdx] || LAUNCHER_LAYOUTS[0];
  const isApplied = savedLayoutId === activeLayout.id;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const stepLayout = (delta: number) => {
    setSelectedIdx((prev) => (prev + delta + LAUNCHER_LAYOUTS.length) % LAUNCHER_LAYOUTS.length);
  };

  const sampleItems: EncyclopediaAppItem[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ENCYCLOPEDIA_SAMPLE_APPS.filter((a) => {
      if (!q) return true;
      return (
        a.nameAr.toLowerCase().includes(q) ||
        a.nameEn.toLowerCase().includes(q) ||
        a.catAr.toLowerCase().includes(q) ||
        a.catEn.toLowerCase().includes(q) ||
        a.descAr.toLowerCase().includes(q) ||
        a.descEn.toLowerCase().includes(q)
      );
    }).map((a) => ({
      id: a.id,
      name: isEn ? a.nameEn : a.nameAr,
      cat: isEn ? a.catEn : a.catAr,
      icon: a.icon,
      color: a.color,
      desc: isEn ? a.descEn : a.descAr,
      onClick: () =>
        showToast(
          isEn ? `Preview: ${a.nameEn}` : `معاينة تشغيل: ${a.nameAr}`
        ),
    }));
  }, [search, isEn]);

  return (
    <div
      className="border rounded-2xl p-4 sm:p-5 shadow-xl space-y-4 transition-colors duration-300"
      style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
    >
      {/* Header & Controls Bar */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3.5"
        style={{ borderColor: activeTheme.border }}
      >
        <div>
          <h3 className="font-extrabold text-sm sm:text-base" style={{ color: activeTheme.text }}>
            {isEn ? 'App Launcher Layouts Encyclopedia' : 'موسوعة أشكال لانشر التطبيقات'}
          </h3>
          <p className="text-[11px] mt-0.5" style={{ color: activeTheme.muted }}>
            {isEn
              ? 'Preview any layout live and apply it directly to your Home Screen.'
              : 'استعرض أي شكل تفاعليًا وطبّقه مباشرة على الشاشة الرئيسية للتطبيق.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => stepLayout(-1)}
            className="px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1 transition hover:opacity-90"
            style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
          >
            {isRtl ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            <span>{isEn ? 'Prev' : 'السابق'}</span>
          </button>

          <select
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border text-xs font-semibold focus:outline-none max-w-[260px]"
            style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border, color: activeTheme.text }}
          >
            {LAUNCHER_LAYOUTS.map((l, idx) => (
              <option key={l.id} value={idx}>
                {isEn ? l.titleEn : l.titleAr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => stepLayout(1)}
            className="px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1 transition hover:opacity-90"
            style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
          >
            <span>{isEn ? 'Next' : 'التالي'}</span>
            {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          <div className="relative">
            <Search
              className={`w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 opacity-60 ${
                isRtl ? 'right-2.5' : 'left-2.5'
              }`}
              style={{ color: activeTheme.muted }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isEn ? 'Search apps...' : 'بحث في التطبيقات...'}
              className={`py-2 rounded-lg border text-xs focus:outline-none w-44 sm:w-48 ${
                isRtl ? 'pr-8 pl-2.5' : 'pl-8 pr-2.5'
              }`}
              style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border, color: activeTheme.text }}
            />
          </div>
        </div>
      </div>

      {/* Info Bar + Apply Button */}
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs"
        style={{
          backgroundColor: `${activeTheme.accent}18`,
          borderColor: `${activeTheme.accent}44`,
          color: activeTheme.text,
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold">{isEn ? activeLayout.descEn : activeLayout.descAr}</span>
          <span className="text-[11px] font-mono opacity-80">
            {selectedIdx + 1} / {LAUNCHER_LAYOUTS.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {savedLayoutId !== 'preset' && (
            <button
              type="button"
              disabled={!canManage}
              onClick={() => onSaveLayoutId?.('preset')}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                canManage ? 'hover:opacity-90' : 'opacity-60 cursor-not-allowed'
              }`}
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.muted }}
            >
              {isEn ? 'Use 50 Presets Mode' : 'العودة للـ 50 تصميم'}
            </button>
          )}
          <button
            type="button"
            disabled={!canManage || isApplied}
            onClick={() => {
              if (!canManage || !onSaveLayoutId) return;
              onSaveLayoutId(activeLayout.id);
              showToast(
                isEn
                  ? `Applied "${activeLayout.titleEn}" to Home Screen`
                  : `تم اعتماد "${activeLayout.titleAr}" للشاشة الرئيسية`
              );
            }}
            data-keep-white="true"
            className={`px-3.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 shadow transition ${
              !canManage ? 'opacity-65 cursor-not-allowed' : isApplied ? 'opacity-90' : 'hover:opacity-95'
            }`}
            style={{
              backgroundColor: isApplied ? '#10b981' : activeTheme.accent,
              color: isApplied ? '#ffffff' : activeTheme.accentText,
            }}
          >
            {!canManage ? (
              <Lock className="w-3.5 h-3.5" />
            ) : isApplied ? (
              <Check className="w-3.5 h-3.5" />
            ) : null}
            <span>
              {isApplied
                ? isEn ? 'Active on Home' : 'مُفعّل على الرئيسية'
                : isEn ? 'Apply to Home' : 'تطبيق على الرئيسية'}
            </span>
          </button>
        </div>
      </div>

      {/* Live Preview Stage */}
      <div
        className="relative rounded-2xl border p-4 sm:p-5 min-h-[340px] bg-slate-900 border-white/10"
        data-keep-white="true"
      >
        <LauncherEncyclopediaStage
          layoutId={activeLayout.id}
          items={sampleItems}
          lang={lang}
          accentColor={activeTheme.accent}
        />

        {toastMsg && (
          <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-sky-400 text-slate-950 text-xs font-extrabold shadow-lg">
            <span>{toastMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
