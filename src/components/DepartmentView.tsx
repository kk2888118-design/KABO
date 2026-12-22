import React, { useEffect, useState } from 'react';
import { Department, MeterReading, User, CustomTable, TableColumn } from '../types';
import {
  Camera,
  Plus,
  FileSpreadsheet,
  FileText,
  Sparkles,
  CheckCircle,
  Activity,
  Loader2,
  Download,
  Archive,
  AlertCircle,
  Clock,
  Lock,
  User as UserIcon,
  X
} from 'lucide-react';
import {
  applyFormulasToRow,
  exportCustomTableToExcel,
  exportToExcel,
  exportToPDF,
  isTimeColumnMeta,
  playAlertSound,
  resolveTableEntryConfig,
} from '../utils/plantUtils';
import { ThemeOption } from './SettingsView';
import { Lang, getDeptDisplayDesc, getDeptDisplayName } from '../utils/i18n';

interface DepartmentViewProps {
  department: Department;
  users: User[];
  readings: MeterReading[];
  onAddReading: (reading: Omit<MeterReading, 'id' | 'timestamp'>) => void;
  soundEnabled: boolean;
  customTables?: CustomTable[];
  onUpdateCustomTable?: (table: CustomTable) => void;
  onAddTableForDepartment?: (deptId: string) => void;
  activeTheme?: ThemeOption;
  canCreateReading?: boolean;
  canExportReports?: boolean;
  canManageWarehouse?: boolean;
  lang?: Lang;
}

export const DepartmentView: React.FC<DepartmentViewProps> = ({
  department,
  users,
  readings,
  onAddReading,
  soundEnabled,
  customTables = [],
  onUpdateCustomTable,
  onAddTableForDepartment,
  activeTheme,
  canCreateReading = true,
  canExportReports = true,
  canManageWarehouse = true,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const deptName = getDeptDisplayName(department, lang);
  const deptDesc = getDeptDisplayDesc(department, lang);

  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const cardAltBg = activeTheme ? activeTheme.cardAlt : '#0e1724';
  const borderCol = activeTheme ? activeTheme.border : '#1f3347';
  const textCol = activeTheme ? activeTheme.text : '#f1f5f9';
  const mutedCol = activeTheme ? activeTheme.muted : '#94a3b8';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme ? activeTheme.accentText : '#ffffff';

  const [selectedUnit, setSelectedUnit] = useState<number>(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const [status, setStatus] = useState<'normal' | 'warning' | 'critical'>('normal');
  const [notes, setNotes] = useState<string>('');
  const [recordedBy, setRecordedBy] = useState<string>(users[0]?.name || (isEn ? 'Shift Engineer' : 'مهندس المناوبة'));

  const deptReadings = (Array.isArray(readings) ? readings : []).filter(
    (r) => !!r && typeof r === 'object' && r.departmentId === department.id
  );
  const supervisor = (Array.isArray(users) ? users : []).find(
    (u) => !!u && typeof u === 'object' && u.id === department.supervisorId
  );
  const members = (Array.isArray(users) ? users : []).filter(
    (u) => !!u && typeof u === 'object' && department.memberIds?.includes(u.id)
  );

  // Only tables actually deployed to this department (or 'all'), NEVER 'warehouse'
  const deptCustomTables = (Array.isArray(customTables) ? customTables : []).filter(
    (t) =>
      !!t &&
      typeof t === 'object' &&
      (t.targetDepartmentId === department.id || t.targetDepartmentId === 'all')
  );

  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [tableInputValues, setTableInputValues] = useState<Record<string, string>>({});

  useEffect(() => {
    setSelectedTableId(deptCustomTables[0]?.id || '');
    setTableInputValues({});
    setSelectedUnit(1);
    setInlineError(null);
  }, [department.id]);

  // Keep selectedTableId valid when tables are deployed/recalled/deleted
  const tableIdsKey = deptCustomTables.map((t) => t.id).join(',');
  useEffect(() => {
    if (deptCustomTables.length === 0) {
      if (selectedTableId !== '') setSelectedTableId('');
    } else if (!deptCustomTables.some((t) => t.id === selectedTableId)) {
      setSelectedTableId(deptCustomTables[0].id);
    }
  }, [deptCustomTables.length, tableIdsKey]);

  const activeTable =
    deptCustomTables.find((t) => t.id === selectedTableId) || deptCustomTables[0];

  const getSafeTableData = (tbl?: CustomTable) => {
    if (!tbl) return { safeCols: [] as TableColumn[], safeRows: [] as Record<string, any>[] };
    const safeCols = (Array.isArray(tbl.columns) ? tbl.columns : []).filter(
      (c): c is TableColumn => !!c && typeof c === 'object'
    );
    const safeRows = (Array.isArray(tbl.rows) ? tbl.rows : []).filter(
      (r): r is Record<string, any> => !!r && typeof r === 'object'
    );
    return { safeCols, safeRows };
  };

  const { safeCols: activeCols, safeRows: activeRows } = getSafeTableData(activeTable);

  const tableCfg = resolveTableEntryConfig({
    columns: activeCols,
    rows: activeRows,
    entryMode: activeTable?.entryMode,
    paramColId: activeTable?.paramColId,
    unitColId: activeTable?.unitColId,
  });
  const isRowParamTable = tableCfg.mode === 'rows';
  const paramColId = tableCfg.paramColId;
  const unitColId = tableCfg.unitColId;
  const baseColSet = new Set(tableCfg.baseColIds);

  const isTimeColumn = (col: TableColumn) => isTimeColumnMeta(col);

  const tableParameters = activeTable
    ? isRowParamTable
      ? activeRows
          .map((r, rIdx) => {
            const rawParam = r[paramColId];
            if (rawParam === undefined || rawParam === null || String(rawParam).trim() === '') return null;
            const unitVal = unitColId && r[unitColId] ? String(r[unitColId]).trim() : '';
            return {
              key: `row_${rIdx}`,
              rowIdx: rIdx,
              label: `${String(rawParam).trim()}${unitVal ? ` (${unitVal})` : ''}`,
              type: 'number' as const,
            };
          })
          .filter((p): p is { key: string; rowIdx: number; label: string; type: 'number' } => p !== null)
      : activeCols
          .filter((c) => !isTimeColumn(c) && !c.formula)
          .map((c) => ({
            key: c.id,
            rowIdx: -1,
            label: c.name,
            type: c.type,
          }))
    : [];

  const displayCols = activeCols;

  const getRowTimeLabel = (row: Record<string, any>) => {
    if (row._recordedAt) return String(row._recordedAt);
    const timeCol = activeCols.find(isTimeColumn);
    if (timeCol && row[timeCol.id] !== undefined && row[timeCol.id] !== '') {
      return String(row[timeCol.id]);
    }
    return '—';
  };

  const getRowMemberLabel = (row: Record<string, any>) => {
    return row._recordedBy ? String(row._recordedBy) : '—';
  };

  const handleToggleEntryMode = (nextMode: 'columns' | 'rows') => {
    if (!activeTable || !onUpdateCustomTable) return;
    const nextParamCol = nextMode === 'rows' ? paramColId || activeCols[0]?.id : undefined;
    const nextUnitCol =
      nextMode === 'rows' && unitColId && unitColId !== nextParamCol ? unitColId : undefined;
    onUpdateCustomTable({
      ...activeTable,
      entryMode: nextMode,
      paramColId: nextParamCol,
      unitColId: nextUnitCol,
    });
    setTableInputValues({});
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Image = reader.result as string;
      setAnalyzingImage(true);
      setAiAnalysisResult(null);
      setInlineError(null);

      try {
        const res = await fetch('/api/gemini/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image: base64Image,
            department: deptName,
            meterType: activeTable ? activeTable.title : isEn ? `Unit #${selectedUnit}` : `وحدة رقم ${selectedUnit}`,
          }),
        });

        const data = await res.json();
        if (data.readings) {
          setAiAnalysisResult(data);
          const nextInputs = { ...tableInputValues };
          const entries: Array<[string[], any]> = [
            [['pressure', 'ضغط', 'bar', 'psi'], data.readings.pressure],
            [['flow', 'تدفق', 'm3'], data.readings.flow],
            [['tds', 'ملوح'], data.readings.tds],
            [['ph', 'حموض'], data.readings.ph],
            [['temp', 'حرار'], data.readings.temperature],
            [['power', 'طاق', 'kw', 'amp'], data.readings.power],
            [['recovery', 'استرجاع'], data.readings.recovery],
          ];
          tableParameters.forEach((param) => {
            const hay = `${param.key} ${param.label}`.toLowerCase();
            for (const [keywords, val] of entries) {
              if (val !== null && val !== undefined && keywords.some((kw) => hay.includes(kw))) {
                nextInputs[param.key] = String(val);
                break;
              }
            }
          });
          setTableInputValues(nextInputs);

          if (data.status) setStatus(data.status);
          if (data.notes) setNotes(data.notes);
          if (soundEnabled && (data.status === 'warning' || data.status === 'critical')) {
            playAlertSound(data.status);
          }
        }
      } catch (err) {
        console.error('Image analysis failed:', err);
        setInlineError(
          isEn
            ? 'AI image analysis failed. Please try again.'
            : 'فشل تحليل الصورة بالذكاء الاصطناعي. يرجى المحاولة مرة أخرى.'
        );
      } finally {
        setAnalyzingImage(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTable || !onUpdateCustomTable) return;

    const enteredEntries = Object.entries(tableInputValues).filter(([, v]) => v !== '');
    if (enteredEntries.length === 0) {
      setInlineError(
        isEn
          ? 'Please enter at least one value from the table fields.'
          : 'الرجاء إدخال قيمة واحدة على الأقل من حقول الجدول.'
      );
      return;
    }

    const entryTimeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entryMemberName = recordedBy.trim() || (isEn ? 'Unspecified' : 'غير محدد');

    if (isRowParamTable) {
      const updatedCols = [...activeCols];
      const existingIdx = updatedCols.findIndex(
        (c) => !baseColSet.has(c.id) && c.name === entryTimeLabel
      );
      let targetColId: string;
      if (existingIdx !== -1) {
        targetColId = updatedCols[existingIdx].id;
        updatedCols[existingIdx] = {
          ...updatedCols[existingIdx],
          recordedBy: entryMemberName,
          recordedAt: entryTimeLabel,
        };
      } else {
        targetColId = `t_${Date.now().toString().slice(-6)}`;
        updatedCols.push({
          id: targetColId,
          name: entryTimeLabel,
          type: 'number',
          recordedBy: entryMemberName,
          recordedAt: entryTimeLabel,
        });
      }
      const updatedRows = activeRows.map((row, rIdx) => {
        const key = `row_${rIdx}`;
        const rawVal = tableInputValues[key];
        if (rawVal !== undefined && rawVal !== '') {
          const parsed = parseFloat(rawVal);
          return { ...row, [targetColId]: Number.isFinite(parsed) ? parsed : rawVal };
        }
        return row;
      });
      onUpdateCustomTable({
        ...activeTable,
        columns: updatedCols,
        rows: updatedRows,
      });
    } else {
      const newRow: Record<string, any> = {
        _recordedAt: entryTimeLabel,
        _recordedBy: entryMemberName,
      };
      activeCols.forEach((col) => {
        if (isTimeColumn(col)) {
          newRow[col.id] = entryTimeLabel;
        } else if (tableInputValues[col.id] !== undefined && tableInputValues[col.id] !== '') {
          newRow[col.id] =
            col.type === 'number'
              ? parseFloat(tableInputValues[col.id]) || 0
              : tableInputValues[col.id];
        } else {
          newRow[col.id] = col.type === 'number' ? 0 : '';
        }
      });
      onUpdateCustomTable({
        ...activeTable,
        columns: activeCols,
        rows: [...activeRows, applyFormulasToRow(newRow, activeCols)],
      });
    }

    const summaryText = enteredEntries
      .map(([k, v]) => `${tableParameters.find((p) => p.key === k)?.label || k}: ${v}`)
      .join(' | ');

    onAddReading({
      departmentId: department.id,
      unitIndex: department.unitCount > 1 ? selectedUnit : undefined,
      recordedBy,
      status,
      notes: `[${activeTable.title}] ${notes ? `${notes} • ` : ''}${summaryText}`,
      aiAnalyzed: !!aiAnalysisResult,
      aiRecommendations: aiAnalysisResult?.recommendations,
    });

    if (soundEnabled && status !== 'normal') {
      playAlertSound(status);
    }

    setShowAddModal(false);
    setNotes('');
    setTableInputValues({});
    setAiAnalysisResult(null);
    setInlineError(null);
    setSuccessNotice(
      isEn
        ? `Saved new reading to "${activeTable.title}" at ${entryTimeLabel}`
        : `تم حفظ القراءة الجديدة في "${activeTable.title}" بنجاح الساعة ${entryTimeLabel}`
    );
    setTimeout(() => setSuccessNotice(null), 4000);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto p-3 sm:p-6">
      {successNotice && (
        <div
          className={`fixed bottom-5 ${isRtl ? 'left-5' : 'right-5'} z-[60] flex items-center gap-2 px-4 py-3 rounded-xl border shadow-2xl text-xs font-bold bg-emerald-950/95 border-emerald-700 text-emerald-200`}
        >
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}
      {/* Department Header */}
      <div
        className="p-4 sm:p-6 rounded-2xl border shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-semibold border"
              style={{
                backgroundColor: `${accentColor}22`,
                borderColor: `${accentColor}66`,
                color: accentColor,
              }}
            >
              {department.code}
            </span>
            <span className="text-xs" style={{ color: mutedCol }}>
              {isEn ? 'Team: 4 Members + Supervisor' : 'فريق العمل: 4 أعضاء + مشرف'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold" style={{ color: textCol }}>
            {deptName}
          </h2>
          <p className="text-xs sm:text-sm mt-1" style={{ color: mutedCol }}>
            {deptDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExportReports && (
            <>
              <button
                onClick={() =>
                  activeTable
                    ? exportCustomTableToExcel(activeTable.title, activeCols, activeRows)
                    : exportToExcel(deptReadings, [department], `${department.code}_Report.xlsx`)
                }
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold rounded-xl transition flex items-center gap-1.5 shadow"
                style={{ color: '#ffffff' }}
                data-keep-white="true"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{isEn ? 'Export Excel' : 'تصدير إكسل'}</span>
              </button>
              <button
                onClick={() =>
                  exportToPDF(
                    deptReadings,
                    [department],
                    isEn ? `${deptName} Report` : `تقرير ${department.name}`
                  )
                }
                className="px-3.5 py-2 border text-xs font-semibold rounded-xl transition flex items-center gap-1.5 shadow"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              >
                <FileText className="w-4 h-4" style={{ color: accentColor }} />
                <span>{isEn ? 'Export PDF' : 'تصدير PDF'}</span>
              </button>
            </>
          )}
          {canCreateReading && (
            <button
              onClick={() => {
                setInlineError(null);
                setTableInputValues({});
                setShowAddModal(true);
              }}
              className="btn-accent px-4 py-2 text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-lg hover:opacity-90"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Add New Reading' : 'إضافة قراءة جديدة'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Staff & Supervisor info box */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className="border p-4 rounded-2xl transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="text-xs font-medium mb-2" style={{ color: mutedCol }}>
            {isEn ? 'Department Supervisor' : 'مشرف القسم المسؤول'}
          </div>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center font-bold"
              style={{
                backgroundColor: `${accentColor}22`,
                borderColor: `${accentColor}55`,
                color: accentColor,
              }}
            >
              {supervisor?.name.charAt(0) || (isEn ? 'S' : 'م')}
            </div>
            <div>
              <div className="font-bold text-sm" style={{ color: textCol }}>
                {supervisor?.name || (isEn ? 'Unassigned' : 'غير محدد')}
              </div>
              <div className="text-xs" style={{ color: mutedCol }}>
                {supervisor?.title || (isEn ? 'Dept. Supervisor' : 'مشرف القسم')}
              </div>
            </div>
          </div>
        </div>

        <div
          className="border p-4 rounded-2xl md:col-span-2 transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="text-xs font-medium mb-2" style={{ color: mutedCol }}>
            {isEn ? 'Team Members (4)' : 'أعضاء الفريق (4 أعضاء)'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {members.map((member) => (
              <div
                key={member.id}
                className="p-2.5 rounded-xl border"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <div className="text-xs font-bold truncate" style={{ color: textCol }}>
                  {member.name}
                </div>
                <div className="text-[10px] truncate mt-0.5" style={{ color: mutedCol }}>
                  {member.title}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Readings Log */}
      <div
        className="border rounded-2xl overflow-hidden shadow-xl transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}38` }}
      >
        <div
          className="p-4 border-b flex flex-col gap-3"
          style={{ borderColor: borderCol }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: textCol }}>
              <Activity className="w-4 h-4" style={{ color: accentColor }} />
              <span>
                {isEn ? 'Daily Meter Readings Log' : 'سجل قراءات العدادات اليومية'}
                {activeTable ? ` — ${activeTable.title}` : ''}
              </span>
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {activeTable && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold border"
                  style={{
                    backgroundColor: cardAltBg,
                    borderColor: borderCol,
                    color: mutedCol,
                  }}
                >
                  <Lock className="w-3 h-3" style={{ color: accentColor }} />
                  <span>{isEn ? 'Read-only' : 'للقراءة فقط'}</span>
                </span>
              )}
              {activeTable && canExportReports && (
                <button
                  onClick={() => exportCustomTableToExcel(activeTable.title, activeCols, activeRows)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-emerald-700/50 bg-emerald-600/15 text-emerald-500 hover:bg-emerald-600/25 transition flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Excel' : 'إكسل'}</span>
                </button>
              )}
              {onAddTableForDepartment && canManageWarehouse && (
                <button
                  onClick={() => onAddTableForDepartment(department.id)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1"
                  style={{
                    backgroundColor: `${accentColor}1a`,
                    borderColor: `${accentColor}55`,
                    color: accentColor,
                  }}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Table Warehouse' : 'مخزن الجداول'}</span>
                </button>
              )}
            </div>
          </div>

          {deptCustomTables.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {deptCustomTables.map((tbl, idx) => {
                const isSelected = activeTable?.id === tbl.id;
                return (
                  <button
                    key={tbl.id}
                    onClick={() => {
                      setSelectedTableId(tbl.id);
                      setTableInputValues({});
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition max-w-[280px] truncate"
                    style={
                      isSelected
                        ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                        : { backgroundColor: cardAltBg, color: mutedCol, borderColor: borderCol }
                    }
                    title={tbl.title}
                  >
                    {isEn ? `Table ${idx + 1}: ${tbl.title}` : `جدول ${idx + 1}: ${tbl.title}`}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Table Body */}
        {!activeTable ? (
          <div className="p-10 text-center space-y-3">
            <Archive className="w-10 h-10 mx-auto opacity-40" style={{ color: accentColor }} />
            <div className="text-sm font-bold" style={{ color: textCol }}>
              {isEn ? 'No table deployed to this department yet' : 'لا يوجد جدول مُنزَّل لهذا القسم حالياً'}
            </div>
            <p className="text-xs max-w-md mx-auto" style={{ color: mutedCol }}>
              {isEn ? (
                <>
                  Tables are assigned to this department from the <strong>Design &amp; Engineering Table Warehouse</strong>, then appear here for direct reading entry.
                </>
              ) : (
                <>
                  يتم اختيار وإنزال الجداول لهذا القسم من <strong>مخزن الجداول في قسم التصميم والهندسة</strong>، وبعدها يظهر الجدول هنا وتتم جميع الإدخالات منه مباشرة.
                </>
              )}
            </p>
            {onAddTableForDepartment && (
              <button
                onClick={() => onAddTableForDepartment(department.id)}
                className="btn-accent inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl shadow hover:opacity-90 transition"
                style={{ backgroundColor: accentColor, color: accentText }}
                data-keep-white="true"
              >
                <Archive className="w-4 h-4" />
                <span>{isEn ? 'Open Table Warehouse' : 'الذهاب لمخزن الجداول (قسم التصميم والهندسة)'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: mutedCol }}>
              <span>
                {isEn
                  ? `${activeRows.length} rows • ${activeCols.length} cols • By: ${activeTable.createdBy}`
                  : `${activeRows.length} صف • ${activeCols.length} عمود • بواسطة: ${activeTable.createdBy}`}
              </span>
              <span className="font-medium">
                {isRowParamTable
                  ? isEn
                    ? 'Entry time & operator appear atop each reading column'
                    : 'يظهر وقت الإدخال واسم العضو أعلى كل عمود قراءة'
                  : isEn
                  ? 'Entry time & operator appear in the pinned margin column'
                  : 'يظهر وقت الإدخال واسم العضو في هامش الجدول بجانب كل قراءة'}
              </span>
            </div>

            <div className="overflow-x-auto max-h-[65vh] rounded-xl border" style={{ borderColor: borderCol }}>
              <table className={`w-full text-xs border-collapse ${isRtl ? 'text-right' : 'text-left'}`}>
                <thead className="sticky top-0 z-10" style={{ backgroundColor: cardAltBg, color: mutedCol }}>
                  <tr>
                    {!isRowParamTable && (
                      <th
                        className={`sticky z-20 p-2.5 font-bold whitespace-nowrap border-b min-w-[140px] ${
                          isRtl ? 'right-0 border-l' : 'left-0 border-r'
                        }`}
                        style={{
                          backgroundColor: cardAltBg,
                          borderColor: borderCol,
                          color: accentColor,
                        }}
                      >
                        <div className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{isEn ? 'Time / User' : 'الوقت / العضو'}</span>
                        </div>
                      </th>
                    )}
                    {displayCols.map((c) => {
                      const isReadingMetaCol = isRowParamTable && !baseColSet.has(c.id);
                      const isStickyBase = isRowParamTable && c.id === paramColId;
                      return (
                        <th
                          key={c.id}
                          className={`p-2.5 font-semibold whitespace-nowrap border-b align-top ${
                            isStickyBase ? `sticky z-20 ${isRtl ? 'right-0 border-l' : 'left-0 border-r'}` : ''
                          }`}
                          style={{
                            borderColor: borderCol,
                            backgroundColor: cardAltBg,
                            color: isReadingMetaCol ? textCol : mutedCol,
                          }}
                        >
                          <div>{c.name}</div>
                          {c.formula && (
                            <span className="block text-[9px] text-amber-500 mt-0.5">
                              {isEn ? 'Formula:' : 'معادلة:'} {c.formula}
                            </span>
                          )}
                          {isReadingMetaCol && (
                            <div
                              className="mt-1.5 pt-1 border-t flex flex-col gap-0.5 text-[9px] font-medium"
                              style={{ borderColor: borderCol, color: mutedCol }}
                            >
                              <span className="inline-flex items-center gap-1" style={{ color: accentColor }}>
                                <Clock className="w-2.5 h-2.5 shrink-0" />
                                <span>{c.recordedAt || c.name}</span>
                              </span>
                              <span
                                className="inline-flex items-center gap-1 truncate max-w-[130px]"
                                title={c.recordedBy || (isEn ? 'Unspecified' : 'غير محدد')}
                              >
                                <UserIcon className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{c.recordedBy || '—'}</span>
                              </span>
                            </div>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: borderCol }}>
                  {activeRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={displayCols.length + (isRowParamTable ? 0 : 1)}
                        className="text-center py-8"
                        style={{ color: mutedCol }}
                      >
                        {isEn
                          ? 'No readings logged in this table yet. Click "Add New Reading".'
                          : 'لا توجد قراءات مسجلة في هذا الجدول بعد. انقر على "إضافة قراءة جديدة".'}
                      </td>
                    </tr>
                  ) : (
                    activeRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {!isRowParamTable && (
                          <td
                            className={`sticky z-[5] px-2.5 py-2 whitespace-nowrap ${
                              isRtl ? 'right-0 border-l' : 'left-0 border-r'
                            }`}
                            style={{
                              backgroundColor: cardAltBg,
                              borderColor: borderCol,
                            }}
                          >
                            <div className="flex flex-col gap-0.5">
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums"
                                style={{ color: accentColor }}
                              >
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>{getRowTimeLabel(row)}</span>
                              </span>
                              <span
                                className="inline-flex items-center gap-1 text-[10px] truncate max-w-[140px]"
                                style={{ color: mutedCol }}
                                title={getRowMemberLabel(row)}
                              >
                                <UserIcon className="w-3 h-3 shrink-0" />
                                <span className="truncate">{getRowMemberLabel(row)}</span>
                              </span>
                            </div>
                          </td>
                        )}
                        {displayCols.map((c) => {
                          const rawVal = row[c.id];
                          const formatted =
                            rawVal === undefined || rawVal === null || rawVal === '' ? '—' : String(rawVal);
                          const isStickyBase = isRowParamTable && c.id === paramColId;
                          const isUnitCol = isRowParamTable && !!unitColId && c.id === unitColId;
                          return (
                            <td
                              key={c.id}
                              className={`px-3 py-2 whitespace-nowrap tabular-nums ${
                                isStickyBase ? `sticky z-[5] font-semibold ${isRtl ? 'right-0 border-l' : 'left-0 border-r'}` : ''
                              }`}
                              style={{
                                backgroundColor: isStickyBase ? cardAltBg : undefined,
                                borderColor: borderCol,
                                color: c.formula ? '#f59e0b' : isUnitCol ? mutedCol : textCol,
                                fontWeight: c.formula ? 700 : isStickyBase ? 600 : 400,
                              }}
                            >
                              {formatted}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add Reading Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="border rounded-2xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: borderCol }}>
              <div>
                <h3 className="text-lg font-bold" style={{ color: textCol }}>
                  {isEn ? 'Add New Reading to Table' : 'إضافة قراءة جديدة إلى الجدول'}
                </h3>
                <p className="text-xs" style={{ color: mutedCol }}>
                  {deptName}{' '}
                  {department.unitCount > 1
                    ? isEn
                      ? `- Unit #${selectedUnit}`
                      : `- وحدة رقم ${selectedUnit}`
                    : ''}
                </p>
              </div>
              <button onClick={() => setShowAddModal(false)} style={{ color: mutedCol }} className="p-1 hover:opacity-80">
                <X className="w-5 h-5" />
              </button>
            </div>

            {inlineError && (
              <div className="p-3 bg-rose-950/70 border border-rose-800 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{inlineError}</span>
              </div>
            )}

            {!activeTable ? (
              <div className="p-6 text-center space-y-3 rounded-xl border border-dashed" style={{ borderColor: borderCol, backgroundColor: cardAltBg }}>
                <Archive className="w-9 h-9 mx-auto opacity-50" style={{ color: accentColor }} />
                <div className="text-sm font-bold" style={{ color: textCol }}>
                  {isEn ? 'No table deployed to this department yet' : 'لا يوجد جدول مُنزَّل لهذا القسم حالياً'}
                </div>
                <p className="text-xs" style={{ color: mutedCol }}>
                  {isEn
                    ? 'Entries are submitted exclusively through tables deployed from the Design Table Warehouse.'
                    : 'يتم الإدخال حصراً عبر الجداول المُنزَّلة من مخزن الجداول في قسم التصميم والهندسة.'}
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 rounded-xl text-xs border"
                    style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
                  >
                    {isEn ? 'Close' : 'إغلاق'}
                  </button>
                  {onAddTableForDepartment && (
                    <button
                      onClick={() => {
                        setShowAddModal(false);
                        onAddTableForDepartment(department.id);
                      }}
                      className="btn-accent px-4 py-2 rounded-xl text-xs font-bold"
                      style={{ backgroundColor: accentColor, color: accentText }}
                      data-keep-white="true"
                    >
                      {isEn ? 'Deploy Table from Warehouse' : 'إنزال جدول من المخزن'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* AI Image Scanner */}
                <div
                  className="border p-3.5 rounded-xl"
                  style={{ backgroundColor: cardAltBg, borderColor: `${accentColor}55` }}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                      <span className="font-bold text-xs sm:text-sm" style={{ color: accentColor }}>
                        {isEn ? 'AI Gauge Photo Scanner' : 'استخراج القراءات بالصور (الذكاء الاصطناعي)'}
                      </span>
                    </div>
                    {analyzingImage && (
                      <div className="flex items-center gap-1.5 text-xs" style={{ color: accentColor }}>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isEn ? 'Analyzing...' : 'جاري التحليل...'}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] mb-2.5" style={{ color: mutedCol }}>
                    {isEn
                      ? 'Upload a gauge photo to auto-fill matching fields in the selected table.'
                      : 'ارفع صورة العداد وسيتم ملء الحقول المطابقة تلقائياً داخل الجدول المختار.'}
                  </p>
                  <label
                    className="btn-accent inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shadow transition hover:opacity-90"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{isEn ? 'Capture / Upload Gauge Photo' : 'التقاط أو رفع صورة العداد'}</span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>

                  {aiAnalysisResult && (
                    <div
                      className="mt-3 p-3 rounded-lg border text-xs space-y-1"
                      style={{ backgroundColor: cardBg, borderColor: `${accentColor}55`, color: textCol }}
                    >
                      <div className="font-bold flex items-center gap-1" style={{ color: accentColor }}>
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{isEn ? 'Image analyzed and matching fields filled' : 'تم تحليل الصورة وتعبئة الحقول المطابقة'}</span>
                      </div>
                      <div>
                        <strong style={{ color: mutedCol }}>{isEn ? 'Notes:' : 'ملاحظات:'}</strong> {aiAnalysisResult.notes}
                      </div>
                    </div>
                  )}
                </div>

                {/* Choose among deployed tables */}
                {deptCustomTables.length > 1 && (
                  <div
                    className="space-y-1.5 p-3 rounded-xl border"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                  >
                    <label className="block text-xs font-bold" style={{ color: textCol }}>
                      {isEn
                        ? `Select table (${deptCustomTables.length} deployed):`
                        : `اختر الجدول (${deptCustomTables.length} جداول مُنزَّلة لهذا القسم):`}
                    </label>
                    <select
                      value={activeTable.id}
                      onChange={(e) => {
                        setSelectedTableId(e.target.value);
                        setTableInputValues({});
                      }}
                      className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                      style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                    >
                      {deptCustomTables.map((t, idx) => (
                        <option key={t.id} value={t.id}>
                          {isEn ? `Table ${idx + 1}: ${t.title}` : `جدول ${idx + 1}: ${t.title}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {department.unitCount > 1 && (
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                          {isEn ? 'Unit / Train Number' : 'رقم الوحدة / المحطة'}
                        </label>
                        <select
                          value={selectedUnit}
                          onChange={(e) => setSelectedUnit(parseInt(e.target.value, 10))}
                          className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                        >
                          {Array.from({ length: department.unitCount }, (_, i) => i + 1).map((num) => (
                            <option key={num} value={num}>
                              {isEn ? `Unit #${num}` : `وحدة رقم #${num}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {(isRowParamTable || activeCols.some(isTimeColumn)) && (
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                          {isEn ? 'Table Timestamp Column' : 'عمود التوقيت داخل الجدول'}
                        </label>
                        <div
                          className="w-full rounded-xl px-3 py-2 text-xs border flex items-center gap-2"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                          <span>
                            {isEn
                              ? `Auto-stamped at (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                              : `تلقائي بوقت الإدخال (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Dynamic Table Fields */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-xs" style={{ color: accentColor }}>
                          {isEn ? `Table Fields: ${activeTable.title}` : `حقول الجدول: ${activeTable.title}`}
                        </span>
                        <span className="block text-[10px]" style={{ color: mutedCol }}>
                          {isRowParamTable
                            ? isEn
                              ? `Showing row parameters (${tableParameters.length}) — a new time column is added automatically`
                              : `تعرض عناصر صفوف الجدول (${tableParameters.length} عنصر) — يُضاف عمود وقت جديد تلقائياً`
                            : isEn
                            ? `Showing table columns (${tableParameters.length}) — a new row is appended automatically`
                            : `تعرض أعمدة الجدول (${tableParameters.length} عمود) — يُضاف صف جديد تلقائياً`}
                        </span>
                      </div>
                      {onUpdateCustomTable && activeCols.length > 0 && activeRows.length > 0 && (
                        <div className="flex items-center gap-1 p-0.5 rounded-lg border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                          <button
                            type="button"
                            onClick={() => handleToggleEntryMode('columns')}
                            className="px-2 py-1 rounded-md text-[10px] font-bold transition"
                            style={
                              !isRowParamTable
                                ? { backgroundColor: accentColor, color: accentText }
                                : { color: mutedCol }
                            }
                          >
                            {isEn ? 'Columns' : 'الأعمدة'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleEntryMode('rows')}
                            className="px-2 py-1 rounded-md text-[10px] font-bold transition"
                            style={
                              isRowParamTable
                                ? { backgroundColor: accentColor, color: accentText }
                                : { color: mutedCol }
                            }
                          >
                            {isEn ? 'Row Items' : 'صفوف العناصر'}
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto p-2.5 rounded-xl border"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                    >
                      {tableParameters.map((param) => (
                        <div key={param.key}>
                          <label
                            className="block text-[11px] font-medium mb-1 truncate"
                            style={{ color: textCol }}
                            title={param.label}
                          >
                            {param.label}
                          </label>
                          <input
                            type={param.type === 'number' ? 'number' : 'text'}
                            step={param.type === 'number' ? 'any' : undefined}
                            value={tableInputValues[param.key] || ''}
                            onChange={(e) =>
                              setTableInputValues({ ...tableInputValues, [param.key]: e.target.value })
                            }
                            placeholder={isEn ? 'Enter value...' : 'أدخل القيمة...'}
                            className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                        {isEn ? 'Operational Status' : 'الحالة التشغيلية'}
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as 'normal' | 'warning' | 'critical')}
                        className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                      >
                        <option value="normal">{isEn ? 'Normal' : 'طبيعي (Normal)'}</option>
                        <option value="warning">{isEn ? 'Warning' : 'تحذير (Warning)'}</option>
                        <option value="critical">{isEn ? 'Critical' : 'حرج (Critical)'}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                        {isEn ? 'Recorded By' : 'اسم المسؤول المسجل'}
                      </label>
                      <input
                        type="text"
                        value={recordedBy}
                        onChange={(e) => setRecordedBy(e.target.value)}
                        className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                      {isEn ? 'Operational Notes' : 'ملاحظات تشغيلية'}
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={2}
                      placeholder={isEn ? 'Enter technical notes for the next shift...' : 'أدخل أي ملاحظات فنية للمناوبة التالية...'}
                      className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                    ></textarea>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: borderCol }}>
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="px-4 py-2 text-xs font-medium rounded-xl border transition"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                    >
                      {isEn ? 'Cancel' : 'إلغاء'}
                    </button>
                    <button
                      type="submit"
                      className="btn-accent px-5 py-2 text-xs font-bold rounded-xl shadow transition hover:opacity-90"
                      style={{ backgroundColor: accentColor, color: accentText }}
                      data-keep-white="true"
                    >
                      {isEn ? 'Save Reading to Table' : 'حفظ وإضافة القراءة للجدول'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
