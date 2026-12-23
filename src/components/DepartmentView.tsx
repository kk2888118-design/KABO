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
  Activity,
  Loader2,
  Download,
  Archive,
  AlertCircle,
  Clock,
  Lock,
  User as UserIcon,
  X,
  Edit3,
  Check,
  Upload,
  Monitor,
  Gauge,
  RefreshCw,
  ImagePlus,
  Trash2,
  TrendingUp,
  ClipboardCheck,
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
  canManageDepartment?: boolean;
  canEditDepartmentImage?: boolean;
  onRenameDepartment?: (newName: string) => void;
  onUpdateDepartmentImage?: (imageDataUrl?: string) => void;
  thresholds?: DepartmentThresholds;
  onUpdateThreshold?: (deptId: string, metric: MetricKey, next: MetricThreshold) => void;
  handovers?: ShiftHandover[];
  onCreateHandover?: (data: Omit<ShiftHandover, 'id' | 'status' | 'createdAt'>) => void;
  onAcceptHandover?: (handoverId: string, acceptedBy: string, acceptedNote?: string) => void;
  currentUserName?: string;
  aiEnabled?: boolean;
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
  currentUserName,
  aiEnabled = true,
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

  const [selectedUnit, setSelectedUnit] = useState<number>(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any>(null);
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
  const [recordedBy, setRecordedBy] = useState<string>(users[0]?.name || (isEn ? 'Shift Engineer' : 'مهندس المناوبة'));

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
    setSelectedUnit(1);
    setInlineError(null);
    setIsRenamingDept(false);
    setRenameDraft(department.name);
  }, [department.id, department.name]);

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

  const analyzeImageBase64 = async (base64Image: string) => {
    setCapturedPreview(base64Image);
    setAnalyzingImage(true);
    setAiAnalysisResult(null);
    setMatchedFieldsCount(0);
    setInlineError(null);

    const targetLabel =
      captureTarget === 'screen'
        ? isEn
          ? `Control Screen / PLC / HMI (${activeTable?.title || deptName})`
          : `شاشة التحكم PLC/HMI (${activeTable?.title || deptName})`
        : isEn
        ? `Gauge / Meter (${activeTable?.title || `Unit #${selectedUnit}`})`
        : `عداد قياس (${activeTable?.title || `وحدة رقم ${selectedUnit}`})`;

    try {
      const res = await fetch('/api/gemini/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: base64Image,
          department: deptName,
          meterType: targetLabel,
        }),
      });

      const data = await res.json();
      if (data.error) {
        throw new Error(data.error);
      }
      if (data.readings) {
        setAiAnalysisResult(data);
        const nextInputs = { ...tableInputValues };
        let filled = 0;
        const entries: Array<[string[], any]> = [
          [['pressure', 'ضغط', 'bar', 'psi'], data.readings.pressure],
          [['flow', 'تدفق', 'm3'], data.readings.flow],
          [['tds', 'ملوح', 'cond', 'توصيل'], data.readings.tds],
          [['ph', 'حموض'], data.readings.ph],
          [['temp', 'حرار'], data.readings.temperature],
          [['power', 'طاق', 'kw', 'amp', 'أمبير', 'تيار'], data.readings.power],
          [['recovery', 'استرجاع'], data.readings.recovery],
        ];
        tableParameters.forEach((param) => {
          const hay = `${param.key} ${param.label}`.toLowerCase();
          for (const [keywords, val] of entries) {
            if (val !== null && val !== undefined && keywords.some((kw) => hay.includes(kw))) {
              nextInputs[param.key] = String(val);
              filled += 1;
              break;
            }
          }
        });
        setTableInputValues(nextInputs);
        setMatchedFieldsCount(filled);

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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
    <div className="space-y-3.5 max-w-7xl mx-auto p-3 sm:p-5">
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

      {/* Department Sub-Navigation Tabs (Operations / Trend Charts / Shift Handover) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setDeptSubTab('operations')}
          className="px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition"
          style={
            deptSubTab === 'operations'
              ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
              : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
          }
        >
          <Activity className="w-3.5 h-3.5" />
          <span>{isEn ? 'Readings & Ops' : 'القراءات والتشغيل'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDeptSubTab('charts')}
          className="px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition"
          style={
            deptSubTab === 'charts'
              ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
              : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
          }
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>{isEn ? 'Charts & Limits' : 'الرسوم والحدود'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDeptSubTab('handover')}
          className="px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition"
          style={
            deptSubTab === 'handover'
              ? { backgroundColor: accentColor, color: accentText, borderColor: accentColor }
              : { backgroundColor: cardBg, color: mutedCol, borderColor: borderCol }
          }
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          <span>{isEn ? 'Shift Handover' : 'تسليم الوردية'}</span>
          {handovers.filter((h) => h.departmentId === department.id && h.status === 'pending').length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-500 text-slate-950">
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
        <div className="space-y-4">
          {/* Quick View Mode Bar when a table is deployed and user can log readings */}
          {activeTable && canCreateReading && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex p-1 rounded-xl border"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                {[
                  { id: 'both' as const, label: isEn ? 'Entry + Log' : 'الإدخال والسجل معاً' },
                  { id: 'entry' as const, label: isEn ? 'Entry Focus' : 'نموذج الإدخال فقط' },
                  { id: 'log' as const, label: isEn ? 'Log Table' : 'سجل القراءات فقط' },
                ].map((tab) => {
                  const active = opsViewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOpsViewMode(tab.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap"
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
              <span className="text-[11px]" style={{ color: mutedCol }}>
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
              onToggleEntryMode={handleToggleEntryMode}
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
              onOpenCamera={() => setCameraOpen(true)}
              onUploadImage={handleImageUpload}
              capturedPreview={capturedPreview}
              aiAnalysisResult={aiAnalysisResult}
              matchedFieldsCount={matchedFieldsCount}
              onClearCapturedPreview={() => {
                setCapturedPreview(null);
                setAiAnalysisResult(null);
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
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="max-w-4xl w-full max-h-[92vh] overflow-y-auto rounded-2xl shadow-2xl">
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
                    ? 'Entries are submitted exclusively through tables deployed from the Design Table Warehouse.'
                    : 'يتم الإدخال حصراً عبر الجداول المُنزَّلة من مخزن الجداول في قسم التصميم والهندسة.'}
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
                onToggleEntryMode={handleToggleEntryMode}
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
                onOpenCamera={() => setCameraOpen(true)}
                onUploadImage={handleImageUpload}
                capturedPreview={capturedPreview}
                aiAnalysisResult={aiAnalysisResult}
                matchedFieldsCount={matchedFieldsCount}
                onClearCapturedPreview={() => {
                  setCapturedPreview(null);
                  setAiAnalysisResult(null);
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
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[70] flex items-center justify-center p-3 sm:p-5">
          <div
            className="w-full max-w-2xl rounded-2xl border overflow-hidden shadow-2xl flex flex-col"
            style={{ backgroundColor: cardBg, borderColor: `${accentColor}66` }}
          >
            <div
              className="px-4 py-3 border-b flex items-center justify-between gap-2"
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

            <div className="relative bg-black aspect-video flex items-center justify-center overflow-hidden">
              {cameraError ? (
                <div className="p-6 text-center space-y-3 text-xs text-slate-200 max-w-md">
                  <AlertCircle className="w-8 h-8 mx-auto text-amber-400" />
                  <p>{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => {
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

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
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
                    <span>{isEn ? 'Capture & Analyze' : 'التقاط وتحليل القراءات'}</span>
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
