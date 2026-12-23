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
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { CustomTable, Department, TableColumn } from '../types';
import { applyFormulasToRow, isTimeColumnMeta } from '../utils/plantUtils';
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
  selectedUnit: number;
  onSelectUnit: (unit: number) => void;
  onSelectTable: (tableId: string) => void;
  onToggleEntryMode?: (mode: 'columns' | 'rows') => void;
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
  onToggleEntryMode,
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
  const [fieldSearch, setFieldSearch] = useState('');
  const [showScannerDrawer, setShowScannerDrawer] = useState(false);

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

  const filteredParams = useMemo(() => {
    const q = fieldSearch.trim().toLowerCase();
    if (!q) return params;
    return params.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        (p.unit && p.unit.toLowerCase().includes(q)) ||
        p.key.toLowerCase().includes(q)
    );
  }, [params, fieldSearch]);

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
        className="px-4 py-3.5 sm:px-5 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        style={{ borderColor: borderCol, backgroundColor: cardAltBg }}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: mutedCol }}>
            <span className="font-semibold" style={{ color: accentColor }}>
              {deptName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeTable.title}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3 h-3" />
              {liveTimeStr}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-bold" style={{ color: textCol }}>
            {isEn ? 'Operator Reading Entry Sheet' : 'نموذج تسجيل قراءات المشغل'}
          </h3>
        </div>

        {/* Right Controls: Progress + Quick Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Completion Counter & Thin Bar */}
          <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="text-[11px] font-semibold tabular-nums" style={{ color: textCol }}>
              {isEn ? `${filledCount} / ${params.length} filled` : `${filledCount} / ${params.length} حقل`}
            </div>
            <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: cardAltBg }}>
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
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition hover:opacity-90 whitespace-nowrap"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
              title={isEn ? 'Copy values from the latest logged reading' : 'نسخ قيم آخر قراءة مسجلة لتعديل المتغير فقط'}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" style={{ color: accentColor }} />
              <span>{isEn ? 'Copy Last' : 'نسخ آخر قراءة'}</span>
            </button>
          )}

          {filledCount > 0 && (
            <button
              type="button"
              onClick={() => onChangeInputValues({})}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition hover:opacity-90 whitespace-nowrap"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
              title={isEn ? 'Clear all fields' : 'تفريغ الحقول'}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{isEn ? 'Clear' : 'مسح'}</span>
            </button>
          )}

          {aiEnabled && (
            <button
              type="button"
              onClick={() => setShowScannerDrawer((v) => !v)}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap"
              style={
                showScannerDrawer
                  ? { backgroundColor: accentColor, borderColor: accentColor, color: accentText }
                  : { backgroundColor: cardBg, borderColor: borderCol, color: accentColor }
              }
              data-keep-white={showScannerDrawer ? 'true' : undefined}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isEn ? 'Scan Gauge / Screen' : 'تصوير العداد / الشاشة'}</span>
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
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <form onSubmit={onSubmit} className="p-4 sm:p-5 space-y-4">
        {inlineError && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-400 font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{inlineError}</span>
          </div>
        )}

        {/* Collapsible AI Camera / Control Screen Scanner Drawer */}
        {aiEnabled && showScannerDrawer && (
          <div
            className="p-3.5 rounded-xl border space-y-3"
            style={{ backgroundColor: cardAltBg, borderColor: `${accentColor}55` }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold" style={{ color: accentColor }}>
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>
                  {isEn
                    ? 'Auto-Read Gauge or PLC/HMI Screen via Camera'
                    : 'استخراج القراءات تلقائياً من صورة العداد أو شاشة التحكم'}
                </span>
              </div>
              {analyzingImage && (
                <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: accentColor }}>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isEn ? 'Analyzing photo...' : 'جاري قراءة الأرقام...'}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-0.5 rounded-lg border" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
                <button
                  type="button"
                  onClick={() => onChangeCaptureTarget('meter')}
                  className="px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  style={
                    captureTarget === 'meter'
                      ? { backgroundColor: accentColor, color: accentText }
                      : { color: mutedCol }
                  }
                  data-keep-white={captureTarget === 'meter' ? 'true' : undefined}
                >
                  <Gauge className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Gauge' : 'عداد قياس'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCaptureTarget('screen')}
                  className="px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  style={
                    captureTarget === 'screen'
                      ? { backgroundColor: accentColor, color: accentText }
                      : { color: mutedCol }
                  }
                  data-keep-white={captureTarget === 'screen' ? 'true' : undefined}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>{isEn ? 'PLC / HMI Screen' : 'شاشة تحكم'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenCamera}
                disabled={analyzingImage}
                className="btn-accent px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: accentColor, color: accentText }}
                data-keep-white="true"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{isEn ? 'Open Camera' : 'التقاط بالكاميرا'}</span>
              </button>

              <label
                className="px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition hover:opacity-90"
                style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
              >
                <Upload className="w-3.5 h-3.5" style={{ color: accentColor }} />
                <span>{isEn ? 'Upload Image' : 'رفع صورة'}</span>
                <input type="file" accept="image/*" onChange={onUploadImage} className="hidden" />
              </label>
            </div>

            {capturedPreview && (
              <div
                className="p-2.5 rounded-lg border flex items-center gap-3"
                style={{ backgroundColor: cardBg, borderColor: borderCol }}
              >
                <img
                  src={capturedPreview}
                  alt={isEn ? 'Captured gauge preview' : 'معاينة الصورة'}
                  className="w-14 h-14 rounded-lg object-cover border shrink-0"
                  style={{ borderColor: borderCol }}
                />
                <div className="min-w-0 flex-1 text-xs">
                  {aiAnalysisResult ? (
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
                  className="p-1.5 rounded-lg border"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Controls Bar: Unit Segmented Tabs + Table Selector + Layout Toggle + Field Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Segmented Unit / Train Switcher */}
            {department.unitCount > 1 && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold" style={{ color: mutedCol }}>
                  {isEn ? 'Unit:' : 'الوحدة:'}
                </span>
                <div className="inline-flex p-0.5 rounded-lg border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                  {Array.from({ length: department.unitCount }, (_, i) => i + 1).map((num) => {
                    const active = selectedUnit === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => onSelectUnit(num)}
                        className="px-2.5 py-1 rounded-md text-xs font-bold tabular-nums transition"
                        style={
                          active
                            ? { backgroundColor: accentColor, color: accentText }
                            : { color: mutedCol }
                        }
                        data-keep-white={active ? 'true' : undefined}
                      >
                        #{num}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Deployed Table Quick Switch */}
            {deptCustomTables.length > 1 && (
              <select
                value={activeTable.id}
                onChange={(e) => onSelectTable(e.target.value)}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold border focus:outline-none max-w-[240px]"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              >
                {deptCustomTables.map((t, idx) => (
                  <option key={t.id} value={t.id}>
                    {isEn ? `Table ${idx + 1}: ${t.title}` : `جدول ${idx + 1}: ${t.title}`}
                  </option>
                ))}
              </select>
            )}

            {onToggleEntryMode && !activeTable.lockStructure && activeCols.length > 0 && activeRows.length > 0 && (
              <div className="inline-flex p-0.5 rounded-lg border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                <button
                  type="button"
                  onClick={() => onToggleEntryMode('columns')}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold transition"
                  style={
                    !isRowParamTable ? { backgroundColor: accentColor, color: accentText } : { color: mutedCol }
                  }
                  data-keep-white={!isRowParamTable ? 'true' : undefined}
                >
                  {isEn ? 'Columns' : 'الأعمدة'}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleEntryMode('rows')}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold transition"
                  style={
                    isRowParamTable ? { backgroundColor: accentColor, color: accentText } : { color: mutedCol }
                  }
                  data-keep-white={isRowParamTable ? 'true' : undefined}
                >
                  {isEn ? 'Matrix Rows' : 'صفوف العناصر'}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {params.length > 5 && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border w-44 sm:w-52"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <Search className="w-3.5 h-3.5 shrink-0" style={{ color: mutedCol }} />
                <input
                  type="text"
                  value={fieldSearch}
                  onChange={(e) => setFieldSearch(e.target.value)}
                  placeholder={isEn ? 'Filter fields...' : 'تصفية الحقول...'}
                  className="bg-transparent text-xs flex-1 focus:outline-none min-w-0"
                  style={{ color: textCol }}
                />
                {fieldSearch && (
                  <button type="button" onClick={() => setFieldSearch('')} style={{ color: mutedCol }}>
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            {/* Grid vs Sheet Layout Segmented Control */}
            <div className="inline-flex p-0.5 rounded-lg border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
              <button
                type="button"
                onClick={() => setEntryLayout('grid')}
                className="px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition whitespace-nowrap"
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
                className="px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition whitespace-nowrap"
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

        {/* Reading Input Fields (Grid Cards OR Rapid Vertical Sheet) */}
        {filteredParams.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed text-xs" style={{ borderColor: borderCol, color: mutedCol }}>
            {isEn ? 'No parameter fields match your filter.' : 'لا توجد حقول مطابقة لكلمة البحث.'}
          </div>
        ) : entryLayout === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                  className="p-3 rounded-xl border transition-colors flex flex-col justify-between gap-2"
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
                className="btn-accent h-11 px-5 rounded-xl text-xs sm:text-sm font-bold shadow transition hover:opacity-90 shrink-0 whitespace-nowrap inline-flex items-center gap-1.5"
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
