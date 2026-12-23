import { DepartmentThresholds, MeterReading, MetricKey, MetricThreshold } from '../types';

export interface MetricMeta {
  key: MetricKey;
  labelAr: string;
  labelEn: string;
  unit: string;
  color: string;
  defaultMin?: number;
  defaultMax?: number;
}

export const METRIC_META_LIST: MetricMeta[] = [
  { key: 'tds', labelAr: 'الملوحة (TDS)', labelEn: 'Salinity (TDS)', unit: 'ppm', color: '#06b6d4', defaultMin: 10, defaultMax: 500 },
  { key: 'pressure', labelAr: 'الضغط', labelEn: 'Pressure', unit: 'bar', color: '#f59e0b', defaultMin: 1, defaultMax: 68 },
  { key: 'flow', labelAr: 'التدفق', labelEn: 'Flow', unit: 'm³/h', color: '#10b981', defaultMin: 5, defaultMax: 1500 },
  { key: 'ph', labelAr: 'الحموضة (pH)', labelEn: 'pH Level', unit: 'pH', color: '#a855f7', defaultMin: 6.5, defaultMax: 8.5 },
  { key: 'temperature', labelAr: 'الحرارة', labelEn: 'Temperature', unit: '°C', color: '#f97316', defaultMin: 10, defaultMax: 42 },
  { key: 'power', labelAr: 'القدرة الكهربائية', labelEn: 'Power', unit: 'kW', color: '#3b82f6', defaultMin: 0, defaultMax: 5000 },
];

export function getEffectiveThreshold(
  thresholds: DepartmentThresholds,
  deptId: string,
  metric: MetricKey
): MetricThreshold {
  const custom = thresholds[deptId]?.[metric];
  const meta = METRIC_META_LIST.find((m) => m.key === metric);
  return {
    min: custom?.min !== undefined ? custom.min : meta?.defaultMin,
    max: custom?.max !== undefined ? custom.max : meta?.defaultMax,
  };
}

export interface ThresholdViolation {
  metric: MetricKey;
  labelAr: string;
  labelEn: string;
  value: number;
  limit: number;
  direction: 'high' | 'low';
  unit: string;
  level: 'warning' | 'critical';
}

export function evaluateReadingThresholds(
  reading: Pick<MeterReading, 'departmentId' | 'tds' | 'pressure' | 'flow' | 'ph' | 'temperature' | 'power'>,
  thresholds: DepartmentThresholds
): ThresholdViolation[] {
  const violations: ThresholdViolation[] = [];

  for (const meta of METRIC_META_LIST) {
    const val = reading[meta.key];
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    const th = getEffectiveThreshold(thresholds, reading.departmentId, meta.key);

    if (typeof th.max === 'number' && val > th.max) {
      const ratio = th.max > 0 ? val / th.max : 2;
      violations.push({
        metric: meta.key,
        labelAr: meta.labelAr,
        labelEn: meta.labelEn,
        value: val,
        limit: th.max,
        direction: 'high',
        unit: meta.unit,
        level: ratio >= 1.15 ? 'critical' : 'warning',
      });
    } else if (typeof th.min === 'number' && val < th.min) {
      const ratio = th.min > 0 ? val / th.min : 0;
      violations.push({
        metric: meta.key,
        labelAr: meta.labelAr,
        labelEn: meta.labelEn,
        value: val,
        limit: th.min,
        direction: 'low',
        unit: meta.unit,
        level: ratio <= 0.85 ? 'critical' : 'warning',
      });
    }
  }

  return violations;
}
