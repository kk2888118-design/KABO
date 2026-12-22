import React, { useMemo } from 'react';
import { CustomTable, Department, MeterReading, PlantAlert, User } from '../types';
import { ThemeOption } from './SettingsView';
import { resolveTableEntryConfig } from '../utils/plantUtils';
import { getDeptDisplayDesc, getDeptDisplayName, Lang, TEXTS } from '../utils/i18n';
import {
  Activity,
  Droplet,
  Zap,
  Gauge,
  AlertTriangle,
  TrendingUp,
  ShieldCheck,
  Clock,
  Server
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
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme?.accentText || '#ffffff';

  const formatNum = (val: number | null) =>
    val === null ? '—' : val.toLocaleString('en-US', { maximumFractionDigits: 2 });

  return (
    <div className="space-y-3 max-w-7xl mx-auto p-2 sm:p-3 text-xs min-h-full">
      {/* Welcome Banner - Compact */}
      <div
        className="p-3 rounded-xl border shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}33` }}
      >
        <div className="flex items-center gap-2.5">
          <div
            data-keep-white="true"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs shadow"
            style={{ backgroundColor: accentColor, color: accentText }}
          >
            {currentUser.name.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-white text-xs">{currentUser.name}</span>
              <span
                className="px-1.5 py-0.2 rounded text-[9px] font-semibold border"
                style={{ backgroundColor: `${accentColor}22`, borderColor: `${accentColor}66`, color: accentColor }}
              >
                {currentUser.title}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">{t.dashSubtitle}</p>
          </div>
        </div>
        <button
          onClick={() => onNavigate('reports')}
          data-keep-white="true"
          className="px-2.5 py-1 text-white text-[10px] font-semibold rounded-lg shadow transition flex items-center gap-1 shrink-0"
          style={{ backgroundColor: accentColor, color: accentText }}
        >
          <TrendingUp className="w-3 h-3" />
          <span>{t.reportsArchive}</span>
        </button>
      </div>

      {/* KPI Cards Grid - Real Data from Deployed Tables */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div
          className="p-2.5 rounded-xl border shadow-sm transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: `${accentColor}25` }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-slate-400">{t.kpiProduction}</span>
            <div className="p-1 rounded text-white" style={{ backgroundColor: `${accentColor}33` }}>
              <Droplet className="w-3.5 h-3.5" style={{ color: accentColor }} />
            </div>
          </div>
          <div className="text-base sm:text-lg font-black text-white tabular-nums">
            {formatNum(kpis.production.value)}{' '}
            <span className="text-[10px] font-normal text-slate-400">{kpis.production.unit}</span>
          </div>
          <div className="mt-0.5 text-[9px] text-emerald-400 font-medium truncate" title={kpis.production.source}>
            {kpis.production.source ? `${t.fromLabel} ${kpis.production.source}` : t.noProdReading}
          </div>
        </div>

        <div
          className="p-2.5 rounded-xl border shadow-sm transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: `${accentColor}25` }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-slate-400">{t.kpiSalinity}</span>
            <div className="p-1 rounded text-white" style={{ backgroundColor: `${accentColor}33` }}>
              <Gauge className="w-3.5 h-3.5" style={{ color: accentColor }} />
            </div>
          </div>
          <div className="text-base sm:text-lg font-black text-white tabular-nums">
            {formatNum(kpis.salinity.value)}{' '}
            <span className="text-[10px] font-normal text-slate-400">{kpis.salinity.unit}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-0.5 text-[9px] text-emerald-400 font-medium truncate" title={kpis.salinity.source}>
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
          style={{ backgroundColor: cardBg, borderColor: `${accentColor}25` }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-slate-400">{t.kpiEnergy}</span>
            <div className="p-1 rounded text-white" style={{ backgroundColor: `${accentColor}33` }}>
              <Zap className="w-3.5 h-3.5" style={{ color: accentColor }} />
            </div>
          </div>
          <div className="text-base sm:text-lg font-black text-white tabular-nums">
            {formatNum(kpis.energy.value)}{' '}
            <span className="text-[10px] font-normal text-slate-400">{kpis.energy.unit}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-0.5 text-[9px] text-slate-400 font-medium truncate" title={kpis.energy.source}>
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
          style={{ backgroundColor: cardBg, borderColor: `${accentColor}25` }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-slate-400">{t.kpiAlerts}</span>
            <div className="p-1 rounded text-white" style={{ backgroundColor: `${accentColor}33` }}>
              <AlertTriangle className="w-3.5 h-3.5" style={{ color: accentColor }} />
            </div>
          </div>
          <div className="text-base sm:text-lg font-black text-white tabular-nums">
            {activeAlerts.length} <span className="text-[10px] font-normal text-slate-400">{t.alertWord}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-0.5 text-[9px] font-medium" style={{ color: accentColor }}>
            <span>{t.maintenanceFollow}</span>
          </div>
        </div>
      </div>

      {/* Active Alerts Banner if any */}
      {activeAlerts.length > 0 && (
        <div className="bg-amber-950/40 border border-amber-900/50 p-2.5 rounded-xl text-amber-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 animate-bounce" />
            <div className="text-[11px]">
              <span className="font-bold text-amber-100">{t.criticalAlert} </span>
              <span>{activeAlerts[0].message}</span>
            </div>
          </div>
          <button
            onClick={() => onNavigate('ai-assistant')}
            data-keep-white="true"
            className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-medium shrink-0 transition"
          >
            {t.aiBtn}
          </button>
        </div>
      )}

      {/* Departments Overview Section (2 Columns) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5" style={{ color: accentColor }} />
            <span>{t.plantDepts} ({departments.length} {t.deptWordCount})</span>
          </h3>
          <span className="text-[10px] text-slate-400">{t.twoColView}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {departments.map((dept) => {
            const deptReadings = readings.filter((r) => r.departmentId === dept.id);
            const latestReading = deptReadings[0];
            return (
              <div
                key={dept.id}
                onClick={() => {
                  onSelectDepartment(dept.id);
                  onNavigate('department');
                }}
                className="border p-3 rounded-xl shadow-sm cursor-pointer transition group"
                style={{ backgroundColor: cardBg, borderColor: `${accentColor}33` }}
              >
                <div className="flex items-start justify-between mb-1.5">
                  <div>
                    <span
                      className="text-[9px] font-semibold px-1.5 py-0.5 rounded border"
                      style={{ backgroundColor: `${accentColor}22`, borderColor: `${accentColor}66`, color: accentColor }}
                    >
                      {dept.code}
                    </span>
                    <h4 className="font-bold text-white text-xs mt-1 transition">
                      {getDeptDisplayName(dept, lang)}
                    </h4>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded border border-slate-700">
                    {dept.unitCount > 1 ? `${dept.unitCount} ${t.unitsWord}` : t.unitWord}
                  </span>
                </div>

                <p className="text-[10px] text-slate-400 line-clamp-1 mb-2">
                  {getDeptDisplayDesc(dept, lang)}
                </p>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[10px]">
                  <div className="flex items-center gap-1 text-slate-300">
                    <Activity className="w-3 h-3" style={{ color: accentColor }} />
                    <span>
                      {latestReading
                        ? `${t.lastReading} ${new Date(latestReading.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                        : t.noReadings}
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${
                      latestReading?.status === 'warning'
                        ? 'bg-amber-500/20 text-amber-300'
                        : latestReading?.status === 'critical'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {latestReading ? (latestReading.status === 'normal' ? t.normal : t.warning) : t.active}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
