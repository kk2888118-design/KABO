import React, { useEffect, useMemo, useState } from 'react';
import { Department, CustomTable, TableColumn, User } from '../types';
import {
  Plus,
  Trash2,
  FileSpreadsheet,
  Sparkles,
  Edit3,
  Save,
  Upload,
  Loader2,
  Copy,
  CheckCircle2,
  AlertCircle,
  Download,
  Archive,
  Send,
  RotateCcw,
  X,
  Search,
  Lock,
  BookTemplate,
  AlertTriangle,
  Eye,
  Layers,
  Tag,
  Check,
  ChevronLeft,
  ChevronRight,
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
import {
  RO_TEMPLATE_CATEGORIES,
  RO_500_TEMPLATES,
  RoTemplateCategoryId,
  RoWarehouseTemplate,
} from '../utils/roTemplates500';
import { ThemeOption } from './SettingsView';
import { Lang, getDeptDisplayName } from '../utils/i18n';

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
  const [editingRoTplId, setEditingRoTplId] = useState<string | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<'ro_bank' | 'active_warehouse'>('ro_bank');
  const [activeRoCategory, setActiveRoCategory] = useState<RoTemplateCategoryId>('pretreatment');
  const [roSearch, setRoSearch] = useState<string>('');
  const [roSearchAllCategories, setRoSearchAllCategories] = useState<boolean>(false);
  const [roPage, setRoPage] = useState<number>(1);
  const [previewRoTplId, setPreviewRoTplId] = useState<string | null>(null);
  const [renamingRoTplId, setRenamingRoTplId] = useState<string | null>(null);
  const [renameRoDraft, setRenameRoDraft] = useState<string>('');
  const [pendingDeleteRoTplId, setPendingDeleteRoTplId] = useState<string | null>(null);
  const [roDeployTargetById, setRoDeployTargetById] = useState<Record<string, string>>({});

  type RoTemplateOverrides = {
    deletedIds: string[];
    editedById: Record<string, Partial<RoWarehouseTemplate>>;
  };

  const RO_STATE_KEY = 'ro_kabo_ro_templates_state_v1';
  const [roState, setRoState] = useState<RoTemplateOverrides>(() => {
    try {
      const raw = localStorage.getItem(RO_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          deletedIds: Array.isArray(parsed?.deletedIds) ? parsed.deletedIds : [],
          editedById: parsed?.editedById && typeof parsed.editedById === 'object' ? parsed.editedById : {},
        };
      }
    } catch {
      // ignore storage read error
    }
    return { deletedIds: [], editedById: {} };
  });

  useEffect(() => {
    try {
      localStorage.setItem(RO_STATE_KEY, JSON.stringify(roState));
    } catch {
      // ignore storage quota error
    }
  }, [roState]);

  const roTemplates = useMemo<RoWarehouseTemplate[]>(() => {
    const deletedSet = new Set(roState.deletedIds);
    return RO_500_TEMPLATES.filter((t) => !deletedSet.has(t.id)).map((t) => {
      const patch = roState.editedById[t.id];
      return patch ? { ...t, ...patch } : t;
    });
  }, [roState]);

  const roCategoryCounts = useMemo(() => {
    const map: Record<RoTemplateCategoryId, number> = {
      pretreatment: 0,
      membranes: 0,
      chemicals: 0,
      lab: 0,
      maintenance: 0,
    };
    roTemplates.forEach((t) => {
      map[t.categoryId] = (map[t.categoryId] || 0) + 1;
    });
    return map;
  }, [roTemplates]);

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
  const [focusedFormulaColIdx, setFocusedFormulaColIdx] = useState<number | null>(null);
  const [columns, setColumns] = useState<TableColumn[]>([
    { id: 'col_1', name: isEn ? 'Parameter / Item' : 'البيان / المعيار', type: 'text' },
    { id: 'col_2', name: isEn ? 'Measured Value (1)' : 'القيمة المقاسة (1)', type: 'number' },
    { id: 'col_3', name: isEn ? 'Reference Value (2)' : 'القيمة المرجعية (2)', type: 'number' },
  ]);
  const [rows, setRows] = useState<Record<string, any>[]>([
    { col_1: isEn ? 'Main Item 1' : 'العنصر الرئيسي 1', col_2: 50, col_3: 48 },
    { col_1: isEn ? 'Main Item 2' : 'العنصر الرئيسي 2', col_2: 75, col_3: 70 },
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

  const handleOpenBuilder = (tbl?: CustomTable, presetDeptId?: string, cloneMode = false, roTemplateId?: string) => {
    setEditingRoTplId(roTemplateId || null);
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
        setEditingTable(roTemplateId ? null : tbl);
        setTitle(tbl.title);
        setTargetDeptId(roTemplateId ? 'warehouse' : tbl.targetDepartmentId);
      }
      setEntryMode(cfg.mode);
      setParamColId(cfg.paramColId || safeCols[0]?.id || '');
      setUnitColId(cfg.unitColId || '');
      setLockStructure(Boolean(tbl.lockStructure));
      setFocusedFormulaColIdx(null);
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
      setFocusedFormulaColIdx(null);
      setColumns([
        { id: 'col_1', name: isEn ? 'Parameter / Item' : 'البيان / المعيار', type: 'text' },
        { id: 'col_2', name: isEn ? 'Measured Value' : 'القيمة المقاسة', type: 'number' },
        { id: 'col_3', name: isEn ? 'Result' : 'النتيجة', type: 'number', formula: 'col_2 * 1.05' },
      ]);
      setRows([{ col_1: isEn ? 'Unit A' : 'وحدة القياس A', col_2: 100, col_3: 105 }]);
    }
    setShowBuilder(true);
  };

  const handleOpenRoTemplateEditor = (tpl: RoWarehouseTemplate) => {
    const asCustom: CustomTable = {
      id: tpl.id,
      title: isEn ? tpl.titleEn : tpl.titleAr,
      targetDepartmentId: tpl.suggestedDeptId,
      columns: tpl.columns.map((c) => ({ ...c })),
      rows: tpl.rows.map((r) => applyFormulasToRow({ ...r }, tpl.columns)),
      createdBy: currentUser.name,
      createdAt: new Date().toISOString(),
      entryMode: tpl.entryMode,
      paramColId: tpl.paramColId,
      unitColId: tpl.unitColId,
      lockStructure: tpl.lockStructure,
    };
    setPreviewRoTplId(null);
    handleOpenBuilder(asCustom, 'warehouse', false, tpl.id);
  };

  const handleRenameRoTemplate = (tplId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) {
      showNotice('error', isEn ? 'Template name cannot be empty.' : 'لا يمكن أن يكون اسم القالب فارغاً.');
      return;
    }
    setRoState((prev) => ({
      ...prev,
      editedById: {
        ...prev.editedById,
        [tplId]: {
          ...(prev.editedById[tplId] || {}),
          ...(isEn ? { titleEn: trimmed } : { titleAr: trimmed }),
        },
      },
    }));
    setRenamingRoTplId(null);
    showNotice('success', isEn ? `Renamed template to "${trimmed}"` : `تمت إعادة تسمية القالب إلى "${trimmed}"`);
  };

  const handleDeleteRoTemplate = (tpl: RoWarehouseTemplate) => {
    setRoState((prev) => ({
      ...prev,
      deletedIds: prev.deletedIds.includes(tpl.id) ? prev.deletedIds : [...prev.deletedIds, tpl.id],
    }));
    setPendingDeleteRoTplId(null);
    if (previewRoTplId === tpl.id) setPreviewRoTplId(null);
    showNotice(
      'success',
      isEn ? `Deleted template "${tpl.titleEn}"` : `تم حذف القالب "${tpl.titleAr}"`
    );
  };

  const handleRestoreAllRoTemplates = () => {
    setRoState({ deletedIds: [], editedById: {} });
    setPendingDeleteRoTplId(null);
    showNotice(
      'success',
      isEn ? 'Restored all 500 RO desalination templates to default.' : 'تمت استعادة جميع قوالب التناضح العكسي الـ 500 بنجاح.'
    );
  };

  const handleDeployRoTemplate = (tpl: RoWarehouseTemplate, deptId?: string) => {
    const destination = deptId || roDeployTargetById[tpl.id] || tpl.suggestedDeptId;
    const tblTitle = isEn ? tpl.titleEn : tpl.titleAr;
    const newTbl: CustomTable = {
      id: `tbl-${tpl.id}-${Date.now()}`,
      title: tblTitle,
      targetDepartmentId: destination,
      columns: tpl.columns.map((c) => ({ ...c })),
      rows: tpl.rows.map((r) => applyFormulasToRow({ ...r }, tpl.columns)),
      createdBy: `${currentUser.name} (${isEn ? 'RO 500 Bank' : 'مخزن قوالب RO'})`,
      createdAt: new Date().toISOString(),
      operationalDay: destination === 'warehouse' ? undefined : getOperationalDayKey(),
      entryMode: tpl.entryMode,
      paramColId: tpl.paramColId,
      unitColId: tpl.unitColId,
      lockStructure: tpl.lockStructure,
    };
    onSaveCustomTable(newTbl);
    showNotice(
      'success',
      isEn
        ? `Deployed "${tblTitle}" to: ${getTargetLabel(destination)}`
        : `تم إنزال القالب "${tblTitle}" إلى: ${getTargetLabel(destination)}`
    );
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
      setWorkspaceMode('active_warehouse');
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

  const handleUpdateCell = (rIdx: number, col: TableColumn, rawVal: string) => {
    const val = col.type === 'number' ? (rawVal === '' ? '' : parseFloat(rawVal) || 0) : rawVal;
    const updatedRows = rows.map((row, idx) => {
      if (idx !== rIdx) return row;
      return applyFormulasToRow({ ...row, [col.id]: val }, columns);
    });
    setRows(updatedRows);
  };

  const handleSaveTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const computedRows = rows.map((r) => applyFormulasToRow(r, columns));

    const resolvedParamCol = entryMode === 'rows' ? paramColId || columns[0]?.id : undefined;
    const resolvedUnitCol =
      entryMode === 'rows' && unitColId && unitColId !== resolvedParamCol ? unitColId : undefined;

    if (editingRoTplId) {
      const updatedPatch: Partial<RoWarehouseTemplate> = {
        ...(isEn ? { titleEn: title.trim() } : { titleAr: title.trim() }),
        columns: columns.map((c) => ({ ...c })),
        rows: computedRows,
        entryMode,
        paramColId: resolvedParamCol,
        unitColId: resolvedUnitCol,
        lockStructure,
      };
      setRoState((prev) => ({
        ...prev,
        editedById: {
          ...prev.editedById,
          [editingRoTplId]: {
            ...(prev.editedById[editingRoTplId] || {}),
            ...updatedPatch,
          },
        },
      }));

      if (targetDeptId !== 'warehouse') {
        const deployedTbl: CustomTable = {
          id: `tbl-${editingRoTplId}-${Date.now()}`,
          title: title.trim(),
          targetDepartmentId: targetDeptId,
          columns: columns.map((c) => ({ ...c })),
          rows: computedRows,
          createdBy: `${currentUser.name} (${isEn ? 'RO 500 Bank' : 'مخزن قوالب RO'})`,
          createdAt: new Date().toISOString(),
          operationalDay: getOperationalDayKey(),
          entryMode,
          paramColId: resolvedParamCol,
          unitColId: resolvedUnitCol,
          lockStructure,
        };
        onSaveCustomTable(deployedTbl);
      }

      setEditingRoTplId(null);
      setShowBuilder(false);
      showNotice(
        'success',
        targetDeptId !== 'warehouse'
          ? isEn
            ? `Saved template "${title.trim()}" & deployed a live copy to ${getTargetLabel(targetDeptId)}`
            : `تم حفظ تعديلات القالب "${title.trim()}" وإنزال نسخة إلى: ${getTargetLabel(targetDeptId)}`
          : isEn
          ? `Updated RO template "${title.trim()}" (${columns.length} cols, ${computedRows.length} rows)`
          : `تم حفظ تعديلات القالب "${title.trim()}" في مخزن الـ 500 قالب بنجاح`
      );
      return;
    }

    const newTbl: CustomTable = {
      id: editingTable?.id || `tbl-${Date.now()}`,
      title: title.trim(),
      targetDepartmentId: targetDeptId,
      columns: columns.map((c) => ({ ...c })),
      rows: computedRows,
      createdBy: editingTable ? editingTable.createdBy : `${currentUser.name} (${isEn ? 'Design Dept.' : 'قسم التصميم'})`,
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
  const sharedAllCount = customTables.filter((t) => t.targetDepartmentId === 'all').length;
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
    <div className="max-w-7xl mx-auto p-3 sm:p-6 space-y-5 text-xs sm:text-sm">
      {/* Inline Notification Banner */}
      {notice && (
        <div
          className={`fixed bottom-5 ${isRtl ? 'left-5' : 'right-5'} z-[60] flex items-center gap-2 px-4 py-3 rounded-xl border shadow-2xl text-xs font-bold ${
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
          <span>{notice.message}</span>
          <button onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100 mx-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header */}
      <div
        className="p-5 sm:p-6 rounded-2xl border shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
      >
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-semibold border flex items-center gap-1.5"
              style={{
                backgroundColor: `${accentColor}20`,
                color: accentColor,
                borderColor: `${accentColor}55`,
              }}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{isEn ? 'Design & Engineering • Table Warehouse' : 'قسم التصميم والهندسة • مخزن الجداول'}</span>
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold" style={{ color: textCol }}>
            {isEn ? 'Master Table Warehouse & Department Deployment' : 'مخزن جميع الجداول المصممة وتوزيعها على الأقسام'}
          </h2>
          <p className="text-xs sm:text-sm mt-1" style={{ color: mutedCol }}>
            {isEn
              ? 'Design or import any number of tables, keep them in the warehouse, then deploy them (or copies) directly to any department.'
              : 'صمّم أو استورد أي عدد من الجداول واحفظها هنا في المخزن، ثم اختر القسم الذي تريد إنزال الجدول (أو نسخة منه) إليه مباشرة.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div
            className="flex items-center gap-1.5 rounded-xl p-1 border"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
          >
            <select
              value={importTargetDeptId}
              onChange={(e) => setImportTargetDeptId(e.target.value)}
              className="bg-transparent text-xs px-2 py-1.5 focus:outline-none max-w-[165px]"
              style={{ color: textCol }}
              title={isEn ? 'Choose destination for imported table' : 'اختر مكان حفظ الجدول المستورد'}
            >
              <option value="warehouse">{isEn ? 'Warehouse (later)' : 'مخزن الجداول (لاحقاً)'}</option>
              <option value="all">{isEn ? 'Deploy to all depts' : 'إنزال لجميع الأقسام'}</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} - {getDeptDisplayName(d, lang)}
                </option>
              ))}
            </select>
            <label
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-xs font-bold rounded-lg shadow transition cursor-pointer flex items-center gap-1.5 shrink-0"
              data-keep-white="true"
              style={{ color: '#ffffff' }}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isEn ? 'Import Excel' : 'استيراد Excel'}</span>
              <input type="file" accept=".xlsx, .xls, .csv, .json" onChange={handleImportFile} className="hidden" />
            </label>
          </div>

          <button
            type="button"
            onClick={() => downloadSampleExcelTemplate('columns', lang)}
            className="px-2.5 py-2 text-[11px] font-semibold rounded-xl border transition flex items-center gap-1.5 hover:opacity-90"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            title={isEn ? 'Download sample Excel file (Column-based readings)' : 'تحميل نموذج إكسل جاهز (نظام الأعمدة)'}
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isEn ? 'Sample: Cols' : 'نموذج أعمدة'}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadSampleExcelTemplate('rows', lang)}
            className="px-2.5 py-2 text-[11px] font-semibold rounded-xl border transition flex items-center gap-1.5 hover:opacity-90"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            title={isEn ? 'Download sample Excel file (Matrix / Parameters)' : 'تحميل نموذج إكسل جاهز (نظام المصفوفة)'}
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isEn ? 'Sample: Matrix' : 'نموذج مصفوفة'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className="px-3 py-2 text-xs font-bold rounded-xl border transition flex items-center gap-1.5 hover:opacity-90"
            style={
              showTemplates
                ? { backgroundColor: `${accentColor}22`, borderColor: accentColor, color: accentColor }
                : { backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }
            }
          >
            <BookTemplate className="w-4 h-4" style={{ color: accentColor }} />
            <span>{isEn ? 'Plant Templates' : 'قوالب جاهزة'}</span>
          </button>

          <button
            onClick={() => handleOpenBuilder(undefined, 'warehouse')}
            className="btn-accent px-4 py-2.5 text-xs font-bold rounded-xl shadow-lg transition flex items-center gap-2 hover:opacity-90"
            style={{ backgroundColor: accentColor, color: accentText }}
            data-keep-white="true"
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Design New Table' : 'تصميم جدول جديد للمخزن'}</span>
          </button>
        </div>
      </div>

      {/* Ready Plant Table Templates Drawer */}
      {showTemplates && (
        <div
          className="p-4 sm:p-5 rounded-2xl border shadow-lg space-y-3 transition-colors duration-300"
          style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
        >
          <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: borderCol }}>
            <div className="flex items-center gap-2">
              <BookTemplate className="w-4 h-4" style={{ color: accentColor }} />
              <h3 className="text-sm font-bold" style={{ color: textCol }}>
                {isEn ? 'Ready-Made Desalination Plant Table Templates' : 'قوالب جداول محطة التحلية الجاهزة (بمعادلات وحدود تنبيه)'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="p-1 rounded-lg opacity-70 hover:opacity-100"
              style={{ color: mutedCol }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PLANT_TABLE_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="p-3.5 rounded-xl border flex flex-col justify-between gap-3"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded border"
                      style={{ backgroundColor: `${accentColor}18`, borderColor: `${accentColor}44`, color: accentColor }}
                    >
                      {getTargetLabel(tpl.suggestedDeptId)}
                    </span>
                    <span className="text-[10px]" style={{ color: mutedCol }}>
                      {tpl.entryMode === 'rows'
                        ? isEn ? 'Matrix' : 'مصفوفة'
                        : isEn ? 'Columns' : 'أعمدة'}
                    </span>
                  </div>
                  <div className="font-bold text-xs" style={{ color: textCol }}>
                    {isEn ? tpl.nameEn : tpl.nameAr}
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: mutedCol }}>
                    {isEn ? tpl.descEn : tpl.descAr}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 pt-2 border-t" style={{ borderColor: borderCol }}>
                  <button
                    type="button"
                    onClick={() => handleLoadPlantTemplate(tpl, false)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition hover:opacity-90"
                    style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                  >
                    {isEn ? 'Customize' : 'فتح وتعديل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadPlantTemplate(tpl, true)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition hover:opacity-90"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    {isEn ? 'Deploy Now' : 'إنزال مباشر'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Workspace Mode Switcher: 500 RO Template Bank vs Active Deployed Warehouse */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setWorkspaceMode('ro_bank')}
          className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${isRtl ? 'text-right' : 'text-left'}`}
          style={
            workspaceMode === 'ro_bank'
              ? { backgroundColor: `${accentColor}1e`, borderColor: accentColor, color: textCol }
              : { backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }
          }
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${accentColor}25`, color: accentColor }}
            >
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-xs sm:text-sm truncate" style={{ color: textCol }}>
                {isEn ? 'RO Desalination Table Bank (5 Sections)' : 'مخزن جداول محطات التناضح العكسي RO (5 أقسام)'}
              </div>
              <div className="text-[11px] truncate" style={{ color: mutedCol }}>
                {isEn
                  ? `${roTemplates.length} templates • 100 per section (Preview, Edit, Rename, Delete, Download)`
                  : `${roTemplates.length} قالب جاهز • 100 قالب بكل قسم (معاينة، تعديل، تسمية، حذف، تنزيل)`}
              </div>
            </div>
          </div>
          <span
            className="px-2.5 py-1 rounded-lg text-xs font-extrabold shrink-0"
            style={{ backgroundColor: accentColor, color: accentText }}
            data-keep-white="true"
          >
            {roTemplates.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setWorkspaceMode('active_warehouse')}
          className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${isRtl ? 'text-right' : 'text-left'}`}
          style={
            workspaceMode === 'active_warehouse'
              ? { backgroundColor: `${accentColor}1e`, borderColor: accentColor, color: textCol }
              : { backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }
          }
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${accentColor}25`, color: accentColor }}
            >
              <Archive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-xs sm:text-sm truncate" style={{ color: textCol }}>
                {isEn ? 'Active Tables & Deployed Sheets' : 'الجداول النشطة والمُنزَّلة بالأقسام'}
              </div>
              <div className="text-[11px] truncate" style={{ color: mutedCol }}>
                {isEn
                  ? `${customTables.length} live tables (${deployedCount} deployed, ${warehouseOnlyCount} stored)`
                  : `${customTables.length} جدول فعلي (${deployedCount} مُنزَّل بالأقسام، ${warehouseOnlyCount} بالمخزن)`}
              </div>
            </div>
          </div>
          <span
            className="px-2.5 py-1 rounded-lg text-xs font-bold border shrink-0"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
          >
            {customTables.length}
          </span>
        </button>
      </div>

      {/* 500 RO Desalination Templates Warehouse (5 Sections x 100) */}
      {workspaceMode === 'ro_bank' && (() => {
        const activeCatMeta =
          RO_TEMPLATE_CATEGORIES.find((c) => c.id === activeRoCategory) || RO_TEMPLATE_CATEGORIES[0];
        const q = roSearch.trim().toLowerCase();
        const filteredRo = roTemplates.filter((tpl) => {
          if (!(q && roSearchAllCategories) && tpl.categoryId !== activeRoCategory) {
            return false;
          }
          if (!q) return true;
          const hay = `${tpl.id} ${tpl.titleAr} ${tpl.titleEn} ${tpl.descAr} ${tpl.descEn} ${tpl.columns
            .map((c) => c.name)
            .join(' ')}`.toLowerCase();
          return hay.includes(q);
        });
        const RO_PAGE_SIZE = 20;
        const totalPages = Math.max(1, Math.ceil(filteredRo.length / RO_PAGE_SIZE));
        const safePage = Math.min(roPage, totalPages);
        const startIdx = (safePage - 1) * RO_PAGE_SIZE;
        const pagedRo = filteredRo.slice(startIdx, startIdx + RO_PAGE_SIZE);
        const hasModifications = roState.deletedIds.length > 0 || Object.keys(roState.editedById).length > 0;

        return (
          <div className="space-y-4">
            {/* 5 Ordered Categories Grid */}
            <div
              className="p-4 rounded-2xl border shadow-lg space-y-3"
              style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: borderCol }}>
                <div>
                  <h3 className="text-sm sm:text-base font-bold flex items-center gap-2" style={{ color: textCol }}>
                    <Layers className="w-4 h-4" style={{ color: accentColor }} />
                    <span>
                      {isEn
                        ? '5 Engineering Sections • 100 RO Templates Per Section'
                        : 'الأقسام الهندسية الخمسة لجداول التناضح العكسي (100 قالب جاهز في كل قسم)'}
                    </span>
                  </h3>
                  <p className="text-[11px] mt-0.5" style={{ color: mutedCol }}>
                    {isEn
                      ? 'Modeled after international SWRO/BWRO plant logs (SDI15, NPF, ERD, Boron/LSI, CIP, SEC). Preview, edit, rename, delete, download Excel, or deploy.'
                      : 'مصممة وفق معايير محطات التحلية العالمية (SDI₁₅، التطبيع NPF، استرجاع الطاقة ERD، البورون وLSI، الغسيل CIP، الطاقة SEC) — جاهزة للمعاينة والتعديل والتسمية والحذف والتنزيل.'}
                  </p>
                </div>
                {hasModifications && (
                  <button
                    type="button"
                    onClick={handleRestoreAllRoTemplates}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold border border-amber-500/40 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition flex items-center gap-1.5 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? `Restore Default 500 (${roState.deletedIds.length} deleted)`
                        : `استعادة جميع القوالب (${roState.deletedIds.length} محذوف)`}
                    </span>
                  </button>
                )}
              </div>

              {/* 5 Category Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {RO_TEMPLATE_CATEGORIES.map((cat) => {
                  const isActive = activeRoCategory === cat.id && !(q && roSearchAllCategories);
                  const count = roCategoryCounts[cat.id] || 0;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setActiveRoCategory(cat.id);
                        setRoPage(1);
                      }}
                      className={`p-3 rounded-xl border transition flex flex-col justify-between gap-2 ${isRtl ? 'text-right' : 'text-left'}`}
                      style={
                        isActive
                          ? {
                              backgroundColor: `${cat.badgeColor}1d`,
                              borderColor: cat.badgeColor,
                              boxShadow: `0 0 0 1px ${cat.badgeColor}44`,
                            }
                          : { backgroundColor: cardAltBg, borderColor: borderCol }
                      }
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.badgeColor }}
                        />
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                          style={{
                            backgroundColor: isActive ? cat.badgeColor : cardBg,
                            color: isActive ? '#ffffff' : mutedCol,
                          }}
                          data-keep-white={isActive ? 'true' : undefined}
                        >
                          {isEn ? `${count} templates` : `${count} قالب`}
                        </span>
                      </div>
                      <div>
                        <div className="text-xs font-bold leading-snug" style={{ color: textCol }}>
                          {isEn ? cat.nameEn : cat.nameAr}
                        </div>
                        <div className="text-[10px] mt-1 line-clamp-2" style={{ color: mutedCol }}>
                          {isEn ? cat.descEn : cat.descAr}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Search & Active Category Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2 border-t" style={{ borderColor: borderCol }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2.5 py-1 rounded-lg text-xs font-bold"
                    style={{ backgroundColor: `${activeCatMeta.badgeColor}20`, color: activeCatMeta.badgeColor }}
                  >
                    {q && roSearchAllCategories
                      ? isEn ? 'Searching Across All 5 Sections' : 'البحث في جميع الأقسام الـ 5'
                      : isEn ? activeCatMeta.nameEn : activeCatMeta.nameAr}
                  </span>
                  <span className="text-xs font-semibold" style={{ color: mutedCol }}>
                    {isEn
                      ? `Showing ${filteredRo.length === 0 ? 0 : startIdx + 1}–${Math.min(startIdx + RO_PAGE_SIZE, filteredRo.length)} of ${filteredRo.length}`
                      : `عرض ${filteredRo.length === 0 ? 0 : startIdx + 1}–${Math.min(startIdx + RO_PAGE_SIZE, filteredRo.length)} من أصل ${filteredRo.length} قالب`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer select-none px-2.5 py-1.5 rounded-xl border" style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}>
                    <input
                      type="checkbox"
                      checked={roSearchAllCategories}
                      onChange={(e) => {
                        setRoSearchAllCategories(e.target.checked);
                        setRoPage(1);
                      }}
                      className="accent-cyan-500 rounded"
                    />
                    <span>{isEn ? 'Search all 500' : 'بحث في كل الـ 500'}</span>
                  </label>

                  <div
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl border w-full sm:w-72"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                  >
                    <Search className="w-4 h-4 shrink-0" style={{ color: mutedCol }} />
                    <input
                      type="text"
                      value={roSearch}
                      onChange={(e) => {
                        setRoSearch(e.target.value);
                        setRoPage(1);
                      }}
                      placeholder={isEn ? 'Search code, title, parameter...' : 'ابحث بالرمز أو اسم الجدول أو العمود...'}
                      className="bg-transparent text-xs flex-1 focus:outline-none"
                      style={{ color: textCol }}
                    />
                    {roSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setRoSearch('');
                          setRoPage(1);
                        }}
                        className="opacity-70 hover:opacity-100"
                        style={{ color: mutedCol }}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Templates Cards Grid */}
            {pagedRo.length === 0 ? (
              <div
                className="p-8 rounded-2xl border border-dashed text-center space-y-2"
                style={{ backgroundColor: cardBg, borderColor: borderCol }}
              >
                <FileSpreadsheet className="w-10 h-10 mx-auto opacity-40" style={{ color: accentColor }} />
                <div className="text-sm font-bold" style={{ color: textCol }}>
                  {isEn ? 'No RO templates match your filter' : 'لا توجد قوالب مطابقة للبحث في هذا القسم'}
                </div>
                {roState.deletedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreAllRoTemplates}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-amber-500/40 bg-amber-500/10 text-amber-400"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Restore Deleted Templates' : 'استعادة القوالب المحذوفة'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {pagedRo.map((tpl) => {
                  const catMeta =
                    RO_TEMPLATE_CATEGORIES.find((c) => c.id === tpl.categoryId) || activeCatMeta;
                  const displayTitle = isEn ? tpl.titleEn : tpl.titleAr;
                  const displayDesc = isEn ? tpl.descEn : tpl.descAr;
                  const isEdited = Boolean(roState.editedById[tpl.id]);
                  const isRenaming = renamingRoTplId === tpl.id;
                  const isPendingDelete = pendingDeleteRoTplId === tpl.id;
                  const selectedDeploy = roDeployTargetById[tpl.id] || tpl.suggestedDeptId;
                  const safeCols = tpl.columns;
                  const safeRows = tpl.rows.map((r) => applyFormulasToRow({ ...r }, safeCols));

                  return (
                    <div
                      key={tpl.id}
                      className="rounded-2xl border p-4 shadow-md flex flex-col justify-between gap-3 transition-colors"
                      style={{ backgroundColor: cardBg, borderColor: borderCol }}
                    >
                      <div className="space-y-2">
                        {/* Top Badges */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border"
                              style={{
                                backgroundColor: `${catMeta.badgeColor}1a`,
                                borderColor: `${catMeta.badgeColor}44`,
                                color: catMeta.badgeColor,
                              }}
                            >
                              {tpl.id.toUpperCase()}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                            >
                              {tpl.entryMode === 'rows'
                                ? isEn ? 'Matrix' : 'مصفوفة'
                                : isEn ? 'Columns' : 'أعمدة'}
                            </span>
                            {safeCols.some((c) => c.formula) && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                {isEn ? 'Formula' : 'معادلات'}
                              </span>
                            )}
                            {isEdited && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                {isEn ? 'Edited' : 'مُعدَّل'}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px]" style={{ color: mutedCol }}>
                            {isEn ? `${safeCols.length} cols • ${safeRows.length} rows` : `${safeCols.length} عمود • ${safeRows.length} صف`}
                          </span>
                        </div>

                        {/* Title or Inline Rename Input */}
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={renameRoDraft}
                              onChange={(e) => setRenameRoDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameRoTemplate(tpl.id, renameRoDraft);
                                if (e.key === 'Escape') setRenamingRoTplId(null);
                              }}
                              className="flex-1 rounded-lg px-2.5 py-1.5 text-xs border focus:outline-none"
                              style={{ backgroundColor: cardAltBg, borderColor: accentColor, color: textCol }}
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameRoTemplate(tpl.id, renameRoDraft)}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 transition"
                              style={{ color: '#ffffff' }}
                              data-keep-white="true"
                              title={isEn ? 'Save Name' : 'حفظ التسمية'}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingRoTplId(null)}
                              className="p-1.5 rounded-lg border"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                              title={isEn ? 'Cancel' : 'إلغاء'}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <h4 className="font-bold text-xs sm:text-sm leading-snug" style={{ color: textCol }}>
                            {displayTitle}
                          </h4>
                        )}

                        <p className="text-[11px] leading-relaxed line-clamp-2" style={{ color: mutedCol }}>
                          {displayDesc}
                        </p>

                        {/* Column Preview Chips */}
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {safeCols.slice(0, 4).map((col) => (
                            <span
                              key={col.id}
                              className="px-1.5 py-0.5 rounded text-[10px] border truncate max-w-[140px]"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                            >
                              {col.name}
                            </span>
                          ))}
                          {safeCols.length > 4 && (
                            <span className="text-[10px] px-1" style={{ color: accentColor }}>
                              +{safeCols.length - 4}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Template Card Actions: Preview, Edit, Rename, Download, Delete + Deploy */}
                      <div className="space-y-2 pt-2.5 border-t" style={{ borderColor: borderCol }}>
                        {isPendingDelete ? (
                          <div className="flex items-center justify-between gap-2 p-2 rounded-xl border border-rose-500/40 bg-rose-500/10">
                            <span className="text-[11px] font-bold text-rose-400">
                              {isEn ? 'Delete this template?' : 'تأكيد حذف القالب؟'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteRoTemplate(tpl)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-bold"
                                style={{ color: '#ffffff' }}
                                data-keep-white="true"
                              >
                                {isEn ? 'Delete' : 'نعم، احذف'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteRoTplId(null)}
                                className="px-2.5 py-1 rounded-lg border text-[11px]"
                                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                              >
                                {isEn ? 'Cancel' : 'إلغاء'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewRoTplId(tpl.id)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1 hover:opacity-90"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                              title={isEn ? 'Preview template' : 'معاينة الجدول'}
                            >
                              <Eye className="w-3.5 h-3.5" style={{ color: accentColor }} />
                              <span>{isEn ? 'Preview' : 'معاينة'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenRoTemplateEditor(tpl)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1 hover:opacity-90"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                              title={isEn ? 'Edit columns, formulas & rows' : 'تعديل الأعمدة والمعادلات والصفوف'}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Edit' : 'تعديل'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setRenamingRoTplId(tpl.id);
                                setRenameRoDraft(displayTitle);
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1 hover:opacity-90"
                              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                              title={isEn ? 'Rename template' : 'إعادة تسمية القالب'}
                            >
                              <Tag className="w-3.5 h-3.5 text-amber-400" />
                              <span>{isEn ? 'Rename' : 'تسمية'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => exportCustomTableToExcel(displayTitle, safeCols, safeRows)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-emerald-700/50 bg-emerald-600/15 text-emerald-400 hover:bg-emerald-600/25 transition flex items-center gap-1"
                              title={isEn ? 'Download Excel (.xlsx)' : 'تنزيل ملف Excel'}
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Download' : 'تنزيل'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPendingDeleteRoTplId(tpl.id)}
                              className="p-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition ms-auto"
                              title={isEn ? 'Delete template' : 'حذف القالب'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Quick Deploy to Plant Department */}
                        <div className="flex items-center gap-1.5">
                          <select
                            value={selectedDeploy}
                            onChange={(e) =>
                              setRoDeployTargetById((prev) => ({ ...prev, [tpl.id]: e.target.value }))
                            }
                            className="flex-1 min-w-0 rounded-lg px-2 py-1 text-[11px] border focus:outline-none"
                            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                          >
                            <option value="warehouse">{isEn ? 'Active Warehouse' : 'مخزن الجداول النشطة'}</option>
                            <option value="all">{isEn ? 'All Departments' : 'جميع الأقسام'}</option>
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.code} - {getDeptDisplayName(d, lang)}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeployRoTemplate(tpl, selectedDeploy)}
                            className="btn-accent px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 hover:opacity-90 transition"
                            style={{ backgroundColor: accentColor, color: accentText }}
                            data-keep-white="true"
                          >
                            <Send className="w-3 h-3" />
                            <span>{isEn ? 'Deploy' : 'إنزال'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Bar */}
            {totalPages > 1 && (
              <div
                className="p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2"
                style={{ backgroundColor: cardBg, borderColor: borderCol }}
              >
                <span className="text-xs font-semibold" style={{ color: mutedCol }}>
                  {isEn
                    ? `Page ${safePage} of ${totalPages} (${filteredRo.length} templates)`
                    : `صفحة ${safePage} من ${totalPages} (${filteredRo.length} قالب)`}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setRoPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border disabled:opacity-40 flex items-center gap-1"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    {isRtl ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                    <span>{isEn ? 'Prev' : 'السابق'}</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                    const active = pageNum === safePage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setRoPage(pageNum)}
                        className="w-8 h-8 rounded-lg text-xs font-bold border transition"
                        style={
                          active
                            ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
                            : { backgroundColor: cardAltBg, color: mutedCol, borderColor: borderCol }
                        }
                        data-keep-white={active ? 'true' : undefined}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setRoPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border disabled:opacity-40 flex items-center gap-1"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    <span>{isEn ? 'Next' : 'التالي'}</span>
                    {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Warehouse Filter & Department Summary */}
      {workspaceMode === 'active_warehouse' && (
      <div
        className="p-4 rounded-2xl border shadow-lg space-y-3 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: borderCol }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all_view', label: isEn ? `All Tables (${customTables.length})` : `كل الجداول (${customTables.length})` },
              { id: 'warehouse', label: isEn ? `Warehouse Only (${warehouseOnlyCount})` : `في المخزن فقط (${warehouseOnlyCount})` },
              { id: 'deployed', label: isEn ? `Deployed (${deployedCount})` : `مُنزَّلة بالأقسام (${deployedCount})` },
              ...(sharedAllCount > 0
                ? [{ id: 'all', label: isEn ? `Shared All (${sharedAllCount})` : `عامة لكل الأقسام (${sharedAllCount})` }]
                : []),
            ].map((tab) => {
              const active = filterDeptId === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setFilterDeptId(tab.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border transition"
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

          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border w-full lg:w-72"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
          >
            <Search className="w-4 h-4 shrink-0" style={{ color: mutedCol }} />
            <input
              type="text"
              value={warehouseSearch}
              onChange={(e) => setWarehouseSearch(e.target.value)}
              placeholder={isEn ? 'Search tables, columns, author...' : 'ابحث بالاسم أو العمود أو المصمم...'}
              className="bg-transparent text-xs flex-1 focus:outline-none"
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

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 pt-2 border-t" style={{ borderColor: borderCol }}>
          {departments.map((dept) => {
            const count = getDeptTableCount(dept.id);
            const isSelected = filterDeptId === dept.id;
            const dName = getDeptDisplayName(dept, lang);
            return (
              <div
                key={dept.id}
                className="p-2.5 rounded-xl border transition flex items-center justify-between gap-2"
                style={{
                  backgroundColor: isSelected ? `${accentColor}15` : cardAltBg,
                  borderColor: isSelected ? accentColor : borderCol,
                }}
              >
                <button
                  onClick={() => setFilterDeptId(dept.id)}
                  className={`flex-1 min-w-0 ${isRtl ? 'text-right' : 'text-left'}`}
                >
                  <div className="text-[11px] font-bold truncate" style={{ color: textCol }}>
                    {dName}
                  </div>
                  <div className="text-[10px] mt-0.5 flex items-center gap-1.5" style={{ color: mutedCol }}>
                    <span>{dept.code}</span>
                    <span>•</span>
                    <span className="font-semibold" style={{ color: count > 0 ? accentColor : mutedCol }}>
                      {isEn
                        ? count === 0 ? 'No table' : `${count} table${count > 1 ? 's' : ''}`
                        : count === 0 ? 'بدون جدول' : count === 1 ? 'جدول واحد' : `${count} جداول`}
                    </span>
                  </div>
                </button>
                <button
                  onClick={() => handleOpenBuilder(undefined, dept.id)}
                  title={isEn ? `Design & deploy table to ${dName}` : `تصميم جدول وإنزاله إلى ${dept.name}`}
                  className="p-1.5 rounded-lg border transition shrink-0"
                  style={{ backgroundColor: cardBg, borderColor: borderCol, color: accentColor }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Warehouse Tables List */}
      {workspaceMode === 'active_warehouse' && (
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
          <div className="grid grid-cols-1 gap-4">
            {filteredTables.map((tbl) => {
              const { safeCols, safeRows } = sanitizeTable(tbl);
              const isInWarehouse = tbl.targetDepartmentId === 'warehouse';
              const selectedDeployDept =
                deployTargets[tbl.id] ||
                (tbl.targetDepartmentId !== 'warehouse' ? tbl.targetDepartmentId : departments[0]?.id || 'swro');
              const isRowMode =
                resolveTableEntryConfig({
                  columns: safeCols,
                  rows: safeRows,
                  entryMode: tbl.entryMode,
                  paramColId: tbl.paramColId,
                  unitColId: tbl.unitColId,
                }).mode === 'rows';

              return (
                <div
                  key={tbl.id}
                  className="border p-4 sm:p-5 rounded-2xl shadow-lg space-y-3.5 transition-colors duration-300"
                  style={{ backgroundColor: cardBg, borderColor: `${accentColor}33` }}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: borderCol }}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded border"
                          style={
                            isInWarehouse
                              ? { backgroundColor: '#f59e0b22', borderColor: '#f59e0b66', color: '#f59e0b' }
                              : { backgroundColor: `${accentColor}22`, borderColor: `${accentColor}66`, color: accentColor }
                          }
                        >
                          {isInWarehouse
                            ? isEn ? 'In Warehouse' : 'في المخزن (غير مُنزَّل)'
                            : isEn ? `Deployed: ${getTargetLabel(tbl.targetDepartmentId)}` : `مُنزَّل في: ${getTargetLabel(tbl.targetDepartmentId)}`}
                        </span>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded border"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                        >
                          {isEn ? `${safeCols.length} cols • ${safeRows.length} rows` : `${safeCols.length} عمود • ${safeRows.length} صف`}
                        </span>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded border font-semibold"
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                        >
                          {isRowMode
                            ? isEn ? 'Entry: Row Items' : 'الإدخال: من صفوف العناصر'
                            : isEn ? 'Entry: Columns' : 'الإدخال: من أعمدة الجدول'}
                        </span>
                        {safeCols.some((c) => c.formula) && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30 font-semibold">
                            {isEn ? 'Auto Formulas' : 'معادلات تلقائية'}
                          </span>
                        )}
                        {tbl.lockStructure && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold inline-flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" />
                            <span>{isEn ? 'Structure Locked' : 'هيكل محمي'}</span>
                          </span>
                        )}
                      </div>
                      <h4 className="font-bold text-sm sm:text-base" style={{ color: textCol }}>
                        {tbl.title}
                      </h4>
                      <div className="text-[11px] mt-0.5" style={{ color: mutedCol }}>
                        {isEn ? 'Created by:' : 'بواسطة:'} {tbl.createdBy}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        onClick={() => exportCustomTableToExcel(tbl.title, safeCols, safeRows)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-emerald-700/50 bg-emerald-600/15 text-emerald-500 hover:bg-emerald-600/25 transition flex items-center gap-1"
                        title={isEn ? 'Export Excel' : 'تصدير إكسل'}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Excel' : 'إكسل'}</span>
                      </button>
                      <button
                        onClick={() => handleOpenBuilder(tbl)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Edit' : 'تعديل'}</span>
                      </button>
                      {!isInWarehouse && (
                        <button
                          onClick={() => handleDeployToDepartment(tbl, 'warehouse')}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-amber-600/40 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 transition flex items-center gap-1"
                          title={isEn ? 'Recall table back to warehouse' : 'سحب الجدول من القسم وإرجاعه للمخزن فقط'}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Recall' : 'سحب للمخزن'}</span>
                        </button>
                      )}
                      {pendingDeleteId === tbl.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              onDeleteCustomTable(tbl.id);
                              setPendingDeleteId(null);
                              showNotice('success', isEn ? `Deleted "${tbl.title}"` : `تم حذف الجدول "${tbl.title}"`);
                            }}
                            className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-xs font-bold rounded-lg transition"
                            style={{ color: '#ffffff' }}
                            data-keep-white="true"
                          >
                            {isEn ? 'Confirm' : 'تأكيد الحذف'}
                          </button>
                          <button
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg text-xs border"
                            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                          >
                            {isEn ? 'Cancel' : 'إلغاء'}
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setPendingDeleteId(tbl.id)}
                          className="p-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition"
                          title={isEn ? 'Delete table' : 'حذف الجدول'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Direct Warehouse -> Department Deployment Bar */}
                  {(() => {
                    const hasDuplicateTitle = customTables.some(
                      (other) =>
                        other.id !== tbl.id &&
                        other.targetDepartmentId === selectedDeployDept &&
                        other.title.trim().toLowerCase() === tbl.title.trim().toLowerCase()
                    );
                    return (
                      <div
                        className="p-2.5 rounded-xl border space-y-1.5"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <span className="text-[11px] font-bold shrink-0" style={{ color: textCol }}>
                            {isEn ? 'Deploy this table to:' : 'اختر القسم لإنزال هذا الجدول فيه:'}
                          </span>
                          <select
                            value={selectedDeployDept}
                            onChange={(e) =>
                              setDeployTargets((prev) => ({ ...prev, [tbl.id]: e.target.value }))
                            }
                            className="flex-1 rounded-lg px-2.5 py-1.5 text-xs border focus:outline-none"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                          >
                            <option value="all">{isEn ? 'All Departments (Shared)' : 'جميع الأقسام (جدول مشترك)'}</option>
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>
                                {getDeptDisplayName(d, lang)} ({d.code})
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleDeployToDepartment(tbl, selectedDeployDept)}
                              className="btn-accent px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 hover:opacity-90 transition"
                              style={{ backgroundColor: accentColor, color: accentText }}
                              data-keep-white="true"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Deploy' : 'إنزال للقسم'}</span>
                            </button>
                            <button
                              onClick={() => handleDeployCopyToDepartment(tbl, selectedDeployDept)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition"
                              style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                              title={isEn ? 'Send a copy while keeping this table intact' : 'إرسال نسخة جديدة للقسم مع إبقاء هذا الجدول كما هو'}
                            >
                              <Copy className="w-3.5 h-3.5" style={{ color: accentColor }} />
                              <span>{isEn ? 'Deploy Copy' : 'إنزال نسخة'}</span>
                            </button>
                          </div>
                        </div>
                        {hasDuplicateTitle && (
                          <div className="flex items-center gap-1.5 text-[10px] text-amber-400">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>
                              {isEn
                                ? 'Note: A table with the same title already exists in this destination.'
                                : 'تنبيه: يوجد بالفعل جدول بنفس الاسم في هذا القسم — سيتم إضافته كجدول إضافي.'}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Table Preview */}
                  <div className="overflow-x-auto max-h-60 rounded-xl border" style={{ borderColor: borderCol }}>
                    <table className={`w-full text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                      <thead className="sticky top-0" style={{ backgroundColor: cardAltBg, color: mutedCol }}>
                        <tr>
                          {safeCols.map((c) => (
                            <th key={c.id} className="p-2 font-semibold whitespace-nowrap border-b" style={{ borderColor: borderCol }}>
                              {c.name}
                              {c.formula && (
                                <span className="block text-[9px] text-amber-500">
                                  {isEn ? 'Formula:' : 'معادلة:'} {c.formula}
                                </span>
                              )}
                              {(c.min !== undefined || c.max !== undefined) && (
                                <span className="block text-[9px] text-emerald-400">
                                  {c.min ?? '—'} .. {c.max ?? '—'}
                                </span>
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: borderCol, color: textCol }}>
                        {(expandedPreviews[tbl.id] ? safeRows : safeRows.slice(0, 6)).map((row, idx) => (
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
                                  className="p-2 whitespace-nowrap"
                                  style={
                                    outOfRange
                                      ? { backgroundColor: 'rgba(225, 29, 72, 0.14)', color: '#fb7185', fontWeight: 700 }
                                      : undefined
                                  }
                                >
                                  {rawCell !== undefined && rawCell !== null && rawCell !== '' ? String(rawCell) : '—'}
                                  {outOfRange && ' ⚠'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {safeRows.length > 6 && (
                    <div className="flex items-center justify-center gap-2 text-[11px]" style={{ color: mutedCol }}>
                      <span>
                        {expandedPreviews[tbl.id]
                          ? isEn ? `Showing all ${safeRows.length} rows` : `يتم عرض جميع الصفوف (${safeRows.length} صف)`
                          : isEn ? `Previewing first 6 of ${safeRows.length} rows` : `معاينة أول 6 صفوف من أصل ${safeRows.length} صف`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPreviews((prev) => ({ ...prev, [tbl.id]: !prev[tbl.id] }))
                        }
                        className="font-bold underline hover:opacity-80"
                        style={{ color: accentColor }}
                      >
                        {expandedPreviews[tbl.id]
                          ? isEn ? 'Collapse' : 'طي المعاينة'
                          : isEn ? 'Show Full Table' : 'عرض الجدول كاملاً'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Table Builder Modal */}
      {showBuilder && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="border rounded-2xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: borderCol }}>
              <div>
                <h3 className="text-base sm:text-lg font-bold" style={{ color: textCol }}>
                  {editingRoTplId
                    ? isEn
                      ? `Edit RO Warehouse Template (${editingRoTplId.toUpperCase()})`
                      : `تعديل قالب جدول RO (${editingRoTplId.toUpperCase()})`
                    : editingTable
                    ? isEn ? 'Edit Table Configuration' : 'تعديل إعدادات الجدول'
                    : isEn ? 'Design New Table in Warehouse' : 'تصميم جدول جديد في المخزن'}
                </h3>
                <p className="text-[11px] mt-0.5" style={{ color: mutedCol }}>
                  {editingRoTplId
                    ? isEn
                      ? 'Changes save directly back to the 500-Template RO Warehouse (choose a department to also deploy a live copy).'
                      : 'تُحفظ التعديلات مباشرة داخل مخزن قوالب الـ 500 (ويمكنك اختيار قسم لإنزال نسخة فورية له).'
                    : isEn
                    ? 'Save in the warehouse first or deploy directly to any department.'
                    : 'يمكن حفظ الجدول في المخزن أولاً أو إنزاله مباشرة لأي قسم من الأقسام.'}
                </p>
              </div>
              <button
                onClick={() => {
                  setShowBuilder(false);
                  setEditingRoTplId(null);
                }}
                style={{ color: mutedCol }}
                className="p-1 hover:opacity-80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* AI Generator Box */}
            {aiEnabled && (
              <div
                className="border p-3.5 rounded-xl space-y-2.5"
                style={{ backgroundColor: cardAltBg, borderColor: `${accentColor}55` }}
              >
                <div className="flex items-center gap-2 font-bold text-xs" style={{ color: accentColor }}>
                  <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                  <span>{isEn ? 'AI Engineering Table Generator' : 'توليد الجدول هندسياً بواسطة الذكاء الاصطناعي'}</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder={
                      isEn
                        ? 'e.g. High-pressure pump inspection sheet with pressure, flow, amps, and delta...'
                        : 'مثال: جدول فحص مضخات الضغط العالي مع أعمدة الضغط والتدفق والأمبير وحساب الفرق...'
                    }
                    className="flex-1 rounded-xl px-3 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                  />
                  <button
                    type="button"
                    disabled={generatingAi || !aiPrompt.trim()}
                    onClick={handleGenerateWithAi}
                    className="btn-accent px-4 py-2 text-xs font-bold rounded-xl shadow disabled:opacity-50 flex items-center justify-center gap-2 shrink-0"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    {generatingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{isEn ? 'Generate with AI' : 'توليد بالذكاء الاصطناعي'}</span>
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveTable} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {isEn ? 'Table Title' : 'اسم وتسمية الجدول'}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={isEn ? 'e.g. Membrane Pressure & DP Log' : 'مثال: جدول اختبار الضغط ومقاومة الأغشية'}
                    className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: textCol }}>
                    {isEn ? 'Save / Deploy Destination' : 'مكان حفظ / إنزال الجدول'}
                  </label>
                  <select
                    value={targetDeptId}
                    onChange={(e) => setTargetDeptId(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    <option value="warehouse">{isEn ? 'Save in Warehouse only' : 'حفظ في مخزن الجداول فقط (إنزاله لاحقاً)'}</option>
                    <option value="all">{isEn ? 'Deploy to all departments' : 'إنزال لجميع الأقسام'}</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {isEn
                          ? `Deploy to: ${getDeptDisplayName(d, lang)} (${getDeptTableCount(d.id)})`
                          : `إنزال إلى: ${d.name} (${getDeptTableCount(d.id)} جدول حالياً)`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Entry Mode Selector */}
              <div
                className="p-3.5 rounded-xl border space-y-2.5"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <div className="text-xs font-bold" style={{ color: accentColor }}>
                  {isEn ? 'How should reading entry fields appear in departments?' : 'كيف تظهر حقول «إضافة قراءة جديدة» داخل القسم؟'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEntryMode('columns')}
                    className={`p-2.5 rounded-xl border transition ${isRtl ? 'text-right' : 'text-left'}`}
                    style={
                      entryMode === 'columns'
                        ? { backgroundColor: `${accentColor}22`, borderColor: accentColor, color: textCol }
                        : { backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }
                    }
                  >
                    <div className="text-xs font-bold">{isEn ? 'From Table Columns' : 'من أعمدة الجدول'}</div>
                    <div className="text-[10px] mt-0.5 opacity-80">
                      {isEn
                        ? 'Each new reading appends a new row (e.g. SWRO log).'
                        : 'كل قراءة جديدة تُضاف كصف جديد (مثل جدول SWRO).'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEntryMode('rows');
                      if (!paramColId && columns[0]) setParamColId(columns[0].id);
                    }}
                    className={`p-2.5 rounded-xl border transition ${isRtl ? 'text-right' : 'text-left'}`}
                    style={
                      entryMode === 'rows'
                        ? { backgroundColor: `${accentColor}22`, borderColor: accentColor, color: textCol }
                        : { backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }
                    }
                  >
                    <div className="text-xs font-bold">{isEn ? 'From Row Parameters' : 'من صفوف العناصر / البراميترات'}</div>
                    <div className="text-[10px] mt-0.5 opacity-80">
                      {isEn
                        ? 'Each new reading adds a new timestamp column (e.g. Veolia log).'
                        : 'كل قراءة جديدة تُضاف كعمود وقت جديد (مثل جدول Veolia).'}
                    </div>
                  </button>
                </div>

                {entryMode === 'rows' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[11px] font-medium mb-1" style={{ color: textCol }}>
                        {isEn ? 'Parameter Name Column' : 'عمود أسماء العناصر (التي ستظهر كحقول إدخال)'}
                      </label>
                      <select
                        value={paramColId || columns[0]?.id || ''}
                        onChange={(e) => setParamColId(e.target.value)}
                        className="w-full rounded-lg px-2.5 py-1.5 text-xs border"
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
                      <label className="block text-[11px] font-medium mb-1" style={{ color: textCol }}>
                        {isEn ? 'Unit Column (optional)' : 'عمود الوحدة (اختياري)'}
                      </label>
                      <select
                        value={unitColId}
                        onChange={(e) => setUnitColId(e.target.value)}
                        className="w-full rounded-lg px-2.5 py-1.5 text-xs border"
                        style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                      >
                        <option value="">{isEn ? 'No unit column' : 'بدون عمود وحدة'}</option>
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
                )}
              </div>

              {/* Lock Structure Option */}
              <label
                className="flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <div className="flex items-center gap-2.5">
                  <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold" style={{ color: textCol }}>
                      {isEn ? 'Lock Table Structure inside Departments' : 'حماية هيكل البنود والأعمدة داخل الأقسام'}
                    </div>
                    <div className="text-[10px]" style={{ color: mutedCol }}>
                      {isEn
                        ? 'Prevents operators from switching entry mode or altering template layout during daily readings.'
                        : 'يمنع تغيير نمط الجدول أو تعديل بنوده أثناء تسجيل القراءات اليومية داخل القسم.'}
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={lockStructure}
                  onChange={(e) => setLockStructure(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded shrink-0"
                />
              </label>

              {/* Columns Editor */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold" style={{ color: accentColor }}>
                      {isEn ? 'Columns, Types, Min/Max Alerts & Formulas' : 'تسمية الأعمدة وأنواعها وحدود التنبيه والمعادلات'}
                    </label>
                    <p className="text-[10px]" style={{ color: mutedCol }}>
                      {isEn ? 'Click a formula field below, then tap column chips to build equations automatically.' : 'اضغط داخل خانة المعادلة ثم اضغط على أزرار الأعمدة والعمليات بالأسفل لتكوين المعادلة بسهولة.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddColumn}
                    className="btn-accent px-3 py-1.5 rounded-lg text-xs font-bold hover:opacity-90"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    {isEn ? '+ Add Column' : '+ إضافة عمود'}
                  </button>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto px-1">
                  {columns.map((col, index) => (
                    <div
                      key={col.id}
                      className="flex flex-wrap lg:flex-nowrap items-center gap-2 p-2.5 rounded-xl border"
                      style={{
                        backgroundColor: cardAltBg,
                        borderColor: focusedFormulaColIdx === index ? accentColor : borderCol,
                      }}
                    >
                      <span className="text-[10px] font-mono shrink-0 w-14 truncate" style={{ color: mutedCol }}>
                        {col.id}
                      </span>
                      <input
                        type="text"
                        value={col.name}
                        onChange={(e) => {
                          const updated = columns.map((c, i) => (i === index ? { ...c, name: e.target.value } : c));
                          setColumns(updated);
                        }}
                        placeholder={isEn ? 'Column name' : 'اسم العمود'}
                        className="flex-1 min-w-[115px] border rounded-lg px-2 py-1.5 text-xs"
                        style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                      />
                      <select
                        value={col.type}
                        onChange={(e) => {
                          const nextType = e.target.value as 'number' | 'text';
                          const updated = columns.map((c, i) => (i === index ? { ...c, type: nextType } : c));
                          setColumns(updated);
                        }}
                        className="border rounded-lg px-2 py-1.5 text-xs"
                        style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                      >
                        <option value="number">{isEn ? 'Number' : 'رقمي'}</option>
                        <option value="text">{isEn ? 'Text' : 'نص'}</option>
                      </select>
                      {col.type === 'number' && (
                        <>
                          <input
                            type="number"
                            step="any"
                            value={col.min ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw === '' ? undefined : Number(raw);
                              const updated = columns.map((c, i) =>
                                i === index ? { ...c, min: Number.isFinite(val) ? val : undefined } : c
                              );
                              setColumns(updated);
                            }}
                            placeholder={isEn ? 'Min' : 'أدنى'}
                            title={isEn ? 'Minimum safe limit (optional)' : 'الحد الأدنى الآمن (اختياري)'}
                            className="w-16 border rounded-lg px-1.5 py-1.5 text-[11px]"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                          />
                          <input
                            type="number"
                            step="any"
                            value={col.max ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw === '' ? undefined : Number(raw);
                              const updated = columns.map((c, i) =>
                                i === index ? { ...c, max: Number.isFinite(val) ? val : undefined } : c
                              );
                              setColumns(updated);
                            }}
                            placeholder={isEn ? 'Max' : 'أقصى'}
                            title={isEn ? 'Maximum safe limit (optional)' : 'الحد الأقصى الآمن (اختياري)'}
                            className="w-16 border rounded-lg px-1.5 py-1.5 text-[11px]"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                          />
                        </>
                      )}
                      <input
                        type="text"
                        value={col.formula || ''}
                        onFocus={() => setFocusedFormulaColIdx(index)}
                        onChange={(e) => {
                          const updated = columns.map((c, i) => (i === index ? { ...c, formula: e.target.value } : c));
                          setColumns(updated);
                          setRows((prev) => prev.map((r) => applyFormulasToRow(r, updated)));
                        }}
                        placeholder={isEn ? 'Formula (optional)' : 'معادلة (اختياري)'}
                        className="w-36 sm:w-40 border rounded-lg px-2 py-1.5 text-amber-500 text-xs font-mono"
                        style={{ backgroundColor: cardBg, borderColor: borderCol }}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveColumn(col.id)}
                        className="text-rose-500 hover:opacity-80 p-1"
                        title={isEn ? 'Remove column' : 'حذف العمود'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Visual Formula Builder Chips */}
                {(() => {
                  const targetIdx =
                    focusedFormulaColIdx !== null && columns[focusedFormulaColIdx]
                      ? focusedFormulaColIdx
                      : columns.findIndex((c) => c.formula) !== -1
                      ? columns.findIndex((c) => c.formula)
                      : Math.max(0, columns.length - 1);
                  const targetCol = columns[targetIdx];
                  if (!targetCol) return null;

                  const appendToken = (token: string) => {
                    const updated = columns.map((c, i) => {
                      if (i !== targetIdx) return c;
                      const prev = (c.formula || '').trim();
                      return {
                        ...c,
                        type: 'number' as const,
                        formula: prev ? `${prev} ${token}` : token,
                      };
                    });
                    setFocusedFormulaColIdx(targetIdx);
                    setColumns(updated);
                    setRows((prev) => prev.map((r) => applyFormulasToRow(r, updated)));
                  };

                  return (
                    <div
                      className="p-2.5 rounded-xl border space-y-2"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-amber-400">
                          {isEn
                            ? `Visual Formula Builder → [${targetCol.id}] ${targetCol.name}`
                            : `باني المعادلات المرئي ← [${targetCol.id}] ${targetCol.name}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = columns.map((c, i) => (i === targetIdx ? { ...c, formula: '' } : c));
                            setColumns(updated);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded border hover:opacity-80"
                          style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
                        >
                          {isEn ? 'Clear Formula' : 'مسح المعادلة'}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {columns
                          .filter((c) => c.id !== targetCol.id)
                          .map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => appendToken(c.id)}
                              className="px-2 py-1 rounded-lg text-[10px] font-mono border transition hover:opacity-85"
                              style={{ backgroundColor: cardBg, borderColor: `${accentColor}55`, color: accentColor }}
                              title={c.name}
                            >
                              {c.id} ({c.name.slice(0, 12)})
                            </button>
                          ))}
                        <span className="mx-1 opacity-40">|</span>
                        {['+', '-', '*', '/', '(', ')'].map((op) => (
                          <button
                            key={op}
                            type="button"
                            onClick={() => appendToken(op)}
                            className="w-7 h-6 rounded-lg text-xs font-bold border transition hover:opacity-85"
                            style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                          >
                            {op}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Rows Data Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold" style={{ color: accentColor }}>
                    {isEn ? `Default Data Rows (${rows.length})` : `صفوف البيانات الافتراضية (${rows.length} صف)`}
                  </label>
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="btn-accent px-3 py-1.5 rounded-lg text-xs font-bold hover:opacity-90"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    {isEn ? '+ Add Row' : '+ إضافة صف جديد'}
                  </button>
                </div>
                <div className="overflow-x-auto max-h-64 rounded-xl border" style={{ borderColor: borderCol }}>
                  <table className={`w-full text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                    <thead className="sticky top-0" style={{ backgroundColor: cardAltBg, color: mutedCol }}>
                      <tr>
                        {columns.map((c) => (
                          <th key={c.id} className="p-2 whitespace-nowrap">
                            {c.name}
                            {c.formula && (
                              <span className="block text-[9px] text-amber-500">
                                {isEn ? 'Auto' : 'تلقائي'}
                              </span>
                            )}
                          </th>
                        ))}
                        <th className="p-2 whitespace-nowrap">{isEn ? 'Action' : 'إجراء'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: borderCol }}>
                      {rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {columns.map((c) => (
                            <td key={c.id} className="p-2">
                              <input
                                type={c.type === 'number' ? 'number' : 'text'}
                                step={c.type === 'number' ? 'any' : undefined}
                                value={row[c.id] ?? ''}
                                onChange={(e) => handleUpdateCell(rIdx, c, e.target.value)}
                                className="w-full min-w-[90px] border rounded px-2 py-1 text-xs"
                                style={{
                                  backgroundColor: cardBg,
                                  borderColor: c.formula ? '#d97706' : borderCol,
                                  color: c.formula ? '#f59e0b' : textCol,
                                }}
                              />
                            </td>
                          ))}
                          <td className="p-2">
                            <button
                              type="button"
                              onClick={() => setRows(rows.filter((_, i) => i !== rIdx))}
                              className="text-rose-500 hover:opacity-80 text-xs"
                            >
                              {isEn ? 'Delete' : 'حذف'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: borderCol }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowBuilder(false);
                    setEditingRoTplId(null);
                  }}
                  className="px-4 py-2 text-xs font-medium rounded-xl border transition"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  className="btn-accent px-5 py-2 text-xs font-bold rounded-xl shadow flex items-center gap-2 hover:opacity-90 transition"
                  style={{ backgroundColor: accentColor, color: accentText }}
                  data-keep-white="true"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {editingRoTplId
                      ? isEn ? 'Save Template Changes' : 'حفظ تعديلات القالب'
                      : editingTable
                      ? isEn ? 'Save Table Changes' : 'حفظ تعديلات الجدول'
                      : isEn ? 'Save Table' : 'حفظ الجدول'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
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
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
            <div
              className="border rounded-2xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

      {/* RO 500 Template Preview Modal */}
      {previewRoTplId && (() => {
        const tpl = roTemplates.find((t) => t.id === previewRoTplId);
        if (!tpl) return null;
        const catMeta =
          RO_TEMPLATE_CATEGORIES.find((c) => c.id === tpl.categoryId) || RO_TEMPLATE_CATEGORIES[0];
        const displayTitle = isEn ? tpl.titleEn : tpl.titleAr;
        const displayDesc = isEn ? tpl.descEn : tpl.descAr;
        const safeCols = tpl.columns;
        const safeRows = tpl.rows.map((r) => applyFormulasToRow({ ...r }, safeCols));
        const selectedDeploy = roDeployTargetById[tpl.id] || tpl.suggestedDeptId;

        return (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
            <div
              className="border rounded-2xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
              style={{ backgroundColor: cardBg, borderColor: `${catMeta.badgeColor}66` }}
            >
              <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: borderCol }}>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border"
                      style={{
                        backgroundColor: `${catMeta.badgeColor}20`,
                        borderColor: `${catMeta.badgeColor}55`,
                        color: catMeta.badgeColor,
                      }}
                    >
                      {tpl.id.toUpperCase()}
                    </span>
                    <span className="text-[11px] font-semibold" style={{ color: catMeta.badgeColor }}>
                      {isEn ? catMeta.nameEn : catMeta.nameAr}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded text-[10px] border"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                    >
                      {tpl.entryMode === 'rows'
                        ? isEn ? 'Matrix Entry' : 'نظام المصفوفة'
                        : isEn ? 'Column Entry' : 'نظام الأعمدة'}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold" style={{ color: textCol }}>
                    {displayTitle}
                  </h3>
                  <p className="text-xs" style={{ color: mutedCol }}>
                    {displayDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewRoTplId(null)}
                  className="p-1.5 rounded-lg opacity-80 hover:opacity-100"
                  style={{ color: mutedCol }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Full Table Preview */}
              <div className="overflow-x-auto max-h-[48vh] rounded-xl border" style={{ borderColor: borderCol }}>
                <table className={`w-full text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                  <thead className="sticky top-0" style={{ backgroundColor: cardAltBg, color: mutedCol }}>
                    <tr>
                      {safeCols.map((c) => (
                        <th key={c.id} className="p-2.5 font-bold whitespace-nowrap border-b" style={{ borderColor: borderCol }}>
                          <div>{c.name}</div>
                          {c.formula && (
                            <span className="block text-[10px] font-mono text-amber-400 mt-0.5">
                              {isEn ? 'Formula:' : 'معادلة:'} {c.formula}
                            </span>
                          )}
                          {(c.min !== undefined || c.max !== undefined) && (
                            <span className="block text-[10px] text-emerald-400 mt-0.5">
                              {isEn ? 'Safe:' : 'الحد الآمن:'} {c.min ?? '—'} .. {c.max ?? '—'}
                            </span>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: borderCol, color: textCol }}>
                    {safeRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {safeCols.map((c) => {
                          const rawCell = row[c.id];
                          const numCell =
                            c.type === 'number' && rawCell !== '' && rawCell !== null && rawCell !== undefined
                              ? Number(rawCell)
                              : NaN;
                          const outOfRange =
                            c.type === 'number' &&
                            Number.isFinite(numCell) &&
                            ((typeof c.min === 'number' && numCell < c.min) ||
                              (typeof c.max === 'number' && numCell > c.max));
                          return (
                            <td
                              key={c.id}
                              className="p-2.5 whitespace-nowrap"
                              style={
                                outOfRange
                                  ? { backgroundColor: 'rgba(225, 29, 72, 0.14)', color: '#fb7185', fontWeight: 700 }
                                  : undefined
                              }
                            >
                              {rawCell !== undefined && rawCell !== null && rawCell !== '' ? String(rawCell) : '—'}
                              {outOfRange && ' ⚠'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Footer Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: borderCol }}>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenRoTemplateEditor(tpl)}
                    className="px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition hover:opacity-90"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>{isEn ? 'Edit Template' : 'تعديل القالب'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPreviewRoTplId(null);
                      setRenamingRoTplId(tpl.id);
                      setRenameRoDraft(displayTitle);
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition hover:opacity-90"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    <Tag className="w-4 h-4 text-amber-400" />
                    <span>{isEn ? 'Rename' : 'تسمية'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportCustomTableToExcel(displayTitle, safeCols, safeRows)}
                    className="px-3 py-2 rounded-xl text-xs font-bold border border-emerald-700/50 bg-emerald-600/15 text-emerald-400 hover:bg-emerald-600/25 transition flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isEn ? 'Download Excel' : 'تنزيل Excel'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteRoTemplate(tpl)}
                    className="px-3 py-2 rounded-xl text-xs font-bold border border-rose-500/40 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition flex items-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isEn ? 'Delete' : 'حذف'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selectedDeploy}
                    onChange={(e) =>
                      setRoDeployTargetById((prev) => ({ ...prev, [tpl.id]: e.target.value }))
                    }
                    className="rounded-xl px-2.5 py-2 text-xs border focus:outline-none"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                  >
                    <option value="warehouse">{isEn ? 'Active Warehouse' : 'مخزن الجداول النشطة'}</option>
                    <option value="all">{isEn ? 'All Departments' : 'جميع الأقسام'}</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} - {getDeptDisplayName(d, lang)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      handleDeployRoTemplate(tpl, selectedDeploy);
                      setPreviewRoTplId(null);
                    }}
                    className="btn-accent px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 hover:opacity-90 transition shrink-0"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isEn ? 'Deploy Now' : 'إنزال للقسم'}</span>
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
