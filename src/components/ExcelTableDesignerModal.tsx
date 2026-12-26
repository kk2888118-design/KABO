import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BookTemplate,
  Calculator,
  Check,
  Columns3,
  FileSpreadsheet,
  FolderCheck,
  HelpCircle,
  Loader2,
  Lock,
  Plus,
  Rows3,
  Save,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { CustomTable, Department, TableColumn } from '../types';
import { applyFormulasToRow, excelColIndexToLetters } from '../utils/plantUtils';
import { PLANT_TABLE_TEMPLATES, PlantTableTemplate } from '../utils/tableTemplates';
import { Lang, getDeptDisplayName } from '../utils/i18n';

interface ExcelTableDesignerModalProps {
  editingTable: CustomTable | null;
  title: string;
  onChangeTitle: (val: string) => void;
  targetDeptId: string;
  onChangeTargetDeptId: (val: string) => void;
  departments: Department[];
  getDeptTableCount: (deptId: string) => number;
  getTargetLabel: (deptId: string) => string;
  entryMode: 'columns' | 'rows';
  onChangeEntryMode: (mode: 'columns' | 'rows') => void;
  paramColId: string;
  onChangeParamColId: (colId: string) => void;
  unitColId: string;
  onChangeUnitColId: (colId: string) => void;
  lockStructure: boolean;
  onChangeLockStructure: (locked: boolean) => void;
  columns: TableColumn[];
  onChangeColumns: (cols: TableColumn[]) => void;
  rows: Record<string, any>[];
  onChangeRows: (rows: Record<string, any>[]) => void;
  onAddColumn: () => void;
  onRemoveColumn: (colId: string) => void;
  onAddRow: () => void;
  onSave: (e: React.FormEvent) => void;
  onClose: () => void;
  aiEnabled?: boolean;
  aiPrompt: string;
  onChangeAiPrompt: (val: string) => void;
  generatingAi: boolean;
  onGenerateAi: () => void;
  cardBg: string;
  cardAltBg: string;
  borderCol: string;
  textCol: string;
  mutedCol: string;
  accentColor: string;
  accentText: string;
  lang: Lang;
}

export const ExcelTableDesignerModal: React.FC<ExcelTableDesignerModalProps> = ({
  editingTable,
  title,
  onChangeTitle,
  targetDeptId,
  onChangeTargetDeptId,
  departments,
  getDeptTableCount,
  entryMode,
  onChangeEntryMode,
  paramColId,
  onChangeParamColId,
  unitColId,
  onChangeUnitColId,
  lockStructure,
  onChangeLockStructure,
  columns,
  onChangeColumns,
  rows,
  onChangeRows,
  onAddColumn,
  onRemoveColumn,
  onAddRow,
  onSave,
  onClose,
  aiEnabled = true,
  aiPrompt,
  onChangeAiPrompt,
  generatingAi,
  onGenerateAi,
  cardBg,
  cardAltBg,
  borderCol,
  textCol,
  mutedCol,
  accentColor,
  accentText,
  lang,
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';

  const [designerTab, setDesignerTab] = useState<'columns' | 'rows' | 'sheet'>('columns');
  const [showGuide, setShowGuide] = useState<boolean>(!editingTable);
  const [showQuickTemplates, setShowQuickTemplates] = useState<boolean>(!editingTable);
  const [showAiBar, setShowAiBar] = useState(false);
  const [expandedLimitsColIds, setExpandedLimitsColIds] = useState<Record<string, boolean>>({});
  const [expandedFormulaColIds, setExpandedFormulaColIds] = useState<Record<string, boolean>>({});
  const [formulaLeftPick, setFormulaLeftPick] = useState<Record<string, string>>({});
  const [formulaRightPick, setFormulaRightPick] = useState<Record<string, string>>({});
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  // Excel sheet preview state
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [formulaBarMode, setFormulaBarMode] = useState<'cell' | 'column_formula'>('cell');
  const [sortAsc, setSortAsc] = useState(true);
  const cellInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const safeColIdx = Math.min(Math.max(0, selectedCell.c), Math.max(0, columns.length - 1));
  const safeRowIdx = Math.min(Math.max(0, selectedCell.r), Math.max(0, rows.length - 1));
  const activeCol = columns[safeColIdx];
  const activeColLetter = excelColIndexToLetters(safeColIdx);
  const activeCoord = rows.length > 0 ? `${activeColLetter}${safeRowIdx + 1}` : activeColLetter;
  const isEditingColFormula = formulaBarMode === 'column_formula' || Boolean(activeCol?.formula);

  const recalcAllRows = (nextCols: TableColumn[], baseRows: Record<string, any>[]) =>
    baseRows.map((r) => applyFormulasToRow(r, nextCols));

  const updateColumnAt = (idx: number, patch: Partial<TableColumn>) => {
    const updated = columns.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onChangeColumns(updated);
    onChangeRows(recalcAllRows(updated, rows));
  };

  const updateCellValue = (rIdx: number, col: TableColumn, rawVal: string) => {
    if (rawVal.startsWith('=') && rawVal.length > 1) {
      const cIdx = columns.findIndex((c) => c.id === col.id);
      if (cIdx !== -1) {
        setFormulaBarMode('column_formula');
        updateColumnAt(cIdx, { type: 'number', formula: rawVal });
        return;
      }
    }
    const val =
      col.type === 'number'
        ? rawVal === ''
          ? ''
          : Number.isFinite(Number(rawVal))
          ? parseFloat(rawVal)
          : rawVal
        : rawVal;
    const updatedRows = rows.map((row, idx) =>
      idx === rIdx ? applyFormulasToRow({ ...row, [col.id]: val }, columns) : row
    );
    onChangeRows(updatedRows);
  };

  const moveColumn = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= columns.length) return;
    const next = [...columns];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChangeColumns(next);
    setSelectedCell({ r: safeRowIdx, c: target });
  };

  const moveRow = (rIdx: number, dir: -1 | 1) => {
    const target = rIdx + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    const [moved] = next.splice(rIdx, 1);
    next.splice(target, 0, moved);
    onChangeRows(next);
    setSelectedCell({ r: target, c: safeColIdx });
  };

  const sortRowsByActiveColumn = () => {
    if (!activeCol || rows.length <= 1) return;
    const nextAsc = !sortAsc;
    setSortAsc(nextAsc);
    const sorted = [...rows].sort((a, b) => {
      const av = a[activeCol.id];
      const bv = b[activeCol.id];
      if (activeCol.type === 'number') {
        const na = Number(av ?? 0);
        const nb = Number(bv ?? 0);
        return sortAsc ? na - nb : nb - na;
      }
      return sortAsc
        ? String(av ?? '').localeCompare(String(bv ?? ''))
        : String(bv ?? '').localeCompare(String(av ?? ''));
    });
    onChangeRows(sorted);
  };

  const deleteRowAt = (rIdx: number) => {
    const next = rows.filter((_, i) => i !== rIdx);
    onChangeRows(next);
    setSelectedCell({ r: Math.max(0, Math.min(rIdx, next.length - 1)), c: safeColIdx });
  };

  const appendFormulaToken = (colIdx: number, token: string) => {
    const targetCol = columns[colIdx];
    if (!targetCol) return;
    const current = (targetCol.formula || '').trim();
    const cleaned = current.startsWith('=') ? current : current ? `=${current}` : '=';
    const nextFormula = cleaned === '=' ? `=${token}` : `${cleaned} ${token}`;
    updateColumnAt(colIdx, { type: 'number', formula: nextFormula });
  };

  const applyQuickTemplate = (tpl: PlantTableTemplate) => {
    const cols = tpl.columns.map((c) => ({ ...c }));
    const nextRows = tpl.rows.map((r) => applyFormulasToRow({ ...r }, cols));
    if (!title.trim()) {
      onChangeTitle(isEn ? tpl.nameEn : tpl.nameAr);
    }
    if (targetDeptId === 'warehouse' && tpl.suggestedDeptId) {
      onChangeTargetDeptId(tpl.suggestedDeptId);
    }
    onChangeEntryMode(tpl.entryMode);
    onChangeParamColId(tpl.paramColId || cols[0]?.id || '');
    onChangeUnitColId(tpl.unitColId || '');
    onChangeLockStructure(Boolean(tpl.lockStructure));
    onChangeColumns(cols);
    onChangeRows(nextRows);
    setAppliedBanner(
      isEn
        ? `Loaded "${tpl.nameEn}" — edit any column or save directly!`
        : `تم تجهيز قالب "${tpl.nameAr}" — يمكنك تعديل أي عمود أو الضغط على حفظ مباشرة.`
    );
    window.setTimeout(() => setAppliedBanner(null), 3500);
  };

  const resetBlankTable = () => {
    const cols: TableColumn[] = [
      { id: 'col_1', name: isEn ? 'Item / Unit Name' : 'اسم البند / الوحدة', type: 'text' },
      { id: 'col_2', name: isEn ? 'Reading 1' : 'القراءة الأولى', type: 'number' },
      { id: 'col_3', name: isEn ? 'Reading 2' : 'القراءة الثانية', type: 'number' },
    ];
    onChangeEntryMode('columns');
    onChangeParamColId('col_1');
    onChangeUnitColId('');
    onChangeColumns(cols);
    onChangeRows([{ col_1: '', col_2: '', col_3: '' }]);
    setAppliedBanner(isEn ? 'Reset to a clean blank table.' : 'تم تجهيز جدول جديد فارغ وجاهز للتعبئة.');
    window.setTimeout(() => setAppliedBanner(null), 2500);
  };

  const handleCellPaste = (e: React.ClipboardEvent<HTMLInputElement>, startR: number, startC: number) => {
    const text = e.clipboardData.getData('text/plain');
    if (!text || (!text.includes('\t') && !text.includes('\n'))) return;
    e.preventDefault();

    const pastedMatrix = text
      .replace(/\r/g, '')
      .split('\n')
      .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''))
      .map((line) => line.split('\t'));
    if (pastedMatrix.length === 0) return;

    const maxNeededCols = startC + Math.max(...pastedMatrix.map((r) => r.length));
    const nextCols = [...columns];
    while (nextCols.length < maxNeededCols) {
      const n = nextCols.length + 1;
      let id = `col_${n}`;
      const existing = new Set(nextCols.map((c) => c.id));
      while (existing.has(id)) {
        id = `col_${Date.now().toString().slice(-4)}_${Math.floor(Math.random() * 90 + 10)}`;
      }
      nextCols.push({ id, name: isEn ? `Col ${n}` : `عمود ${n}`, type: 'text' });
    }

    const maxNeededRows = startR + pastedMatrix.length;
    const nextRows = [...rows];
    while (nextRows.length < maxNeededRows) {
      const blank: Record<string, any> = {};
      nextCols.forEach((c) => {
        blank[c.id] = c.type === 'number' ? '' : '';
      });
      nextRows.push(blank);
    }

    pastedMatrix.forEach((pRow, rOff) => {
      const targetR = startR + rOff;
      const updated = { ...nextRows[targetR] };
      pRow.forEach((cellVal, cOff) => {
        const col = nextCols[startC + cOff];
        if (!col || col.formula) return;
        const trimmed = cellVal.trim();
        if (col.type === 'number') {
          const parsed = Number(trimmed.replace(/,/g, ''));
          updated[col.id] = trimmed === '' ? '' : Number.isFinite(parsed) ? parsed : trimmed;
        } else {
          updated[col.id] = trimmed;
        }
      });
      nextRows[targetR] = updated;
    });

    onChangeColumns(nextCols);
    onChangeRows(recalcAllRows(nextCols, nextRows));
  };

  const handleCellKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, rIdx: number, cIdx: number) => {
    let nextR = rIdx;
    let nextC = cIdx;
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (rIdx + 1 < rows.length) {
        nextR = rIdx + 1;
      } else if (e.key === 'Enter') {
        onAddRow();
        return;
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextR = Math.max(0, rIdx - 1);
    } else {
      return;
    }
    setSelectedCell({ r: nextR, c: nextC });
    const refKey = `${nextR}_${nextC}`;
    cellInputRefs.current[refKey]?.focus();
    cellInputRefs.current[refKey]?.select();
  };

  const formulaBarValue = useMemo(() => {
    if (!activeCol) return '';
    if (isEditingColFormula) {
      return activeCol.formula || '';
    }
    if (rows[safeRowIdx]) {
      const v = rows[safeRowIdx][activeCol.id];
      return v !== undefined && v !== null ? String(v) : '';
    }
    return '';
  }, [activeCol, isEditingColFormula, rows, safeRowIdx]);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-2">
      <form
        onSubmit={onSave}
        className="border rounded-2xl w-full max-w-[425px] h-[93vh] flex flex-col shadow-2xl overflow-hidden"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
      >
        {/* Top Header */}
        <div
          className="px-3 py-2.5 border-b space-y-2 shrink-0"
          style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-emerald-600/20 text-emerald-400 border border-emerald-500/30">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold truncate" style={{ color: textCol }}>
                  {editingTable
                    ? isEn ? 'Edit Table Structure' : 'تعديل الجدول'
                    : isEn ? 'Create New Table' : 'إنشاء جدول جديد بسهولة'}
                </h3>
                <p className="text-[9.5px] truncate" style={{ color: mutedCol }}>
                  {isEn ? 'Step-by-step mobile table builder' : 'صمّم الأعمدة والصفوف أو اختر قالباً جاهزاً'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="p-1.5 rounded-lg border transition"
                style={{
                  backgroundColor: showGuide ? `${accentColor}20` : cardBg,
                  borderColor: showGuide ? accentColor : borderCol,
                  color: showGuide ? accentColor : mutedCol,
                }}
                title={isEn ? 'How it works' : 'شرح طريقة العمل'}
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              {aiEnabled && (
                <button
                  type="button"
                  onClick={() => setShowAiBar((v) => !v)}
                  className="px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition"
                  style={
                    showAiBar
                      ? { backgroundColor: `${accentColor}22`, borderColor: accentColor, color: accentColor }
                      : { backgroundColor: cardBg, borderColor: borderCol, color: textCol }
                  }
                >
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  <span>{isEn ? 'AI' : 'ذكي'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg border hover:opacity-80"
                style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
                aria-label={isEn ? 'Close' : 'إغلاق'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Table Name & Destination */}
          <div className="grid grid-cols-1 gap-1.5">
            <div>
              <label className="block text-[10px] font-bold mb-0.5" style={{ color: textCol }}>
                {isEn ? '1. Table Name *' : '١. اسم الجدول *'}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => onChangeTitle(e.target.value)}
                placeholder={isEn ? 'e.g. SWRO Daily Pressures & Flow' : 'اكتب اسماً واضحاً مثال: قراءات وحدة SWRO اليومية'}
                className="w-full rounded-lg px-2.5 py-1.5 text-xs font-bold border focus:outline-none"
                style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
              />
            </div>

            <div>
              <label className="flex items-center gap-1 text-[10px] font-bold mb-0.5" style={{ color: accentColor }}>
                <FolderCheck className="w-3 h-3" />
                <span>{isEn ? '2. Where should this table appear?' : '٢. أين تريد حفظ وإنزال هذا الجدول؟'}</span>
              </label>
              <select
                value={targetDeptId}
                onChange={(e) => onChangeTargetDeptId(e.target.value)}
                className="w-full rounded-lg px-2.5 py-1.5 text-xs font-bold border focus:outline-none"
                style={{ backgroundColor: cardBg, borderColor: `${accentColor}66`, color: textCol }}
              >
                <option value="warehouse">
                  {isEn ? 'Save in Data Warehouse only (deploy later)' : 'حفظ في مخزن الجداول فقط (بدون إنزال للقسم الآن)'}
                </option>
                <option value="all">{isEn ? 'Deploy to All Departments' : 'إنزال لجميع الأقسام'}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {isEn
                      ? `${getDeptDisplayName(d, lang)} (${getDeptTableCount(d.id)})`
                      : `${d.name} (${getDeptTableCount(d.id)} جدول)`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Collapsible AI Generator */}
          {aiEnabled && showAiBar && (
            <div className="pt-1 flex items-center gap-1.5">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => onChangeAiPrompt(e.target.value)}
                placeholder={
                  isEn
                    ? 'Describe table e.g. SWRO pressure, flow & TDS...'
                    : 'اكتب وصف الجدول مثال: ضغط الدخول والخروج وفرق الضغط والملوحة...'
                }
                className="flex-1 rounded-lg px-2.5 py-1.5 text-[11px] border focus:outline-none"
                style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
              />
              <button
                type="button"
                disabled={generatingAi || !aiPrompt.trim()}
                onClick={onGenerateAi}
                className="btn-accent px-2.5 py-1.5 text-[11px] font-bold rounded-lg disabled:opacity-50 flex items-center gap-1 shrink-0"
                style={{ backgroundColor: accentColor, color: accentText }}
                data-keep-white="true"
              >
                {generatingAi ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                <span>{isEn ? 'Build' : 'إنشاء'}</span>
              </button>
            </div>
          )}

          {/* 3-Tab Navigation */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <button
              type="button"
              onClick={() => setDesignerTab('columns')}
              className="px-1 py-1.5 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition truncate"
              style={
                designerTab === 'columns'
                  ? { backgroundColor: accentColor, color: accentText }
                  : { color: mutedCol }
              }
              data-keep-white={designerTab === 'columns' ? 'true' : undefined}
            >
              <Columns3 className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {isEn ? `1. Cols (${columns.length})` : `١. الأعمدة (${columns.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDesignerTab('rows')}
              className="px-1 py-1.5 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition truncate"
              style={
                designerTab === 'rows'
                  ? { backgroundColor: accentColor, color: accentText }
                  : { color: mutedCol }
              }
              data-keep-white={designerTab === 'rows' ? 'true' : undefined}
            >
              <Rows3 className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {isEn ? `2. Rows (${rows.length})` : `٢. الصفوف (${rows.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDesignerTab('sheet')}
              className="px-1 py-1.5 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition truncate"
              style={
                designerTab === 'sheet'
                  ? { backgroundColor: accentColor, color: accentText }
                  : { color: mutedCol }
              }
              data-keep-white={designerTab === 'sheet' ? 'true' : undefined}
            >
              <Table2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{isEn ? '3. Excel View' : '٣. معاينة إكسل'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3" style={{ backgroundColor: cardBg }}>
          {appliedBanner && (
            <div className="p-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-[11px] font-bold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{appliedBanner}</span>
            </div>
          )}

          {/* TAB 1: GUIDED COLUMN BUILDER */}
          {designerTab === 'columns' && (
            <div className="space-y-3">
              {/* Clear How-It-Works Box */}
              {showGuide && (
                <div
                  className="p-2.5 rounded-xl border space-y-1.5 text-[11px]"
                  style={{ backgroundColor: `${accentColor}10`, borderColor: `${accentColor}44`, color: textCol }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-extrabold flex items-center gap-1.5" style={{ color: accentColor }}>
                      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Quick Guide: How to build your table' : 'شرح سريع: كيف تنشئ جدولك؟'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowGuide(false)}
                      className="text-[10px] underline opacity-80"
                      style={{ color: mutedCol }}
                    >
                      {isEn ? 'Hide' : 'إخفاء'}
                    </button>
                  </div>
                  <ul className="space-y-1 text-[10.5px] leading-relaxed" style={{ color: mutedCol }}>
                    <li>
                      • <strong style={{ color: textCol }}>{isEn ? 'Columns:' : 'الأعمدة:'}</strong>{' '}
                      {isEn
                        ? 'Each card below is one column in your table (e.g. Unit, Pressure, Flow, TDS).'
                        : 'كل بطاقة بالأسفل تمثل عموداً في الجدول (مثل: اسم الوحدة، الضغط، التدفق، الملوحة).'}
                    </li>
                    <li>
                      • <strong style={{ color: textCol }}>{isEn ? 'Numbers vs Text:' : 'أرقام أم نص:'}</strong>{' '}
                      {isEn
                        ? 'Pick "Numbers" for meter readings so you can add safety alerts or formulas.'
                        : 'اختر "أرقام" للعدادات والقيم لتفعيل حدود التنبيه أو الحساب التلقائي.'}
                    </li>
                    <li>
                      • <strong style={{ color: textCol }}>{isEn ? 'Templates:' : 'اختصار سريع:'}</strong>{' '}
                      {isEn
                        ? 'Not sure what to add? Tap a ready plant template below and customize it!'
                        : 'إذا لا تريد البدء من الصفر، اختر قالباً جاهزاً بالأسفل وعدّل عليه مباشرة.'}
                    </li>
                  </ul>
                </div>
              )}

              {/* Quick-Start Templates Strip */}
              <div
                className="p-2.5 rounded-xl border space-y-2"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowQuickTemplates((v) => !v)}
                    className="flex items-center gap-1.5 text-[11px] font-bold"
                    style={{ color: textCol }}
                  >
                    <BookTemplate className="w-3.5 h-3.5" style={{ color: accentColor }} />
                    <span>{isEn ? 'Start from a Ready Template (Optional)' : 'ابدأ من قالب جاهز أو جدول فارغ (اختياري)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQuickTemplates((v) => !v)}
                    className="text-[10px] font-semibold"
                    style={{ color: accentColor }}
                  >
                    {showQuickTemplates ? (isEn ? 'Hide' : 'طي') : (isEn ? 'Show' : 'عرض')}
                  </button>
                </div>

                {showQuickTemplates && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={resetBlankTable}
                      className="px-2.5 py-1 rounded-lg border text-[10px] font-bold transition hover:opacity-85"
                      style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                    >
                      {isEn ? 'Blank Sheet' : 'جدول فارغ بسيط'}
                    </button>
                    {PLANT_TABLE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyQuickTemplate(tpl)}
                        className="px-2.5 py-1 rounded-lg border text-[10px] font-bold transition hover:opacity-85"
                        style={{
                          backgroundColor: `${accentColor}16`,
                          borderColor: `${accentColor}55`,
                          color: accentColor,
                        }}
                      >
                        {isEn ? tpl.nameEn.split('(')[0].trim() : tpl.nameAr.split('(')[0].trim()}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Operator Entry Style Selector (Clear & Upfront) */}
              <div
                className="p-2.5 rounded-xl border space-y-2"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: textCol }}>
                    <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: accentColor }} />
                    <span>{isEn ? 'How operators fill this table:' : 'طريقة إدخال القراءات داخل القسم:'}</span>
                  </span>
                  <label className="inline-flex items-center gap-1 text-[10px] cursor-pointer" style={{ color: mutedCol }}>
                    <Lock className="w-3 h-3 text-emerald-500" />
                    <span>{isEn ? 'Lock columns' : 'قفل الأعمدة'}</span>
                    <input
                      type="checkbox"
                      checked={lockStructure}
                      onChange={(e) => onChangeLockStructure(e.target.checked)}
                      className="w-3 h-3 accent-emerald-500"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeEntryMode('columns')}
                    className="p-2 rounded-xl border text-start transition"
                    style={
                      entryMode === 'columns'
                        ? { backgroundColor: `${accentColor}1a`, borderColor: accentColor, color: textCol }
                        : { backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }
                    }
                  >
                    <div className="text-[10.5px] font-extrabold" style={{ color: entryMode === 'columns' ? accentColor : textCol }}>
                      {isEn ? 'Standard Columns' : 'أعمدة قياس (الأكثر شيوعاً)'}
                    </div>
                    <div className="text-[9.5px] mt-0.5 leading-snug">
                      {isEn ? 'Each column is a reading field' : 'كل عمود يظهر للمشغل كخانة إدخال'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeEntryMode('rows');
                      if (!paramColId && columns[0]) onChangeParamColId(columns[0].id);
                    }}
                    className="p-2 rounded-xl border text-start transition"
                    style={
                      entryMode === 'rows'
                        ? { backgroundColor: `${accentColor}1a`, borderColor: accentColor, color: textCol }
                        : { backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }
                    }
                  >
                    <div className="text-[10.5px] font-extrabold" style={{ color: entryMode === 'rows' ? accentColor : textCol }}>
                      {isEn ? 'Fixed Item Rows' : 'بنود ثابتة (جدول زمني)'}
                    </div>
                    <div className="text-[9.5px] mt-0.5 leading-snug">
                      {isEn ? 'Items in rows, readings per time' : 'البنود بالصفوف والأوقات بالأعمدة'}
                    </div>
                  </button>
                </div>
              </div>

              {/* Column Cards List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold" style={{ color: textCol }}>
                    {isEn ? `Table Columns (${columns.length})` : `أعمدة الجدول (${columns.length})`}
                  </h4>
                  <button
                    type="button"
                    onClick={onAddColumn}
                    className="px-2.5 py-1 rounded-lg border text-[10.5px] font-bold flex items-center gap-1"
                    style={{ backgroundColor: `${accentColor}18`, borderColor: `${accentColor}55`, color: accentColor }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Add Column' : 'إضافة عمود'}</span>
                  </button>
                </div>

                {columns.map((col, cIdx) => {
                  const letter = excelColIndexToLetters(cIdx);
                  const isFormulaOpen = Boolean(expandedFormulaColIds[col.id]) || Boolean(col.formula);
                  const isLimitsOpen =
                    Boolean(expandedLimitsColIds[col.id]) ||
                    typeof col.min === 'number' ||
                    typeof col.max === 'number';
                  const otherCols = columns.filter((_, idx) => idx !== cIdx);
                  const leftChoice = formulaLeftPick[col.id] || excelColIndexToLetters(otherCols[0] ? columns.indexOf(otherCols[0]) : 0);
                  const rightChoice =
                    formulaRightPick[col.id] ||
                    excelColIndexToLetters(otherCols[1] ? columns.indexOf(otherCols[1]) : otherCols[0] ? columns.indexOf(otherCols[0]) : 0);

                  return (
                    <div
                      key={col.id}
                      className="p-2.5 rounded-xl border space-y-2 transition"
                      style={{ backgroundColor: cardAltBg, borderColor: col.formula ? '#d9770666' : borderCol }}
                    >
                      {/* Top Row of Column Card: Letter + Reorder + Delete */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-md font-mono text-[10px] font-extrabold border"
                            style={{ backgroundColor: cardBg, borderColor: `${accentColor}55`, color: accentColor }}
                          >
                            {isEn ? `Col ${letter}` : `عمود ${letter}`}
                          </span>
                          {col.formula && (
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                              {isEn ? 'Auto Calc' : 'حساب تلقائي'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveColumn(cIdx, -1)}
                            disabled={cIdx <= 0}
                            className="p-1 rounded border disabled:opacity-30"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                            title={isEn ? 'Move up' : 'تقديم العمود'}
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveColumn(cIdx, 1)}
                            disabled={cIdx >= columns.length - 1}
                            className="p-1 rounded border disabled:opacity-30"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                            title={isEn ? 'Move down' : 'تأخير العمود'}
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          {columns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onRemoveColumn(col.id)}
                              className="p-1 rounded border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
                              title={isEn ? 'Delete column' : 'حذف العمود'}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Column Name Input */}
                      <div>
                        <label className="block text-[9.5px] font-semibold mb-0.5" style={{ color: mutedCol }}>
                          {isEn ? 'Column Title' : 'اسم العمود (يظهر للمشغلين)'}
                        </label>
                        <input
                          type="text"
                          value={col.name}
                          onChange={(e) => updateColumnAt(cIdx, { name: e.target.value })}
                          placeholder={isEn ? 'e.g. Inlet Pressure (bar)' : 'مثال: ضغط الدخول (bar)'}
                          className="w-full rounded-lg px-2.5 py-1.5 text-xs font-bold border focus:outline-none"
                          style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                        />
                      </div>

                      {/* Column Type & Quick Toggles */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="inline-flex p-0.5 rounded-lg border" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
                          <button
                            type="button"
                            onClick={() => updateColumnAt(cIdx, { type: 'number' })}
                            className="px-2 py-1 rounded-md text-[10px] font-bold transition"
                            style={
                              col.type === 'number'
                                ? { backgroundColor: accentColor, color: accentText }
                                : { color: mutedCol }
                            }
                            data-keep-white={col.type === 'number' ? 'true' : undefined}
                          >
                            {isEn ? '123 Numbers' : '١٢٣ أرقام'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateColumnAt(cIdx, { type: 'text', formula: undefined })}
                            className="px-2 py-1 rounded-md text-[10px] font-bold transition"
                            style={
                              col.type === 'text'
                                ? { backgroundColor: accentColor, color: accentText }
                                : { color: mutedCol }
                            }
                            data-keep-white={col.type === 'text' ? 'true' : undefined}
                          >
                            {isEn ? 'ABC Text' : 'أبج نص'}
                          </button>
                        </div>

                        {col.type === 'number' && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedLimitsColIds((prev) => ({ ...prev, [col.id]: !isLimitsOpen }))
                              }
                              className="px-2 py-1 rounded-lg border text-[10px] font-semibold transition"
                              style={{
                                backgroundColor: isLimitsOpen ? `${accentColor}1a` : cardBg,
                                borderColor: isLimitsOpen ? accentColor : borderCol,
                                color: isLimitsOpen ? accentColor : mutedCol,
                              }}
                            >
                              {isEn ? 'Alert Limits' : 'حدود التنبيه'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedFormulaColIds((prev) => ({ ...prev, [col.id]: !isFormulaOpen }))
                              }
                              className="px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 transition"
                              style={{
                                backgroundColor: isFormulaOpen ? 'rgba(245, 158, 11, 0.16)' : cardBg,
                                borderColor: isFormulaOpen ? '#f59e0b' : borderCol,
                                color: isFormulaOpen ? '#f59e0b' : mutedCol,
                              }}
                            >
                              <Calculator className="w-3 h-3" />
                              <span>{isEn ? 'Formula' : 'معادلة'}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Optional Alert Bounds */}
                      {col.type === 'number' && isLimitsOpen && (
                        <div
                          className="p-2 rounded-lg border grid grid-cols-2 gap-2"
                          style={{ backgroundColor: cardBg, borderColor: borderCol }}
                        >
                          <div>
                            <label className="block text-[9.5px] font-semibold mb-0.5" style={{ color: mutedCol }}>
                              {isEn ? 'Min Safe Value' : 'أقل قيمة مسموحة (اختياري)'}
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={col.min ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const val = raw === '' ? undefined : Number(raw);
                                updateColumnAt(cIdx, { min: Number.isFinite(val) ? val : undefined });
                              }}
                              placeholder={isEn ? 'e.g. 10' : 'مثال: 10'}
                              className="w-full rounded-lg px-2 py-1 text-xs border tabular-nums"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                            />
                          </div>
                          <div>
                            <label className="block text-[9.5px] font-semibold mb-0.5" style={{ color: mutedCol }}>
                              {isEn ? 'Max Safe Value' : 'أكبر قيمة مسموحة (اختياري)'}
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={col.max ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const val = raw === '' ? undefined : Number(raw);
                                updateColumnAt(cIdx, { max: Number.isFinite(val) ? val : undefined });
                              }}
                              placeholder={isEn ? 'e.g. 65' : 'مثال: 65'}
                              className="w-full rounded-lg px-2 py-1 text-xs border tabular-nums"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Guided Visual Formula Builder */}
                      {col.type === 'number' && isFormulaOpen && (
                        <div
                          className="p-2 rounded-lg border space-y-2"
                          style={{ backgroundColor: cardBg, borderColor: '#f59e0b55' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold text-amber-500 flex items-center gap-1">
                              <Calculator className="w-3 h-3" />
                              <span>{isEn ? 'Auto Calculation Formula' : 'حساب هذا العمود تلقائياً من أعمدة أخرى'}</span>
                            </span>
                            {col.formula && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateColumnAt(cIdx, { formula: '' });
                                  setExpandedFormulaColIds((prev) => ({ ...prev, [col.id]: false }));
                                }}
                                className="text-[10px] text-rose-400 hover:underline"
                              >
                                {isEn ? 'Remove' : 'إلغاء المعادلة'}
                              </button>
                            )}
                          </div>

                          {/* Simple 2-column arithmetic helper */}
                          {otherCols.length >= 1 && (
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <select
                                  value={leftChoice}
                                  onChange={(e) =>
                                    setFormulaLeftPick((prev) => ({ ...prev, [col.id]: e.target.value }))
                                  }
                                  className="rounded-lg px-2 py-1 text-[10.5px] border"
                                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                                >
                                  {otherCols.map((oc) => {
                                    const lettr = excelColIndexToLetters(columns.indexOf(oc));
                                    return (
                                      <option key={oc.id} value={lettr}>
                                        {lettr} · {oc.name || oc.id}
                                      </option>
                                    );
                                  })}
                                </select>
                                <select
                                  value={rightChoice}
                                  onChange={(e) =>
                                    setFormulaRightPick((prev) => ({ ...prev, [col.id]: e.target.value }))
                                  }
                                  className="rounded-lg px-2 py-1 text-[10.5px] border"
                                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                                >
                                  {otherCols.map((oc) => {
                                    const lettr = excelColIndexToLetters(columns.indexOf(oc));
                                    return (
                                      <option key={oc.id} value={lettr}>
                                        {lettr} · {oc.name || oc.id}
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  { label: isEn ? 'Subtract (-)' : 'الفرق (-)', op: '-' },
                                  { label: isEn ? 'Add (+)' : 'الجمع (+)', op: '+' },
                                  { label: isEn ? 'Multiply (×)' : 'الضرب (×)', op: '*' },
                                  { label: isEn ? 'Divide (÷)' : 'القسمة (÷)', op: '/' },
                                ].map((act) => (
                                  <button
                                    key={act.op}
                                    type="button"
                                    onClick={() =>
                                      updateColumnAt(cIdx, {
                                        type: 'number',
                                        formula: `=${leftChoice} ${act.op} ${rightChoice}`,
                                      })
                                    }
                                    className="px-2 py-1 rounded-md border text-[10px] font-bold hover:opacity-85"
                                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                                  >
                                    {act.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Direct Formula Box */}
                          <div>
                            <input
                              type="text"
                              value={col.formula || ''}
                              onChange={(e) => updateColumnAt(cIdx, { type: 'number', formula: e.target.value })}
                              placeholder={isEn ? 'Or type e.g. =B - C' : 'أو اكتب المعادلة يدوياً مثال: =B - C'}
                              className="w-full rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-amber-500 border focus:outline-none"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                            />
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {otherCols.map((oc) => {
                                const lettr = excelColIndexToLetters(columns.indexOf(oc));
                                return (
                                  <button
                                    key={oc.id}
                                    type="button"
                                    onClick={() => appendFormulaToken(cIdx, lettr)}
                                    className="px-1.5 py-0.5 rounded border text-[9.5px] font-mono font-bold"
                                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                                  >
                                    +{lettr}
                                  </button>
                                );
                              })}
                              {['+', '-', '*', '/'].map((op) => (
                                <button
                                  key={op}
                                  type="button"
                                  onClick={() => appendFormulaToken(cIdx, op)}
                                  className="px-2 py-0.5 rounded border text-[10px] font-mono font-bold"
                                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                                >
                                  {op}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={onAddColumn}
                  className="w-full py-2 rounded-xl border border-dashed text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-85 transition"
                  style={{ borderColor: `${accentColor}66`, color: accentColor, backgroundColor: cardAltBg }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Add New Column' : 'إضافة عمود جديد'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: ROW / INITIAL DATA CARDS */}
          {designerTab === 'rows' && (
            <div className="space-y-3">
              {entryMode === 'rows' && (
                <div
                  className="p-2.5 rounded-xl border space-y-2"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                >
                  <div className="text-[11px] font-bold" style={{ color: accentColor }}>
                    {isEn ? 'Row-Matrix Columns Mapping' : 'تحديد أعمدة البنود والوحدات (للجدول الزمني)'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[9.5px] font-semibold mb-0.5" style={{ color: mutedCol }}>
                        {isEn ? 'Item Name Column' : 'عمود اسم البند'}
                      </label>
                      <select
                        value={paramColId || columns[0]?.id || ''}
                        onChange={(e) => onChangeParamColId(e.target.value)}
                        className="w-full rounded-lg px-2 py-1.5 text-xs border"
                        style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                      >
                        {columns.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-semibold mb-0.5" style={{ color: mutedCol }}>
                        {isEn ? 'Unit (UoM) Column' : 'عمود الوحدة (اختياري)'}
                      </label>
                      <select
                        value={unitColId}
                        onChange={(e) => onChangeUnitColId(e.target.value)}
                        className="w-full rounded-lg px-2 py-1.5 text-xs border"
                        style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                      >
                        <option value="">{isEn ? 'None' : 'بدون وحدة'}</option>
                        {columns
                          .filter((c) => c.id !== (paramColId || columns[0]?.id))
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="text-[11px]" style={{ color: mutedCol }}>
                  {isEn
                    ? 'Add starter rows or fixed item names (optional).'
                    : 'أضف صفوف البداية أو أسماء البنود الثابتة (اختياري).'}
                </div>
                <button
                  type="button"
                  onClick={onAddRow}
                  className="px-2.5 py-1 rounded-lg border text-[10.5px] font-bold flex items-center gap-1 shrink-0"
                  style={{ backgroundColor: `${accentColor}18`, borderColor: `${accentColor}55`, color: accentColor }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Add Row' : 'إضافة صف'}</span>
                </button>
              </div>

              {rows.length === 0 ? (
                <div
                  className="p-6 rounded-xl border border-dashed text-center space-y-2"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                >
                  <div className="text-xs font-bold" style={{ color: textCol }}>
                    {isEn ? 'No starter rows yet' : 'لا توجد صفوف مضافة بعد'}
                  </div>
                  <p className="text-[10.5px]" style={{ color: mutedCol }}>
                    {isEn
                      ? 'Operators can log new rows directly inside the department, or you can add starter rows here.'
                      : 'يمكن للمشغلين تسجيل الصفوف داخل القسم مباشرة، أو إضافة صفوف ابتدائية من هنا.'}
                  </p>
                </div>
              ) : (
                rows.map((row, rIdx) => (
                  <div
                    key={rIdx}
                    className="p-2.5 rounded-xl border space-y-2"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                  >
                    <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: borderCol }}>
                      <span className="text-[11px] font-extrabold" style={{ color: accentColor }}>
                        {isEn ? `Row #${rIdx + 1}` : `صف رقم ${rIdx + 1}`}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveRow(rIdx, -1)}
                          disabled={rIdx <= 0}
                          className="p-1 rounded border disabled:opacity-30"
                          style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveRow(rIdx, 1)}
                          disabled={rIdx >= rows.length - 1}
                          className="p-1 rounded border disabled:opacity-30"
                          style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRowAt(rIdx)}
                          className="p-1 rounded border border-rose-500/30 text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {columns.map((col, cIdx) => {
                        const letter = excelColIndexToLetters(cIdx);
                        const val = row[col.id] ?? '';
                        return (
                          <div key={col.id}>
                            <label className="flex items-center justify-between text-[10px] font-semibold mb-0.5" style={{ color: mutedCol }}>
                              <span>
                                {col.name || (isEn ? `Col ${letter}` : `عمود ${letter}`)}
                              </span>
                              {col.formula && (
                                <span className="text-amber-500 font-mono text-[9.5px]">
                                  {isEn ? 'Auto' : 'تلقائي'} ({col.formula})
                                </span>
                              )}
                            </label>
                            <input
                              type="text"
                              inputMode={col.type === 'number' ? 'decimal' : 'text'}
                              readOnly={Boolean(col.formula)}
                              value={val}
                              onChange={(e) => updateCellValue(rIdx, col, e.target.value)}
                              placeholder={
                                col.formula
                                  ? isEn ? 'Calculated automatically' : 'يُحسب تلقائياً'
                                  : col.type === 'number'
                                  ? isEn ? 'Enter number (optional)' : 'أدخل رقماً (اختياري)'
                                  : isEn ? 'Enter text...' : 'أدخل النص...'
                              }
                              className={`w-full rounded-lg px-2.5 py-1.5 text-xs border focus:outline-none ${
                                col.type === 'number' ? 'font-mono tabular-nums' : ''
                              }`}
                              style={{
                                backgroundColor: col.formula ? 'rgba(245, 158, 11, 0.08)' : cardBg,
                                borderColor: borderCol,
                                color: col.formula ? '#f59e0b' : textCol,
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}

              <button
                type="button"
                onClick={onAddRow}
                className="w-full py-2 rounded-xl border border-dashed text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-85 transition"
                style={{ borderColor: `${accentColor}66`, color: accentColor, backgroundColor: cardAltBg }}
              >
                <Plus className="w-4 h-4" />
                <span>{isEn ? 'Add New Row' : 'إضافة صف جديد'}</span>
              </button>
            </div>
          )}

          {/* TAB 3: EXCEL SHEET VIEW */}
          {designerTab === 'sheet' && (
            <div className="space-y-2.5">
              {/* Mini Excel Controls */}
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                <button
                  type="button"
                  onClick={onAddColumn}
                  className="px-2 py-1 rounded-lg font-bold border flex items-center gap-1"
                  style={{ backgroundColor: `${accentColor}1a`, borderColor: `${accentColor}55`, color: accentColor }}
                >
                  <Plus className="w-3 h-3" />
                  <span>{isEn ? 'Col' : 'عمود'}</span>
                </button>
                <button
                  type="button"
                  onClick={onAddRow}
                  className="px-2 py-1 rounded-lg font-bold border flex items-center gap-1"
                  style={{ backgroundColor: `${accentColor}1a`, borderColor: `${accentColor}55`, color: accentColor }}
                >
                  <Plus className="w-3 h-3" />
                  <span>{isEn ? 'Row' : 'صف'}</span>
                </button>

                <div className="inline-flex items-center rounded-lg border overflow-hidden" style={{ borderColor: borderCol, backgroundColor: cardAltBg }}>
                  <button
                    type="button"
                    onClick={() => moveColumn(safeColIdx, isRtl ? 1 : -1)}
                    disabled={isRtl ? safeColIdx >= columns.length - 1 : safeColIdx <= 0}
                    className="px-1.5 py-1 disabled:opacity-35"
                    style={{ color: textCol }}
                  >
                    {isRtl ? <ArrowRight className="w-3 h-3" /> : <ArrowLeft className="w-3 h-3" />}
                  </button>
                  <span className="px-1.5 text-[10px] font-bold" style={{ color: mutedCol }}>
                    {activeColLetter}
                  </span>
                  <button
                    type="button"
                    onClick={() => moveColumn(safeColIdx, isRtl ? -1 : 1)}
                    disabled={isRtl ? safeColIdx <= 0 : safeColIdx >= columns.length - 1}
                    className="px-1.5 py-1 disabled:opacity-35"
                    style={{ color: textCol }}
                  >
                    {isRtl ? <ArrowLeft className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
                  </button>
                </div>

                {rows.length > 1 && activeCol && (
                  <button
                    type="button"
                    onClick={sortRowsByActiveColumn}
                    className="px-2 py-1 rounded-lg border font-semibold flex items-center gap-1"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    <ArrowUpDown className="w-3 h-3" style={{ color: accentColor }} />
                    <span>{isEn ? 'Sort' : 'ترتيب'}</span>
                  </button>
                )}
              </div>

              {/* Formula Bar */}
              {activeCol && (
                <div className="flex items-center gap-1.5">
                  <div
                    className="px-2 py-1 rounded-lg border font-mono text-[10px] font-extrabold shrink-0"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                  >
                    {activeCoord}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormulaBarMode(isEditingColFormula ? 'cell' : 'column_formula')}
                    className="px-2 py-1 rounded-lg border font-mono text-[10px] font-black italic shrink-0"
                    style={
                      isEditingColFormula
                        ? { backgroundColor: '#d97706', borderColor: '#f59e0b', color: '#ffffff' }
                        : { backgroundColor: cardAltBg, borderColor: borderCol, color: '#f59e0b' }
                    }
                  >
                    fx
                  </button>
                  <input
                    type="text"
                    value={formulaBarValue}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (isEditingColFormula || val.startsWith('=')) {
                        setFormulaBarMode('column_formula');
                        updateColumnAt(safeColIdx, { type: 'number', formula: val });
                      } else if (rows[safeRowIdx]) {
                        updateCellValue(safeRowIdx, activeCol, val);
                      }
                    }}
                    placeholder={isEn ? 'Value or =B-C' : 'القيمة أو اكتب معادلة مثل =B-C'}
                    className="flex-1 min-w-0 rounded-lg px-2 py-1 text-xs font-mono border focus:outline-none"
                    style={{
                      backgroundColor: cardAltBg,
                      borderColor: isEditingColFormula ? '#d97706' : borderCol,
                      color: isEditingColFormula ? '#f59e0b' : textCol,
                    }}
                  />
                </div>
              )}

              {/* Spreadsheet Table */}
              <div className="overflow-auto max-h-[48vh] rounded-xl border" style={{ borderColor: borderCol }}>
                <table className={`w-full border-collapse text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                  <thead className="sticky top-0 z-10" style={{ backgroundColor: cardAltBg }}>
                    <tr>
                      <th className="w-8 p-1 text-center font-mono text-[10px] border" style={{ borderColor: borderCol, color: mutedCol }}>
                        #
                      </th>
                      {columns.map((col, cIdx) => {
                        const letter = excelColIndexToLetters(cIdx);
                        const isActiveCol = cIdx === safeColIdx;
                        return (
                          <th
                            key={`sheet-th-${col.id}`}
                            onClick={() => {
                              setSelectedCell({ r: safeRowIdx, c: cIdx });
                              setFormulaBarMode(col.formula ? 'column_formula' : 'cell');
                            }}
                            className="min-w-[115px] px-2 py-1 border text-center cursor-pointer"
                            style={{
                              borderColor: borderCol,
                              backgroundColor: isActiveCol ? `${accentColor}20` : cardAltBg,
                            }}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono" style={{ color: mutedCol }}>
                              <span>{letter}</span>
                              <span className="truncate font-sans font-bold max-w-[85px]" style={{ color: textCol }}>
                                {col.name || letter}
                              </span>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td
                          onClick={() => setSelectedCell({ r: rIdx, c: safeColIdx })}
                          className="p-1 border text-center font-mono text-[10px] font-bold"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                        >
                          {rIdx + 1}
                        </td>
                        {columns.map((col, cIdx) => {
                          const isSelected = rIdx === safeRowIdx && cIdx === safeColIdx;
                          return (
                            <td
                              key={col.id}
                              className="p-0 border"
                              style={{
                                borderColor: isSelected ? accentColor : borderCol,
                                boxShadow: isSelected ? `inset 0 0 0 1.5px ${accentColor}` : undefined,
                              }}
                            >
                              <input
                                ref={(el) => {
                                  cellInputRefs.current[`${rIdx}_${cIdx}`] = el;
                                }}
                                type="text"
                                inputMode={col.type === 'number' ? 'decimal' : 'text'}
                                readOnly={Boolean(col.formula)}
                                value={row[col.id] ?? ''}
                                onFocus={() => {
                                  setSelectedCell({ r: rIdx, c: cIdx });
                                  setFormulaBarMode(col.formula ? 'column_formula' : 'cell');
                                }}
                                onChange={(e) => updateCellValue(rIdx, col, e.target.value)}
                                onKeyDown={(e) => handleCellKeyDown(e, rIdx, cIdx)}
                                onPaste={(e) => handleCellPaste(e, rIdx, cIdx)}
                                className={`w-full h-9 px-2 bg-transparent text-xs focus:outline-none ${
                                  col.type === 'number' ? 'font-mono tabular-nums' : ''
                                }`}
                                style={{ color: col.formula ? '#f59e0b' : textCol }}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] text-center" style={{ color: mutedCol }}>
                {isEn
                  ? 'Tip: Swipe sideways to view all columns, or switch back to Tab 1 for easier editing.'
                  : 'ملاحظة: اسحب أفقياً لرؤية جميع الأعمدة، أو عد لتبويب "١. الأعمدة" للتعديل الأسهل.'}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="px-3 py-2.5 border-t flex items-center justify-between gap-2 shrink-0"
          style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
        >
          <span className="text-[10px] font-semibold tabular-nums" style={{ color: mutedCol }}>
            {isEn ? `${columns.length} cols · ${rows.length} rows` : `${columns.length} عمود · ${rows.length} صف`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border transition"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              className="btn-accent px-4 py-1.5 text-xs font-extrabold rounded-lg shadow flex items-center gap-1.5 hover:opacity-90 transition"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{editingTable ? (isEn ? 'Save Changes' : 'حفظ التعديلات') : isEn ? 'Save Table' : 'حفظ الجدول'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
