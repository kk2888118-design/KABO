import React, { useMemo } from 'react';
import { CustomTable, Department, MeterReading, PlantAlert, User } from '../types';
import { ThemeOption } from './SettingsView';
import { resolveTableEntryConfig } from '../utils/plantUtils';
import { getDeptDisplayDesc, getDeptDisplayName, Lang, TEXTS } from '../utils/i18n';
import { Launcher50System, AppLauncherModule } from './Launcher50System';
import {
  Droplet,
  Zap,
  Gauge,
  AlertTriangle,
  TrendingUp,
  ShieldCheck,
  Clock,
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
  Sparkles,
  BookOpen,
  QrCode,
  MessageCircle,
  Brain,
} from 'lucide-react';

interface ExecutiveDashboardProps {
  currentUser: User;
  departments: Department[];
  readings: MeterReading[];
  customTables: CustomTable[];
  alerts: PlantAlert[];
  onSelectDepartment: (deptId: string) => void;
  onNavigate: (view: string) => void;
  activeTheme?: ThemeOption;
  currentStyle?: string;
  lang?: Lang;
  savedLauncherId?: number;
  launcherLayout?: string;
  canViewReports?: boolean;
  canViewDesign?: boolean;
  canViewUsers?: boolean;
  pendingApprovalCount?: number;
  canViewBackup?: boolean;
  canViewSettings?: boolean;
  canTrainAi?: boolean;
  openWorkOrdersCount?: number;
  overdueMaintenanceCount?: number;
  pendingHandoversCount?: number;
  onOpenQrCenter?: () => void;
  onOpenWhatsAppSummary?: () => void;
  aiEnabled?: boolean;
  onToggleAi?: () => void;
}

interface KpiMetric {
  value: number | null;
  unit: string;
  source: string;
}

function parseNumeric(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = String(val).replace(/,/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function getLatestNumericFromSeries(values: unknown[]): number | null {
  for (let i = values.length - 1; i >= 0; i--) {
    const n = parseNumeric(values[i]);
    if (n !== null && n > 0) return n;
  }
  for (let i = values.length - 1; i >= 0; i--) {
    const n = parseNumeric(values[i]);
    if (n !== null) return n;
  }
  return null;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  currentUser,
  departments,
  readings,
  customTables,
  alerts,
  onSelectDepartment,
  onNavigate,
  activeTheme,
  lang = 'ar',
  savedLauncherId = 1,
  launcherLayout,
  canViewReports = true,
  canViewUsers = false,
  pendingApprovalCount = 0,
  canTrainAi = false,
  openWorkOrdersCount = 0,
  overdueMaintenanceCount = 0,
  pendingHandoversCount = 0,
  onOpenQrCenter,
  onOpenWhatsAppSummary,
  aiEnabled = true,
  onToggleAi,
}) => {
  const t = TEXTS[lang];
  const activeAlerts = alerts.filter((a) => !a.resolved);

  // Extract REAL Production, Salinity (TDS/Cond), and Energy metrics from deployed tables (+ fallback to readings)
  const kpis = useMemo(() => {
    const deployedTables = (Array.isArray(customTables) ? customTables : []).filter(
      (t) => !!t && typeof t === 'object' && t.targetDepartmentId !== 'warehouse'
    );

    let production: KpiMetric = { value: null, unit: 'م³', source: '' };
    let productionFlow: number | null = null;
    let totalProdAm: number | null = null;
    let totalProdPm: number | null = null;
    let totalProdSource = '';
    let salinity: KpiMetric & { priority: number } = { value: null, unit: 'ppm', source: '', priority: 0 };
    let energy: KpiMetric = { value: null, unit: 'kW', source: '' };

    const shortTitle = (title: string) => (title.length > 26 ? `${title.slice(0, 26)}…` : title);

    deployedTables.forEach((tbl) => {
      const cols = (Array.isArray(tbl.columns) ? tbl.columns : []).filter(
        (c) => !!c && typeof c === 'object'
      );
      const rows = (Array.isArray(tbl.rows) ? tbl.rows : []).filter(
        (r) => !!r && typeof r === 'object'
      );
      if (cols.length === 0 || rows.length === 0) return;

      const cfg = resolveTableEntryConfig({
        columns: cols,
        rows,
        entryMode: tbl.entryMode,
        paramColId: tbl.paramColId,
        unitColId: tbl.unitColId,
      });

      if (cfg.mode === 'rows') {
        const baseSet = new Set(cfg.baseColIds);
        const valueCols = cols.filter((c) => !baseSet.has(c.id));

        rows.forEach((row) => {
          const label = String(row[cfg.paramColId] || '').toLowerCase();
          const unit = cfg.unitColId ? String(row[cfg.unitColId] || '').trim() : '';
          const series = valueCols.map((c) => row[c.id]);
          const latest = getLatestNumericFromSeries(series);
          if (latest === null) return;

          // Production detection (AM/PM totalizers or daily production or product flow)
          if (label.includes('total production am') || (label.includes('إجمالي الإنتاج') && label.includes('صباح'))) {
            totalProdAm = latest;
            totalProdSource = shortTitle(tbl.title);
          } else if (label.includes('total production pm') || (label.includes('إجمالي الإنتاج') && label.includes('مساء'))) {
            totalProdPm = latest;
            totalProdSource = shortTitle(tbl.title);
          } else if (label.includes('product flow') || label.includes('flow_perm') || label.includes('تدفق المنتج')) {
            productionFlow = latest;
            if (production.value === null) {
              production = { value: latest, unit: unit || 'm³/h', source: shortTitle(tbl.title) };
            }
          } else if (
            label === 'production' ||
            label.includes('total production') ||
            label.includes('إجمالي الإنتاج') ||
            label.includes('الانتاج') ||
            label.includes('الإنتاج')
          ) {
            const sum = series.reduce<number>((acc, v) => acc + (parseNumeric(v) || 0), 0);
            const isFlowUnit = /\/h|\/hr|ساعة/i.test(unit);
            production = {
              value: isFlowUnit ? latest : sum > latest ? Math.round(sum * 100) / 100 : latest,
              unit: unit || 'م³',
              source: shortTitle(tbl.title),
            };
          }

          // Salinity / TDS detection (prioritize Product/Permeate TDS over Conductivity over Feed)
          const isProduct = /product|permeate|منتج|نفاذ|treated/i.test(label);
          const isFeed = /feed|raw|خام|بحر/i.test(label);
          const isTds = /tds|ملوح/i.test(label);
          const isCond = /cond|توصيل/i.test(label);
          if (isTds || isCond) {
            const prio = isProduct && isTds ? 4 : isTds && !isFeed ? 3 : isProduct && isCond ? 2 : 1;
            if (prio > salinity.priority) {
              salinity = {
                value: latest,
                unit: unit || (isCond ? 'µs/cm' : 'ppm'),
                source: shortTitle(tbl.title),
                priority: prio,
              };
            }
          }

          // Energy / Power detection
          if (/power|kwh|kw\b|طاق|قدرة/i.test(label)) {
            energy = { value: latest, unit: unit || 'kW', source: shortTitle(tbl.title) };
          } else if (energy.value === null && /\bamps?\b|أمبير|تيار/i.test(label)) {
            energy = { value: latest, unit: unit || 'A', source: shortTitle(tbl.title) };
          }
        });
      } else {
        // Column-based table: inspect each column header & latest row values
        cols.forEach((col) => {
          const hay = `${col.id} ${col.name}`.toLowerCase();
          const series = rows.map((r) => r[col.id]);
          const latest = getLatestNumericFromSeries(series);
          if (latest === null) return;

          if (/production|totalizer|الانتاج|الإنتاج|إجمالي الإنتاج/i.test(hay)) {
            const sum = series.reduce<number>((acc, v) => acc + (parseNumeric(v) || 0), 0);
            production = {
              value: sum > latest && !/totalizer/i.test(hay) ? Math.round(sum * 100) / 100 : latest,
              unit: /m3\/h|م³\/س/i.test(col.name) ? 'm³/h' : 'م³',
              source: shortTitle(tbl.title),
            };
          } else if (/flow_perm|permeate flow|product flow|تدفق المنتج/i.test(hay)) {
            productionFlow = latest;
            if (production.value === null) {
              production = {
                value: latest,
                unit: 'm³/h',
                source: shortTitle(tbl.title),
              };
            }
          }

          const isProduct = /product|permeate|perm|منتج|نفاذ/i.test(hay);
          const isFeed = /feed|raw|خام/i.test(hay);
          const isTds = /tds|ملوح/i.test(hay);
          const isCond = /cond|توصيل/i.test(hay);
          if (isTds || isCond) {
            const prio = isProduct && isTds ? 4 : isTds && !isFeed ? 3 : isProduct && isCond ? 2 : 1;
            if (prio > salinity.priority) {
              salinity = {
                value: latest,
                unit: isCond ? 'µs/cm' : 'ppm',
                source: shortTitle(tbl.title),
                priority: prio,
              };
            }
          }

          if (/power|kwh|\bkw\b|طاق|قدرة/i.test(hay)) {
            energy = { value: latest, unit: 'kW', source: shortTitle(tbl.title) };
          } else if (energy.value === null && /\bamps?\b|أمبير/i.test(hay)) {
            energy = { value: latest, unit: 'A', source: shortTitle(tbl.title) };
          }
        });
      }
    });

    // Combine AM + PM totalizers if present and higher/more accurate
    if (totalProdAm !== null || totalProdPm !== null) {
      const amVal = totalProdAm || 0;
      const pmVal = totalProdPm || 0;
      const combined = pmVal >= amVal ? pmVal : amVal;
      if (combined > 0 && (production.value === null || /m³\/h|hr/i.test(production.unit))) {
        production = { value: combined, unit: 'م³', source: totalProdSource };
      }
    }

    // Fallback to logged MeterReading entries ONLY if no deployed table had a value
    const safeReadings = Array.isArray(readings) ? readings : [];
    if (production.value === null) {
      const rdFlow = safeReadings.find((r) => typeof r.flow === 'number' && r.flow > 0);
      if (rdFlow && rdFlow.flow !== undefined) {
        production = { value: rdFlow.flow, unit: 'm³/h', source: 'سجل القراءات' };
        productionFlow = rdFlow.flow;
      }
    }
    if (salinity.value === null) {
      const rdTds = safeReadings.find((r) => typeof r.tds === 'number' && r.tds > 0);
      if (rdTds && rdTds.tds !== undefined) {
        salinity = { value: rdTds.tds, unit: 'ppm', source: 'سجل القراءات', priority: 1 };
      }
    }
    if (energy.value === null) {
      const rdPower = safeReadings.find((r) => typeof r.power === 'number' && r.power > 0);
      if (rdPower && rdPower.power !== undefined) {
        energy = { value: rdPower.power, unit: 'kW', source: 'سجل القراءات' };
      }
    }

    const specificEnergy =
      energy.value !== null &&
      energy.unit.toLowerCase() === 'kw' &&
      productionFlow !== null &&
      productionFlow > 0
        ? Math.round((energy.value / productionFlow) * 100) / 100
        : null;

    return { production, salinity, energy, specificEnergy };
  }, [customTables, readings]);

  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const cardAltBg = activeTheme ? activeTheme.cardAlt : '#0e1724';
  const borderCol = activeTheme ? activeTheme.border : '#1f3347';
  const textCol = activeTheme ? activeTheme.text : '#f1f5f9';
  const mutedCol = activeTheme ? activeTheme.muted : '#94a3b8';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme?.accentText || '#ffffff';
  const isLight = activeTheme?.mode === 'light';

  const formatNum = (val: number | null) =>
    val === null ? '—' : val.toLocaleString('en-US', { maximumFractionDigits: 2 });

  const getDeptIconEl = (iconName: string) => {
    const cls = 'w-5 h-5';
    switch (iconName) {
      case 'FlaskConical': return <FlaskConical className={cls} />;
      case 'Filter': return <Filter className={cls} />;
      case 'Waves': return <Waves className={cls} />;
      case 'Cpu': return <Cpu className={cls} />;
      case 'Droplets': return <Droplets className={cls} />;
      case 'Users': return <Users className={cls} />;
      case 'PenTool': return <PenTool className={cls} />;
      case 'Receipt': return <Receipt className={cls} />;
      case 'Warehouse': return <Warehouse className={cls} />;
      case 'Wrench': return <Wrench className={cls} />;
      case 'Zap': return <Zap className={cls} />;
      default: return <Droplet className={cls} />;
    }
  };

  const launcherModules: AppLauncherModule[] = useMemo(() => {
    const list: AppLauncherModule[] = [];

    // 1. All visible operational departments assigned to this user (excluding Design & Engineering)
    departments
      .filter((dept) => dept.id !== 'design')
      .forEach((dept) => {
        const deptReadings = readings.filter((r) => r.departmentId === dept.id);
        const latestReading = deptReadings[0];
        list.push({
          id: `dept-${dept.id}`,
          title: getDeptDisplayName(dept, lang),
          desc: getDeptDisplayDesc(dept, lang),
          icon: dept.image || getDeptIconEl(dept.icon),
          badge: dept.unitCount > 1 ? `${dept.code} • ${dept.unitCount}` : dept.code,
          statusLabel: latestReading
            ? latestReading.status === 'normal'
              ? t.normal
              : t.warning
            : t.active,
          statusTone: latestReading ? latestReading.status : 'normal',
          onClick: () => {
            onSelectDepartment(dept.id);
            onNavigate('department');
          },
        });
      });

    // 2. Remaining core plant tools
    list.push({
      id: 'mod-maintenance',
      title: lang === 'en' ? 'Maintenance, CIP & Stock' : 'الصيانة الدورية والـ CIP والمخزن',
      desc:
        lang === 'en'
          ? 'CIP schedule, filter changes & automatic spare-part deduction'
          : 'جدول غسيل الأغشية وتغيير الفلاتر وخصم قطع الغيار تلقائياً',
      icon: <Wrench className="w-5 h-5" />,
      badge: 'CIP',
      onClick: () => onNavigate('maintenance'),
    });

    list.push({
      id: 'mod-workorders',
      title: lang === 'en' ? 'Fault Tickets & Work Orders' : 'بلاغات الأعطال وأوامر العمل',
      desc:
        lang === 'en'
          ? 'Report faults with photos, track repairs & downtime'
          : 'رفع الأعطال بالصور ومتابعة الإصلاح وزمن التوقف',
      icon: <AlertTriangle className="w-5 h-5" />,
      badge: openWorkOrdersCount > 0 ? `${openWorkOrdersCount}` : undefined,
      statusLabel: openWorkOrdersCount > 0 ? (lang === 'en' ? 'Open' : 'مفتوح') : undefined,
      statusTone: openWorkOrdersCount > 0 ? 'warning' : 'normal',
      onClick: () => onNavigate('work-orders'),
    });

    list.push({
      id: 'mod-energy',
      title: lang === 'en' ? 'Energy (SEC) & Water Cost' : 'كفاءة الطاقة وتكلفة الم³',
      desc:
        lang === 'en'
          ? 'Auto kWh/m³ efficiency & cost per cubic meter'
          : 'حساب استهلاك الكهرباء لكل م³ ومقارنة كفاءة الوحدات',
      icon: <Zap className="w-5 h-5" />,
      badge: 'SEC',
      onClick: () => onNavigate('energy-cost'),
    });

    list.push({
      id: 'mod-ai',
      title: t.aiAssistant,
      desc: lang === 'en' ? 'Smart diagnostics, troubleshooting & operational Q&A' : 'تشخيص ذكي للأعطال وتحليل القراءات والإجابة الفورية',
      icon: <Sparkles className="w-5 h-5" />,
      badge: 'AI',
      onClick: () => onNavigate('ai-assistant'),
    });

    return list;
  }, [
    departments,
    readings,
    lang,
    t,
    canViewUsers,
    openWorkOrdersCount,
    onSelectDepartment,
    onNavigate,
  ]);

  const positiveTone = isLight ? '#047857' : '#34d399';

  const kpiHeader = (
    <div className="space-y-2.5 text-xs">
      {/* Welcome Banner - Compact Mobile */}
      <div
        className="p-2.5 rounded-xl border shadow-sm flex flex-col items-start justify-between gap-2 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
      >
        <div className="flex items-center gap-2 w-full">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shadow shrink-0"
            style={{ backgroundColor: accentColor, color: accentText }}
          >
            {currentUser.name.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-xs truncate" style={{ color: textCol }}>
                {currentUser.name}
              </span>
              <span
                className="px-1.5 py-0.5 rounded text-[9px] font-bold border"
                style={{
                  backgroundColor: isLight ? `${accentColor}16` : `${accentColor}22`,
                  borderColor: `${accentColor}55`,
                  color: accentColor,
                }}
              >
                {currentUser.title}
              </span>
            </div>
            <p className="text-[10px] mt-0.5 truncate" style={{ color: mutedCol }}>
              {t.dashSubtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1 w-full">
          {canViewReports && (
            <button
              onClick={() => onNavigate('reports')}
              className="px-2 py-1 text-[10px] font-bold rounded-lg shadow transition flex items-center gap-1 shrink-0 hover:opacity-90"
              style={{ backgroundColor: accentColor, color: accentText }}
            >
              <TrendingUp className="w-3 h-3" />
              <span>{t.reportsArchive}</span>
            </button>
          )}
          <button
            onClick={() => onNavigate('library')}
            className="px-2 py-1 bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold rounded-lg shadow transition flex items-center gap-1 shrink-0"
          >
            <BookOpen className="w-3 h-3" />
            <span>{lang === 'en' ? 'Public Library' : 'المكتبة العامة'}</span>
          </button>
          {canViewUsers && (
            <button
              onClick={() => onNavigate('users')}
              data-keep-white="true"
              className={`px-2 py-1 text-white text-[10px] font-bold rounded-lg shadow transition flex items-center gap-1 shrink-0 ${
                pendingApprovalCount > 0
                  ? 'bg-orange-500 hover:bg-orange-600 border border-orange-300/60 shadow-orange-500/30 animate-pulse'
                  : 'bg-indigo-600 hover:bg-indigo-500'
              }`}
              title={
                pendingApprovalCount > 0
                  ? lang === 'en'
                    ? `${pendingApprovalCount} user(s) pending admin approval`
                    : `${pendingApprovalCount} مستخدم بانتظار موافقة المسؤول`
                  : undefined
              }
            >
              <Users className="w-3 h-3" />
              <span>{t.usersPermissions}</span>
              {pendingApprovalCount > 0 && (
                <span className="px-1 py-0.2 rounded-full bg-white/25 text-white text-[9px] font-black leading-tight">
                  {pendingApprovalCount}
                </span>
              )}
            </button>
          )}
          {onOpenWhatsAppSummary && (
            <button
              onClick={onOpenWhatsAppSummary}
              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold rounded-lg shadow transition flex items-center gap-1 shrink-0"
            >
              <MessageCircle className="w-3 h-3" />
              <span>{lang === 'en' ? 'WhatsApp' : 'ملخص واتساب'}</span>
            </button>
          )}
          {onOpenQrCenter && (
            <button
              onClick={onOpenQrCenter}
              className="px-2 py-1 border text-[10px] font-bold rounded-lg transition flex items-center gap-1 shrink-0 hover:opacity-90"
              style={{
                backgroundColor: cardAltBg,
                borderColor: `${accentColor}77`,
                color: accentColor,
              }}
            >
              <QrCode className="w-3 h-3" />
              <span>QR</span>
            </button>
          )}
          {canTrainAi && (
            <button
              type="button"
              onClick={() => onNavigate('ai-training')}
              className="px-2 py-1 bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold rounded-lg shadow transition flex items-center gap-1 shrink-0"
            >
              <Brain className="w-3 h-3" />
              <span>{lang === 'en' ? 'AI Training & Report' : 'تدريب AI وتقرير المحطة'}</span>
            </button>
          )}

          {/* AI Assistant Quick Toggle Button on Home Page (Two Colors: Emerald for Open, Rose for Closed) */}
          {onToggleAi && (
            <button
              type="button"
              onClick={onToggleAi}
              className={`px-2 py-1 text-[10px] font-bold rounded-lg shadow-sm transition flex items-center gap-1 shrink-0 border ${
                aiEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/50 shadow-emerald-700/20'
                  : 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400/50 shadow-rose-900/20'
              }`}
              title={
                lang === 'en'
                  ? (aiEnabled ? 'AI Assistant is Open (click to close)' : 'AI Assistant is Closed (click to open)')
                  : (aiEnabled ? 'المساعد الذكي: مفتوح (انقر للقفل)' : 'المساعد الذكي: مقفل (انقر للفتح)')
              }
            >
              <Sparkles className={`w-3 h-3 ${aiEnabled ? 'animate-pulse text-emerald-200' : 'text-rose-200'}`} />
              <span>
                {lang === 'en'
                  ? (aiEnabled ? 'AI: Open' : 'AI: Closed')
                  : (aiEnabled ? 'المساعد: مفتوح' : 'المساعد: مقفل')}
              </span>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  aiEnabled ? 'bg-white animate-ping' : 'bg-rose-200 opacity-70'
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards Grid - 2-Column Mobile Density */}
      <div className="grid grid-cols-2 gap-2">
        <div
          className="p-2.5 rounded-xl border shadow-sm transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-semibold truncate" style={{ color: mutedCol }}>
              {t.kpiProduction}
            </span>
            <div className="p-1 rounded shrink-0" style={{ backgroundColor: `${accentColor}22`, color: accentColor }}>
              <Droplet className="w-3 h-3" />
            </div>
          </div>
          <div className="text-sm font-black tabular-nums" style={{ color: textCol }}>
            {formatNum(kpis.production.value)}{' '}
            <span className="text-[9px] font-normal" style={{ color: mutedCol }}>
              {kpis.production.unit}
            </span>
          </div>
          <div className="mt-0.5 text-[9px] font-semibold truncate" style={{ color: positiveTone }} title={kpis.production.source}>
            {kpis.production.source ? `${t.fromLabel} ${kpis.production.source}` : t.noProdReading}
          </div>
        </div>

        <div
          className="p-2.5 rounded-xl border shadow-sm transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-semibold truncate" style={{ color: mutedCol }}>
              {t.kpiSalinity}
            </span>
            <div className="p-1 rounded shrink-0" style={{ backgroundColor: `${accentColor}22`, color: accentColor }}>
              <Gauge className="w-3 h-3" />
            </div>
          </div>
          <div className="text-sm font-black tabular-nums" style={{ color: textCol }}>
            {formatNum(kpis.salinity.value)}{' '}
            <span className="text-[9px] font-normal" style={{ color: mutedCol }}>
              {kpis.salinity.unit}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-0.5 text-[9px] font-semibold truncate" style={{ color: positiveTone }} title={kpis.salinity.source}>
            <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">
              {kpis.salinity.source
                ? `${kpis.salinity.value !== null && kpis.salinity.value < 500 ? t.excellent : t.actualReading} • ${kpis.salinity.source}`
                : t.noSalinityReading}
            </span>
          </div>
        </div>

        <div
          className="p-2.5 rounded-xl border shadow-sm transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-semibold truncate" style={{ color: mutedCol }}>
              {t.kpiEnergy}
            </span>
            <div className="p-1 rounded shrink-0" style={{ backgroundColor: `${accentColor}22`, color: accentColor }}>
              <Zap className="w-3 h-3" />
            </div>
          </div>
          <div className="text-sm font-black tabular-nums" style={{ color: textCol }}>
            {formatNum(kpis.energy.value)}{' '}
            <span className="text-[9px] font-normal" style={{ color: mutedCol }}>
              {kpis.energy.unit}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-0.5 text-[9px] font-semibold truncate" style={{ color: mutedCol }} title={kpis.energy.source}>
            <Clock className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">
              {kpis.specificEnergy !== null
                ? `${kpis.specificEnergy} kWh/m³`
                : kpis.energy.source
                ? `${t.fromLabel} ${kpis.energy.source}`
                : t.noEnergyReading}
            </span>
          </div>
        </div>

        <div
          className="p-2.5 rounded-xl border shadow-sm transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-semibold truncate" style={{ color: mutedCol }}>
              {t.kpiAlerts}
            </span>
            <div className="p-1 rounded shrink-0" style={{ backgroundColor: `${accentColor}22`, color: accentColor }}>
              <AlertTriangle className="w-3 h-3" />
            </div>
          </div>
          <div className="text-sm font-black tabular-nums" style={{ color: textCol }}>
            {activeAlerts.length}{' '}
            <span className="text-[9px] font-normal" style={{ color: mutedCol }}>
              {t.alertWord}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-0.5 text-[9px] font-semibold truncate" style={{ color: accentColor }}>
            <span>{t.maintenanceFollow}</span>
          </div>
        </div>
      </div>

      {/* Operational Readiness Strip */}
      {(openWorkOrdersCount > 0 || (canViewUsers && pendingApprovalCount > 0) || overdueMaintenanceCount > 0 || pendingHandoversCount > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {openWorkOrdersCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('work-orders')}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition ${
                isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>
                {lang === 'en' ? `${openWorkOrdersCount} Open Work Orders` : `${openWorkOrdersCount} أوامر عمل مفتوحة`}
              </span>
            </button>
          )}
          {canViewUsers && pendingApprovalCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition ${
                isLight
                  ? 'bg-orange-50 border-orange-300 text-orange-800 hover:bg-orange-100'
                  : 'bg-orange-500/15 border-orange-500/40 text-orange-300 hover:bg-orange-500/25'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {lang === 'en'
                  ? `${pendingApprovalCount} Pending User Approval`
                  : `${pendingApprovalCount} مستخدم جديد بانتظار الموافقة`}
              </span>
            </button>
          )}
          {overdueMaintenanceCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('maintenance')}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition ${
                isLight
                  ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {lang === 'en' ? `${overdueMaintenanceCount} Overdue CIP/Maint` : `${overdueMaintenanceCount} مهام صيانة/CIP متأخرة`}
              </span>
            </button>
          )}
          {pendingHandoversCount > 0 && (
            <button
              type="button"
              onClick={() => departments[0] && onSelectDepartment(departments[0].id)}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition ${
                isLight
                  ? 'bg-cyan-50 border-cyan-300 text-cyan-800 hover:bg-cyan-100'
                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {lang === 'en' ? `${pendingHandoversCount} Pending Shift Handovers` : `${pendingHandoversCount} تسليم وردية بانتظار الاعتماد`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Active Alerts Banner if any */}
      {activeAlerts.length > 0 && (
        <div
          className={`border p-2.5 rounded-xl flex items-center justify-between gap-2 ${
            isLight
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-amber-950/40 border-amber-900/50 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className={`w-4 h-4 shrink-0 animate-bounce ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
            <div className="text-[11px]">
              <span className={`font-bold ${isLight ? 'text-amber-950' : 'text-amber-100'}`}>{t.criticalAlert} </span>
              <span>{activeAlerts[0].message}</span>
            </div>
          </div>
          <button
            onClick={() => onNavigate('ai-assistant')}
            className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-medium shrink-0 transition"
          >
            {t.aiBtn}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <Launcher50System
      currentUserRole={currentUser.role}
      modules={launcherModules}
      savedLauncherId={savedLauncherId}
      launcherLayout={launcherLayout}
      activeTheme={activeTheme}
      lang={lang}
      headerSlot={kpiHeader}
    />
  );
};
