import { DepartmentThresholds } from '../types';
import { evaluateReadingThresholds } from './thresholds';
import { Lang } from './i18n';

export interface TableFieldSpec {
  key: string;
  label: string;
  unit?: string;
  type: 'number' | 'text';
  min?: number;
  max?: number;
}

export interface AiDetectedMeter {
  label: string;
  value: string;
  numericValue?: number;
  hasNumericValue?: boolean;
  unit?: string;
  matchedFieldKey?: string;
  confidence?: 'high' | 'medium' | 'low';
  status?: 'normal' | 'warning' | 'critical';
  reason?: string;
}

export interface AiMappedField {
  fieldKey: string;
  value: string;
  numericValue?: number;
  hasNumericValue?: boolean;
  unit?: string;
}

export interface AiAnalysisApiResponse {
  detectedUnitIndex: number | null;
  detectedMeters: AiDetectedMeter[];
  mappedFields: AiMappedField[];
  readings: {
    pressure?: number | null;
    flow?: number | null;
    tds?: number | null;
    ph?: number | null;
    temperature?: number | null;
    power?: number | null;
    recovery?: number | null;
  };
  status: 'normal' | 'warning' | 'critical';
  faults: string[];
  recommendedWorkOrderTitle?: string;
  notes: string;
  recommendations: string;
}

export interface ProcessedAiInspection {
  raw: AiAnalysisApiResponse;
  mergedInputValues: Record<string, string>;
  newlyMappedKeys: string[];
  matchedCount: number;
  finalStatus: 'normal' | 'warning' | 'critical';
  allFaults: string[];
  autoSaved?: boolean;
  autoSavedAt?: string;
  autoSavedTableTitle?: string;
  autoSavedUnitLabel?: string;
  pendingUnitSelection?: boolean;
}

/**
 * Compresses large mobile camera images to <= 1280px JPEG before sending to Gemini Vision.
 */
export function compressMeterImageDataUrl(
  rawDataUrl: string,
  maxSide = 1280,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve) => {
    if (!rawDataUrl.startsWith('data:image/')) {
      resolve(rawDataUrl);
      return;
    }
    const img = new Image();
    img.onerror = () => resolve(rawDataUrl);
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width <= maxSide && height <= maxSide && rawDataUrl.length < 1_500_000) {
          resolve(rawDataUrl);
          return;
        }
        const ratio = Math.min(1, maxSide / Math.max(width, height));
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.src = rawDataUrl;
  });
}

const KEYWORD_GROUPS: Array<{
  metric: keyof AiAnalysisApiResponse['readings'];
  keywords: string[];
}> = [
  {
    metric: 'pressure',
    keywords: [
      'pressure',
      'press',
      'bar',
      'psi',
      'kpa',
      'mpa',
      'dp',
      'delta p',
      'inlet',
      'outlet',
      'ضغط',
      'فرق الضغط',
      'دخول',
      'خروج',
    ],
  },
  {
    metric: 'flow',
    keywords: [
      'flow',
      'permeate',
      'product',
      'concentrate',
      'reject',
      'brine',
      'm3/h',
      'm³/h',
      'm3',
      'l/h',
      'l/min',
      'gpm',
      'تدفق',
      'منتج',
      'رجيع',
      'تصريف',
    ],
  },
  {
    metric: 'tds',
    keywords: [
      'tds',
      'salinity',
      'cond',
      'conductivity',
      'ec',
      'ppm',
      'us/cm',
      'µs/cm',
      'ms/cm',
      'ملوح',
      'أملاح',
      'املاح',
      'توصيل',
    ],
  },
  {
    metric: 'ph',
    keywords: ['ph', 'orp', 'حموض', 'اس هيدروجيني', 'الرقم الهيدروجيني'],
  },
  {
    metric: 'temperature',
    keywords: ['temp', 'temperature', '°c', 'celsius', 'حرار'],
  },
  {
    metric: 'power',
    keywords: [
      'power',
      'kw',
      'kva',
      'kwh',
      'amp',
      'current',
      'volt',
      'hz',
      'freq',
      'قدرة',
      'طاق',
      'تيار',
      'أمبير',
      'امبير',
      'جهد',
      'فولت',
      'تردد',
    ],
  },
  {
    metric: 'recovery',
    keywords: ['recovery', 'استرجاع', 'نسبة الاستخلاص'],
  },
];

function extractCleanStringValue(
  item: { value?: string; numericValue?: number; hasNumericValue?: boolean },
  fieldType: 'number' | 'text'
): string | null {
  if (fieldType === 'number') {
    if (item.hasNumericValue && typeof item.numericValue === 'number' && Number.isFinite(item.numericValue)) {
      return String(item.numericValue);
    }
    if (typeof item.value === 'string') {
      const match = item.value.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
      if (match) return match[0];
    }
    return null;
  }
  const str = typeof item.value === 'string' ? item.value.trim() : '';
  return str || null;
}

/**
 * Maps AI-extracted meter readings to exact active table fields, validates against table min/max
 * AND plant department thresholds, and escalates status & faults if any violation is detected.
 */
export function mapAndValidateAiInspection(params: {
  apiResult: AiAnalysisApiResponse;
  existingInputs: Record<string, string>;
  tableFields: TableFieldSpec[];
  departmentId: string;
  thresholds: DepartmentThresholds;
  lang: Lang;
}): ProcessedAiInspection {
  const { apiResult, existingInputs, tableFields, departmentId, thresholds, lang } = params;
  const isEn = lang === 'en';
  const merged = { ...existingInputs };
  const mappedKeySet = new Set<string>();
  const fieldByKey = new Map(tableFields.map((f) => [f.key, f]));

  // 1. Direct exact matches from mappedFields
  for (const mf of apiResult.mappedFields || []) {
    if (!mf?.fieldKey) continue;
    const spec = fieldByKey.get(mf.fieldKey);
    if (!spec) continue;
    const valStr = extractCleanStringValue(mf, spec.type);
    if (valStr !== null) {
      merged[spec.key] = valStr;
      mappedKeySet.add(spec.key);
    }
  }

  // 2. Direct matchedFieldKey from detectedMeters (if not filled yet)
  for (const dm of apiResult.detectedMeters || []) {
    if (dm?.matchedFieldKey) {
      const spec = fieldByKey.get(dm.matchedFieldKey);
      if (spec && !mappedKeySet.has(spec.key)) {
        const valStr = extractCleanStringValue(dm, spec.type);
        if (valStr !== null) {
          merged[spec.key] = valStr;
          mappedKeySet.add(spec.key);
        }
      }
    }
  }

  // 3. Fuzzy label/token match from detectedMeters onto any remaining unmapped tableFields
  for (const dm of apiResult.detectedMeters || []) {
    const dmTokens = `${dm.label || ''} ${dm.unit || ''}`
      .toLowerCase()
      .split(/[\s/()\-_:.,]+/)
      .filter((t) => t.length >= 2);
    if (dmTokens.length === 0) continue;

    let bestSpec: TableFieldSpec | null = null;
    let bestScore = 0;

    for (const spec of tableFields) {
      if (mappedKeySet.has(spec.key)) continue;
      const specHay = `${spec.label} ${spec.unit || ''}`.toLowerCase();
      let score = 0;
      for (const tok of dmTokens) {
        if (specHay.includes(tok)) score += tok.length >= 4 ? 2 : 1;
      }
      if (score > bestScore && score >= 2) {
        bestScore = score;
        bestSpec = spec;
      }
    }

    if (bestSpec) {
      const valStr = extractCleanStringValue(dm, bestSpec.type);
      if (valStr !== null) {
        merged[bestSpec.key] = valStr;
        mappedKeySet.add(bestSpec.key);
      }
    }
  }

  // 4. Fallback standardReadings keyword matching onto remaining unmapped fields
  const std = apiResult.readings || {};
  for (const spec of tableFields) {
    if (mappedKeySet.has(spec.key)) continue;
    const hay = `${spec.key} ${spec.label} ${spec.unit || ''}`.toLowerCase();
    for (const group of KEYWORD_GROUPS) {
      const val = std[group.metric];
      if (val !== null && val !== undefined && Number.isFinite(val)) {
        if (group.keywords.some((kw) => hay.includes(kw))) {
          merged[spec.key] = String(val);
          mappedKeySet.add(spec.key);
          break;
        }
      }
    }
  }

  // 5. Evaluate limits: (a) AI faults + meter statuses, (b) table field min/max, (c) plant thresholds
  const faultMessages: string[] = [...(apiResult.faults || [])];
  let finalStatus: 'normal' | 'warning' | 'critical' = apiResult.status || 'normal';

  for (const dm of apiResult.detectedMeters || []) {
    if (dm.status === 'critical') {
      finalStatus = 'critical';
    } else if (dm.status === 'warning' && finalStatus === 'normal') {
      finalStatus = 'warning';
    }
    if ((dm.status === 'critical' || dm.status === 'warning') && dm.reason) {
      const tag = `${dm.label} (${dm.value}${dm.unit ? ` ${dm.unit}` : ''}): ${dm.reason}`;
      if (!faultMessages.some((f) => f.includes(dm.label))) {
        faultMessages.push(tag);
      }
    }
  }

  // Check table column/parameter min & max limits
  for (const fieldKey of mappedKeySet) {
    const spec = fieldByKey.get(fieldKey);
    if (!spec || spec.type !== 'number') continue;
    const numVal = Number(merged[fieldKey]);
    if (!Number.isFinite(numVal)) continue;

    if (typeof spec.min === 'number' && numVal < spec.min) {
      const ratio = spec.min > 0 ? numVal / spec.min : 0;
      const lvl: 'warning' | 'critical' = ratio <= 0.85 ? 'critical' : 'warning';
      if (lvl === 'critical') finalStatus = 'critical';
      else if (finalStatus === 'normal') finalStatus = 'warning';

      faultMessages.push(
        isEn
          ? `${spec.label}: ${numVal} ${spec.unit || ''} is below minimum limit (${spec.min})`
          : `${spec.label}: القيمة ${numVal} ${spec.unit || ''} أقل من الحد الأدنى (${spec.min})`
      );
    } else if (typeof spec.max === 'number' && numVal > spec.max) {
      const ratio = spec.max > 0 ? numVal / spec.max : 2;
      const lvl: 'warning' | 'critical' = ratio >= 1.15 ? 'critical' : 'warning';
      if (lvl === 'critical') finalStatus = 'critical';
      else if (finalStatus === 'normal') finalStatus = 'warning';

      faultMessages.push(
        isEn
          ? `${spec.label}: ${numVal} ${spec.unit || ''} exceeds maximum limit (${spec.max})`
          : `${spec.label}: القيمة ${numVal} ${spec.unit || ''} تتجاوز الحد الأقصى (${spec.max})`
      );
    }
  }

  // Check global department thresholds
  const violations = evaluateReadingThresholds(
    {
      departmentId,
      pressure: std.pressure ?? undefined,
      flow: std.flow ?? undefined,
      tds: std.tds ?? undefined,
      ph: std.ph ?? undefined,
      temperature: std.temperature ?? undefined,
      power: std.power ?? undefined,
    },
    thresholds
  );

  for (const v of violations) {
    if (v.level === 'critical') finalStatus = 'critical';
    else if (finalStatus === 'normal') finalStatus = 'warning';
    const msg = isEn
      ? `${v.labelEn}: ${v.value} ${v.unit} (${v.direction === 'high' ? '>' : '<'} ${v.limit})`
      : `${v.labelAr}: ${v.value} ${v.unit} (${v.direction === 'high' ? 'أعلى من' : 'أقل من'} ${v.limit})`;
    if (!faultMessages.some((m) => m.includes(v.labelAr) || m.includes(v.labelEn))) {
      faultMessages.push(msg);
    }
  }

  // Ensure fault presence always upgrades status at least to warning
  if (faultMessages.length > 0 && finalStatus === 'normal') {
    finalStatus = 'warning';
  }

  return {
    raw: apiResult,
    mergedInputValues: merged,
    newlyMappedKeys: Array.from(mappedKeySet),
    matchedCount: mappedKeySet.size,
    finalStatus,
    allFaults: Array.from(new Set(faultMessages)),
  };
}
