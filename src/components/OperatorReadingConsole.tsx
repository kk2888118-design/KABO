import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Calculator,
  Camera,
  CheckCircle2,
  Clock,
  Eraser,
  Gauge,
  LayoutGrid,
  List,
  Loader2,
  Minus,
  Monitor,
  Plus,
  Sparkles,
  Upload,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { CustomTable, Department, TableColumn } from '../types';
import { applyFormulasToRow, isTimeColumnMeta, unlockAudio } from '../utils/plantUtils';
import { ProcessedAiInspection } from '../utils/aiMeterMapper';
import { registerBackHandler } from '../utils/backButtonManager';
import { Lang } from '../utils/i18n';

export interface OperatorParamSpec {
  key: string;
  rowIdx: number;
  label: string;
  unit?: string;
  type: 'number' | 'text';
  min?: number;
  max?: number;
  lastValue?: string | number | null;
}

interface OperatorReadingConsoleProps {
  department: Department;
  deptName: string;
  activeTable: CustomTable;
  deptCustomTables: CustomTable[];
  activeCols: TableColumn[];
  activeRows: Record<string, any>[];
  isRowParamTable: boolean;
  paramColId: string;
  unitColId: string;
  baseColSet: Set<string>;
  selectedUnit: number | null;
  onSelectUnit: (unit: number) => void;
  onSelectTable: (tableId: string) => void;
  tableInputValues: Record<string, string>;
  onChangeInputValues: (next: Record<string, string>) => void;
  status: 'normal' | 'warning' | 'critical';
  onChangeStatus: (next: 'normal' | 'warning' | 'critical') => void;
  recordedBy: string;
  onChangeRecordedBy: (val: string) => void;
  notes: string;
  onChangeNotes: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  inlineError: string | null;
  aiEnabled: boolean;
  analyzingImage: boolean;
  captureTarget: 'meter' | 'screen';
  onChangeCaptureTarget: (target: 'meter' | 'screen') => void;
  onOpenCamera: () => void;
  onUploadImage: (e: React.ChangeEvent<HTMLInputElement>) => void;
  capturedPreview: string | null;
  aiAnalysisResult: any;
  aiInspection?: ProcessedAiInspection | null;
  autoInsertAi?: boolean;
  onToggleAutoInsertAi?: (next: boolean) => void;
  onReplayAlertSound?: (level: 'warning' | 'critical') => void;
  onCreateFaultOrder?: () => void;
  workOrderCreated?: boolean;
  matchedFieldsCount: number;
  onClearCapturedPreview: () => void;
  cardBg: string;
  cardAltBg: string;
  borderCol: string;
  textCol: string;
  mutedCol: string;
  accentColor: string;
  accentText: string;
  lang: Lang;
  onCancelModal?: () => void;
}

export const OperatorReadingConsole: React.FC<OperatorReadingConsoleProps> = ({
  department,
  deptName,
  activeTable,
  deptCustomTables,
  activeCols,
  activeRows,
  isRowParamTable,
  paramColId,
  unitColId,
  baseColSet,
  selectedUnit,
  onSelectUnit,
  onSelectTable,
  tableInputValues,
  onChangeInputValues,
  status,
  onChangeStatus,
  recordedBy,
  onChangeRecordedBy,
  notes,
  onChangeNotes,
  onSubmit,
  inlineError,
  aiEnabled,
  analyzingImage,
  captureTarget,
  onChangeCaptureTarget,
  onOpenCamera,
  onUploadImage,
  capturedPreview,
  aiAnalysisResult,
  aiInspection,
  autoInsertAi = true,
  onToggleAutoInsertAi,
  onReplayAlertSound,
  onCreateFaultOrder,
  workOrderCreated = false,
  matchedFieldsCount,
  onClearCapturedPreview,
  cardBg,
  cardAltBg,
  borderCol,
  textCol,
  mutedCol,
  accentColor,
  accentText,
  lang,
  onCancelModal,
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';

  const [entryLayout, setEntryLayout] = useState<'grid' | 'sheet'>('grid');
  const [showScannerDrawer, setShowScannerDrawer] = useState(false);

  const needsUnitSelection = department.unitCount > 1 && selectedUnit === null;

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Phone back button bindings for scanner drawer and modal console
  React.useEffect(() => {
    if (!showScannerDrawer) return;
    return registerBackHandler(() => setShowScannerDrawer(false));
  }, [showScannerDrawer]);

  React.useEffect(() => {
    if (!onCancelModal) return;
    return registerBackHandler(() => onCancelModal());
  }, [onCancelModal]);

  // Build rich parameter specs including previous logged value and min/max safety bounds
  const params = useMemo<OperatorParamSpec[]>(() => {
    if (isRowParamTable) {
      const readingCols = activeCols.filter((c) => !baseColSet.has(c.id));
      const latestCol = readingCols[readingCols.length - 1];
      return activeRows
        .map<OperatorParamSpec | null>((r, rIdx) => {
          const rawParam = r[paramColId];
          if (rawParam === undefined || rawParam === null || String(rawParam).trim() === '') return null;
          const unitVal = unitColId && r[unitColId] ? String(r[unitColId]).trim() : '';
          const prevVal = latestCol ? r[latestCol.id] : undefined;
          return {
            key: `row_${rIdx}`,
            rowIdx: rIdx,
            label: String(rawParam).trim(),
            unit: unitVal || undefined,
            type: 'number',
            lastValue: prevVal !== undefined && prevVal !== null && prevVal !== '' ? prevVal : null,
          };
        })
        .filter((p): p is OperatorParamSpec => p !== null);
    }

    const latestRow = activeRows.length > 0 ? activeRows[activeRows.length - 1] : undefined;
    return activeCols
      .filter((c) => !isTimeColumnMeta(c) && !c.formula)
      .map((c) => {
        const prevVal = latestRow ? latestRow[c.id] : undefined;
        return {
          key: c.id,
          rowIdx: -1,
          label: c.name,
          type: c.type,
          min: c.min,
          max: c.max,
          lastValue: prevVal !== undefined && prevVal !== null && prevVal !== '' ? prevVal : null,
        };
      });
  }, [activeCols, activeRows, isRowParamTable, paramColId, unitColId, baseColSet]);

  const filteredParams = params;

  const filledCount = useMemo(
    () => params.filter((p) => (tableInputValues[p.key] ?? '').trim() !== '').length,
    [params, tableInputValues]
  );

  const completionPct = params.length > 0 ? Math.round((filledCount / params.length) * 100) : 0;

  // Live out-of-range check on entered values
  const outOfRangeKeys = useMemo(() => {
    const alerts = new Map<string, 'low' | 'high'>();
    params.forEach((p) => {
      if (p.type !== 'number') return;
      const raw = (tableInputValues[p.key] ?? '').trim();
      if (!raw) return;
      const val = Number(raw);
      if (!Number.isFinite(val)) return;
      if (typeof p.min === 'number' && val < p.min) alerts.set(p.key, 'low');
      else if (typeof p.max === 'number' && val > p.max) alerts.set(p.key, 'high');
    });
    return alerts;
  }, [params, tableInputValues]);

  // Live calculated formulas preview (for column-based tables with formulas)
  const liveFormulas = useMemo(() => {
    if (isRowParamTable) return [];
    const formulaCols = activeCols.filter((c) => !!c.formula);
    if (formulaCols.length === 0) return [];
    const hasAnyInput = params.some((p) => (tableInputValues[p.key] ?? '').trim() !== '');
    if (!hasAnyInput) return [];

    const draftRow: Record<string, any> = {};
    activeCols.forEach((col) => {
      if (!col.formula && !isTimeColumnMeta(col)) {
        const raw = tableInputValues[col.id];
        if (raw !== undefined && raw !== '') {
          draftRow[col.id] = col.type === 'number' ? parseFloat(raw) || 0 : raw;
        } else {
          draftRow[col.id] = col.type === 'number' ? 0 : '';
        }
      }
    });
    const evaluated = applyFormulasToRow(draftRow, activeCols);
    return formulaCols.map((c) => {
      const val = evaluated[c.id];
      const numVal = typeof val === 'number' ? val : Number(val);
      const out =
        Number.isFinite(numVal) &&
        ((typeof c.min === 'number' && numVal < c.min) || (typeof c.max === 'number' && numVal > c.max));
      return {
        col: c,
        value: val !== undefined && val !== '' ? val : '—',
        outOfRange: out,
      };
    });
  }, [activeCols, isRowParamTable, params, tableInputValues]);

  const hasPreviousValues = useMemo(
    () => params.some((p) => p.lastValue !== null && p.lastValue !== undefined),
    [params]
  );

  const handleCopyPrevious = () => {
    const next: Record<string, string> = { ...tableInputValues };
    params.forEach((p) => {
      if (p.lastValue !== null && p.lastValue !== undefined) {
        next[p.key] = String(p.lastValue);
      }
    });
    onChangeInputValues(next);
  };

  const handleStepNumber = (param: OperatorParamSpec, delta: number) => {
    const currentRaw = (tableInputValues[param.key] ?? '').trim();
    const fallbackBase =
      currentRaw !== ''
        ? Number(currentRaw)
        : param.lastValue !== null && param.lastValue !== undefined && Number.isFinite(Number(param.lastValue))
        ? Number(param.lastValue)
        : 0;
    const base = Number.isFinite(fallbackBase) ? fallbackBase : 0;
    const nextVal = Math.round((base + delta) * 100) / 100;
    onChangeInputValues({ ...tableInputValues, [param.key]: String(nextVal) });
  };

  const handleKeyDownNext = (e: React.KeyboardEvent<HTMLInputElement>, currentIdx: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextParam = filteredParams[currentIdx + 1];
      if (nextParam && inputRefs.current[nextParam.key]) {
        inputRefs.current[nextParam.key]?.focus();
        inputRefs.current[nextParam.key]?.select();
      }
    }
  };

  const quickNotes = isEn
    ? ['Stable operation', 'Pressures checked', 'Monitor differential pressure', 'Chemical tank refilled']
    : ['التشغيل مستقر والضغوط طبيعية', 'تمت مراجعة الفلاتر والعدادات', 'يلزم متابعة فرق الضغط', 'تم تزويد خزان الكيماويات'];

  const liveTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div
      className="rounded-2xl border shadow-sm overflow-hidden transition-colors duration-200"
      style={{ backgroundColor: cardBg, borderColor: borderCol }}
    >
      {/* Top Operator Console Header */}
      <div
        className="px-3 py-2.5 border-b flex flex-col justify-between gap-2"
        style={{ borderColor: borderCol, backgroundColor: cardAltBg }}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]" style={{ color: mutedCol }}>
            <span className="font-semibold" style={{ color: accentColor }}>
              {deptName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[140px]">{activeTable.title}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-2.5 h-2.5" />
              {liveTimeStr}
            </span>
          </div>
          <h3 className="text-sm font-bold" style={{ color: textCol }}>
            {isEn ? 'Operator Reading Entry Sheet' : 'نموذج تسجيل قراءات المشغل'}
          </h3>
          {activeTable.description && (
            <p className="text-[11px] leading-snug" style={{ color: mutedCol }}>
              {activeTable.description}
            </p>
          )}
        </div>

        {/* Right Controls: Progress + Quick Actions */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Completion Counter & Thin Bar */}
          <div className="flex items-center gap-2 px-2 py-1 rounded-lg border" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="text-[10px] font-semibold tabular-nums" style={{ color: textCol }}>
              {isEn ? `${filledCount} / ${params.length} filled` : `${filledCount} / ${params.length} حقل`}
            </div>
            <div className="w-10 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: cardAltBg }}>
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${completionPct}%`,
                  backgroundColor: outOfRangeKeys.size > 0 ? '#d97706' : accentColor,
                }}
              />
            </div>
          </div>

          {hasPreviousValues && (
            <button
              type="button"
              onClick={handleCopyPrevious}
              className="px-2 py-1.5 rounded-lg border text-[10.5px] font-semibold inline-flex items-center gap-1 transition hover:opacity-90 whitespace-nowrap"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
              title={isEn ? 'Copy values from the latest logged reading' : 'نسخ قيم آخر قراءة مسجلة لتعديل المتغير فقط'}
            >
              <ArrowDownToLine className="w-3 h-3" style={{ color: accentColor }} />
              <span>{isEn ? 'Copy Last' : 'نسخ آخر قراءة'}</span>
            </button>
          )}

          {/* Direct AI Camera Capture button right next to Copy Last */}
          <button
            type="button"
            disabled={analyzingImage}
            onClick={() => {
              void unlockAudio();
              onOpenCamera();
            }}
            className="btn-accent px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold inline-flex items-center gap-1 transition hover:opacity-90 disabled:opacity-55 whitespace-nowrap shadow-xs"
            style={{ backgroundColor: accentColor, color: accentText }}
            data-keep-white="true"
            title={isEn ? 'Capture meter with camera for AI entry' : 'التقاط بالكاميرا ليحللها الذكاء الاصطناعي ويدخل البيانات'}
          >
            {analyzingImage ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
            <span>{isEn ? 'AI Camera' : 'كاميرا (AI)'}</span>
          </button>

          {/* Direct AI Image Upload button right next to Copy Last */}
          <label
            onClick={() => {
              if (!analyzingImage) void unlockAudio();
            }}
            className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold inline-flex items-center gap-1 transition whitespace-nowrap ${
              analyzingImage ? 'opacity-55 pointer-events-none' : 'cursor-pointer hover:opacity-90'
            }`}
            style={{
              backgroundColor: `${accentColor}1a`,
              borderColor: `${accentColor}66`,
              color: accentColor,
            }}
            title={isEn ? 'Upload meter photo for AI entry' : 'إضافة صورة ليحللها الذكاء الاصطناعي ويدخل البيانات'}
          >
            <Upload className="w-3 h-3" />
            <span>{isEn ? 'Add Photo' : 'إضافة صورة'}</span>
            <input
              type="file"
              accept="image/*"
              disabled={analyzingImage}
              onChange={onUploadImage}
              className="hidden"
            />
          </label>

          {/* Toggle AI Scan Options (Meter vs Screen / Auto-Insert) */}
          <button
            type="button"
            onClick={() => {
              void unlockAudio();
              setShowScannerDrawer((v) => !v);
            }}
            className="px-2 py-1.5 rounded-lg border text-[10.5px] font-semibold inline-flex items-center gap-1 transition whitespace-nowrap"
            style={
              showScannerDrawer || Boolean(aiInspection)
                ? { backgroundColor: cardBg, borderColor: accentColor, color: accentColor }
                : { backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }
            }
            title={isEn ? 'AI Scanner Options' : 'خيارات تحليل الذكاء الاصطناعي'}
          >
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>{isEn ? 'AI Mode' : 'خيارات AI'}</span>
          </button>

          {filledCount > 0 && (
            <button
              type="button"
              onClick={() => onChangeInputValues({})}
              className="px-2 py-1.5 rounded-lg border text-[10.5px] font-semibold inline-flex items-center gap-1 transition hover:opacity-90 whitespace-nowrap"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
              title={isEn ? 'Clear all fields' : 'تفريغ الحقول'}
            >
              <Eraser className="w-3 h-3" />
              <span>{isEn ? 'Clear' : 'مسح'}</span>
            </button>
          )}

          {onCancelModal && (
            <button
              type="button"
              onClick={onCancelModal}
              className="p-1.5 rounded-lg border transition"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
              aria-label={isEn ? 'Close' : 'إغلاق'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <form onSubmit={onSubmit} className="p-3 space-y-3.5">
        {inlineError && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-400 font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{inlineError}</span>
          </div>
        )}

        {/* Collapsible AI Camera / Control Screen Scanner Drawer & Results */}
        {(showScannerDrawer || analyzingImage || Boolean(capturedPreview) || Boolean(aiInspection)) && (
          <div
            className="p-3 rounded-xl border space-y-2.5"
            style={{ backgroundColor: cardAltBg, borderColor: `${accentColor}55` }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: accentColor }}>
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>
                  {isEn
                    ? 'AI Meter Reader & Auto-Entry'
                    : 'قارئ العدادات بالذكاء الاصطناعي والإدخال التلقائي'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onToggleAutoInsertAi && (
                  <label
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer select-none"
                    style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                  >
                    <input
                      type="checkbox"
                      checked={autoInsertAi}
                      onChange={(e) => onToggleAutoInsertAi(e.target.checked)}
                      className="accent-cyan-500 w-3.5 h-3.5"
                    />
                    <span>{isEn ? 'Auto-save to table' : 'حفظ تلقائي بالجدول'}</span>
                  </label>
                )}
              </div>
            </div>

            {analyzingImage && (
              <div
                className="p-2.5 rounded-lg border flex items-center gap-2 text-xs font-bold"
                style={{ backgroundColor: cardBg, borderColor: `${accentColor}66`, color: accentColor }}
              >
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>
                  {isEn
                    ? 'Analyzing photo with AI, extracting readings & filling fields...'
                    : 'جاري تحليل الصورة بالذكاء الاصطناعي، استخراج القراءات، وإدخال البيانات المطلوبة...'}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex p-0.5 rounded-lg border" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
                <button
                  type="button"
                  onClick={() => onChangeCaptureTarget('meter')}
                  className="px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition"
                  style={
                    captureTarget === 'meter'
                      ? { backgroundColor: accentColor, color: accentText }
                      : { color: mutedCol }
                  }
                  data-keep-white={captureTarget === 'meter' ? 'true' : undefined}
                >
                  <Gauge className="w-3 h-3" />
                  <span>{isEn ? 'Gauge' : 'عداد قياس'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCaptureTarget('screen')}
                  className="px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition"
                  style={
                    captureTarget === 'screen'
                      ? { backgroundColor: accentColor, color: accentText }
                      : { color: mutedCol }
                  }
                  data-keep-white={captureTarget === 'screen' ? 'true' : undefined}
                >
                  <Monitor className="w-3 h-3" />
                  <span>{isEn ? 'PLC / HMI' : 'شاشة تحكم'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  void unlockAudio();
                  onOpenCamera();
                }}
                disabled={analyzingImage}
                className="btn-accent px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: accentColor, color: accentText }}
                data-keep-white="true"
              >
                <Camera className="w-3 h-3" />
                <span>{isEn ? 'Camera' : 'التقاط بالكاميرا'}</span>
              </button>

              <label
                onClick={() => {
                  if (!analyzingImage) void unlockAudio();
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition ${
                  analyzingImage ? 'opacity-50 pointer-events-none' : 'cursor-pointer hover:opacity-90'
                }`}
                style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
              >
                <Upload className="w-3 h-3" style={{ color: accentColor }} />
                <span>{isEn ? 'Upload Image' : 'إضافة صورة'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={analyzingImage}
                  onChange={onUploadImage}
                  className="hidden"
                />
              </label>
            </div>

            {capturedPreview && (
              <div
                className="p-2.5 rounded-xl border space-y-2"
                style={{
                  backgroundColor: cardBg,
                  borderColor:
                    aiInspection?.finalStatus === 'critical'
                      ? '#ef4444'
                      : aiInspection?.finalStatus === 'warning'
                      ? '#f59e0b'
                      : borderCol,
                }}
              >
                <div className="flex items-start gap-2.5">
                  <img
                    src={capturedPreview}
                    alt={isEn ? 'Captured gauge preview' : 'معاينة الصورة'}
                    className="w-14 h-14 rounded-lg object-cover border shrink-0"
                    style={{ borderColor: borderCol }}
                  />
                  <div className="min-w-0 flex-1 text-xs space-y-1.5">
                    {aiInspection ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div
                            className={`font-extrabold flex items-center gap-1.5 ${
                              aiInspection.finalStatus === 'critical'
                                ? 'text-rose-500'
                                : aiInspection.finalStatus === 'warning'
                                ? 'text-amber-500'
                                : 'text-emerald-500'
                            }`}
                          >
                            {aiInspection.finalStatus === 'normal' ? (
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                            )}
                            <span>
                              {aiInspection.autoSaved
                                ? isEn
                                  ? `Auto-logged ${matchedFieldsCount} reading(s) into "${aiInspection.autoSavedTableTitle}" (${aiInspection.autoSavedAt})`
                                  : `تم استخراج وإدخال ${matchedFieldsCount} قراءة تلقائياً في جدول "${aiInspection.autoSavedTableTitle}" (${aiInspection.autoSavedAt})`
                                : matchedFieldsCount > 0
                                ? isEn
                                  ? `Extracted ${matchedFieldsCount} reading(s) into form`
                                  : `تم استخراج ${matchedFieldsCount} قراءة وإدخالها في حقول النموذج`
                                : isEn
                                ? 'Photo inspected by AI'
                                : 'تم فحص الصورة بالذكاء الاصطناعي'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {aiInspection.autoSaved && matchedFieldsCount > 0 && (
                              <button
                                type="button"
                                onClick={() => onChangeInputValues(aiInspection.mergedInputValues)}
                                className="px-2 py-1 rounded-md border text-[10.5px] font-bold inline-flex items-center gap-1 transition hover:opacity-90"
                                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                              >
                                <ArrowDownToLine className="w-3 h-3" />
                                <span>{isEn ? 'Load into Fields' : 'عرض القيم بالحقول'}</span>
                              </button>
                            )}
                            {aiInspection.finalStatus !== 'normal' && onReplayAlertSound && (
                              <button
                                type="button"
                                onClick={() => onReplayAlertSound(aiInspection.finalStatus === 'critical' ? 'critical' : 'warning')}
                                className="px-2 py-1 rounded-md border text-[11px] font-bold inline-flex items-center gap-1 text-amber-500 border-amber-500/40 bg-amber-500/10"
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>{isEn ? 'Alarm' : 'صوت التنبيه'}</span>
                              </button>
                            )}
                            {aiInspection.allFaults.length > 0 && onCreateFaultOrder && (
                              <button
                                type="button"
                                disabled={workOrderCreated}
                                onClick={onCreateFaultOrder}
                                className="px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-55 transition"
                                data-keep-white="true"
                              >
                                <Wrench className="w-3 h-3" />
                                <span>
                                  {workOrderCreated
                                    ? isEn ? 'Fault Reported' : 'تم تسجيل البلاغ'
                                    : isEn ? 'Report Fault' : 'تسجيل بلاغ عطل'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {aiInspection.raw.detectedMeters.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {aiInspection.raw.detectedMeters.map((m, idx) => (
                              <span
                                key={`${m.label}-${idx}`}
                                className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold tabular-nums ${
                                  m.status === 'critical'
                                    ? 'border-rose-500/50 bg-rose-500/10 text-rose-400'
                                    : m.status === 'warning'
                                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-400'
                                    : ''
                                }`}
                                style={
                                  m.status === 'normal'
                                    ? { backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }
                                    : undefined
                                }
                              >
                                {m.label}: <strong>{m.value}</strong>
                                {m.unit ? ` ${m.unit}` : ''}
                              </span>
                            ))}
                          </div>
                        )}

                        {aiInspection.allFaults.length > 0 && (
                          <div className="p-2 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 space-y-0.5 text-[11px]">
                            <div className="font-bold">
                              {isEn ? 'Detected Faults / Out-of-Range Alerts:' : 'أعطال وملاحظات حرجة مكتشفة:'}
                            </div>
                            {aiInspection.allFaults.map((f, idx) => (
                              <div key={idx}>• {f}</div>
                            ))}
                          </div>
                        )}

                        {aiInspection.raw.notes && (
                          <div className="text-[11px] leading-relaxed" style={{ color: mutedCol }}>
                            {aiInspection.raw.notes}
                          </div>
                        )}
                      </>
                    ) : aiAnalysisResult ? (
                      <div className="space-y-0.5">
                        <div className="font-bold text-emerald-500 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? `Auto-filled ${matchedFieldsCount} matching field(s)`
                              : `تم تعبئة ${matchedFieldsCount} حقل تلقائياً من الصورة`}
                          </span>
                        </div>
                        {aiAnalysisResult.notes && (
                          <div className="text-[11px] truncate" style={{ color: mutedCol }}>
                            {aiAnalysisResult.notes}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span style={{ color: mutedCol }}>
                        {isEn ? 'Image ready' : 'تم إرفاق الصورة'}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onClearCapturedPreview}
                    className="p-1.5 rounded-lg border shrink-0"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Large Mandatory Unit / Train Selector (MMF, SWRO, BWRO & any multi-unit department) */}
        {department.unitCount > 1 && (
          <div
            className="p-3.5 rounded-xl border space-y-2.5"
            style={{
              backgroundColor: cardAltBg,
              borderColor: needsUnitSelection ? '#d97706' : `${accentColor}66`,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-extrabold" style={{ color: textCol }}>
                  {isEn ? 'Select Unit to Enter Readings' : 'اختر الوحدة المطلوب تسجيل قراءتها'}
                </span>
                <span className="text-[11px] font-bold text-amber-500">
                  {isEn ? '(Required)' : '(إجباري)'}
                </span>
              </div>
              <span
                className="text-xs font-extrabold"
                style={{ color: needsUnitSelection ? '#d97706' : accentColor }}
              >
                {needsUnitSelection
                  ? isEn
                    ? 'No unit selected yet'
                    : 'لم يتم اختيار الوحدة بعد'
                  : isEn
                  ? `Active: Unit #${selectedUnit}`
                  : `الوحدة المختارة: وحدة #${selectedUnit}`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-2">
              {Array.from({ length: department.unitCount }, (_, i) => i + 1).map((num) => {
                const active = selectedUnit === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => onSelectUnit(num)}
                    className="min-h-[48px] px-3 py-2.5 rounded-xl border text-sm sm:text-base font-black tabular-nums transition flex items-center justify-center gap-1.5 shadow-xs"
                    style={
                      active
                        ? { backgroundColor: accentColor, borderColor: accentColor, color: accentText }
                        : { backgroundColor: cardBg, borderColor: borderCol, color: textCol }
                    }
                    data-keep-white={active ? 'true' : undefined}
                  >
                    <span>{isEn ? `Unit #${num}` : `وحدة #${num}`}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Controls Bar: Table Selector + Grid/List Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {deptCustomTables.length > 1 && (
              <select
                value={activeTable.id}
                onChange={(e) => onSelectTable(e.target.value)}
                className="rounded-lg px-3 py-2 text-xs font-semibold border focus:outline-none max-w-[260px]"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              >
                {deptCustomTables.map((t, idx) => (
                  <option key={t.id} value={t.id}>
                    {isEn ? `Table ${idx + 1}: ${t.title}` : `جدول ${idx + 1}: ${t.title}`}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Grid vs Sheet Layout Segmented Control */}
            <div className="inline-flex p-0.5 rounded-lg border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
              <button
                type="button"
                onClick={() => setEntryLayout('grid')}
                className="px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap"
                style={
                  entryLayout === 'grid' ? { backgroundColor: accentColor, color: accentText } : { color: mutedCol }
                }
                data-keep-white={entryLayout === 'grid' ? 'true' : undefined}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isEn ? 'Cards' : 'بطاقات'}</span>
              </button>
              <button
                type="button"
                onClick={() => setEntryLayout('sheet')}
                className="px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap"
                style={
                  entryLayout === 'sheet' ? { backgroundColor: accentColor, color: accentText } : { color: mutedCol }
                }
                data-keep-white={entryLayout === 'sheet' ? 'true' : undefined}
              >
                <List className="w-3.5 h-3.5" />
                <span>{isEn ? 'List' : 'قائمة'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Reading Input Fields (Gated until Unit is selected for multi-unit departments) */}
        {needsUnitSelection ? (
          <div
            className="p-6 rounded-xl border border-dashed text-center space-y-2"
            style={{ backgroundColor: cardAltBg, borderColor: '#d9770688' }}
          >
            <div className="text-sm sm:text-base font-extrabold text-amber-500">
              {isEn ? 'Select a unit above to unlock data entry' : 'اختر رقم الوحدة من الأعلى أولاً لفتح حقول إدخال البيانات'}
            </div>
            <p className="text-xs" style={{ color: mutedCol }}>
              {isEn
                ? `This department has ${department.unitCount} independent units. Choose the unit number before entering its readings.`
                : `يحتوي هذا القسم على ${department.unitCount} وحدات مستقلة — يجب تحديد الوحدة أولاً قبل تسجيل القراءات لضمان دقة السجل.`}
            </p>
          </div>
        ) : filteredParams.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed text-xs" style={{ borderColor: borderCol, color: mutedCol }}>
            {isEn ? 'No parameter fields match your filter.' : 'لا توجد حقول مطابقة لكلمة البحث.'}
          </div>
        ) : entryLayout === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredParams.map((param, idx) => {
              const rawVal = tableInputValues[param.key] ?? '';
              const isFilled = rawVal.trim() !== '';
              const alertDir = outOfRangeKeys.get(param.key);
              const hasRange = typeof param.min === 'number' || typeof param.max === 'number';
              const rangeText =
                typeof param.min === 'number' && typeof param.max === 'number'
                  ? `${param.min} – ${param.max}`
                  : typeof param.min === 'number'
                  ? `≥ ${param.min}`
                  : typeof param.max === 'number'
                  ? `≤ ${param.max}`
                  : '';

              return (
                <div
                  key={param.key}
                  className="p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2.5"
                  style={{
                    backgroundColor: cardAltBg,
                    borderColor: alertDir
                      ? '#dc2626'
                      : isFilled
                      ? `${accentColor}88`
                      : borderCol,
                  }}
                >
                  {/* Parameter Label & Unboxed Reference Line */}
                  <div className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor={`op-field-${param.key}`}
                        className="text-xs font-bold leading-snug truncate"
                        style={{ color: textCol }}
                        title={param.label}
                      >
                        {param.label}
                      </label>
                      {param.unit && (
                        <span className="text-[11px] font-mono shrink-0" style={{ color: accentColor }}>
                          {param.unit}
                        </span>
                      )}
                    </div>

                    {(param.lastValue !== null && param.lastValue !== undefined) || hasRange ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums" style={{ color: mutedCol }}>
                        {param.lastValue !== null && param.lastValue !== undefined && (
                          <span>
                            {isEn ? 'Last:' : 'آخر قراءة:'}{' '}
                            <strong style={{ color: textCol }}>{String(param.lastValue)}</strong>
                          </span>
                        )}
                        {param.lastValue !== null && param.lastValue !== undefined && hasRange && (
                          <span aria-hidden="true">·</span>
                        )}
                        {hasRange && (
                          <span>
                            {isEn ? 'Limit:' : 'المسموح:'} {rangeText}
                          </span>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {/* Large Touch-Friendly Input + Optional Numeric Stepper */}
                  <div className="flex items-center gap-1.5">
                    {param.type === 'number' && (
                      <button
                        type="button"
                        onClick={() => handleStepNumber(param, -1)}
                        tabIndex={-1}
                        className="w-10 h-11 rounded-lg border flex items-center justify-center shrink-0 transition hover:opacity-85"
                        style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
                        aria-label={isEn ? 'Decrease by 1' : 'إنقاص 1'}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <input
                      id={`op-field-${param.key}`}
                      ref={(el) => {
                        inputRefs.current[param.key] = el;
                      }}
                      type={param.type === 'number' ? 'number' : 'text'}
                      step={param.type === 'number' ? 'any' : undefined}
                      inputMode={param.type === 'number' ? 'decimal' : 'text'}
                      value={rawVal}
                      onChange={(e) =>
                        onChangeInputValues({ ...tableInputValues, [param.key]: e.target.value })
                      }
                      onKeyDown={(e) => handleKeyDownNext(e, idx)}
                      placeholder={
                        param.lastValue !== null && param.lastValue !== undefined
                          ? String(param.lastValue)
                          : isEn
                          ? 'Enter...'
                          : 'أدخل القيمة...'
                      }
                      className={`flex-1 min-w-0 h-11 rounded-lg border px-3 text-sm sm:text-base font-bold focus:outline-none transition ${
                        param.type === 'number' ? 'font-mono tabular-nums text-center' : ''
                      }`}
                      style={{
                        backgroundColor: cardBg,
                        borderColor: alertDir ? '#dc2626' : borderCol,
                        color: textCol,
                      }}
                    />

                    {param.type === 'number' && (
                      <button
                        type="button"
                        onClick={() => handleStepNumber(param, 1)}
                        tabIndex={-1}
                        className="w-10 h-11 rounded-lg border flex items-center justify-center shrink-0 transition hover:opacity-85"
                        style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
                        aria-label={isEn ? 'Increase by 1' : 'زيادة 1'}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Explicit Accessible Validation Feedback */}
                  {alertDir && (
                    <div className="flex items-center gap-1 text-[11px] font-bold text-rose-400">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {alertDir === 'low'
                          ? isEn
                            ? `Below min limit (${param.min})`
                            : `أقل من الحد الأدنى (${param.min})`
                          : isEn
                          ? `Above max limit (${param.max})`
                          : `أعلى من الحد الأقصى (${param.max})`}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Vertical Rapid Sheet Mode */
          <div className="overflow-x-auto rounded-xl border" style={{ borderColor: borderCol }}>
            <table className={`w-full text-xs border-collapse ${isRtl ? 'text-right' : 'text-left'}`}>
              <thead style={{ backgroundColor: cardAltBg, color: mutedCol }}>
                <tr className="border-b" style={{ borderColor: borderCol }}>
                  <th className="py-2.5 px-3 font-bold">{isEn ? 'Parameter' : 'البند / المؤشر'}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{isEn ? 'Last Value' : 'آخر قراءة'}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{isEn ? 'Safe Limit' : 'الحد المسموح'}</th>
                  <th className="py-2.5 px-3 font-bold w-48">{isEn ? 'New Reading' : 'القراءة الحالية'}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{isEn ? 'Check' : 'الفحص'}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: borderCol }}>
                {filteredParams.map((param, idx) => {
                  const rawVal = tableInputValues[param.key] ?? '';
                  const alertDir = outOfRangeKeys.get(param.key);
                  const hasRange = typeof param.min === 'number' || typeof param.max === 'number';
                  const rangeText =
                    typeof param.min === 'number' && typeof param.max === 'number'
                      ? `${param.min} – ${param.max}`
                      : typeof param.min === 'number'
                      ? `≥ ${param.min}`
                      : typeof param.max === 'number'
                      ? `≤ ${param.max}`
                      : '—';
                  return (
                    <tr key={param.key} style={{ backgroundColor: alertDir ? 'rgba(220,38,38,0.06)' : undefined }}>
                      <td className="py-2 px-3 font-semibold" style={{ color: textCol }}>
                        {param.label}
                        {param.unit && (
                          <span className="ms-1.5 text-[11px] font-mono" style={{ color: accentColor }}>
                            ({param.unit})
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums" style={{ color: mutedCol }}>
                        {param.lastValue !== null && param.lastValue !== undefined ? String(param.lastValue) : '—'}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums" style={{ color: mutedCol }}>
                        {hasRange ? rangeText : '—'}
                      </td>
                      <td className="py-1.5 px-3">
                        <input
                          ref={(el) => {
                            inputRefs.current[param.key] = el;
                          }}
                          type={param.type === 'number' ? 'number' : 'text'}
                          step={param.type === 'number' ? 'any' : undefined}
                          inputMode={param.type === 'number' ? 'decimal' : 'text'}
                          value={rawVal}
                          onChange={(e) =>
                            onChangeInputValues({ ...tableInputValues, [param.key]: e.target.value })
                          }
                          onKeyDown={(e) => handleKeyDownNext(e, idx)}
                          placeholder={isEn ? 'Value...' : 'أدخل القيمة...'}
                          className={`w-full h-10 rounded-lg border px-3 text-sm font-bold focus:outline-none ${
                            param.type === 'number' ? 'font-mono tabular-nums' : ''
                          }`}
                          style={{
                            backgroundColor: cardAltBg,
                            borderColor: alertDir ? '#dc2626' : borderCol,
                            color: textCol,
                          }}
                        />
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-[11px] font-semibold">
                        {alertDir ? (
                          <span className="text-rose-400 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {alertDir === 'low' ? (isEn ? 'Low' : 'منخفض') : isEn ? 'High' : 'مرتفع'}
                          </span>
                        ) : rawVal.trim() !== '' ? (
                          <span className="text-emerald-500 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {isEn ? 'OK' : 'مقبول'}
                          </span>
                        ) : (
                          <span style={{ color: mutedCol }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Live Formula Calculation Strip */}
        {liveFormulas.length > 0 && (
          <div
            className="p-3 rounded-xl border flex flex-wrap items-center gap-3"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: accentColor }}>
              <Calculator className="w-4 h-4" />
              <span>{isEn ? 'Live Auto Calculations:' : 'نتائج المعادلات الفورية:'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {liveFormulas.map((item) => (
                <div
                  key={item.col.id}
                  className="px-2.5 py-1 rounded-lg border text-xs flex items-center gap-2"
                  style={{
                    backgroundColor: cardBg,
                    borderColor: item.outOfRange ? '#dc2626' : borderCol,
                  }}
                >
                  <span style={{ color: mutedCol }}>{item.col.name}:</span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      item.outOfRange ? 'text-rose-400' : 'text-amber-500'
                    }`}
                  >
                    {String(item.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Out-of-Range Advisory Banner */}
        {outOfRangeKeys.size > 0 && (
          <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-400">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? `${outOfRangeKeys.size} entered value(s) fall outside normal limits. Review operational status before saving.`
                  : `توجد ${outOfRangeKeys.size} قيمة خارج الحدود القياسية المسموحة — يرجى مراجعة الحالة التشغيلية قبل الحفظ.`}
              </span>
            </div>
            {status === 'normal' && (
              <button
                type="button"
                onClick={() => onChangeStatus('warning')}
                className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] hover:opacity-90 transition"
              >
                {isEn ? 'Set Status to Warning' : 'تعيين الحالة كتحذير'}
              </button>
            )}
          </div>
        )}

        {/* Bottom Sign-Off & Save Footer */}
        <div
          className="pt-3 border-t grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
          style={{ borderColor: borderCol }}
        >
          {/* Status Selector (4 cols) */}
          <div className="lg:col-span-4 space-y-1.5">
            <label className="block text-[11px] font-semibold" style={{ color: mutedCol }}>
              {isEn ? 'Operational Status' : 'الحالة التشغيلية'}
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
              {[
                { id: 'normal' as const, label: isEn ? 'Normal' : 'طبيعي', activeBg: '#16a34a' },
                { id: 'warning' as const, label: isEn ? 'Warning' : 'تحذير', activeBg: '#d97706' },
                { id: 'critical' as const, label: isEn ? 'Critical' : 'حرج', activeBg: '#dc2626' },
              ].map((opt) => {
                const active = status === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeStatus(opt.id)}
                    className="h-9 rounded-lg text-xs font-bold transition whitespace-nowrap"
                    style={
                      active
                        ? { backgroundColor: opt.activeBg, color: '#ffffff' }
                        : { color: mutedCol }
                    }
                    data-keep-white={active ? 'true' : undefined}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recorded By (3 cols) */}
          <div className="lg:col-span-3 space-y-1.5">
            <label className="block text-[11px] font-semibold" style={{ color: mutedCol }}>
              {isEn ? 'Operator Name' : 'اسم المشغل المسجل'}
            </label>
            <input
              type="text"
              value={recordedBy}
              onChange={(e) => onChangeRecordedBy(e.target.value)}
              className="w-full h-11 rounded-xl border px-3 text-xs font-semibold focus:outline-none"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            />
          </div>

          {/* Shift Notes + Quick Chips (5 cols) */}
          <div className="lg:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11px] font-semibold" style={{ color: mutedCol }}>
                {isEn ? 'Shift Notes' : 'ملاحظات الوردية'}
              </label>
              <div className="flex items-center gap-1 overflow-x-auto max-w-[260px]">
                {quickNotes.slice(0, 2).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeNotes(notes ? `${notes} • ${preset}` : preset)}
                    className="text-[10px] px-1.5 py-0.5 rounded border shrink-0 hover:opacity-85"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={notes}
                onChange={(e) => onChangeNotes(e.target.value)}
                placeholder={isEn ? 'Optional technical notes...' : 'ملاحظات فنية اختيارية...'}
                className="flex-1 min-w-0 h-11 rounded-xl border px-3 text-xs focus:outline-none"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              />
              <button
                type="submit"
                disabled={needsUnitSelection}
                className="btn-accent h-11 px-5 rounded-xl text-xs sm:text-sm font-bold shadow transition hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed shrink-0 whitespace-nowrap inline-flex items-center gap-1.5"
                style={{ backgroundColor: accentColor, color: accentText }}
                data-keep-white="true"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isEn ? 'Save Reading' : 'حفظ القراءة'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
