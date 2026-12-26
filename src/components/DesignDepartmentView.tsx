import React, { useEffect, useMemo, useState } from 'react';
import { Department, CustomTable, TableColumn, User } from '../types';
import {
  Plus,
  Trash2,
  FileSpreadsheet,
  Edit3,
  Upload,
  Copy,
  CheckCircle2,
  AlertCircle,
  Download,
  Archive,
  Send,
  RotateCcw,
  X,
  Search,
  BookTemplate,
  Eye,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  applyFormulasToRow,
  exportCustomTableToExcel,
  getOperationalDayKey,
  resolveTableEntryConfig,
} from '../utils/plantUtils';
import {
  PLANT_TABLE_TEMPLATES,
  PlantTableTemplate,
  downloadSampleExcelTemplate,
} from '../utils/tableTemplates';
import { ThemeOption } from './SettingsView';
import { Lang, getDeptDisplayName } from '../utils/i18n';
import { ExcelTableDesignerModal } from './ExcelTableDesignerModal';

interface DesignDepartmentViewProps {
  department: Department;
  departments: Department[];
  customTables: CustomTable[];
  onSaveCustomTable: (table: CustomTable) => void;
  onDeleteCustomTable: (tableId: string) => void;
  currentUser: User;
  activeTheme?: ThemeOption;
  initialTargetDeptId?: string | null;
  onConsumeInitialTarget?: () => void;
  aiEnabled?: boolean;
  lang?: Lang;
  embedded?: boolean;
}

interface Notice {
  type: 'success' | 'error';
  message: string;
}

interface ImportSheetPreview {
  sheetName: string;
  fullMatrix: any[][];
  headerIdx: number;
  title: string;
  colTypes: ('number' | 'text')[];
}

export const DesignDepartmentView: React.FC<DesignDepartmentViewProps> = ({
  departments,
  customTables,
  onSaveCustomTable,
  onDeleteCustomTable,
  currentUser,
  activeTheme,
  initialTargetDeptId,
  onConsumeInitialTarget,
  aiEnabled = true,
  lang = 'ar',
  embedded = false,
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';

  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const cardAltBg = activeTheme ? activeTheme.cardAlt : '#0e1724';
  const borderCol = activeTheme ? activeTheme.border : '#1f3347';
  const textCol = activeTheme ? activeTheme.text : '#f1f5f9';
  const mutedCol = activeTheme ? activeTheme.muted : '#94a3b8';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme ? activeTheme.accentText : '#ffffff';

  const [editingTable, setEditingTable] = useState<CustomTable | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);

  const [filterDeptId, setFilterDeptId] = useState<string>('all_view');
  const [warehouseSearch, setWarehouseSearch] = useState<string>('');
  const [importTargetDeptId, setImportTargetDeptId] = useState<string>('warehouse');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState<boolean>(false);
  const [importSheets, setImportSheets] = useState<ImportSheetPreview[] | null>(null);
  const [activeImportSheetIdx, setActiveImportSheetIdx] = useState<number>(0);

  const [deployTargets, setDeployTargets] = useState<Record<string, string>>({});
  const [expandedPreviews, setExpandedPreviews] = useState<Record<string, boolean>>({});

  const [title, setTitle] = useState('');
  const [targetDeptId, setTargetDeptId] = useState<string>('warehouse');
  const [entryMode, setEntryMode] = useState<'columns' | 'rows'>('columns');
  const [paramColId, setParamColId] = useState<string>('');
  const [unitColId, setUnitColId] = useState<string>('');
  const [lockStructure, setLockStructure] = useState<boolean>(false);
  const [columns, setColumns] = useState<TableColumn[]>([
    { id: 'col_1', name: isEn ? 'Item / Unit Name' : 'اسم البند / الوحدة', type: 'text' },
    { id: 'col_2', name: isEn ? 'First Reading' : 'القراءة الأولى', type: 'number' },
    { id: 'col_3', name: isEn ? 'Second Reading' : 'القراءة الثانية', type: 'number' },
  ]);
  const [rows, setRows] = useState<Record<string, any>[]>([
    { col_1: '', col_2: '', col_3: '' },
  ]);

  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  const deptMap = useMemo(
    () => new Map(departments.map((d) => [d.id, getDeptDisplayName(d, lang)])),
    [departments, lang]
  );

  const showNotice = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => {
      setNotice((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  const getTargetLabel = (id: string) => {
    if (id === 'warehouse') return isEn ? 'Warehouse (Undeployed)' : 'مخزن الجداول (غير مُنزَّل)';
    if (id === 'all') return isEn ? 'All Departments' : 'جميع الأقسام';
    return deptMap.get(id) || id;
  };

  const sanitizeTable = (tbl: CustomTable) => {
    const safeCols: TableColumn[] = (Array.isArray(tbl.columns) ? tbl.columns : [])
      .filter((c): c is TableColumn => !!c && typeof c === 'object')
      .map((c, idx) => ({
        id: c.id || `col_${idx + 1}`,
        name: c.name || (isEn ? `Column ${idx + 1}` : `عمود ${idx + 1}`),
        type: (c.type === 'number' ? 'number' : 'text') as 'number' | 'text',
        ...(c.formula ? { formula: c.formula } : {}),
        ...(typeof c.min === 'number' && Number.isFinite(c.min) ? { min: c.min } : {}),
        ...(typeof c.max === 'number' && Number.isFinite(c.max) ? { max: c.max } : {}),
        ...(c.recordedBy ? { recordedBy: c.recordedBy } : {}),
        ...(c.recordedAt ? { recordedAt: c.recordedAt } : {}),
      }));
    const safeRows: Record<string, any>[] = (Array.isArray(tbl.rows) ? tbl.rows : [])
      .filter((r): r is Record<string, any> => !!r && typeof r === 'object')
      .map((r) => ({ ...r }));
    return { safeCols, safeRows };
  };

  const handleOpenBuilder = (tbl?: CustomTable, presetDeptId?: string, cloneMode = false) => {
    if (tbl) {
      const { safeCols, safeRows } = sanitizeTable(tbl);
      const cfg = resolveTableEntryConfig({
        columns: safeCols,
        rows: safeRows,
        entryMode: tbl.entryMode,
        paramColId: tbl.paramColId,
        unitColId: tbl.unitColId,
      });
      if (cloneMode) {
        setEditingTable(null);
        setTitle(`${tbl.title} ${isEn ? '(Copy)' : '(نسخة إضافية)'}`);
        setTargetDeptId(presetDeptId || 'warehouse');
      } else {
        setEditingTable(tbl);
        setTitle(tbl.title);
        setTargetDeptId(tbl.targetDepartmentId);
      }
      setEntryMode(cfg.mode);
      setParamColId(cfg.paramColId || safeCols[0]?.id || '');
      setUnitColId(cfg.unitColId || '');
      setLockStructure(Boolean(tbl.lockStructure));
      setColumns(safeCols);
      setRows(safeRows);
    } else {
      setEditingTable(null);
      setTitle('');
      setTargetDeptId(
        presetDeptId ||
          (filterDeptId !== 'all_view' && filterDeptId !== 'deployed' && filterDeptId !== 'all'
            ? filterDeptId
            : 'warehouse')
      );
      setEntryMode('columns');
      setParamColId('col_1');
      setUnitColId('');
      setLockStructure(false);
      setColumns([
        { id: 'col_1', name: isEn ? 'Item / Unit Name' : 'اسم البند / الوحدة', type: 'text' },
        { id: 'col_2', name: isEn ? 'First Reading' : 'القراءة الأولى', type: 'number' },
        { id: 'col_3', name: isEn ? 'Second Reading' : 'القراءة الثانية', type: 'number' },
      ]);
      setRows([{ col_1: '', col_2: '', col_3: '' }]);
    }
    setShowBuilder(true);
  };

  const handleLoadPlantTemplate = (tpl: PlantTableTemplate, deployDirectly = false) => {
    const newTbl: CustomTable = {
      id: `tbl-${Date.now()}`,
      title: isEn ? tpl.nameEn : tpl.nameAr,
      targetDepartmentId: deployDirectly ? tpl.suggestedDeptId : 'warehouse',
      columns: tpl.columns.map((c) => ({ ...c })),
      rows: tpl.rows.map((r) => applyFormulasToRow({ ...r }, tpl.columns)),
      createdBy: `${currentUser.name} (${isEn ? 'Plant Template' : 'قالب محطة جاهز'})`,
      createdAt: new Date().toISOString(),
      operationalDay: deployDirectly ? getOperationalDayKey() : undefined,
      entryMode: tpl.entryMode,
      paramColId: tpl.paramColId,
      unitColId: tpl.unitColId,
      lockStructure: tpl.lockStructure,
    };
    if (deployDirectly) {
      onSaveCustomTable(newTbl);
      setShowTemplates(false);
      showNotice(
        'success',
        isEn
          ? `Deployed template "${newTbl.title}" to: ${getTargetLabel(tpl.suggestedDeptId)}`
          : `تم إنشاء وإنزال القالب "${newTbl.title}" إلى: ${getTargetLabel(tpl.suggestedDeptId)}`
      );
    } else {
      setShowTemplates(false);
      handleOpenBuilder(newTbl);
    }
  };

  useEffect(() => {
    if (initialTargetDeptId) {
      setFilterDeptId('all_view');
      setImportTargetDeptId(initialTargetDeptId);
      handleOpenBuilder(undefined, initialTargetDeptId);
      if (onConsumeInitialTarget) {
        onConsumeInitialTarget();
      }
    }
  }, [initialTargetDeptId]);

  const handleDeployToDepartment = (tbl: CustomTable, deptId: string) => {
    const updated: CustomTable = {
      ...tbl,
      targetDepartmentId: deptId,
      operationalDay: deptId === 'warehouse' ? tbl.operationalDay : tbl.operationalDay || getOperationalDayKey(),
    };
    onSaveCustomTable(updated);
    showNotice(
      'success',
      isEn
        ? `Deployed "${tbl.title}" to: ${getTargetLabel(deptId)}`
        : `تم إنزال الجدول "${tbl.title}" كاملاً إلى: ${getTargetLabel(deptId)}`
    );
  };

  const handleDeployCopyToDepartment = (tbl: CustomTable, deptId: string) => {
    const { safeCols, safeRows } = sanitizeTable(tbl);
    const copy: CustomTable = {
      id: `tbl-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      title: tbl.title,
      targetDepartmentId: deptId,
      columns: safeCols,
      rows: safeRows,
      createdBy: `${currentUser.name} (${isEn ? 'Deployed from warehouse' : 'إنزال من مخزن الجداول'})`,
      createdAt: new Date().toISOString(),
      operationalDay: deptId === 'warehouse' ? undefined : getOperationalDayKey(),
      entryMode: tbl.entryMode,
      paramColId: tbl.paramColId,
      unitColId: tbl.unitColId,
    };
    onSaveCustomTable(copy);
    showNotice(
      'success',
      isEn
        ? `Deployed a copy of "${tbl.title}" to: ${getTargetLabel(deptId)}`
        : `تم إنزال نسخة كاملة من "${tbl.title}" إلى: ${getTargetLabel(deptId)}`
    );
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const baseTitle = file.name.replace(/\.[^/.]+$/, '');
    const isJson = file.name.toLowerCase().endsWith('.json');

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        if (isJson) {
          const text = new TextDecoder('utf-8').decode(new Uint8Array(evt.target?.result as ArrayBuffer));
          const parsed = JSON.parse(text);
          let cols: TableColumn[] = [];
          let rws: Record<string, any>[] = [];
          let tblTitle = baseTitle;

          if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.columns)) {
            tblTitle = parsed.title || baseTitle;
            cols = parsed.columns.map((c: any, idx: number) => ({
              id: c?.id || `col_${idx + 1}`,
              name: c?.name || `Column ${idx + 1}`,
              type: (c?.type === 'number' ? 'number' : 'text') as 'number' | 'text',
              ...(c?.formula ? { formula: String(c.formula) } : {}),
            }));
            rws = Array.isArray(parsed.rows) ? parsed.rows : [];
          } else if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object') {
            const keys = Array.from(new Set(parsed.flatMap((o: any) => (o && typeof o === 'object' ? Object.keys(o) : []))));
            cols = keys.map((k, idx) => ({ id: k || `col_${idx + 1}`, name: k || `Column ${idx + 1}`, type: 'text' as const }));
            rws = parsed.filter((o: any) => o && typeof o === 'object');
          } else {
            showNotice('error', isEn ? 'Unsupported JSON format.' : 'صيغة ملف JSON غير مدعومة.');
            return;
          }

          const cfg = resolveTableEntryConfig({ columns: cols, rows: rws });
          onSaveCustomTable({
            id: `tbl-imported-${Date.now()}`,
            title: tblTitle,
            targetDepartmentId: importTargetDeptId,
            columns: cols,
            rows: rws,
            createdBy: `${currentUser.name} (${isEn ? 'JSON Import' : 'استيراد JSON'})`,
            createdAt: new Date().toISOString(),
            operationalDay: importTargetDeptId === 'warehouse' ? undefined : getOperationalDayKey(),
            entryMode: cfg.mode,
            paramColId: cfg.paramColId || undefined,
            unitColId: cfg.unitColId || undefined,
          });
          showNotice(
            'success',
            isEn
              ? `Imported "${tblTitle}" (${cols.length} cols, ${rws.length} rows) to: ${getTargetLabel(importTargetDeptId)}`
              : `تم استيراد "${tblTitle}" (${cols.length} عمود، ${rws.length} صف) إلى: ${getTargetLabel(importTargetDeptId)}`
          );
          return;
        }

        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array', cellDates: false });
        let importedCount = 0;
        let totalCols = 0;
        let totalRows = 0;

        const parsedPreviews: ImportSheetPreview[] = [];

        workbook.SheetNames.forEach((sheetName) => {
          const worksheet = workbook.Sheets[sheetName];
          if (!worksheet) return;

          const rawGrid = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: '',
            raw: false,
            blankrows: true,
          }) as any[][];

          let maxCols = 0;
          rawGrid.forEach((r) => {
            if (Array.isArray(r) && r.length > maxCols) maxCols = r.length;
          });
          const refRange = worksheet['!ref'] ? XLSX.utils.decode_range(worksheet['!ref']) : null;
          if (refRange) {
            const refCols = refRange.e.c - refRange.s.c + 1;
            if (refCols > maxCols) maxCols = refCols;
          }

          if (rawGrid.length === 0 || maxCols === 0) return;

          const merges = worksheet['!merges'] || [];
          const paddedMatrix: any[][] = rawGrid.map((r) => {
            const row = new Array(maxCols).fill('');
            if (Array.isArray(r)) {
              for (let c = 0; c < r.length; c++) {
                row[c] = r[c] !== null && r[c] !== undefined ? String(r[c]).trim() : '';
              }
            }
            return row;
          });

          if (merges.length > 0 && refRange) {
            merges.forEach((m) => {
              const startR = m.s.r - refRange.s.r;
              const endR = m.e.r - refRange.s.r;
              const startC = m.s.c - refRange.s.c;
              const endC = m.e.c - refRange.s.c;
              if (startR >= 0 && startR < paddedMatrix.length && startC >= 0 && startC < maxCols) {
                const val = paddedMatrix[startR][startC];
                if (val !== '') {
                  for (let rr = startR; rr <= Math.min(endR, paddedMatrix.length - 1); rr++) {
                    for (let cc = startC; cc <= Math.min(endC, maxCols - 1); cc++) {
                      if (!paddedMatrix[rr][cc]) paddedMatrix[rr][cc] = val;
                    }
                  }
                }
              }
            });
          }

          const nonEmptyCount = (r: any[]) =>
            r.filter((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '').length;

          const fullMatrix = paddedMatrix.filter((r) => nonEmptyCount(r) > 0);
          if (fullMatrix.length === 0) return;

          let headerIdx = 0;
          let bannerTitle = '';
          const scanLimit = Math.min(5, fullMatrix.length);
          let bestCount = nonEmptyCount(fullMatrix[0]);
          for (let i = 1; i < scanLimit; i++) {
            const cnt = nonEmptyCount(fullMatrix[i]);
            if (bestCount <= 2 && cnt >= Math.max(3, bestCount + 2)) {
              bannerTitle = fullMatrix[0].find((v) => String(v).trim() !== '') || '';
              headerIdx = i;
              bestCount = cnt;
              break;
            }
          }

          const headerRow = fullMatrix[headerIdx] || [];
          const dataRows = fullMatrix.slice(headerIdx + 1);
          const colTypes: ('number' | 'text')[] = new Array(maxCols).fill('text').map((_, cIdx) => {
            const samples = dataRows
              .map((r) => String(r[cIdx] ?? '').trim())
              .filter((v) => v !== '' && v !== '-' && v !== '—');
            const numericSamples = samples.filter((v) => {
              const cleaned = v.replace(/,/g, '');
              return cleaned !== '' && !Number.isNaN(Number(cleaned)) && Number.isFinite(Number(cleaned));
            });
            return samples.length > 0 && numericSamples.length / samples.length >= 0.7 ? 'number' : 'text';
          });

          const sheetTitle =
            workbook.SheetNames.length > 1
              ? `${baseTitle} - ${sheetName}`
              : bannerTitle && bannerTitle.length <= 60
              ? `${baseTitle} (${bannerTitle})`
              : baseTitle;

          parsedPreviews.push({
            sheetName,
            fullMatrix,
            headerIdx,
            title: sheetTitle,
            colTypes,
          });
        });

        if (parsedPreviews.length === 0) {
          showNotice('error', isEn ? 'The selected file is empty or contains no data.' : 'الملف المختار فارغ أو لا يحتوي على بيانات.');
          return;
        }

        setImportSheets(parsedPreviews);
        setActiveImportSheetIdx(0);
      } catch (err) {
        console.error('Import error:', err);
        showNotice('error', isEn ? 'Failed to parse file. Please check its format.' : 'فشل قراءة الملف واستيراد الجدول. تأكد من صحة التنسيق.');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!importSheets || importSheets.length === 0) return;
    let importedCount = 0;
    let totalCols = 0;
    let totalRows = 0;

    importSheets.forEach((sheet, sheetIdx) => {
      const headerRow = sheet.fullMatrix[sheet.headerIdx] || [];
      const dataRows = sheet.fullMatrix
        .slice(sheet.headerIdx + 1)
        .filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));

      let effectiveCols = headerRow.length;
      while (effectiveCols > 1) {
        const cIdx = effectiveCols - 1;
        const hasHeader = String(headerRow[cIdx] ?? '').trim() !== '';
        const hasData = dataRows.some((r) => String(r[cIdx] ?? '').trim() !== '');
        if (!hasHeader && !hasData) {
          effectiveCols--;
        } else {
          break;
        }
      }

      const newCols: TableColumn[] = [];
      const usedNames = new Map<string, number>();
      for (let cIdx = 0; cIdx < effectiveCols; cIdx++) {
        const rawHeader = String(headerRow[cIdx] ?? '').trim();
        let colName = rawHeader !== '' ? rawHeader : isEn ? `Column ${cIdx + 1}` : `عمود ${cIdx + 1}`;
        const count = usedNames.get(colName) || 0;
        usedNames.set(colName, count + 1);
        if (count > 0) colName = `${colName} (${count + 1})`;
        newCols.push({ id: `col_${cIdx + 1}`, name: colName, type: sheet.colTypes[cIdx] || 'text' });
      }

      const newRows: Record<string, any>[] = dataRows.map((rowArr) => {
        const rObj: Record<string, any> = {};
        newCols.forEach((col, cIdx) => {
          const rawVal = rowArr[cIdx] ?? '';
          if (col.type === 'number' && String(rawVal).trim() !== '') {
            const cleaned = String(rawVal).replace(/,/g, '').trim();
            const parsedNum = Number(cleaned);
            rObj[col.id] = Number.isFinite(parsedNum) ? parsedNum : rawVal;
          } else {
            rObj[col.id] = rawVal;
          }
        });
        return rObj;
      });

      const cfg = resolveTableEntryConfig({ columns: newCols, rows: newRows });
      const importedTable: CustomTable = {
        id: `tbl-imported-${Date.now()}-${sheetIdx}`,
        title: sheet.title.trim() || sheet.sheetName,
        targetDepartmentId: importTargetDeptId,
        columns: newCols,
        rows: newRows,
        createdBy: `${currentUser.name} (${isEn ? 'Excel Import' : 'استيراد ملف Excel'})`,
        createdAt: new Date().toISOString(),
        operationalDay: importTargetDeptId === 'warehouse' ? undefined : getOperationalDayKey(),
        entryMode: cfg.mode,
        paramColId: cfg.paramColId || undefined,
        unitColId: cfg.unitColId || undefined,
      };
      onSaveCustomTable(importedTable);
      importedCount++;
      totalCols += newCols.length;
      totalRows += newRows.length;
    });

    setImportSheets(null);
    showNotice(
      'success',
      isEn
        ? `Imported ${importedCount} table(s) (${totalCols} cols, ${totalRows} rows) to: ${getTargetLabel(importTargetDeptId)}`
        : `تمت معاينة واستيراد ${importedCount} جدول كامل (${totalCols} عمود، ${totalRows} صف) إلى: ${getTargetLabel(importTargetDeptId)}`
    );
  };

  const handleGenerateWithAi = async () => {
    if (!aiPrompt.trim()) {
      showNotice('error', isEn ? 'Please describe the table you want to generate.' : 'الرجاء إدخال وصف الجدول المطلوب للذكاء الاصطناعي.');
      return;
    }

    setGeneratingAi(true);
    try {
      const res = await fetch('/api/gemini/generate-table', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      if (data.title && Array.isArray(data.columns)) {
        setTitle(String(data.title));
        const genCols: TableColumn[] = data.columns
          .filter((c: any) => !!c && typeof c === 'object')
          .map((c: any, idx: number) => ({
            id: c.id || `col_${idx + 1}`,
            name: c.name || (isEn ? `Column ${idx + 1}` : `عمود ${idx + 1}`),
            type: (c.type === 'number' ? 'number' : 'text') as 'number' | 'text',
            ...(c.formula ? { formula: String(c.formula) } : {}),
          }));
        if (genCols.length === 0) {
          showNotice('error', isEn ? 'Could not generate columns. Try again.' : 'تعذر توليد أعمدة الجدول. حاول مرة أخرى.');
          return;
        }
        setColumns(genCols);
        const generatedRows: Record<string, any>[] =
          Array.isArray(data.rows) && data.rows.length > 0
            ? data.rows
                .filter((r: any) => !!r && typeof r === 'object')
                .map((r: Record<string, any>) => {
                  const fullRow: Record<string, any> = {};
                  genCols.forEach((col) => {
                    fullRow[col.id] = r[col.id] ?? (col.type === 'number' ? 0 : '');
                  });
                  return applyFormulasToRow(fullRow, genCols);
                })
            : [
                Object.fromEntries(
                  genCols.map((col) => [col.id, col.type === 'number' ? 0 : ''])
                ),
              ];
        setRows(generatedRows);

        const cfg = resolveTableEntryConfig({
          columns: genCols,
          rows: generatedRows,
          entryMode: data.entryMode === 'rows' || data.entryMode === 'columns' ? data.entryMode : undefined,
          paramColId: typeof data.paramColId === 'string' ? data.paramColId : undefined,
          unitColId: typeof data.unitColId === 'string' ? data.unitColId : undefined,
        });
        setEntryMode(cfg.mode);
        setParamColId(cfg.paramColId || genCols[0]?.id || '');
        setUnitColId(cfg.unitColId || '');

        setAiPrompt('');
        showNotice(
          'success',
          isEn
            ? `AI generated table (${genCols.length} cols, ${generatedRows.length} rows)!`
            : `تم تصميم الجدول كاملاً (${genCols.length} عمود، ${generatedRows.length} صف) بالذكاء الاصطناعي!`
        );
      } else {
        showNotice('error', isEn ? 'Could not generate table. Try a clearer prompt.' : 'تعذر توليد الجدول. حاول مرة أخرى بوصف أوضح.');
      }
    } catch (err) {
      console.error('AI generation error:', err);
      showNotice('error', isEn ? 'Failed to connect to the AI service.' : 'حدث خطأ أثناء الاتصال بالذكاء الاصطناعي.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleAddColumn = () => {
    const nextNum = columns.length + 1;
    let newColId = `col_${nextNum}`;
    const existingIds = new Set(columns.map((c) => c.id));
    while (existingIds.has(newColId)) {
      newColId = `col_${Date.now().toString().slice(-5)}_${Math.floor(Math.random() * 90 + 10)}`;
    }
    setColumns([...columns, { id: newColId, name: isEn ? `Column ${nextNum}` : `عمود ${nextNum}`, type: 'number' }]);
  };

  const handleRemoveColumn = (colId: string) => {
    if (columns.length <= 1) {
      showNotice('error', isEn ? 'Table must have at least one column.' : 'يجب أن يحتوي الجدول على عمود واحد على الأقل.');
      return;
    }
    setColumns(columns.filter((c) => c.id !== colId));
  };

  const handleAddRow = () => {
    const newRow: Record<string, any> = {};
    columns.forEach((c) => {
      newRow[c.id] = c.type === 'number' ? 0 : '';
    });
    setRows([...rows, applyFormulasToRow(newRow, columns)]);
  };

  const handleSaveTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const computedRows = rows.map((r) => applyFormulasToRow(r, columns));

    const resolvedParamCol = entryMode === 'rows' ? paramColId || columns[0]?.id : undefined;
    const resolvedUnitCol =
      entryMode === 'rows' && unitColId && unitColId !== resolvedParamCol ? unitColId : undefined;

    const newTbl: CustomTable = {
      id: editingTable?.id || `tbl-${Date.now()}`,
      title: title.trim(),
      ...(editingTable?.description ? { description: editingTable.description } : {}),
      targetDepartmentId: targetDeptId,
      columns: columns.map((c) => ({ ...c })),
      rows: computedRows,
      createdBy: editingTable ? editingTable.createdBy : `${currentUser.name} (${isEn ? 'Design Dept.' : 'إدارة البيانات'})`,
      createdAt: editingTable ? editingTable.createdAt : new Date().toISOString(),
      operationalDay:
        targetDeptId === 'warehouse'
          ? editingTable?.operationalDay
          : editingTable?.operationalDay || getOperationalDayKey(),
      entryMode,
      paramColId: resolvedParamCol,
      unitColId: resolvedUnitCol,
      lockStructure,
    };

    onSaveCustomTable(newTbl);
    setShowBuilder(false);
    showNotice(
      'success',
      editingTable
        ? isEn
          ? `Updated "${newTbl.title}" (${newTbl.columns.length} cols, ${newTbl.rows.length} rows)`
          : `تم تحديث الجدول "${newTbl.title}" كاملاً (${newTbl.columns.length} عمود، ${newTbl.rows.length} صف)`
        : isEn
        ? `Saved "${newTbl.title}" to: ${getTargetLabel(targetDeptId)}`
        : `تم حفظ الجدول "${newTbl.title}" في: ${getTargetLabel(targetDeptId)}`
    );
  };

  const warehouseOnlyCount = customTables.filter((t) => t.targetDepartmentId === 'warehouse').length;
  const deployedCount = customTables.filter((t) => t.targetDepartmentId !== 'warehouse').length;
  const getDeptTableCount = (deptId: string) =>
    customTables.filter((t) => t.targetDepartmentId === deptId).length;

  const filteredTables = customTables.filter((tbl) => {
    if (!tbl || typeof tbl !== 'object') return false;
    const q = warehouseSearch.trim().toLowerCase();
    if (q) {
      const hay = `${tbl.title} ${tbl.createdBy} ${(tbl.columns || []).map((c) => c.name).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterDeptId === 'all_view') return true;
    if (filterDeptId === 'warehouse') return tbl.targetDepartmentId === 'warehouse';
    if (filterDeptId === 'deployed') return tbl.targetDepartmentId !== 'warehouse';
    if (filterDeptId === 'all') return tbl.targetDepartmentId === 'all';
    return tbl.targetDepartmentId === filterDeptId || tbl.targetDepartmentId === 'all';
  });

  return (
    <div className={embedded ? 'space-y-3.5 text-xs' : 'w-full p-3 space-y-3.5 text-xs'}>
      {/* Inline Notification Banner */}
      {notice && (
        <div
          className={`fixed bottom-16 ${isRtl ? 'left-3 right-3' : 'left-3 right-3'} max-w-[400px] mx-auto z-[60] flex items-center gap-2 px-3 py-2.5 rounded-xl border shadow-2xl text-[11px] font-bold ${
            notice.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-700 text-emerald-200'
              : 'bg-rose-950/95 border-rose-700 text-rose-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span className="flex-1">{notice.message}</span>
          <button onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100 mx-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header */}
      <div
        className="p-3.5 rounded-2xl border shadow-sm flex flex-col gap-3 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: borderCol }}
      >
        <div className="space-y-1">
          <div className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: accentColor }}>
            <Archive className="w-3.5 h-3.5" />
            <span>{isEn ? 'Archive · Data Management' : 'الأرشيف · إدارة البيانات'}</span>
          </div>
          <h2 className="text-base font-bold" style={{ color: textCol }}>
            {isEn ? 'Data Management & Tables' : 'إدارة البيانات ومخزن الجداول'}
          </h2>
          <p className="text-[11px] leading-relaxed" style={{ color: mutedCol }}>
            {isEn
              ? 'Build your table step by step (columns, rows, Excel preview), or start from a ready template.'
              : 'صمّم جدولك خطوة بخطوة بسهولة، أو اختر قالباً جاهزاً، ثم حدد القسم الذي سيظهر فيه للمشغلين.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 w-full">
          <button
            onClick={() => handleOpenBuilder(undefined, 'warehouse')}
            className="col-span-2 btn-accent px-3.5 py-2.5 text-xs font-bold rounded-xl shadow-md transition flex items-center justify-center gap-2 hover:opacity-90"
            style={{ backgroundColor: accentColor, color: accentText }}
            data-keep-white="true"
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Create New Table (Step by Step)' : 'إنشاء جدول جديد (بخطوات واضحة)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className="px-3 py-2 text-[11px] font-bold rounded-xl border transition flex items-center justify-center gap-1.5 hover:opacity-90"
            style={
              showTemplates
                ? { backgroundColor: `${accentColor}20`, borderColor: accentColor, color: accentColor }
                : { backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }
            }
          >
            <BookTemplate className="w-3.5 h-3.5" style={{ color: accentColor }} />
            <span>{isEn ? 'Ready Templates' : 'قوالب جاهزة'}</span>
          </button>

          <label
            className="px-3 py-2 text-[11px] font-bold rounded-xl border transition cursor-pointer flex items-center justify-center gap-1.5 hover:opacity-90"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
          >
            <Upload className="w-3.5 h-3.5 text-emerald-500" />
            <span>{isEn ? 'Import Excel' : 'استيراد Excel'}</span>
            <input type="file" accept=".xlsx, .xls, .csv, .json" onChange={handleImportFile} className="hidden" />
          </label>
        </div>
      </div>

      {/* Ready Plant Table Templates Drawer */}
      {showTemplates && (
        <div
          className="p-3.5 rounded-2xl border shadow-sm space-y-3 transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: borderCol }}>
            <div className="flex items-center gap-1.5">
              <BookTemplate className="w-4 h-4" style={{ color: accentColor }} />
              <h3 className="text-xs font-bold" style={{ color: textCol }}>
                {isEn ? 'Ready Plant Table Templates' : 'قوالب جاهزة لأقسام المحطة'}
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => downloadSampleExcelTemplate('columns', lang)}
                className="px-2 py-1 text-[10px] font-semibold rounded-lg border transition flex items-center gap-1 hover:opacity-90"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
              >
                <Download className="w-3 h-3 text-emerald-500" />
                <span>{isEn ? 'Sample' : 'نموذج إكسل'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowTemplates(false)}
                className="p-1 rounded-lg opacity-70 hover:opacity-100"
                style={{ color: mutedCol }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2.5">
            {PLANT_TABLE_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="p-3 rounded-xl border flex flex-col justify-between gap-2.5"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <div className="space-y-1">
                  <div className="text-[10px] font-bold" style={{ color: accentColor }}>
                    {getTargetLabel(tpl.suggestedDeptId)}
                  </div>
                  <div className="font-bold text-xs leading-snug" style={{ color: textCol }}>
                    {isEn ? tpl.nameEn : tpl.nameAr}
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: mutedCol }}>
                    {isEn ? tpl.descEn : tpl.descAr}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: borderCol }}>
                  <button
                    type="button"
                    onClick={() => handleLoadPlantTemplate(tpl, false)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition hover:opacity-90"
                    style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                  >
                    {isEn ? 'Edit First' : 'فتح وتعديل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadPlantTemplate(tpl, true)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition hover:opacity-90"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    {isEn ? 'Deploy' : 'إنزال للقسم'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clean Single-Row Filter & Search Bar */}
      <div
        className="p-3 rounded-2xl border shadow-sm flex flex-col gap-2.5 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: borderCol }}
      >
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'all_view', label: isEn ? `All (${customTables.length})` : `الكل (${customTables.length})` },
            { id: 'warehouse', label: isEn ? `Warehouse (${warehouseOnlyCount})` : `المخزن (${warehouseOnlyCount})` },
            { id: 'deployed', label: isEn ? `Active (${deployedCount})` : `بالأقسام (${deployedCount})` },
          ].map((tab) => {
            const active = filterDeptId === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilterDeptId(tab.id)}
                className="px-2 py-1.5 rounded-xl text-[11px] font-bold border transition truncate"
                style={
                  active
                    ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                    : { backgroundColor: cardAltBg, color: mutedCol, borderColor: borderCol }
                }
                data-keep-white={active ? 'true' : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2">
          <select
            value={
              filterDeptId === 'all_view' || filterDeptId === 'warehouse' || filterDeptId === 'deployed' || filterDeptId === 'all'
                ? ''
                : filterDeptId
            }
            onChange={(e) => setFilterDeptId(e.target.value || 'all_view')}
            className="w-full rounded-xl px-2.5 py-2 text-[11px] font-semibold border focus:outline-none"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
          >
            <option value="">{isEn ? 'Filter by department...' : 'تصفية حسب القسم: الكل'}</option>
            {departments.map((dept) => {
              const count = getDeptTableCount(dept.id);
              const dName = getDeptDisplayName(dept, lang);
              return (
                <option key={dept.id} value={dept.id}>
                  {dName} ({count})
                </option>
              );
            })}
          </select>

          <div
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border w-full"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
          >
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: mutedCol }} />
            <input
              type="text"
              value={warehouseSearch}
              onChange={(e) => setWarehouseSearch(e.target.value)}
              placeholder={isEn ? 'Search tables...' : 'ابحث باسم الجدول...'}
              className="bg-transparent text-[11px] flex-1 focus:outline-none"
              style={{ color: textCol }}
            />
            {warehouseSearch && (
              <button
                type="button"
                onClick={() => setWarehouseSearch('')}
                className="opacity-70 hover:opacity-100"
                style={{ color: mutedCol }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Warehouse Tables List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold flex items-center gap-2" style={{ color: textCol }}>
            <FileSpreadsheet className="w-5 h-5" style={{ color: accentColor }} />
            <span>
              {filterDeptId === 'all_view'
                ? isEn ? `All Tables in Warehouse (${filteredTables.length})` : `جميع الجداول في المخزن (${filteredTables.length})`
                : filterDeptId === 'warehouse'
                ? isEn ? `Undeployed Warehouse Tables (${filteredTables.length})` : `الجداول المحفوظة في المخزن غير المُنزَّلة (${filteredTables.length})`
                : filterDeptId === 'deployed'
                ? isEn ? `Currently Deployed Tables (${filteredTables.length})` : `الجداول المُنزَّلة حالياً بالأقسام (${filteredTables.length})`
                : filterDeptId === 'all'
                ? isEn ? `Shared Tables (${filteredTables.length})` : `الجداول العامة لجميع الأقسام (${filteredTables.length})`
                : isEn ? `${deptMap.get(filterDeptId) || ''} Tables (${filteredTables.length})` : `جداول ${deptMap.get(filterDeptId) || ''} (${filteredTables.length})`}
            </span>
          </h3>
        </div>

        {filteredTables.length === 0 ? (
          <div
            className="border border-dashed rounded-2xl p-8 text-center space-y-3"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
          >
            <Archive className="w-10 h-10 mx-auto opacity-40" style={{ color: accentColor }} />
            <div className="text-sm font-bold" style={{ color: textCol }}>
              {isEn ? 'No tables match this filter' : 'لا توجد جداول مطابقة لهذا التصنيف حالياً'}
            </div>
            <p className="text-xs" style={{ color: mutedCol }}>
              {isEn
                ? 'Design a new table, store it here, then deploy it to any department.'
                : 'يمكنك تصميم جدول جديد وحفظه في المخزن ثم اختيار القسم الذي ستنزله فيه.'}
            </p>
            <button
              onClick={() => handleOpenBuilder(undefined, 'warehouse')}
              className="btn-accent inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl shadow hover:opacity-90 transition"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Design New Table' : 'تصميم جدول جديد للمخزن'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filteredTables.map((tbl) => {
              const { safeCols, safeRows } = sanitizeTable(tbl);
              const isInWarehouse = tbl.targetDepartmentId === 'warehouse';
              const selectedDeployDept =
                deployTargets[tbl.id] ||
                (tbl.targetDepartmentId !== 'warehouse' ? tbl.targetDepartmentId : departments[0]?.id || 'swro');

              const isPreviewOpen = Boolean(expandedPreviews[tbl.id]);
              const hasFormulas = safeCols.some((c) => Boolean(c.formula));
              const columnNamesSummary = safeCols.slice(0, 6).map((c) => c.name).join(' · ') + (safeCols.length > 6 ? ` (+${safeCols.length - 6})` : '');

              return (
                <div
                  key={tbl.id}
                  className="border p-3.5 rounded-2xl shadow-sm space-y-3 transition-colors duration-300"
                  style={{ backgroundColor: cardBg, borderColor: borderCol }}
                >
                  <div className="flex flex-col gap-3">
                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: mutedCol }}>
                        <span
                          className="font-bold inline-flex items-center gap-1.5"
                          style={{ color: isInWarehouse ? '#f59e0b' : accentColor }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: isInWarehouse ? '#f59e0b' : accentColor }}
                          />
                          {isInWarehouse
                            ? isEn ? 'Saved in Warehouse' : 'في المخزن (غير مُنزَّل)'
                            : isEn ? `Active in: ${getTargetLabel(tbl.targetDepartmentId)}` : `مُنزَّل في: ${getTargetLabel(tbl.targetDepartmentId)}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {isEn ? `${safeCols.length} cols · ${safeRows.length} rows` : `${safeCols.length} أعمدة · ${safeRows.length} صفوف`}
                        </span>
                        {hasFormulas && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-500 font-semibold">
                              {isEn ? 'Auto formulas' : 'معادلات تلقائية'}
                            </span>
                          </>
                        )}
                      </div>

                      <h4 className="font-bold text-sm leading-snug" style={{ color: textCol }}>
                        {tbl.title}
                      </h4>

                      <p className="text-[11px] leading-relaxed" style={{ color: mutedCol }}>
                        {tbl.description
                          ? tbl.description
                          : isEn
                          ? `Columns: ${columnNamesSummary}`
                          : `الأعمدة: ${columnNamesSummary}`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenBuilder(tbl)}
                        className="btn-accent px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 hover:opacity-90 transition"
                        style={{ backgroundColor: accentColor, color: accentText }}
                        data-keep-white="true"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Edit Table' : 'تعديل الجدول'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPreviews((prev) => ({ ...prev, [tbl.id]: !prev[tbl.id] }))
                        }
                        className="px-3 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 hover:opacity-90"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                      >
                        <Eye className="w-3.5 h-3.5" style={{ color: accentColor }} />
                        <span>{isPreviewOpen ? (isEn ? 'Hide Table' : 'إخفاء المعاينة') : isEn ? 'Preview' : 'معاينة'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => exportCustomTableToExcel(tbl.title, safeCols, safeRows)}
                        className="px-3 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 hover:opacity-90"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                        title={isEn ? 'Export Excel' : 'تصدير إكسل'}
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{isEn ? 'Excel' : 'تصدير'}</span>
                      </button>

                      {!isInWarehouse && (
                        <button
                          type="button"
                          onClick={() => handleDeployToDepartment(tbl, 'warehouse')}
                          className="px-3 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 hover:opacity-90"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: '#f59e0b' }}
                          title={isEn ? 'Recall table back to warehouse' : 'سحب الجدول من القسم وإرجاعه للمخزن'}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Recall' : 'سحب'}</span>
                        </button>
                      )}

                      {pendingDeleteId === tbl.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              onDeleteCustomTable(tbl.id);
                              setPendingDeleteId(null);
                              showNotice('success', isEn ? `Deleted "${tbl.title}"` : `تم حذف الجدول "${tbl.title}"`);
                            }}
                            className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-xs font-bold rounded-xl transition"
                            style={{ color: '#ffffff' }}
                            data-keep-white="true"
                          >
                            {isEn ? 'Confirm' : 'تأكيد'}
                          </button>
                          <button
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2.5 py-2 rounded-xl text-xs border"
                            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                          >
                            {isEn ? 'Cancel' : 'إلغاء'}
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setPendingDeleteId(tbl.id)}
                          className="p-2 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition"
                          title={isEn ? 'Delete table' : 'حذف الجدول'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clean One-Line Department Deployment Bar */}
                  <div
                    className="pt-2.5 border-t flex flex-col gap-2"
                    style={{ borderColor: borderCol }}
                  >
                    <select
                      value={selectedDeployDept}
                      onChange={(e) =>
                        setDeployTargets((prev) => ({ ...prev, [tbl.id]: e.target.value }))
                      }
                      className="w-full rounded-xl px-2.5 py-1.5 text-[11px] font-semibold border focus:outline-none"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                    >
                      <option value="all">{isEn ? 'All Departments (Shared)' : 'جميع الأقسام (مشترك)'}</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {getDeptDisplayName(d, lang)}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeployToDepartment(tbl, selectedDeployDept)}
                        className="flex-1 px-3 py-1.5 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                        style={{ backgroundColor: `${accentColor}1a`, borderColor: `${accentColor}55`, color: accentColor }}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Move to Dept' : 'إنزال للقسم'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeployCopyToDepartment(tbl, selectedDeployDept)}
                        className="px-3 py-1.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1.5 hover:opacity-90 transition"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                      >
                        <Copy className="w-3.5 h-3.5" style={{ color: mutedCol }} />
                        <span>{isEn ? 'Copy' : 'نسخة'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Table Preview (Closed by default so screen stays clean & breathable) */}
                  {isPreviewOpen && (
                    <div className="overflow-x-auto max-h-72 rounded-xl border" style={{ borderColor: borderCol }}>
                      <table className={`w-full text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                        <thead className="sticky top-0" style={{ backgroundColor: cardAltBg, color: mutedCol }}>
                          <tr>
                            {safeCols.map((c) => (
                              <th key={c.id} className="p-2.5 font-semibold whitespace-nowrap border-b" style={{ borderColor: borderCol }}>
                                {c.name}
                                {c.formula && (
                                  <span className="block text-[10px] text-amber-500 font-normal">
                                    {c.formula}
                                  </span>
                                )}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderColor: borderCol, color: textCol }}>
                          {safeRows.slice(0, 10).map((row, idx) => (
                            <tr key={idx}>
                              {safeCols.map((c) => {
                                const rawCell = row[c.id];
                                const numCell = c.type === 'number' && rawCell !== '' && rawCell !== null && rawCell !== undefined ? Number(rawCell) : NaN;
                                const outOfRange =
                                  c.type === 'number' &&
                                  Number.isFinite(numCell) &&
                                  ((typeof c.min === 'number' && numCell < c.min) ||
                                    (typeof c.max === 'number' && numCell > c.max));
                                return (
                                  <td
                                    key={c.id}
                                    className="p-2.5 whitespace-nowrap tabular-nums"
                                    style={
                                      outOfRange
                                        ? { backgroundColor: 'rgba(225, 29, 72, 0.14)', color: '#fb7185', fontWeight: 700 }
                                        : undefined
                                    }
                                  >
                                    {rawCell !== undefined && rawCell !== null && rawCell !== '' ? String(rawCell) : '—'}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Excel-Style Interactive Table Designer Modal */}
      {showBuilder && (
        <ExcelTableDesignerModal
          editingTable={editingTable}
          title={title}
          onChangeTitle={setTitle}
          targetDeptId={targetDeptId}
          onChangeTargetDeptId={setTargetDeptId}
          departments={departments}
          getDeptTableCount={getDeptTableCount}
          getTargetLabel={getTargetLabel}
          entryMode={entryMode}
          onChangeEntryMode={setEntryMode}
          paramColId={paramColId}
          onChangeParamColId={setParamColId}
          unitColId={unitColId}
          onChangeUnitColId={setUnitColId}
          lockStructure={lockStructure}
          onChangeLockStructure={setLockStructure}
          columns={columns}
          onChangeColumns={setColumns}
          rows={rows}
          onChangeRows={setRows}
          onAddColumn={handleAddColumn}
          onRemoveColumn={handleRemoveColumn}
          onAddRow={handleAddRow}
          onSave={handleSaveTable}
          onClose={() => setShowBuilder(false)}
          aiEnabled={aiEnabled}
          aiPrompt={aiPrompt}
          onChangeAiPrompt={setAiPrompt}
          generatingAi={generatingAi}
          onGenerateAi={handleGenerateWithAi}
          cardBg={cardBg}
          cardAltBg={cardAltBg}
          borderCol={borderCol}
          textCol={textCol}
          mutedCol={mutedCol}
          accentColor={accentColor}
          accentText={accentText}
          lang={lang}
        />
      )}

      {/* Interactive Excel Import Preview Modal */}
      {importSheets && importSheets.length > 0 && (() => {
        const sheet = importSheets[activeImportSheetIdx] || importSheets[0];
        const headerRow = sheet.fullMatrix[sheet.headerIdx] || [];
        const dataRows = sheet.fullMatrix.slice(sheet.headerIdx + 1);
        const colCount = Math.max(headerRow.length, sheet.colTypes.length);

        const updateActiveSheet = (updater: (prev: ImportSheetPreview) => ImportSheetPreview) => {
          setImportSheets((prev) =>
            prev
              ? prev.map((item, idx) => (idx === activeImportSheetIdx ? updater(item) : item))
              : null
          );
        };

        return (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-2">
            <div
              className="border rounded-2xl max-w-[410px] w-full p-3.5 shadow-2xl space-y-3 max-h-[92vh] overflow-y-auto"
              style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
            >
              <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: borderCol }}>
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${accentColor}22`, color: accentColor }}
                  >
                    <Eye className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold" style={{ color: textCol }}>
                      {isEn ? 'Interactive Excel Import Preview' : 'معاينة وتعديل استيراد ملف الإكسل قبل الحفظ'}
                    </h3>
                    <p className="text-[11px]" style={{ color: mutedCol }}>
                      {isEn
                        ? 'Verify header row, column data types, table name, and destination before confirming.'
                        : 'تأكد من صف العناوين الصحيح ونوع كل عمود واسم الجدول ومكان الحفظ قبل الاعتماد.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setImportSheets(null)}
                  className="p-1 opacity-75 hover:opacity-100"
                  style={{ color: mutedCol }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Sheet Tabs */}
              {importSheets.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {importSheets.map((s, idx) => (
                    <button
                      key={`${s.sheetName}-${idx}`}
                      type="button"
                      onClick={() => setActiveImportSheetIdx(idx)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border transition"
                      style={
                        activeImportSheetIdx === idx
                          ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                          : { backgroundColor: cardAltBg, color: mutedCol, borderColor: borderCol }
                      }
                      data-keep-white={activeImportSheetIdx === idx ? 'true' : undefined}
                    >
                      {s.sheetName}
                    </button>
                  ))}
                </div>
              )}

              {/* Title + Destination */}
              <div className="grid grid-cols-1 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: textCol }}>
                    {isEn ? 'Imported Table Name' : 'اسم الجدول المستورد'}
                  </label>
                  <input
                    type="text"
                    value={sheet.title}
                    onChange={(e) =>
                      updateActiveSheet((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: textCol }}>
                    {isEn ? 'Save / Deploy Destination' : 'مكان الحفظ / الإنزال'}
                  </label>
                  <select
                    value={importTargetDeptId}
                    onChange={(e) => setImportTargetDeptId(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    <option value="warehouse">{isEn ? 'Save in Warehouse only' : 'مخزن الجداول (إنزال لاحقاً)'}</option>
                    <option value="all">{isEn ? 'Deploy to all departments' : 'إنزال لجميع الأقسام'}</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} - {getDeptDisplayName(d, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Header Row Selector */}
              <div
                className="p-3 rounded-xl border space-y-2"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <div className="text-[11px] font-bold" style={{ color: accentColor }}>
                  {isEn
                    ? 'Select Header Row (if the file starts with a title/logo row):'
                    : 'اختر رقم صف العناوين (في حال كان الصف الأول عنواناً أو شعاراً للملف):'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sheet.fullMatrix.slice(0, 6).map((r, rIdx) => {
                    const sampleText = r.map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, 3).join(' | ');
                    const active = sheet.headerIdx === rIdx;
                    return (
                      <button
                        key={rIdx}
                        type="button"
                        onClick={() => updateActiveSheet((prev) => ({ ...prev, headerIdx: rIdx }))}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition text-start max-w-xs truncate"
                        style={
                          active
                            ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                            : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
                        }
                        data-keep-white={active ? 'true' : undefined}
                      >
                        {isEn ? `Row ${rIdx + 1}` : `صف ${rIdx + 1}`}: {sampleText || '—'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Column Types Toggles */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold" style={{ color: textCol }}>
                  {isEn ? 'Column Types (Click to toggle Number / Text):' : 'نوع بيانات كل عمود (اضغط للتبديل بين رقمي ونص):'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: colCount }).map((_, cIdx) => {
                    const colName = String(headerRow[cIdx] ?? '').trim() || (isEn ? `Col ${cIdx + 1}` : `عمود ${cIdx + 1}`);
                    const cType = sheet.colTypes[cIdx] || 'text';
                    return (
                      <button
                        key={cIdx}
                        type="button"
                        onClick={() =>
                          updateActiveSheet((prev) => {
                            const nextTypes = [...prev.colTypes];
                            while (nextTypes.length <= cIdx) nextTypes.push('text');
                            nextTypes[cIdx] = cType === 'number' ? 'text' : 'number';
                            return { ...prev, colTypes: nextTypes };
                          })
                        }
                        className="px-2.5 py-1 rounded-lg text-[11px] border flex items-center gap-1.5 transition"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                      >
                        <span className="truncate max-w-[120px] font-semibold">{colName}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            cType === 'number' ? 'bg-cyan-500/20 text-cyan-400' : 'bg-slate-600/30 text-slate-300'
                          }`}
                        >
                          {cType === 'number' ? (isEn ? 'Num' : 'رقمي') : (isEn ? 'Text' : 'نص')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preview Table */}
              <div className="overflow-x-auto max-h-60 rounded-xl border" style={{ borderColor: borderCol }}>
                <table className={`w-full text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                  <thead className="sticky top-0" style={{ backgroundColor: cardAltBg, color: accentColor }}>
                    <tr>
                      {Array.from({ length: colCount }).map((_, cIdx) => (
                        <th key={cIdx} className="p-2 whitespace-nowrap border-b font-bold" style={{ borderColor: borderCol }}>
                          {String(headerRow[cIdx] ?? '').trim() || (isEn ? `Column ${cIdx + 1}` : `عمود ${cIdx + 1}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: borderCol, color: textCol }}>
                    {dataRows.slice(0, 8).map((r, rIdx) => (
                      <tr key={rIdx}>
                        {Array.from({ length: colCount }).map((_, cIdx) => (
                          <td key={cIdx} className="p-2 whitespace-nowrap">
                            {r[cIdx] !== undefined && r[cIdx] !== null && r[cIdx] !== '' ? String(r[cIdx]) : '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: borderCol }}>
                <span className="text-[11px]" style={{ color: mutedCol }}>
                  {isEn
                    ? `Detected ${colCount} columns & ${dataRows.length} data rows`
                    : `تم التعرف على ${colCount} عمود و ${dataRows.length} صف بيانات`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImportSheets(null)}
                    className="px-4 py-2 text-xs font-medium rounded-xl border transition"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                  >
                    {isEn ? 'Cancel' : 'إلغاء'}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="btn-accent px-5 py-2 text-xs font-bold rounded-xl shadow flex items-center gap-2 hover:opacity-90 transition"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isEn ? `Confirm Import (${importSheets.length} sheet)` : `تأكيد واستيراد (${importSheets.length})`}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
