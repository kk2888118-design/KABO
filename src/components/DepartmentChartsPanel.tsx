import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Settings2, TrendingUp } from 'lucide-react';
import { DepartmentThresholds, MeterReading, MetricKey, MetricThreshold } from '../types';
import { Lang } from '../utils/i18n';
import {
  evaluateReadingThresholds,
  getEffectiveThreshold,
  METRIC_META_LIST,
} from '../utils/thresholds';

interface DepartmentChartsPanelProps {
  departmentId: string;
  readings: MeterReading[];
  thresholds: DepartmentThresholds;
  onUpdateThreshold: (deptId: string, metric: MetricKey, next: MetricThreshold) => void;
  canEditThresholds: boolean;
  cardBg: string;
  cardAltBg: string;
  borderCol: string;
  textCol: string;
  mutedCol: string;
  accentColor: string;
  lang?: Lang;
}

export const DepartmentChartsPanel: React.FC<DepartmentChartsPanelProps> = ({
  departmentId,
  readings,
  thresholds,
  onUpdateThreshold,
  canEditThresholds,
  cardBg,
  cardAltBg,
  borderCol,
  textCol,
  mutedCol,
  accentColor,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('tds');
  const [showThresholdEditor, setShowThresholdEditor] = useState(false);

  const meta = useMemo(
    () => METRIC_META_LIST.find((m) => m.key === selectedMetric) || METRIC_META_LIST[0],
    [selectedMetric]
  );

  const effective = getEffectiveThreshold(thresholds, departmentId, selectedMetric);
  const [minDraft, setMinDraft] = useState<string>(effective.min !== undefined ? String(effective.min) : '');
  const [maxDraft, setMaxDraft] = useState<string>(effective.max !== undefined ? String(effective.max) : '');

  const openEditor = () => {
    const cur = getEffectiveThreshold(thresholds, departmentId, selectedMetric);
    setMinDraft(cur.min !== undefined ? String(cur.min) : '');
    setMaxDraft(cur.max !== undefined ? String(cur.max) : '');
    setShowThresholdEditor((v) => !v);
  };

  const chartData = useMemo(() => {
    const sorted = [...readings]
      .filter((r) => typeof r[selectedMetric] === 'number' && Number.isFinite(r[selectedMetric]))
      .reverse()
      .slice(-30);

    return sorted.map((r, idx) => {
      const label = r.timestamp
        ? r.timestamp.replace(/^.*?(\d{1,2}:\d{2}).*$/, '$1').slice(0, 10) || `#${idx + 1}`
        : `#${idx + 1}`;
      return {
        label,
        fullTime: r.timestamp,
        value: Number(r[selectedMetric]),
        recordedBy: r.recordedBy,
      };
    });
  }, [readings, selectedMetric]);

  const stats = useMemo(() => {
    if (chartData.length === 0) return null;
    const values = chartData.map((d) => d.value);
    const latest = values[values.length - 1];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100;
    return { latest, min, max, avg };
  }, [chartData]);

  const latestViolations = useMemo(() => {
    const latest = readings[0];
    if (!latest) return [];
    return evaluateReadingThresholds(latest, thresholds);
  }, [readings, thresholds]);

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    const minVal = minDraft.trim() === '' ? undefined : Number(minDraft);
    const maxVal = maxDraft.trim() === '' ? undefined : Number(maxDraft);
    onUpdateThreshold(departmentId, selectedMetric, {
      min: minVal !== undefined && Number.isFinite(minVal) ? minVal : undefined,
      max: maxVal !== undefined && Number.isFinite(maxVal) ? maxVal : undefined,
    });
    setShowThresholdEditor(false);
  };

  return (
    <div
      className="rounded-2xl border p-4 shadow-md space-y-4"
      style={{ backgroundColor: cardBg, borderColor: borderCol }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4" style={{ color: accentColor }} />
          <h3 className="text-sm font-bold" style={{ color: textCol }}>
            {isEn ? 'Trend Charts & Auto Thresholds' : 'الرسوم البيانية ومراقبة الحدود التلقائية'}
          </h3>
        </div>
        {canEditThresholds && (
          <button
            type="button"
            onClick={openEditor}
            className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition hover:opacity-90"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
          >
            <Settings2 className="w-3.5 h-3.5" style={{ color: accentColor }} />
            <span>{isEn ? 'Edit Safe Limits' : 'تعديل الحدود الآمنة'}</span>
          </button>
        )}
      </div>

      {/* Latest Threshold Violation Banner */}
      {latestViolations.length > 0 ? (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-bold">
              {isEn ? 'Threshold Alert on Latest Reading:' : 'تنبيه تجاوز الحدود في آخر قراءة:'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {latestViolations.map((v) => (
                <span
                  key={v.metric}
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/25 border border-rose-400/40"
                >
                  {isEn ? v.labelEn : v.labelAr}: {v.value} {v.unit} (
                  {v.direction === 'high'
                    ? isEn
                      ? `> ${v.limit}`
                      : `أعلى من ${v.limit}`
                    : isEn
                    ? `< ${v.limit}`
                    : `أقل من ${v.limit}`}
                  )
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        readings.length > 0 && (
          <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isEn
                ? 'All metrics in the latest reading are within configured safe limits.'
                : 'جميع قياسات آخر قراءة داخل الحدود الآمنة الطبيعية.'}
            </span>
          </div>
        )
      )}

      {/* Metric Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {METRIC_META_LIST.map((m) => {
          const isActive = m.key === selectedMetric;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setSelectedMetric(m.key);
                const cur = getEffectiveThreshold(thresholds, departmentId, m.key);
                setMinDraft(cur.min !== undefined ? String(cur.min) : '');
                setMaxDraft(cur.max !== undefined ? String(cur.max) : '');
              }}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition"
              style={
                isActive
                  ? { backgroundColor: m.color, color: '#ffffff', borderColor: m.color }
                  : { backgroundColor: cardAltBg, color: mutedCol, borderColor: borderCol }
              }
            >
              {isEn ? m.labelEn : m.labelAr}
            </button>
          );
        })}
      </div>

      {/* Threshold Editor */}
      {showThresholdEditor && canEditThresholds && (
        <form
          onSubmit={handleSaveThresholds}
          className="p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-3 gap-2 items-end"
          style={{ backgroundColor: cardAltBg, borderColor: `${accentColor}55` }}
        >
          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: mutedCol }}>
              {isEn ? `Min safe (${meta.unit})` : `الحد الأدنى الآمن (${meta.unit})`}
            </label>
            <input
              type="number"
              step="any"
              value={minDraft}
              onChange={(e) => setMinDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: mutedCol }}>
              {isEn ? `Max safe (${meta.unit})` : `الحد الأقصى الآمن (${meta.unit})`}
            </label>
            <input
              type="number"
              step="any"
              value={maxDraft}
              onChange={(e) => setMaxDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
            />
          </div>
          <div className="flex gap-1.5">
            <button
              type="submit"
              className="flex-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: accentColor }}
            >
              {isEn ? 'Save' : 'حفظ الحدود'}
            </button>
            <button
              type="button"
              onClick={() => setShowThresholdEditor(false)}
              className="px-2.5 py-1.5 rounded-lg border text-xs"
              style={{ borderColor: borderCol, color: mutedCol }}
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
          </div>
        </form>
      )}

      {/* Summary Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label: isEn ? 'Latest' : 'آخر قراءة', value: `${stats.latest} ${meta.unit}` },
            { label: isEn ? 'Average' : 'المتوسط', value: `${stats.avg} ${meta.unit}` },
            { label: isEn ? 'Max' : 'الأعلى', value: `${stats.max} ${meta.unit}` },
            {
              label: isEn ? 'Safe Range' : 'الحد الآمن',
              value: `${effective.min ?? '—'} - ${effective.max ?? '—'} ${meta.unit}`,
            },
          ].map((s) => (
            <div
              key={s.label}
              className="p-2.5 rounded-xl border text-center"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
            >
              <div className="text-[10px]" style={{ color: mutedCol }}>
                {s.label}
              </div>
              <div className="text-xs sm:text-sm font-extrabold tabular-nums mt-0.5" style={{ color: textCol }}>
                {s.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Chart Area */}
      {chartData.length === 0 ? (
        <div
          className="p-8 rounded-xl border border-dashed text-center text-xs"
          style={{ borderColor: borderCol, color: mutedCol }}
        >
          {isEn
            ? `No logged readings with ${meta.labelEn} yet. Add readings to plot the live trend.`
            : `لا توجد قراءات مسجلة تحتوي على ${meta.labelAr} بعد. أضف قراءات لعرض المنحنى البياني.`}
        </div>
      ) : (
        <div className="w-full h-64" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={`grad-${selectedMetric}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={meta.color} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={meta.color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="label" tick={{ fill: mutedCol, fontSize: 10 }} />
              <YAxis tick={{ fill: mutedCol, fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: cardAltBg,
                  borderColor: borderCol,
                  borderRadius: '0.75rem',
                  fontSize: '11px',
                  color: textCol,
                }}
                formatter={(val: unknown) => [`${val} ${meta.unit}`, isEn ? meta.labelEn : meta.labelAr]}
              />
              {typeof effective.max === 'number' && (
                <ReferenceLine
                  y={effective.max}
                  stroke="#ef4444"
                  strokeDasharray="5 5"
                  label={{ value: `MAX ${effective.max}`, fill: '#ef4444', fontSize: 10, position: 'insideTopRight' }}
                />
              )}
              {typeof effective.min === 'number' && effective.min > 0 && (
                <ReferenceLine
                  y={effective.min}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{ value: `MIN ${effective.min}`, fill: '#f59e0b', fontSize: 10, position: 'insideBottomRight' }}
                />
              )}
              <Area
                type="monotone"
                dataKey="value"
                stroke={meta.color}
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#grad-${selectedMetric})`}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
