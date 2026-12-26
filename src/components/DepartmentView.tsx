import React, { useEffect, useRef, useState } from 'react';
import {
  Department,
  DepartmentThresholds,
  MeterReading,
  MetricKey,
  MetricThreshold,
  User,
  CustomTable,
  TableColumn,
  ShiftHandover,
  PlantAlert,
  WorkOrder,
  AiBrainState,
} from '../types';
import { DepartmentChartsPanel } from './DepartmentChartsPanel';
import { ShiftHandoverPanel } from './ShiftHandoverPanel';
import { OperatorReadingConsole } from './OperatorReadingConsole';
import {
  Camera,
  Plus,
  FileSpreadsheet,
  FileText,
  Sparkles,
  CheckCircle,
  CheckCircle2,
  Activity,
  Loader2,
  Download,
  Archive,
  AlertCircle,
  AlertTriangle,
  Clock,
  Lock,
  User as UserIcon,
  X,
  Edit3,
  Check,
  TrendingUp,
  ClipboardCheck,
  Volume2,
  Wrench,
  ImagePlus,
  Trash2,
  RefreshCw,
  Gauge,
  Monitor,
  Upload,
} from 'lucide-react';
import {
  applyFormulasToRow,
  exportCustomTableToExcel,
  exportToExcel,
  exportToPDF,
  isTimeColumnMeta,
  playAlertSound,
  resolveTableEntryConfig,
  unlockAudio,
} from '../utils/plantUtils';
import {
  AiAnalysisApiResponse,
  ProcessedAiInspection,
  TableFieldSpec,
  compressMeterImageDataUrl,
  mapAndValidateAiInspection,
} from '../utils/aiMeterMapper';
import { buildAiKnowledgePromptContext } from '../utils/plantIntelligence';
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
  canManageDepartment?: boolean;
  canEditDepartmentImage?: boolean;
  onRenameDepartment?: (newName: string) => void;
  onUpdateDepartmentImage?: (imageDataUrl?: string) => void;
  thresholds?: DepartmentThresholds;
  onUpdateThreshold?: (deptId: string, metric: MetricKey, next: MetricThreshold) => void;
  handovers?: ShiftHandover[];
  onCreateHandover?: (data: Omit<ShiftHandover, 'id' | 'status' | 'createdAt'>) => void;
  onAcceptHandover?: (handoverId: string, acceptedBy: string, acceptedNote?: string) => void;
  onCreateWorkOrder?: (order: Omit<WorkOrder, 'id' | 'status' | 'createdAt'>) => void;
  onPushAlert?: (alert: Omit<PlantAlert, 'id' | 'timestamp'>) => void;
  currentUserName?: string;
  aiEnabled?: boolean;
  aiBrain?: AiBrainState;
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
  canManageDepartment = false,
  canEditDepartmentImage = false,
  onRenameDepartment,
  onUpdateDepartmentImage,
  thresholds = {},
  onUpdateThreshold,
  handovers = [],
  onCreateHandover,
  onAcceptHandover,
  onCreateWorkOrder,
  onPushAlert,
  currentUserName,
  aiEnabled = true,
  aiBrain,
  lang = 'ar',
}) => {
  const [deptSubTab, setDeptSubTab] = useState<'operations' | 'charts' | 'handover'>('operations');
  const [opsViewMode, setOpsViewMode] = useState<'both' | 'entry' | 'log'>('both');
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

  const [selectedUnit, setSelectedUnit] = useState<number | null>(() =>
    department.unitCount > 1 ? null : 1
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any>(null);
  const [aiInspection, setAiInspection] = useState<ProcessedAiInspection | null>(null);
  const [autoInsertAi, setAutoInsertAi] = useState<boolean>(true);
  const [workOrderCreatedForScan, setWorkOrderCreatedForScan] = useState<boolean>(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isRenamingDept, setIsRenamingDept] = useState(false);
  const [renameDraft, setRenameDraft] = useState(department.name);
  const [captureTarget, setCaptureTarget] = useState<'meter' | 'screen'>('meter');
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [matchedFieldsCount, setMatchedFieldsCount] = useState<number>(0);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const deptImageInputRef = useRef<HTMLInputElement | null>(null);

  const handleDeptImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEditDepartmentImage || !onUpdateDepartmentImage) return;
    if (!file.type.startsWith('image/')) {
      setInlineError(isEn ? 'Please select a valid image file.' : 'يرجى اختيار ملف صورة صالح.');
      window.setTimeout(() => setInlineError(null), 2800);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setInlineError(isEn ? 'Failed to read the selected image.' : 'تعذّر قراءة الصورة المختارة.');
      window.setTimeout(() => setInlineError(null), 2800);
    };
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => {
        onUpdateDepartmentImage(rawDataUrl);
        setSuccessNotice(isEn ? 'Unit image updated.' : 'تم تحديث صورة الوحدة بنجاح.');
        window.setTimeout(() => setSuccessNotice(null), 2200);
      };
      img.onload = () => {
        try {
          const maxSide = 420;
          let { width, height } = img;
          if (width > maxSide || height > maxSide) {
            const ratio = Math.min(maxSide / width, maxSide / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            onUpdateDepartmentImage(rawDataUrl);
          } else {
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', 0.72);
            onUpdateDepartmentImage(compressed);
          }
          setSuccessNotice(isEn ? 'Unit image updated.' : 'تم تحديث صورة الوحدة بنجاح.');
          window.setTimeout(() => setSuccessNotice(null), 2200);
        } catch {
          onUpdateDepartmentImage(rawDataUrl);
          setSuccessNotice(isEn ? 'Unit image updated.' : 'تم تحديث صورة الوحدة بنجاح.');
          window.setTimeout(() => setSuccessNotice(null), 2200);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const [status, setStatus] = useState<'normal' | 'warning' | 'critical'>('normal');
  const [notes, setNotes] = useState<string>('');
  const [recordedBy, setRecordedBy] = useState<string>(
    currentUserName || users[0]?.name || (isEn ? 'Shift Engineer' : 'مهندس المناوبة')
  );

  useEffect(() => {
    if (currentUserName && currentUserName.trim()) {
      setRecordedBy(currentUserName.trim());
    }
  }, [currentUserName]);

  const deptReadings = (Array.isArray(readings) ? readings : []).filter(
    (r) => !!r && typeof r === 'object' && r.departmentId === department.id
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
    setSelectedUnit(department.unitCount > 1 ? null : 1);
    setInlineError(null);
    setAiInspection(null);
    setAiAnalysisResult(null);
    setCapturedPreview(null);
    setWorkOrderCreatedForScan(false);
    setIsRenamingDept(false);
    setRenameDraft(department.name);
  }, [department.id, department.name, department.unitCount]);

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
              unit: unitVal || undefined,
              type: 'number' as const,
            };
          })
          .filter(
            (p): p is { key: string; rowIdx: number; label: string; unit: string | undefined; type: 'number' } =>
              p !== null
          )
      : activeCols
          .filter((c) => !isTimeColumn(c) && !c.formula)
          .map((c) => ({
            key: c.id,
            rowIdx: -1,
            label: c.name,
            unit: undefined,
            type: c.type,
            min: c.min,
            max: c.max,
          }))
    : [];

  const tableFieldsSpec: TableFieldSpec[] = tableParameters.map((p) => ({
    key: p.key,
    label: p.label,
    unit: p.unit,
    type: p.type,
    min: 'min' in p ? p.min : undefined,
    max: 'max' in p ? p.max : undefined,
  }));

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

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  useEffect(() => {
    if (!cameraOpen) {
      stopCameraStream();
      return;
    }
    let cancelled = false;
    const startCamera = async () => {
      setCameraError(null);
      stopCameraStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          isEn
            ? 'Direct camera stream is unavailable here. Use the device camera button below.'
            : 'الكاميرا المباشرة غير مدعومة في هذا المتصفح. يمكنك استخدام كاميرا الجهاز مباشرة.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: cameraFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            isEn
              ? 'Camera permission denied or unavailable. Use the device camera or upload a photo.'
              : 'تعذر الوصول للكاميرا المباشرة (تحقق من الإذن). يمكنك استخدام كاميرا الجهاز أو رفع صورة.'
          );
        }
      }
    };
    void startCamera();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraOpen, cameraFacing, isEn]);

  const notifyFaultSideEffects = (
    level: 'warning' | 'critical' | 'normal',
    titleText: string,
    bodyText: string
  ) => {
    if (soundEnabled) {
      if (level === 'critical' || level === 'warning') {
        playAlertSound(level);
      } else {
        playAlertSound('success');
      }
    }
    if ((level === 'critical' || level === 'warning') && typeof navigator !== 'undefined') {
      try {
        navigator.vibrate?.(level === 'critical' ? [300, 120, 300, 120, 400] : [200, 100, 200]);
      } catch {
        // ignore vibration unsupported
      }
    }
    if (
      (level === 'critical' || level === 'warning') &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(titleText, { body: bodyText });
      } catch {
        // ignore notification errors in constrained frames
      }
    }
  };

  const commitReadingEntry = (opts: {
    values: Record<string, string>;
    unit: number | null;
    entryStatus: 'normal' | 'warning' | 'critical';
    entryNotes: string;
    aiData?: AiAnalysisApiResponse | null;
    fromAiAutoInsert?: boolean;
    skipSound?: boolean;
  }): { saved: boolean; timeLabel?: string; unitLabel?: string; tableTitle?: string } => {
    const {
      values,
      unit,
      entryStatus,
      entryNotes,
      aiData,
      fromAiAutoInsert = false,
      skipSound = false,
    } = opts;

    const enteredEntries = Object.entries(values).filter(([, v]) => String(v ?? '').trim() !== '');
    const entryTimeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entryMemberName = recordedBy.trim() || (isEn ? 'Unspecified' : 'غير محدد');
    const unitLabel =
      department.unitCount > 1 && unit !== null
        ? isEn
          ? `Unit #${unit}`
          : `وحدة #${unit}`
        : undefined;

    if (activeTable && onUpdateCustomTable && enteredEntries.length > 0) {
      if (isRowParamTable) {
        const updatedCols = [...activeCols];
        const matchName = unitLabel ? `${entryTimeLabel} · ${unitLabel}` : entryTimeLabel;
        const existingIdx = updatedCols.findIndex(
          (c) => !baseColSet.has(c.id) && c.name === matchName
        );
        let targetColId: string;
        if (existingIdx !== -1) {
          targetColId = updatedCols[existingIdx].id;
          updatedCols[existingIdx] = {
            ...updatedCols[existingIdx],
            recordedBy: entryMemberName,
            recordedAt: entryTimeLabel,
            ...(unitLabel ? { recordedUnit: unitLabel } : {}),
          };
        } else {
          targetColId = `t_${Date.now().toString().slice(-6)}`;
          updatedCols.push({
            id: targetColId,
            name: matchName,
            type: 'number',
            recordedBy: entryMemberName,
            recordedAt: entryTimeLabel,
            ...(unitLabel ? { recordedUnit: unitLabel } : {}),
          });
        }
        const updatedRows = activeRows.map((row, rIdx) => {
          const key = `row_${rIdx}`;
          const rawVal = values[key];
          if (rawVal !== undefined && String(rawVal).trim() !== '') {
            const parsed = parseFloat(String(rawVal));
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
          ...(unitLabel ? { _recordedUnit: unitLabel } : {}),
        };
        activeCols.forEach((col) => {
          if (isTimeColumn(col)) {
            newRow[col.id] = entryTimeLabel;
          } else if (values[col.id] !== undefined && String(values[col.id]).trim() !== '') {
            newRow[col.id] =
              col.type === 'number'
                ? parseFloat(String(values[col.id])) || 0
                : values[col.id];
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
    }

    const summaryText = enteredEntries
      .map(([k, v]) => `${tableParameters.find((p) => p.key === k)?.label || k}: ${v}`)
      .join(' | ');

    const std = aiData?.readings;
    const prefix = activeTable ? `[${activeTable.title}] ` : '';
    const composedNotes = `${prefix}${fromAiAutoInsert ? (isEn ? '[AI Camera] ' : '[كاميرا AI] ') : ''}${
      entryNotes ? `${entryNotes}${summaryText ? ' • ' : ''}` : ''
    }${summaryText}`.trim();

    onAddReading({
      departmentId: department.id,
      unitIndex: department.unitCount > 1 && unit !== null ? unit : undefined,
      recordedBy: entryMemberName,
      pressure: std?.pressure ?? undefined,
      flow: std?.flow ?? undefined,
      tds: std?.tds ?? undefined,
      ph: std?.ph ?? undefined,
      temperature: std?.temperature ?? undefined,
      power: std?.power ?? undefined,
      recovery: std?.recovery ?? undefined,
      status: entryStatus,
      notes: composedNotes || (isEn ? 'AI meter reading logged' : 'قراءة مسجلة بالذكاء الاصطناعي'),
      aiAnalyzed: Boolean(aiData || aiAnalysisResult),
      aiRecommendations: aiData?.recommendations || aiAnalysisResult?.recommendations,
    });

    if (!skipSound && soundEnabled && entryStatus !== 'normal') {
      playAlertSound(entryStatus);
    }

    setSuccessNotice(
      activeTable
        ? isEn
          ? `${fromAiAutoInsert ? 'AI auto-logged' : 'Saved'} reading${unitLabel ? ` (${unitLabel})` : ''} to "${activeTable.title}" at ${entryTimeLabel}`
          : `تم ${fromAiAutoInsert ? 'الاستخراج والإدخال التلقائي في' : 'حفظ القراءة في'} "${activeTable.title}"${unitLabel ? ` (${unitLabel})` : ''} بنجاح الساعة ${entryTimeLabel}`
        : isEn
        ? `Logged ${deptName} reading at ${entryTimeLabel}`
        : `تم تسجيل قراءة ${deptName} بنجاح الساعة ${entryTimeLabel}`
    );
    window.setTimeout(() => setSuccessNotice(null), 4500);

    return {
      saved: true,
      timeLabel: entryTimeLabel,
      unitLabel,
      tableTitle: activeTable?.title || deptName,
    };
  };

  const handleCreateFaultWorkOrder = (inspectionArg?: ProcessedAiInspection | null) => {
    const target = inspectionArg || aiInspection;
    if (!target || !onCreateWorkOrder || workOrderCreatedForScan) return;
    const faultList = target.allFaults;
    const unitNum =
      department.unitCount > 1 && selectedUnit !== null
        ? selectedUnit
        : target.raw.detectedUnitIndex || undefined;
    const title =
      target.raw.recommendedWorkOrderTitle ||
      (isEn
        ? `AI Fault Alert — ${deptName}${unitNum ? ` (Unit #${unitNum})` : ''}`
        : `بلاغ عطل مكتشف بالذكاء الاصطناعي — ${deptName}${unitNum ? ` (وحدة #${unitNum})` : ''}`);

    const metersDesc = target.raw.detectedMeters
      .map((m) => `${m.label}: ${m.value}${m.unit ? ` ${m.unit}` : ''}`)
      .join(' | ');
    const descriptionParts = [
      faultList.length > 0 ? `${isEn ? 'Detected Faults' : 'الأعطال المكتشفة'}: ${faultList.join(' • ')}` : '',
      metersDesc ? `${isEn ? 'Readings' : 'القراءات'}: ${metersDesc}` : '',
      target.raw.notes ? `${isEn ? 'Observation' : 'الملاحظة'}: ${target.raw.notes}` : '',
      target.raw.recommendations ? `${isEn ? 'Recommendation' : 'التوصية'}: ${target.raw.recommendations}` : '',
    ].filter(Boolean);

    onCreateWorkOrder({
      departmentId: department.id,
      unitIndex: unitNum,
      title,
      description: descriptionParts.join('\n'),
      severity: target.finalStatus === 'critical' ? 'critical' : 'high',
      reportedBy: recordedBy.trim() || currentUserName || 'RO. KABO AI',
      imageDataUrl: capturedPreview || undefined,
    });

    setWorkOrderCreatedForScan(true);
    setSuccessNotice(
      isEn
        ? 'Fault Work Order created and sent to Maintenance.'
        : 'تم إنشاء بلاغ عطل فوري وإرساله لقسم الأعطال والصيانة.'
    );
    window.setTimeout(() => setSuccessNotice(null), 4000);
  };

  const analyzeImageBase64 = async (base64Image: string) => {
    const compressed = await compressMeterImageDataUrl(base64Image, 1280, 0.85);
    setCapturedPreview(compressed);
    setAnalyzingImage(true);
    setAiAnalysisResult(null);
    setAiInspection(null);
    setWorkOrderCreatedForScan(false);
    setMatchedFieldsCount(0);
    setInlineError(null);

    const targetLabel =
      captureTarget === 'screen'
        ? isEn
          ? `Control Screen / PLC / HMI (${activeTable?.title || deptName})`
          : `شاشة التحكم PLC/HMI (${activeTable?.title || deptName})`
        : isEn
        ? `Gauge / Meter (${activeTable?.title || (selectedUnit ? `Unit #${selectedUnit}` : deptName)})`
        : `عداد قياس (${activeTable?.title || (selectedUnit ? `وحدة #${selectedUnit}` : deptName)})`;

    try {
      const res = await fetch('/api/gemini/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: compressed,
          department: deptName,
          departmentId: department.id,
          meterType: targetLabel,
          unitCount: department.unitCount,
          selectedUnit,
          tableTitle: activeTable?.title || '',
          tableFields: tableFieldsSpec,
          thresholds: thresholds[department.id] || {},
          aiKnowledgeContext: aiBrain
            ? buildAiKnowledgePromptContext(aiBrain, department.id)
            : undefined,
          lang,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'AI analysis error');
      }

      const apiResult = data as AiAnalysisApiResponse;
      setAiAnalysisResult(apiResult);

      const processed = mapAndValidateAiInspection({
        apiResult,
        existingInputs: tableInputValues,
        tableFields: tableFieldsSpec,
        departmentId: department.id,
        thresholds,
        lang,
      });

      // Auto-select unit if multi-unit department detected unit clearly from image
      let resolvedUnit = selectedUnit;
      if (
        department.unitCount > 1 &&
        resolvedUnit === null &&
        apiResult.detectedUnitIndex &&
        apiResult.detectedUnitIndex >= 1 &&
        apiResult.detectedUnitIndex <= department.unitCount
      ) {
        resolvedUnit = apiResult.detectedUnitIndex;
        setSelectedUnit(resolvedUnit);
      }

      setMatchedFieldsCount(processed.matchedCount);
      setStatus(processed.finalStatus);

      const faultSummaryLine =
        processed.allFaults.length > 0
          ? `[${isEn ? 'Faults' : 'أعطال'}: ${processed.allFaults.join(' • ')}]`
          : '';
      const combinedNotes = [apiResult.notes, faultSummaryLine].filter(Boolean).join(' ').trim();
      if (combinedNotes) {
        setNotes(combinedNotes);
      }

      const hasStdNumeric = Object.values(apiResult.readings || {}).some(
        (v) => typeof v === 'number' && Number.isFinite(v)
      );
      const canAutoSaveNow =
        autoInsertAi &&
        canCreateReading &&
        (department.unitCount <= 1 || resolvedUnit !== null) &&
        ((Boolean(activeTable && onUpdateCustomTable) && processed.matchedCount > 0) ||
          (!activeTable && hasStdNumeric));

      if (canAutoSaveNow) {
        const resultMeta = commitReadingEntry({
          values: processed.mergedInputValues,
          unit: resolvedUnit,
          entryStatus: processed.finalStatus,
          entryNotes: combinedNotes,
          aiData: apiResult,
          fromAiAutoInsert: true,
          skipSound: true,
        });
        processed.autoSaved = resultMeta.saved;
        processed.autoSavedAt = resultMeta.timeLabel;
        processed.autoSavedTableTitle = resultMeta.tableTitle;
        processed.autoSavedUnitLabel = resultMeta.unitLabel;
        // Keep form ready for next capture
        setTableInputValues({});
        setNotes('');
        setStatus('normal');
      } else {
        // Populate form fields for operator review / unit selection
        setTableInputValues(processed.mergedInputValues);
        if (department.unitCount > 1 && resolvedUnit === null && processed.matchedCount > 0) {
          processed.pendingUnitSelection = true;
          if (opsViewMode === 'log') {
            setOpsViewMode('both');
          }
        }
        // Push instant PlantAlert immediately if not auto-saved (so alert bell + cloud sync notify right away)
        if (processed.finalStatus !== 'normal' || processed.allFaults.length > 0) {
          const fallbackDetails =
            processed.allFaults.join(' • ') ||
            apiResult.notes ||
            (isEn ? 'Anomaly detected during AI meter scan' : 'تم رصد عطل أو قراءة غير طبيعية عبر كاميرا الذكاء الاصطناعي');
          onPushAlert?.({
            departmentId: department.id,
            level: processed.finalStatus === 'critical' ? 'critical' : 'warning',
            message: `${isEn ? 'AI Fault Alert in' : 'تنبيه عطل AI في'} ${deptName}${
              resolvedUnit ? ` (${isEn ? `Unit #${resolvedUnit}` : `وحدة #${resolvedUnit}`})` : ''
            }: ${fallbackDetails}`,
            resolved: false,
          });
        }
      }

      setAiInspection(processed);

      // Instant audio, haptic & browser notification when fault detected (or success chime on normal auto-log)
      const alertTitle =
        processed.finalStatus === 'critical'
          ? isEn ? `CRITICAL FAULT: ${deptName}` : `عطل حرج مكتشف: ${deptName}`
          : processed.finalStatus === 'warning'
          ? isEn ? `Warning Alert: ${deptName}` : `تحذير تشغيلي: ${deptName}`
          : isEn ? `Auto-logged: ${deptName}` : `تم الإدخال التلقائي: ${deptName}`;
      const alertBody =
        processed.allFaults[0] || apiResult.notes || (isEn ? 'Meter inspection completed' : 'اكتمل فحص العداد');

      if (processed.finalStatus !== 'normal' || processed.autoSaved) {
        notifyFaultSideEffects(processed.finalStatus, alertTitle, alertBody);
      }
    } catch (err: any) {
      console.error('Image analysis failed:', err);
      setInlineError(
        err?.message ||
          (isEn
            ? 'AI image analysis failed. Please try again.'
            : 'فشل تحليل الصورة بالذكاء الاصطناعي. يرجى المحاولة مرة أخرى.')
      );
    } finally {
      setAnalyzingImage(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    void unlockAudio();
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        void analyzeImageBase64(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCaptureFrame = () => {
    void unlockAudio();
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    const maxWidth = 1280;
    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setCameraOpen(false);
    stopCameraStream();
    void analyzeImageBase64(dataUrl);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTable || !onUpdateCustomTable) return;

    if (department.unitCount > 1 && selectedUnit === null) {
      setInlineError(
        isEn
          ? 'Please select the unit number first before saving this reading.'
          : 'يجب اختيار رقم الوحدة أولاً قبل حفظ القراءة.'
      );
      return;
    }

    const enteredEntries = Object.entries(tableInputValues).filter(([, v]) => v !== '');
    if (enteredEntries.length === 0) {
      setInlineError(
        isEn
          ? 'Please enter at least one value from the table fields.'
          : 'الرجاء إدخال قيمة واحدة على الأقل من حقول الجدول.'
      );
      return;
    }

    const resMeta = commitReadingEntry({
      values: tableInputValues,
      unit: selectedUnit,
      entryStatus: status,
      entryNotes: notes,
      aiData: aiInspection?.raw,
      fromAiAutoInsert: Boolean(aiInspection),
    });

    if (aiInspection && !aiInspection.autoSaved) {
      setAiInspection({
        ...aiInspection,
        autoSaved: true,
        autoSavedAt: resMeta.timeLabel,
        autoSavedTableTitle: resMeta.tableTitle,
        autoSavedUnitLabel: resMeta.unitLabel,
        pendingUnitSelection: false,
      });
    }

    setShowAddModal(false);
    setNotes('');
    setTableInputValues({});
    setSelectedUnit(department.unitCount > 1 ? null : 1);
    setAiAnalysisResult(null);
    setInlineError(null);
  };

  return (
    <div className="space-y-3 w-full mx-auto p-2.5">
      {successNotice && (
        <div
          className={`fixed bottom-5 ${isRtl ? 'left-5' : 'right-5'} z-[60] flex items-center gap-2 px-4 py-3 rounded-xl border shadow-2xl text-xs font-bold bg-emerald-950/95 border-emerald-700 text-emerald-200`}
        >
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}
      {/* Department Header (compact ~30% smaller) */}
      <div
        className="px-3 py-2.5 sm:px-4 sm:py-3 rounded-xl border shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
      >
        <div className="min-w-0 flex items-center gap-2.5 sm:gap-3">
          {/* Unit / Department Image Thumbnail (Founder can add/change/remove) */}
          {(department.image || (canEditDepartmentImage && onUpdateDepartmentImage)) && (
            <div className="relative shrink-0 group">
              {canEditDepartmentImage && onUpdateDepartmentImage && (
                <input
                  ref={deptImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleDeptImageFile}
                  className="hidden"
                />
              )}
              {department.image ? (
                <button
                  type="button"
                  disabled={!canEditDepartmentImage || !onUpdateDepartmentImage}
                  onClick={() => canEditDepartmentImage && deptImageInputRef.current?.click()}
                  title={
                    canEditDepartmentImage
                      ? isEn
                        ? 'Click to change unit image'
                        : 'اضغط لتغيير صورة الوحدة'
                      : deptName
                  }
                  className={`relative block w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border shadow-sm transition ${
                    canEditDepartmentImage ? 'cursor-pointer hover:opacity-90' : 'cursor-default'
                  }`}
                  style={{ borderColor: `${accentColor}66`, backgroundColor: cardAltBg }}
                >
                  <img
                    src={department.image}
                    alt={deptName}
                    className="w-full h-full object-cover"
                  />
                  {canEditDepartmentImage && onUpdateDepartmentImage && (
                    <span
                      className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 group-hover:opacity-100 transition"
                      data-keep-white="true"
                    >
                      <Camera className="w-5 h-5 text-white" />
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => deptImageInputRef.current?.click()}
                  title={isEn ? 'Add unit image' : 'إضافة صورة للوحدة'}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-dashed flex flex-col items-center justify-center gap-1 transition hover:opacity-100 opacity-85"
                  style={{
                    borderColor: `${accentColor}88`,
                    backgroundColor: cardAltBg,
                    color: accentColor,
                  }}
                >
                  <ImagePlus className="w-6 h-6" />
                  <span className="text-[10px] font-bold leading-none">
                    {isEn ? 'Image' : 'صورة'}
                  </span>
                </button>
              )}
              {department.image && canEditDepartmentImage && onUpdateDepartmentImage && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateDepartmentImage(undefined);
                    setSuccessNotice(isEn ? 'Unit image removed.' : 'تم حذف صورة الوحدة.');
                    window.setTimeout(() => setSuccessNotice(null), 2200);
                  }}
                  title={isEn ? 'Remove image' : 'حذف الصورة'}
                  className="absolute -top-1.5 -end-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow border border-white/30 transition"
                  data-keep-white="true"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                style={{
                  backgroundColor: `${accentColor}22`,
                  borderColor: `${accentColor}66`,
                  color: accentColor,
                }}
              >
                {department.code}
              </span>
            </div>
            {isRenamingDept && canManageDepartment && onRenameDepartment ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (renameDraft.trim()) {
                    onRenameDepartment(renameDraft.trim());
                    setSuccessNotice(isEn ? 'Department name updated.' : 'تم تحديث اسم القسم بنجاح.');
                    window.setTimeout(() => setSuccessNotice(null), 2200);
                  }
                  setIsRenamingDept(false);
                }}
                className="flex flex-wrap items-center gap-1.5 mt-0.5"
              >
                <input
                  type="text"
                  autoFocus
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border text-xs font-bold focus:outline-none min-w-[180px]"
                  style={{ backgroundColor: cardAltBg, borderColor: accentColor, color: textCol }}
                />
                <button
                  type="submit"
                  className="p-1.5 rounded-lg text-white transition"
                  style={{ backgroundColor: accentColor }}
                  title={isEn ? 'Save name' : 'حفظ الاسم'}
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenameDraft(department.name);
                    setIsRenamingDept(false);
                  }}
                  className="p-1.5 rounded-lg border transition"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                  title={isEn ? 'Cancel' : 'إلغاء'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold leading-snug" style={{ color: textCol }}>
                  {deptName}
                </h2>
                {canManageDepartment && onRenameDepartment && (
                  <button
                    type="button"
                    onClick={() => {
                      setRenameDraft(department.name);
                      setIsRenamingDept(true);
                    }}
                    title={isEn ? 'Rename department' : 'تعديل اسم القسم'}
                    className="p-1 rounded-md border opacity-75 hover:opacity-100 transition"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                )}
                {canEditDepartmentImage && onUpdateDepartmentImage && (
                  <button
                    type="button"
                    onClick={() => deptImageInputRef.current?.click()}
                    title={
                      department.image
                        ? isEn
                          ? 'Change unit image'
                          : 'تغيير صورة الوحدة'
                        : isEn
                        ? 'Upload unit image'
                        : 'إضافة صورة للوحدة'
                    }
                    className="p-1 rounded-md border opacity-75 hover:opacity-100 transition"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                  >
                    <ImagePlus className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
            <p className="text-[11px] sm:text-xs mt-0.5 leading-snug" style={{ color: mutedCol }}>
              {deptDesc}
            </p>

            {/* Assigned Staff & Operators Linked to this Department */}
            {Array.isArray(users) && users.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-semibold" style={{ color: mutedCol }}>
                  {isEn ? 'Assigned Staff:' : 'طاقم العمل المكلف بالقسم:'}
                </span>
                {users
                  .filter((u) => u.departmentId === department.id)
                  .map((staff) => (
                    <span
                      key={staff.id}
                      className="px-2 py-0.5 rounded-md text-[10px] font-medium border flex items-center gap-1 shadow-xs"
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accentColor }} />
                      <span>{staff.name}</span>
                      <span className="text-[9px] opacity-75">({staff.role})</span>
                    </span>
                  ))}
                {users.filter((u) => u.departmentId === department.id).length === 0 && (
                  <span className="text-[10px] italic" style={{ color: mutedCol }}>
                    {isEn ? 'General Access / No primary' : 'وصول عام / غير محدد'}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {canExportReports && (
            <>
              <button
                onClick={() =>
                  activeTable
                    ? exportCustomTableToExcel(activeTable.title, activeCols, activeRows)
                    : exportToExcel(deptReadings, [department], `${department.code}_Report.xlsx`)
                }
                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold rounded-lg transition flex items-center gap-1 shadow"
                style={{ color: '#ffffff' }}
                data-keep-white="true"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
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
                className="px-2.5 py-1.5 border text-[11px] font-semibold rounded-lg transition flex items-center gap-1 shadow"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              >
                <FileText className="w-3.5 h-3.5" style={{ color: accentColor }} />
                <span>{isEn ? 'Export PDF' : 'تصدير PDF'}</span>
              </button>
            </>
          )}
          {canCreateReading && (
            <button
              type="button"
              onClick={() => {
                void unlockAudio();
                setCameraOpen(true);
              }}
              disabled={analyzingImage}
              className="px-3 py-1.5 text-[11px] font-bold rounded-lg border transition flex items-center gap-1.5 shadow-sm hover:opacity-90 disabled:opacity-50"
              style={{
                backgroundColor: `${accentColor}1c`,
                borderColor: `${accentColor}77`,
                color: accentColor,
              }}
            >
              {analyzingImage ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>{isEn ? 'AI Scan Meter' : 'تصوير عداد بالذكاء الاصطناعي'}</span>
            </button>
          )}
          {canCreateReading && (
            <button
              onClick={() => {
                setInlineError(null);
                setTableInputValues({});
                setShowAddModal(true);
              }}
              className="btn-accent px-3 py-1.5 text-[11px] font-bold rounded-lg transition flex items-center gap-1 shadow-md hover:opacity-90"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Add New Reading' : 'إضافة قراءة جديدة'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live AI Inspection & Fault Alert Banner (appears immediately after photo scan) */}
      {(analyzingImage || aiInspection || inlineError) && (
        <div
          className="rounded-2xl border p-4 shadow-md space-y-3 transition-colors duration-200"
          style={{
            backgroundColor: cardBg,
            borderColor: inlineError
              ? '#e11d48'
              : aiInspection?.finalStatus === 'critical'
              ? '#e11d48'
              : aiInspection?.finalStatus === 'warning'
              ? '#f59e0b'
              : `${accentColor}66`,
          }}
        >
          {analyzingImage ? (
            <div className="flex items-center gap-3 text-xs sm:text-sm font-bold" style={{ color: accentColor }}>
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              <span>
                {isEn
                  ? 'Analyzing meter photo with RO. KABO AI, matching table fields & scanning for faults...'
                  : 'جاري تحليل صورة العداد بالذكاء الاصطناعي، مطابقة الحقول، وفحص الأعطال...'}
              </span>
            </div>
          ) : inlineError && !aiInspection ? (
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-rose-400">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{inlineError}</span>
              </div>
              <button
                type="button"
                onClick={() => setInlineError(null)}
                className="p-1 rounded-lg border"
                style={{ borderColor: borderCol, color: mutedCol }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : aiInspection ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {capturedPreview && (
                    <img
                      src={capturedPreview}
                      alt={isEn ? 'Scanned meter' : 'صورة العداد'}
                      className="w-16 h-16 rounded-xl object-cover border shrink-0"
                      style={{ borderColor: borderCol }}
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div
                      className={`flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold ${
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
                        <AlertTriangle className="w-4 h-4 shrink-0 animate-pulse" />
                      )}
                      <span>
                        {aiInspection.finalStatus === 'critical'
                          ? isEn ? 'CRITICAL FAULT DETECTED IN METER PHOTO' : 'تنبيه عاجل: تم اكتشاف عطل حرج في العداد'
                          : aiInspection.finalStatus === 'warning'
                          ? isEn ? 'WARNING ANOMALY DETECTED' : 'تحذير: تم رصد قراءة أو ملاحظة غير طبيعية'
                          : isEn ? 'AI METER SCAN COMPLETED (NORMAL)' : 'اكتمل تحليل العداد بنجاح (التشغيل طبيعي)'}
                      </span>
                    </div>

                    <div className="text-xs font-semibold" style={{ color: textCol }}>
                      {aiInspection.autoSaved ? (
                        <span className="text-emerald-500">
                          {isEn
                            ? `Auto-inserted ${aiInspection.matchedCount} reading(s) into "${aiInspection.autoSavedTableTitle}"${
                                aiInspection.autoSavedUnitLabel ? ` · ${aiInspection.autoSavedUnitLabel}` : ''
                              } at ${aiInspection.autoSavedAt}`
                            : `تم الإدخال التلقائي لعدد ${aiInspection.matchedCount} قراءة في جدول "${aiInspection.autoSavedTableTitle}"${
                                aiInspection.autoSavedUnitLabel ? ` · ${aiInspection.autoSavedUnitLabel}` : ''
                              } الساعة ${aiInspection.autoSavedAt}`}
                        </span>
                      ) : aiInspection.pendingUnitSelection ? (
                        <span className="text-amber-500">
                          {isEn
                            ? `Extracted ${aiInspection.matchedCount} field(s) — select the Unit # below and tap Save.`
                            : `تم استخراج ${aiInspection.matchedCount} حقل — يرجى اختيار رقم الوحدة من الأسفل ثم حفظ القراءة.`}
                        </span>
                      ) : (
                        <span style={{ color: mutedCol }}>
                          {isEn
                            ? `Matched ${aiInspection.matchedCount} field(s) into entry form.`
                            : `تمت مطابقة ${aiInspection.matchedCount} حقل في نموذج القراءات.`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {aiInspection.finalStatus !== 'normal' && (
                    <button
                      type="button"
                      onClick={() => {
                        void unlockAudio().then(() =>
                          playAlertSound(aiInspection.finalStatus === 'critical' ? 'critical' : 'warning')
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 border-amber-500/50 bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 transition"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Replay Alarm' : 'تشغيل التنبيه الصوتي'}</span>
                    </button>
                  )}
                  {aiInspection.allFaults.length > 0 && onCreateWorkOrder && (
                    <button
                      type="button"
                      disabled={workOrderCreatedForScan}
                      onClick={() => handleCreateFaultWorkOrder(aiInspection)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-55 transition shadow"
                      data-keep-white="true"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>
                        {workOrderCreatedForScan
                          ? isEn ? 'Fault Order Sent' : 'تم إرسال بلاغ العطل'
                          : isEn ? 'Create Fault Report' : 'إصدار بلاغ عطل فوري'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAiInspection(null);
                      setAiAnalysisResult(null);
                      setCapturedPreview(null);
                      setMatchedFieldsCount(0);
                    }}
                    className="p-1.5 rounded-lg border"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                    aria-label={isEn ? 'Dismiss' : 'إغلاق'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {aiInspection.raw.detectedMeters.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {aiInspection.raw.detectedMeters.map((m, idx) => (
                    <span
                      key={`${m.label}-${idx}`}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold tabular-nums ${
                        m.status === 'critical'
                          ? 'border-rose-500/60 bg-rose-500/15 text-rose-400'
                          : m.status === 'warning'
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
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
                <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-rose-400">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Faults & Threshold Violations Detected:' : 'الأعطال وتجاوزات الحدود المكتشفة:'}</span>
                  </div>
                  <ul className="list-disc list-inside space-y-0.5">
                    {aiInspection.allFaults.map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(aiInspection.raw.notes || aiInspection.raw.recommendations) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  {aiInspection.raw.notes && (
                    <div className="p-2.5 rounded-xl border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                      <div className="font-bold mb-0.5" style={{ color: accentColor }}>
                        {isEn ? 'AI Engineering Observation' : 'التحليل الهندسي للصورة'}
                      </div>
                      <p style={{ color: textCol }}>{aiInspection.raw.notes}</p>
                    </div>
                  )}
                  {aiInspection.raw.recommendations && (
                    <div className="p-2.5 rounded-xl border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                      <div className="font-bold mb-0.5 flex items-center gap-1 text-emerald-500">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Actionable Recommendation' : 'التوصية الفنية الفورية'}</span>
                      </div>
                      <p style={{ color: textCol }}>{aiInspection.raw.recommendations}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Department Sub-Navigation Tabs (Operations / Trend Charts / Shift Handover) */}
      <div className="grid grid-cols-3 gap-1 w-full">
        <button
          type="button"
          onClick={() => setDeptSubTab('operations')}
          className="px-1.5 py-1.5 rounded-xl text-[10.5px] font-bold border inline-flex items-center justify-center gap-1 transition truncate"
          style={
            deptSubTab === 'operations'
              ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
              : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
          }
        >
          <Activity className="w-3 h-3 shrink-0" />
          <span className="truncate">{isEn ? 'Readings' : 'القراءات والتشغيل'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDeptSubTab('charts')}
          className="px-1.5 py-1.5 rounded-xl text-[10.5px] font-bold border inline-flex items-center justify-center gap-1 transition truncate"
          style={
            deptSubTab === 'charts'
              ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
              : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
          }
        >
          <TrendingUp className="w-3 h-3 shrink-0" />
          <span className="truncate">{isEn ? 'Charts' : 'الرسوم والحدود'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDeptSubTab('handover')}
          className="px-1.5 py-1.5 rounded-xl text-[10.5px] font-bold border inline-flex items-center justify-center gap-1 transition truncate"
          style={
            deptSubTab === 'handover'
              ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
              : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
          }
        >
          <ClipboardCheck className="w-3 h-3 shrink-0" />
          <span className="truncate">{isEn ? 'Handover' : 'تسليم الوردية'}</span>
          {handovers.filter((h) => h.departmentId === department.id && h.status === 'pending').length > 0 && (
            <span className="px-1 py-0.2 rounded-full text-[9px] font-black bg-amber-500 text-slate-950 shrink-0">
              {handovers.filter((h) => h.departmentId === department.id && h.status === 'pending').length}
            </span>
          )}
        </button>
      </div>

      {deptSubTab === 'charts' && (
        <DepartmentChartsPanel
          departmentId={department.id}
          readings={deptReadings}
          thresholds={thresholds}
          onUpdateThreshold={onUpdateThreshold || (() => {})}
          canEditThresholds={canManageDepartment || canCreateReading}
          cardBg={cardBg}
          cardAltBg={cardAltBg}
          borderCol={borderCol}
          textCol={textCol}
          mutedCol={mutedCol}
          accentColor={accentColor}
          lang={lang}
        />
      )}

      {deptSubTab === 'handover' && (
        <ShiftHandoverPanel
          departmentId={department.id}
          departmentName={deptName}
          currentUserName={currentUserName || users[0]?.name || (isEn ? 'Shift Operator' : 'مشغل الوردية')}
          handovers={handovers}
          onCreateHandover={onCreateHandover || (() => {})}
          onAcceptHandover={onAcceptHandover || (() => {})}
          canCreate={canCreateReading}
          cardBg={cardBg}
          cardAltBg={cardAltBg}
          borderCol={borderCol}
          textCol={textCol}
          mutedCol={mutedCol}
          accentColor={accentColor}
          lang={lang}
        />
      )}

      {deptSubTab === 'operations' && (
        <div className="space-y-3">
          {/* Quick View Mode Bar when a table is deployed and user can log readings */}
          {activeTable && canCreateReading && (
            <div className="flex flex-col gap-1.5">
              <div
                className="grid grid-cols-3 w-full gap-1 p-1 rounded-xl border"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                {[
                  { id: 'both' as const, label: isEn ? 'Entry + Log' : 'الإدخال والسجل معاً' },
                  { id: 'entry' as const, label: isEn ? 'Entry Only' : 'نموذج الإدخال فقط' },
                  { id: 'log' as const, label: isEn ? 'Log Table' : 'سجل القراءات فقط' },
                ].map((tab) => {
                  const active = opsViewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOpsViewMode(tab.id)}
                      className="px-1.5 py-1.5 rounded-lg text-[10px] font-bold transition text-center truncate"
                      style={
                        active
                          ? { backgroundColor: cardBg, color: textCol, boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
                          : { color: mutedCol }
                      }
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[10px] px-0.5" style={{ color: mutedCol }}>
                {isEn
                  ? 'Press Enter to jump quickly between fields'
                  : 'اضغط Enter للتنقل السريع بين حقول القراءة'}
              </span>
            </div>
          )}

          {/* Inline Operator Reading Entry Console */}
          {activeTable && canCreateReading && (opsViewMode === 'both' || opsViewMode === 'entry') && (
            <OperatorReadingConsole
              department={department}
              deptName={deptName}
              activeTable={activeTable}
              deptCustomTables={deptCustomTables}
              activeCols={activeCols}
              activeRows={activeRows}
              isRowParamTable={isRowParamTable}
              paramColId={paramColId}
              unitColId={unitColId}
              baseColSet={baseColSet}
              selectedUnit={selectedUnit}
              onSelectUnit={setSelectedUnit}
              onSelectTable={(tid) => {
                setSelectedTableId(tid);
                setTableInputValues({});
              }}
              tableInputValues={tableInputValues}
              onChangeInputValues={setTableInputValues}
              status={status}
              onChangeStatus={setStatus}
              recordedBy={recordedBy}
              onChangeRecordedBy={setRecordedBy}
              notes={notes}
              onChangeNotes={setNotes}
              onSubmit={handleSubmit}
              inlineError={inlineError}
              aiEnabled={aiEnabled}
              analyzingImage={analyzingImage}
              captureTarget={captureTarget}
              onChangeCaptureTarget={setCaptureTarget}
              onOpenCamera={() => {
                void unlockAudio();
                setCameraOpen(true);
              }}
              onUploadImage={handleImageUpload}
              capturedPreview={capturedPreview}
              aiAnalysisResult={aiAnalysisResult}
              aiInspection={aiInspection}
              autoInsertAi={autoInsertAi}
              onToggleAutoInsertAi={setAutoInsertAi}
              onReplayAlertSound={(lvl) => {
                void unlockAudio().then(() => playAlertSound(lvl));
              }}
              onCreateFaultOrder={() => handleCreateFaultWorkOrder(aiInspection)}
              workOrderCreated={workOrderCreatedForScan}
              matchedFieldsCount={matchedFieldsCount}
              onClearCapturedPreview={() => {
                setCapturedPreview(null);
                setAiAnalysisResult(null);
                setAiInspection(null);
                setMatchedFieldsCount(0);
              }}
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

      {/* Daily Readings Log */}
      {(!activeTable || !canCreateReading || opsViewMode === 'both' || opsViewMode === 'log') && (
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
                  <span>
                    {activeTable.lockStructure
                      ? isEn ? 'Read-only • Structure Locked' : 'للقراءة • الهيكل محمي'
                      : isEn ? 'Read-only' : 'للقراءة فقط'}
                  </span>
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
                  Tables are assigned to this department from <strong>Data Management</strong> inside Archive, then appear here for direct reading entry.
                </>
              ) : (
                <>
                  يتم اختيار وإنزال الجداول لهذا القسم من <strong>إدارة البيانات داخل قسم الأرشيف</strong>، وبعدها يظهر الجدول هنا وتتم جميع الإدخالات منه مباشرة.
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
                <span>{isEn ? 'Open Data Management' : 'الذهاب لإدارة البيانات (داخل الأرشيف)'}</span>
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
                          {(typeof c.min === 'number' || typeof c.max === 'number') && (
                            <span className="block text-[9px] text-cyan-400/90 font-normal mt-0.5 tabular-nums">
                              {typeof c.min === 'number' && typeof c.max === 'number'
                                ? `${c.min} – ${c.max}`
                                : typeof c.min === 'number'
                                ? `≥ ${c.min}`
                                : `≤ ${c.max}`}
                            </span>
                          )}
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
                              {c.recordedUnit && (
                                <span className="font-bold" style={{ color: textCol }}>
                                  {c.recordedUnit}
                                </span>
                              )}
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
                              {row._recordedUnit && (
                                <span className="text-[10px] font-extrabold" style={{ color: textCol }}>
                                  {String(row._recordedUnit)}
                                </span>
                              )}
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
                          const numVal =
                            rawVal !== undefined && rawVal !== null && rawVal !== ''
                              ? Number(String(rawVal).replace(/,/g, '').trim())
                              : NaN;
                          const outOfBounds =
                            !isStickyBase &&
                            !isUnitCol &&
                            Number.isFinite(numVal) &&
                            ((typeof c.min === 'number' && numVal < c.min) ||
                              (typeof c.max === 'number' && numVal > c.max));
                          return (
                            <td
                              key={c.id}
                              className={`px-3 py-2 whitespace-nowrap tabular-nums ${
                                isStickyBase ? `sticky z-[5] font-semibold ${isRtl ? 'right-0 border-l' : 'left-0 border-r'}` : ''
                              }`}
                              style={{
                                backgroundColor: outOfBounds
                                  ? 'rgba(225, 29, 72, 0.14)'
                                  : isStickyBase
                                  ? cardAltBg
                                  : undefined,
                                borderColor: borderCol,
                                color: outOfBounds
                                  ? '#fb7185'
                                  : c.formula
                                  ? '#f59e0b'
                                  : isUnitCol
                                  ? mutedCol
                                  : textCol,
                                fontWeight: outOfBounds || c.formula ? 700 : isStickyBase ? 600 : 400,
                              }}
                              title={
                                outOfBounds
                                  ? isEn
                                    ? `Out of allowed range (${c.min ?? '—'} .. ${c.max ?? '—'})`
                                    : `خارج الحد المسموح (${c.min ?? '—'} .. ${c.max ?? '—'})`
                                  : undefined
                              }
                            >
                              {formatted}
                              {outOfBounds && <span className="ms-1 text-[10px]">⚠</span>}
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
      )}

        </div>
      )}

      {/* Hidden native camera fallback input (always mounted for modal & inline entry) */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleImageUpload}
        className="hidden"
      />

      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-2.5">
          <div className="max-w-[420px] w-full max-h-[92vh] overflow-y-auto rounded-2xl shadow-2xl">
            {!activeTable ? (
              <div
                className="border rounded-2xl p-6 text-center space-y-3"
                style={{ borderColor: borderCol, backgroundColor: cardBg }}
              >
                <Archive className="w-9 h-9 mx-auto opacity-50" style={{ color: accentColor }} />
                <div className="text-sm font-bold" style={{ color: textCol }}>
                  {isEn ? 'No table deployed to this department yet' : 'لا يوجد جدول مُنزَّل لهذا القسم حالياً'}
                </div>
                <p className="text-xs" style={{ color: mutedCol }}>
                  {isEn
                    ? 'Entries are submitted exclusively through tables deployed from Data Management inside Archive.'
                    : 'يتم الإدخال حصراً عبر الجداول المُنزَّلة من إدارة البيانات داخل قسم الأرشيف.'}
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 rounded-xl text-xs border"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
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
              <OperatorReadingConsole
                department={department}
                deptName={deptName}
                activeTable={activeTable}
                deptCustomTables={deptCustomTables}
                activeCols={activeCols}
                activeRows={activeRows}
                isRowParamTable={isRowParamTable}
                paramColId={paramColId}
                unitColId={unitColId}
                baseColSet={baseColSet}
                selectedUnit={selectedUnit}
                onSelectUnit={setSelectedUnit}
                onSelectTable={(tid) => {
                  setSelectedTableId(tid);
                  setTableInputValues({});
                }}
                tableInputValues={tableInputValues}
                onChangeInputValues={setTableInputValues}
                status={status}
                onChangeStatus={setStatus}
                recordedBy={recordedBy}
                onChangeRecordedBy={setRecordedBy}
                notes={notes}
                onChangeNotes={setNotes}
                onSubmit={handleSubmit}
                inlineError={inlineError}
                aiEnabled={aiEnabled}
                analyzingImage={analyzingImage}
                captureTarget={captureTarget}
                onChangeCaptureTarget={setCaptureTarget}
                onOpenCamera={() => {
                  void unlockAudio();
                  setCameraOpen(true);
                }}
                onUploadImage={handleImageUpload}
                capturedPreview={capturedPreview}
                aiAnalysisResult={aiAnalysisResult}
                aiInspection={aiInspection}
                autoInsertAi={autoInsertAi}
                onToggleAutoInsertAi={setAutoInsertAi}
                onReplayAlertSound={(lvl) => {
                  void unlockAudio().then(() => playAlertSound(lvl));
                }}
                onCreateFaultOrder={() => handleCreateFaultWorkOrder(aiInspection)}
                workOrderCreated={workOrderCreatedForScan}
                matchedFieldsCount={matchedFieldsCount}
                onClearCapturedPreview={() => {
                  setCapturedPreview(null);
                  setAiAnalysisResult(null);
                  setAiInspection(null);
                  setMatchedFieldsCount(0);
                }}
                cardBg={cardBg}
                cardAltBg={cardAltBg}
                borderCol={borderCol}
                textCol={textCol}
                mutedCol={mutedCol}
                accentColor={accentColor}
                accentText={accentText}
                lang={lang}
                onCancelModal={() => setShowAddModal(false)}
              />
            )}
          </div>
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[70] flex items-center justify-center p-2.5">
          <div
            className="w-full max-w-[420px] rounded-2xl border overflow-hidden shadow-2xl flex flex-col"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}66` }}
          >
            <div
              className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: borderCol }}
            >
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold" style={{ color: textCol }}>
                <Camera className="w-4 h-4" style={{ color: accentColor }} />
                <span>
                  {captureTarget === 'screen'
                    ? isEn ? 'Capture Control Screen (PLC / HMI)' : 'تصوير شاشة التحكم بالكاميرا مباشرة'
                    : isEn ? 'Capture Gauge / Meter Photo' : 'التقاط صورة العداد بالكاميرا مباشرة'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex p-0.5 rounded-lg border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                  <button
                    type="button"
                    onClick={() => setCaptureTarget('meter')}
                    className="px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition"
                    style={
                      captureTarget === 'meter'
                        ? { backgroundColor: accentColor, color: accentText }
                        : { color: mutedCol }
                    }
                    data-keep-white={captureTarget === 'meter' ? 'true' : undefined}
                  >
                    <Gauge className="w-3 h-3" />
                    <span>{isEn ? 'Meter' : 'عداد'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCaptureTarget('screen')}
                    className="px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition"
                    style={
                      captureTarget === 'screen'
                        ? { backgroundColor: accentColor, color: accentText }
                        : { color: mutedCol }
                    }
                    data-keep-white={captureTarget === 'screen' ? 'true' : undefined}
                  >
                    <Monitor className="w-3 h-3" />
                    <span>{isEn ? 'Screen' : 'شاشة'}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCameraOpen(false);
                    stopCameraStream();
                  }}
                  className="p-1.5 rounded-lg border"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative bg-black aspect-video flex items-center justify-center overflow-hidden">
              {cameraError ? (
                <div className="p-6 text-center space-y-3 text-xs text-slate-200 max-w-md">
                  <AlertCircle className="w-8 h-8 mx-auto text-amber-400" />
                  <p>{cameraError}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void unlockAudio();
                        setCameraOpen(false);
                        stopCameraStream();
                        nativeCameraInputRef.current?.click();
                      }}
                      className="btn-accent inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow"
                      style={{ backgroundColor: accentColor, color: accentText }}
                      data-keep-white="true"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{isEn ? 'Open Device Camera' : 'فتح كاميرا الجهاز مباشرة'}</span>
                    </button>
                    <label
                      onClick={() => void unlockAudio()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border border-white/25 bg-white/10 text-white cursor-pointer hover:bg-white/20"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{isEn ? 'Upload Photo' : 'رفع صورة من الاستوديو'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          setCameraOpen(false);
                          stopCameraStream();
                          void handleImageUpload(e);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full h-full object-cover"
                  />
                  {/* Framing guide overlay */}
                  <div className="pointer-events-none absolute inset-6 sm:inset-10 border-2 border-dashed border-white/55 rounded-xl" />
                </>
              )}
            </div>

            <div
              className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCameraFacing((prev) => (prev === 'environment' ? 'user' : 'environment'))
                  }
                  className="px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                  style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Switch Camera' : 'تبديل الكاميرا'}</span>
                </button>
                <label
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer select-none"
                  style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                >
                  <input
                    type="checkbox"
                    checked={autoInsertAi}
                    onChange={(e) => setAutoInsertAi(e.target.checked)}
                    className="accent-cyan-500 w-3.5 h-3.5"
                  />
                  <span>{isEn ? 'Auto-insert' : 'إدخال تلقائي بالجدول'}</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label
                  onClick={() => void unlockAudio()}
                  className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Upload' : 'رفع صورة'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      setCameraOpen(false);
                      stopCameraStream();
                      void handleImageUpload(e);
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    void unlockAudio();
                    setCameraOpen(false);
                    stopCameraStream();
                    nativeCameraInputRef.current?.click();
                  }}
                  className="px-3 py-2 rounded-xl border text-xs font-semibold"
                  style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}
                >
                  {isEn ? 'Device Camera' : 'كاميرا الهاتف'}
                </button>
                {!cameraError && (
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="btn-accent px-5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-lg"
                    style={{ backgroundColor: accentColor, color: accentText }}
                    data-keep-white="true"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{isEn ? 'Capture & Analyze' : 'التقاط وتحليل وإدخال'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
