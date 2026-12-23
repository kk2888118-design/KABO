import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from 'recharts';
import { DollarSign, Gauge, Settings2, Zap, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Department, EnergyCostConfig, MeterReading } from '../types';
import { Lang, getDeptDisplayName } from '../utils/i18n';
import { ThemeOption } from './SettingsView';

interface EnergyCostViewProps {
  departments: Department[];
  readings: MeterReading[];
  config: EnergyCostConfig;
  onUpdateConfig: (next: EnergyCostConfig) => void;
  canEdit: boolean;
  activeTheme: ThemeOption;
  lang?: Lang;
}

export const EnergyCostView: React.FC<EnergyCostViewProps> = ({
  departments,
  readings,
  config,
  onUpdateConfig,
  canEdit,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [showEditor, setShowEditor] = useState(false);
  const [draft, setDraft] = useState<EnergyCostConfig>(config);

  const metrics = useMemo(() => {
    const flows = readings.filter((r) => typeof r.flow === 'number' && r.flow > 0).map((r) => Number(r.flow));
    const powers = readings.filter((r) => typeof r.power === 'number' && r.power > 0).map((r) => Number(r.power));

    const avgFlow = flows.length > 0 ? flows.reduce((a, b) => a + b, 0) / flows.length : 0;
    const avgPower = powers.length > 0 ? powers.reduce((a, b) => a + b, 0) / powers.length : 0;
    const sec = avgFlow > 0 && avgPower > 0 ? avgPower / avgFlow : null;
    const energyCostPerM3 = sec !== null ? sec * config.electricityTariff : null;
    const totalCostPerM3 =
      energyCostPerM3 !== null
        ? energyCostPerM3 + config.chemicalCostPerM3 + config.laborCostPerM3
        : config.chemicalCostPerM3 + config.laborCostPerM3;
    const dailyOutputM3 = avgFlow > 0 ? avgFlow * 24 : null;
    const dailyTotalCost = dailyOutputM3 !== null ? dailyOutputM3 * totalCostPerM3 : null;

    const byDept = departments
      .map((dept) => {
        const dReadings = readings.filter((r) => r.departmentId === dept.id);
        const df = dReadings.filter((r) => typeof r.flow === 'number' && r.flow > 0).map((r) => Number(r.flow));
        const dp = dReadings.filter((r) => typeof r.power === 'number' && r.power > 0).map((r) => Number(r.power));
        if (df.length === 0 || dp.length === 0) return null;
        const dAvgFlow = df.reduce((a, b) => a + b, 0) / df.length;
        const dAvgPower = dp.reduce((a, b) => a + b, 0) / dp.length;
        const dSec = Math.round((dAvgPower / dAvgFlow) * 100) / 100;
        return {
          name: dept.code,
          fullName: getDeptDisplayName(dept, lang),
          sec: dSec,
          costPerM3: Math.round((dSec * config.electricityTariff + config.chemicalCostPerM3 + config.laborCostPerM3) * 100) / 100,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      avgFlow: avgFlow > 0 ? Math.round(avgFlow * 10) / 10 : null,
      avgPower: avgPower > 0 ? Math.round(avgPower * 10) / 10 : null,
      sec: sec !== null ? Math.round(sec * 100) / 100 : null,
      energyCostPerM3: energyCostPerM3 !== null ? Math.round(energyCostPerM3 * 100) / 100 : null,
      totalCostPerM3: Math.round(totalCostPerM3 * 100) / 100,
      dailyOutputM3: dailyOutputM3 !== null ? Math.round(dailyOutputM3) : null,
      dailyTotalCost: dailyTotalCost !== null ? Math.round(dailyTotalCost) : null,
      byDept,
    };
  }, [departments, readings, config, lang]);

  const secTone =
    metrics.sec === null
      ? 'unknown'
      : metrics.sec <= config.targetSec
      ? 'good'
      : metrics.sec <= config.targetSec * 1.15
      ? 'warn'
      : 'high';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig(draft);
    setShowEditor(false);
  };

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-6 space-y-4">
      <div
        className="p-4 sm:p-5 rounded-2xl border shadow-md flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
      >
        <div>
          <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2" style={{ color: activeTheme.text }}>
            <Zap className="w-5 h-5 text-amber-400" />
            <span>{isEn ? 'Energy Efficiency (SEC) & Water Cost' : 'كفاءة الطاقة (SEC) وتكلفة المتر المكعب'}</span>
          </h2>
          <p className="text-[11px] mt-0.5" style={{ color: activeTheme.muted }}>
            {isEn
              ? 'Automatic kWh/m³ efficiency calculation and unit comparison from real plant readings.'
              : 'حساب تلقائي لاستهلاك الكهرباء لكل متر مكعب (kWh/m³) وتكلفة الإنتاج ومقارنة أداء الوحدات.'}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setDraft(config);
              setShowEditor((v) => !v);
            }}
            className="px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"
            style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
          >
            <Settings2 className="w-4 h-4" style={{ color: activeTheme.accent }} />
            <span>{isEn ? 'Configure Rates' : 'تعديل التعرفة والتكاليف'}</span>
          </button>
        )}
      </div>

      {showEditor && canEdit && (
        <form
          onSubmit={handleSave}
          className="p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}66` }}
        >
          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: activeTheme.muted }}>
              {isEn ? 'Electricity / kWh' : 'سعر الكيلوواط (kWh)'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={draft.electricityTariff}
              onChange={(e) => setDraft({ ...draft, electricityTariff: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-lg border text-xs"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: activeTheme.muted }}>
              {isEn ? 'Chemicals / m³' : 'تكلفة الكيماويات / م³'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={draft.chemicalCostPerM3}
              onChange={(e) => setDraft({ ...draft, chemicalCostPerM3: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-lg border text-xs"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: activeTheme.muted }}>
              {isEn ? 'Ops & Labor / m³' : 'تشغيل وصيانة / م³'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={draft.laborCostPerM3}
              onChange={(e) => setDraft({ ...draft, laborCostPerM3: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-lg border text-xs"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: activeTheme.muted }}>
              {isEn ? 'Target SEC (kWh/m³)' : 'المستهدف (kWh/m³)'}
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={draft.targetSec}
              onChange={(e) => setDraft({ ...draft, targetSec: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-lg border text-xs"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={draft.currency}
              onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
              className="w-20 px-2 py-2 rounded-lg border text-xs"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              placeholder={isEn ? 'CUR' : 'العملة'}
            />
            <button
              type="submit"
              className="flex-1 px-3 py-2 rounded-lg text-xs font-bold shadow"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
              data-keep-white="true"
            >
              {isEn ? 'Save' : 'حفظ'}
            </button>
          </div>
        </form>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl border space-y-1" style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}>
          <div className="flex items-center justify-between text-[11px]" style={{ color: activeTheme.muted }}>
            <span>{isEn ? 'Specific Energy (SEC)' : 'الاستهلاك النوعي (SEC)'}</span>
            <Gauge className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black tabular-nums" style={{ color: activeTheme.text }}>
            {metrics.sec ?? '—'} <span className="text-xs font-normal" style={{ color: activeTheme.muted }}>kWh/m³</span>
          </div>
          <div className="text-[10px] font-bold flex items-center gap-1" style={{ color: secTone === 'good' ? '#10b981' : secTone === 'high' ? '#fb7185' : '#f59e0b' }}>
            {secTone === 'good' ? (
              <>
                <CheckCircle2 className="w-3 h-3" />
                <span>{isEn ? `Within target (≤ ${config.targetSec})` : `ممتاز (الهدف ≤ ${config.targetSec})`}</span>
              </>
            ) : secTone === 'unknown' ? (
              <span style={{ color: activeTheme.muted }}>{isEn ? 'Add power & flow readings' : 'أضف قراءات قدرة وتدفق'}</span>
            ) : (
              <>
                <AlertTriangle className="w-3 h-3" />
                <span>{isEn ? `Above target (${config.targetSec})` : `أعلى من الهدف (${config.targetSec})`}</span>
              </>
            )}
          </div>
        </div>

        <div className="p-4 rounded-2xl border space-y-1" style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}>
          <div className="flex items-center justify-between text-[11px]" style={{ color: activeTheme.muted }}>
            <span>{isEn ? 'Total Cost / m³' : 'التكلفة التقديرية / م³'}</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black tabular-nums" style={{ color: activeTheme.text }}>
            {metrics.totalCostPerM3} <span className="text-xs font-normal" style={{ color: activeTheme.muted }}>{config.currency}</span>
          </div>
          <div className="text-[10px]" style={{ color: activeTheme.muted }}>
            {isEn
              ? `Power: ${metrics.energyCostPerM3 ?? '—'} • Chem: ${config.chemicalCostPerM3}`
              : `كهرباء: ${metrics.energyCostPerM3 ?? '—'} • كيماويات: ${config.chemicalCostPerM3}`}
          </div>
        </div>

        <div className="p-4 rounded-2xl border space-y-1" style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}>
          <div className="text-[11px]" style={{ color: activeTheme.muted }}>
            {isEn ? 'Est. Daily Production' : 'الإنتاج اليومي التقديري'}
          </div>
          <div className="text-2xl font-black tabular-nums" style={{ color: activeTheme.text }}>
            {metrics.dailyOutputM3 !== null ? metrics.dailyOutputM3.toLocaleString('en-US') : '—'}{' '}
            <span className="text-xs font-normal" style={{ color: activeTheme.muted }}>m³/d</span>
          </div>
          <div className="text-[10px]" style={{ color: activeTheme.muted }}>
            {isEn ? `Avg flow: ${metrics.avgFlow ?? '—'} m³/h` : `متوسط التدفق: ${metrics.avgFlow ?? '—'} م³/س`}
          </div>
        </div>

        <div className="p-4 rounded-2xl border space-y-1" style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}>
          <div className="text-[11px]" style={{ color: activeTheme.muted }}>
            {isEn ? 'Est. Daily Cost' : 'التكلفة اليومية التقديرية'}
          </div>
          <div className="text-2xl font-black tabular-nums" style={{ color: activeTheme.text }}>
            {metrics.dailyTotalCost !== null ? metrics.dailyTotalCost.toLocaleString('en-US') : '—'}{' '}
            <span className="text-xs font-normal" style={{ color: activeTheme.muted }}>{config.currency}</span>
          </div>
          <div className="text-[10px]" style={{ color: activeTheme.muted }}>
            {isEn ? `Avg power: ${metrics.avgPower ?? '—'} kW` : `متوسط القدرة: ${metrics.avgPower ?? '—'} kW`}
          </div>
        </div>
      </div>

      {/* Department SEC Comparison Chart */}
      <div className="p-4 sm:p-5 rounded-2xl border shadow-md space-y-3" style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}>
        <h3 className="text-sm font-bold" style={{ color: activeTheme.text }}>
          {isEn ? 'Department Energy Comparison (kWh/m³)' : 'مقارنة كفاءة الطاقة بين الأقسام والوحدات (kWh/m³)'}
        </h3>
        {metrics.byDept.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed text-center text-xs" style={{ borderColor: activeTheme.border, color: activeTheme.muted }}>
            {isEn
              ? 'Log both Power (kW) and Flow (m³/h) readings in departments to compare SEC efficiency.'
              : 'سجّل قراءات القدرة (kW) والتدفق (m³/h) داخل الأقسام لعرض المقارنة تلقائياً.'}
          </div>
        ) : (
          <div className="w-full h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.byDept} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="name" tick={{ fill: activeTheme.muted, fontSize: 11 }} />
                <YAxis tick={{ fill: activeTheme.muted, fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: activeTheme.cardAlt,
                    borderColor: activeTheme.border,
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: activeTheme.text,
                  }}
                />
                <ReferenceLine y={config.targetSec} stroke="#10b981" strokeDasharray="5 5" label={{ value: `Target ${config.targetSec}`, fill: '#10b981', fontSize: 10 }} />
                <Bar dataKey="sec" name="SEC (kWh/m³)" fill={activeTheme.accent} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
