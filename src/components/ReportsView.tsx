import React, { useEffect, useMemo, useState } from 'react';
import { ArchivedTableRecord, CustomTable, Department, MeterReading, TableColumn, User } from '../types';
import {
  Archive,
  Clock,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  Trash2,
  User as UserIcon,
  X,
  CheckCircle2,
  Info,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import {
  exportCustomTableToExcel,
  exportToExcel,
  exportToPDF,
  isTimeColumnMeta,
  resolveTableEntryConfig,
} from '../utils/plantUtils';
import { ThemeOption } from './SettingsView';
import { Lang, getDeptDisplayName, getDeptNameById, getLocale } from '../utils/i18n';
import { DesignDepartmentView } from './DesignDepartmentView';

interface ReportsViewProps {
  departments: Department[];
  allDepartments?: Department[];
  readings: MeterReading[];
  archivedTables: ArchivedTableRecord[];
  onDeleteArchivedTable: (id: string) => void;
  onArchiveTodayNow: () => number;
  onApproveArchivedTable?: (id: string) => void;
  canExport?: boolean;
  canDeleteArchive?: boolean;
  canApproveArchive?: boolean;
  canViewArchive?: boolean;
  canManageData?: boolean;
  customTables?: CustomTable[];
  onSaveCustomTable?: (table: CustomTable) => void;
  onDeleteCustomTable?: (tableId: string) => void;
  currentUser?: User;
  requestedTab?: 'archive' | 'readings' | 'data-management' | null;
  onConsumeRequestedTab?: () => void;
  initialTargetDeptId?: string | null;
  onConsumeInitialTarget?: () => void;
  aiEnabled?: boolean;
  activeTheme?: ThemeOption;
  lang?: Lang;
}

const isTimeColumn = (col: TableColumn) => isTimeColumnMeta(col);

export const ReportsView: React.FC<ReportsViewProps> = ({
  departments,
  allDepartments,
  readings,
  archivedTables,
  onDeleteArchivedTable,
  onArchiveTodayNow,
  onApproveArchivedTable,
  canExport = true,
  canDeleteArchive = true,
  canApproveArchive = true,
  canViewArchive = true,
  canManageData = false,
  customTables = [],
  onSaveCustomTable,
  onDeleteCustomTable,
  currentUser,
  requestedTab = null,
  onConsumeRequestedTab,
  initialTargetDeptId = null,
  onConsumeInitialTarget,
  aiEnabled = true,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const locale = getLocale(lang);

  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const cardAltBg = activeTheme ? activeTheme.cardAlt : '#0e1724';
  const borderCol = activeTheme ? activeTheme.border : '#1f3347';
  const textCol = activeTheme ? activeTheme.text : '#f1f5f9';
  const mutedCol = activeTheme ? activeTheme.muted : '#94a3b8';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme ? activeTheme.accentText : '#ffffff';

  const canShowDataManagement = Boolean(canManageData && onSaveCustomTable && onDeleteCustomTable && currentUser);
  const [activeTab, setActiveTab] = useState<'archive' | 'readings' | 'data-management'>(
    !canViewArchive && canShowDataManagement
      ? 'data-management'
      : requestedTab || (initialTargetDeptId ? 'data-management' : 'archive')
  );

  useEffect(() => {
    if (requestedTab) {
      if (requestedTab === 'data-management' && canShowDataManagement) {
        setActiveTab('data-management');
      } else if (requestedTab !== 'data-management' && canViewArchive) {
        setActiveTab(requestedTab);
      }
      onConsumeRequestedTab?.();
    } else if (initialTargetDeptId && canShowDataManagement) {
      setActiveTab('data-management');
    }
  }, [requestedTab, initialTargetDeptId, canShowDataManagement, canViewArchive, onConsumeRequestedTab]);

  const designDepts = allDepartments && allDepartments.length > 0 ? allDepartments : departments;
  const designDeptObj = designDepts.find((d) => d.id === 'design') || designDepts[0];
  const [selectedDeptId, setSelectedDeptId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Archive modals & notices
  const [previewArchive, setPreviewArchive] = useState<ArchivedTableRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmArchiveNow, setConfirmArchiveNow] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  const filteredReadings = readings.filter((r) => {
    if (selectedDeptId !== 'all' && r.departmentId !== selectedDeptId) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    return true;
  });

  const deptMap = useMemo(
    () => new Map(departments.map((d) => [d.id, getDeptDisplayName(d, lang)])),
    [departments, lang]
  );

  const filteredArchives = archivedTables;

  const handleManualArchive = () => {
    const count = onArchiveTodayNow();
    setConfirmArchiveNow(false);
    if (count > 0) {
      setNotice({
        type: 'success',
        text: isEn
          ? `Successfully archived ${count} table(s) and prepared active tables for a new operational day.`
          : `تمت أرشفة ${count} جدول بنجاح ونقلها إلى الأرشيف وتجهيز الجداول النشطة ليوم جديد.`,
      });
    } else {
      setNotice({
        type: 'info',
        text: isEn
          ? 'No readings are currently recorded in active tables to archive.'
          : 'لا توجد قراءات مسجلة حالياً في الجداول النشطة لأرشفتها.',
      });
    }
    setTimeout(() => setNotice(null), 5000);
  };

  const statusLabel = (s: string) => {
    if (s === 'normal') return isEn ? 'Normal' : 'طبيعي';
    if (s === 'warning') return isEn ? 'Warning' : 'تحذير';
    return isEn ? 'Critical' : 'حرج';
  };

  const renderArchiveTablePreview = (arch: ArchivedTableRecord) => {
    const safeCols = (Array.isArray(arch.columns) ? arch.columns : []).filter(
      (c): c is TableColumn => !!c && typeof c === 'object'
    );
    const safeRows = (Array.isArray(arch.rows) ? arch.rows : []).filter(
      (r): r is Record<string, any> => !!r && typeof r === 'object'
    );
    const cfg = resolveTableEntryConfig({ columns: safeCols, rows: safeRows });
    const rowParam = cfg.mode === 'rows';
    const baseColSet = new Set(cfg.baseColIds);
    const displayCols = safeCols;
    const archDeptName = getDeptNameById(arch.departmentId, arch.departmentName, lang);

    const getRowTime = (row: Record<string, any>) => {
      if (row._recordedAt) return String(row._recordedAt);
      const timeCol = safeCols.find(isTimeColumn);
      if (timeCol && row[timeCol.id] !== undefined && row[timeCol.id] !== '') {
        return String(row[timeCol.id]);
      }
      return '—';
    };

    const getRowMember = (row: Record<string, any>) => (row._recordedBy ? String(row._recordedBy) : '—');

    return (
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
        <div
          className="border rounded-2xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
          style={{ backgroundColor: cardBg, borderColor: `${accentColor}55` }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3" style={{ borderColor: borderCol }}>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border"
                  style={{ backgroundColor: `${accentColor}22`, borderColor: `${accentColor}66`, color: accentColor }}
                >
                  <Archive className="w-3 h-3" />
                  <span>{isEn ? `Archived — Day ${arch.operationalDay}` : `مؤرشف — يوم ${arch.operationalDay}`}</span>
                </span>
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                >
                  <Lock className="w-3 h-3" />
                  <span>{isEn ? 'Read-only' : 'للقراءة فقط'}</span>
                </span>
                {arch.approved && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{isEn ? `Approved — ${arch.approvedBy || 'Admin'}` : `معتمد — ${arch.approvedBy || 'مسؤول'}`}</span>
                  </span>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-bold" style={{ color: textCol }}>
                {arch.title}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: mutedCol }}>
                {isEn ? 'Department:' : 'القسم:'} {archDeptName} • {isEn ? 'Archived:' : 'تاريخ الأرشفة:'}{' '}
                {new Date(arch.archivedAt).toLocaleString(locale)}
                {arch.approved && arch.approvedAt && (
                  <span>
                    {' '}• {isEn ? 'Approved:' : 'الاعتماد:'} {new Date(arch.approvedAt).toLocaleString(locale)}
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!arch.approved && canApproveArchive && onApproveArchivedTable && (
                <button
                  onClick={() => onApproveArchivedTable(arch.id)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-xs font-bold rounded-xl flex items-center gap-1.5"
                  style={{ color: '#ffffff' }}
                  data-keep-white="true"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Approve Report' : 'اعتماد التقرير'}</span>
                </button>
              )}
              {canExport && (
                <button
                  onClick={() =>
                    exportCustomTableToExcel(
                      `${arch.title}_${arch.operationalDay}`,
                      safeCols,
                      safeRows
                    )
                  }
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-xs font-bold rounded-xl flex items-center gap-1.5"
                  style={{ color: '#ffffff' }}
                  data-keep-white="true"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Export Excel' : 'تصدير إكسل'}</span>
                </button>
              )}
              <button
                onClick={() => setPreviewArchive(null)}
                className="p-1.5 rounded-lg border hover:opacity-80"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[65vh] rounded-xl border" style={{ borderColor: borderCol }}>
            <table className={`w-full text-xs border-collapse ${isRtl ? 'text-right' : 'text-left'}`}>
              <thead className="sticky top-0 z-10" style={{ backgroundColor: cardAltBg, color: mutedCol }}>
                <tr>
                  {!rowParam && (
                    <th
                      className={`sticky z-20 p-2.5 font-bold whitespace-nowrap border-b min-w-[140px] ${
                        isRtl ? 'right-0 border-l' : 'left-0 border-r'
                      }`}
                      style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                    >
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Time / User' : 'الوقت / العضو'}</span>
                      </div>
                    </th>
                  )}
                  {displayCols.map((c) => {
                    const isReadingMetaCol = rowParam && !baseColSet.has(c.id);
                    const isStickyBase = rowParam && c.id === cfg.paramColId;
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
                            <span className="inline-flex items-center gap-1 truncate max-w-[130px]">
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
                {safeRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={displayCols.length + (rowParam ? 0 : 1)}
                      className="text-center py-8"
                      style={{ color: mutedCol }}
                    >
                      {isEn ? 'No rows recorded in this archived snapshot.' : 'لا توجد صفوف مسجلة في هذه النسخة المؤرشفة.'}
                    </td>
                  </tr>
                ) : (
                  safeRows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {!rowParam && (
                        <td
                          className={`sticky z-[5] px-2.5 py-2 whitespace-nowrap ${
                            isRtl ? 'right-0 border-l' : 'left-0 border-r'
                          }`}
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                        >
                          <div className="flex flex-col gap-0.5">
                            {row._recordedUnit && (
                              <span className="text-[10px] font-extrabold" style={{ color: textCol }}>
                                {String(row._recordedUnit)}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums" style={{ color: accentColor }}>
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{getRowTime(row)}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] truncate max-w-[140px]" style={{ color: mutedCol }}>
                              <UserIcon className="w-3 h-3 shrink-0" />
                              <span className="truncate">{getRowMember(row)}</span>
                            </span>
                          </div>
                        </td>
                      )}
                      {displayCols.map((c) => {
                        const rawVal = row[c.id];
                        const formatted =
                          rawVal === undefined || rawVal === null || rawVal === '' ? '—' : String(rawVal);
                        const isStickyBase = rowParam && c.id === cfg.paramColId;
                        const isUnitCol = rowParam && !!cfg.unitColId && c.id === cfg.unitColId;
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
      </div>
    );
  };

  return (
    <div className="w-full mx-auto p-2.5 space-y-3">
      {/* Compact Header */}
      <div
        className="p-3 rounded-xl border shadow-md flex flex-col items-start justify-between gap-2 transition-colors duration-300"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
      >
        <div className="min-w-0 w-full">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-sm font-bold" style={{ color: textCol }}>
              {isEn ? 'Archive & Data Management — RO. KABO' : 'الأرشيف وإدارة البيانات — RO. KABO'}
            </h2>
            <span
              className="px-2 py-0.5 rounded-full text-[9px] font-semibold border"
              style={{
                backgroundColor: `${accentColor}1a`,
                borderColor: `${accentColor}55`,
                color: accentColor,
              }}
            >
              {isEn ? 'Unified Archive Hub' : 'مركز الأرشيف والبيانات'}
            </span>
          </div>
          <p className="text-[10.5px] mt-0.5 leading-snug" style={{ color: mutedCol }}>
            {isEn
              ? 'Manage tables, daily 6:00 AM archive snapshots, and Excel/PDF exports in one organized place.'
              : 'إدارة الجداول والبيانات والأرشفة اليومية (6:00 صباحاً) والتصدير في مكان واحد منظم.'}
          </p>
        </div>
        {canExport && canViewArchive && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              onClick={() => exportToExcel(filteredReadings, departments, 'RO_KABO_Comprehensive_Report.xlsx')}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-[10.5px] font-bold rounded-lg shadow transition flex items-center gap-1"
              style={{ color: '#ffffff' }}
              data-keep-white="true"
            >
              <FileSpreadsheet className="w-3 h-3" />
              <span>{isEn ? 'Export Excel' : 'تصدير إكسل'}</span>
            </button>
            <button
              onClick={() => exportToPDF(filteredReadings, departments, 'RO. KABO Plant Comprehensive Report')}
              className="btn-accent px-2.5 py-1 text-[10.5px] font-bold rounded-lg shadow transition flex items-center gap-1 hover:opacity-90"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              <FileText className="w-3 h-3" />
              <span>{isEn ? 'Export PDF' : 'تصدير PDF'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Top Organized Tabs (Data Management promoted to first position at the top) */}
      <div
        className={`p-1 rounded-xl border shadow-sm grid gap-1 ${
          canShowDataManagement && canViewArchive
            ? 'grid-cols-3'
            : canShowDataManagement || canViewArchive
            ? 'grid-cols-2'
            : 'grid-cols-1'
        }`}
        style={{ backgroundColor: cardBg, borderColor: borderCol }}
      >
        {canShowDataManagement && (
          <button
            onClick={() => setActiveTab('data-management')}
            className="px-1 py-1.5 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden"
            style={
              activeTab === 'data-management'
                ? { backgroundColor: accentColor, color: accentText }
                : { backgroundColor: 'transparent', color: mutedCol }
            }
            data-keep-white={activeTab === 'data-management' ? 'true' : undefined}
          >
            <Database className="w-3 h-3 shrink-0" />
            <span className="truncate">{isEn ? 'Data Mgmt' : 'إدارة البيانات'}</span>
            <span
              className="px-1 py-0.5 rounded-full text-[9px] font-bold tabular-nums shrink-0"
              style={{
                backgroundColor: activeTab === 'data-management' ? 'rgba(255,255,255,0.22)' : cardAltBg,
                color: activeTab === 'data-management' ? accentText : accentColor,
              }}
            >
              {customTables.length}
            </span>
          </button>
        )}

        {canViewArchive && (
          <button
            onClick={() => setActiveTab('archive')}
            className="px-1 py-1.5 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden"
            style={
              activeTab === 'archive'
                ? { backgroundColor: accentColor, color: accentText }
                : { backgroundColor: 'transparent', color: mutedCol }
            }
            data-keep-white={activeTab === 'archive' ? 'true' : undefined}
          >
            <Archive className="w-3 h-3 shrink-0" />
            <span className="truncate">{isEn ? 'Archive' : 'الأرشيف اليومي'}</span>
            <span
              className="px-1 py-0.5 rounded-full text-[9px] font-bold tabular-nums shrink-0"
              style={{
                backgroundColor: activeTab === 'archive' ? 'rgba(255,255,255,0.22)' : cardAltBg,
                color: activeTab === 'archive' ? accentText : accentColor,
              }}
            >
              {archivedTables.length}
            </span>
          </button>
        )}

        {canViewArchive && (
          <button
            onClick={() => setActiveTab('readings')}
            className="px-1 py-1.5 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden"
            style={
              activeTab === 'readings'
                ? { backgroundColor: accentColor, color: accentText }
                : { backgroundColor: 'transparent', color: mutedCol }
            }
            data-keep-white={activeTab === 'readings' ? 'true' : undefined}
          >
            <FileSpreadsheet className="w-3 h-3 shrink-0" />
            <span className="truncate">{isEn ? 'Readings' : 'سجل القراءات'}</span>
            <span
              className="px-1 py-0.5 rounded-full text-[9px] font-bold tabular-nums shrink-0"
              style={{
                backgroundColor: activeTab === 'readings' ? 'rgba(255,255,255,0.22)' : cardAltBg,
                color: activeTab === 'readings' ? accentText : accentColor,
              }}
            >
              {readings.length}
            </span>
          </button>
        )}
      </div>

      {/* Compact Archive Summary KPI Strip */}
      {canViewArchive && activeTab !== 'data-management' && (() => {
        const approvedCount = archivedTables.filter((a) => a.approved).length;
        const abnormalReadingsCount = readings.filter((r) => r.status !== 'normal').length;
        return (
          <div className="grid grid-cols-2 gap-1.5">
            <div
              className="px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-1.5"
              style={{ backgroundColor: cardBg, borderColor: borderCol }}
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold truncate" style={{ color: mutedCol }}>
                  {isEn ? 'Archived' : 'المؤرشفة'}
                </div>
                <div className="text-sm font-black tabular-nums leading-tight" style={{ color: textCol }}>
                  {archivedTables.length}
                </div>
              </div>
              <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${accentColor}20`, color: accentColor }}>
                <Archive className="w-3 h-3" />
              </div>
            </div>

            <div
              className="px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-1.5"
              style={{ backgroundColor: cardBg, borderColor: borderCol }}
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold truncate" style={{ color: mutedCol }}>
                  {isEn ? 'Approved' : 'المعتمدة'}
                </div>
                <div className="text-sm font-black tabular-nums leading-tight text-emerald-400">
                  {approvedCount} <span className="text-[10px] font-normal" style={{ color: mutedCol }}>/ {archivedTables.length}</span>
                </div>
              </div>
              <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="w-3 h-3" />
              </div>
            </div>

            <div
              className="px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-1.5"
              style={{ backgroundColor: cardBg, borderColor: borderCol }}
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold truncate" style={{ color: mutedCol }}>
                  {isEn ? 'Readings' : 'القراءات'}
                </div>
                <div className="text-sm font-black tabular-nums leading-tight" style={{ color: accentColor }}>
                  {readings.length}
                </div>
              </div>
              <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${accentColor}20`, color: accentColor }}>
                <TrendingUp className="w-3 h-3" />
              </div>
            </div>

            <div
              className="px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-1.5"
              style={{ backgroundColor: cardBg, borderColor: borderCol }}
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold truncate" style={{ color: mutedCol }}>
                  {isEn ? 'Alerts' : 'تحذير وحرج'}
                </div>
                <div className={`text-sm font-black tabular-nums leading-tight ${abnormalReadingsCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {abnormalReadingsCount}
                </div>
              </div>
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${abnormalReadingsCount > 0 ? 'bg-amber-500/15 text-amber-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
                <AlertTriangle className="w-3 h-3" />
              </div>
            </div>
          </div>
        );
      })()}

      {notice && (
        <div
          className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-200'
              : 'bg-cyan-950/60 border-cyan-700/60 text-cyan-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          ) : (
            <Info className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {activeTab === 'data-management' && canShowDataManagement && currentUser && onSaveCustomTable && onDeleteCustomTable ? (
        <DesignDepartmentView
          department={designDeptObj}
          departments={designDepts}
          customTables={customTables}
          onSaveCustomTable={onSaveCustomTable}
          onDeleteCustomTable={onDeleteCustomTable}
          currentUser={currentUser}
          activeTheme={activeTheme}
          initialTargetDeptId={initialTargetDeptId}
          onConsumeInitialTarget={onConsumeInitialTarget}
          aiEnabled={aiEnabled}
          lang={lang}
          embedded
        />
      ) : activeTab === 'archive' ? (
        <div className="space-y-2.5">
          {/* Compact Auto-archive 6 AM Strip + Small Manual Trigger */}
          <div
            className="px-3 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2"
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div
                className="p-1 rounded-md shrink-0"
                style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
              >
                <Clock className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold leading-tight truncate" style={{ color: textCol }}>
                  {isEn ? 'Auto Daily Archive — 6:00 AM' : 'الأرشفة التلقائية اليومية — 6:00 صباحاً'}
                </div>
              </div>
            </div>

            {canApproveArchive && (!confirmArchiveNow ? (
              <button
                onClick={() => setConfirmArchiveNow(true)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold border transition shrink-0 flex items-center gap-1"
                style={{
                  backgroundColor: `${accentColor}1a`,
                  borderColor: `${accentColor}66`,
                  color: accentColor,
                }}
              >
                <Archive className="w-3 h-3" />
                <span>{isEn ? 'Archive Now' : 'أرشفة اليوم الآن'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[10px] font-semibold" style={{ color: textCol }}>
                  {isEn ? 'Confirm?' : 'تأكيد؟'}
                </span>
                <button
                  onClick={handleManualArchive}
                  className="btn-accent px-2 py-0.5 rounded-md text-[10px] font-bold"
                  style={{ backgroundColor: accentColor, color: accentText }}
                  data-keep-white="true"
                >
                  {isEn ? 'Yes' : 'نعم'}
                </button>
                <button
                  onClick={() => setConfirmArchiveNow(false)}
                  className="px-2 py-0.5 rounded-md text-[10px] border"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                >
                  {isEn ? 'No' : 'لا'}
                </button>
              </div>
            ))}
          </div>

          {/* Archived Tables List */}
          {filteredArchives.length === 0 ? (
            <div
              className="p-6 rounded-xl border border-dashed text-center space-y-1.5"
              style={{ backgroundColor: cardBg, borderColor: borderCol }}
            >
              <Archive className="w-8 h-8 mx-auto opacity-40" style={{ color: accentColor }} />
              <div className="text-xs font-bold" style={{ color: textCol }}>
                {isEn ? 'No archived tables yet' : 'لا توجد جداول في الأرشيف حالياً'}
              </div>
              <p className="text-[11px] max-w-md mx-auto" style={{ color: mutedCol }}>
                {isEn
                  ? 'Tables appear here automatically after 24 hours at 6:00 AM, or when you click "Archive Now".'
                  : 'تظهر هنا تلقائياً جميع الجداول بعد مرور 24 ساعة عند الساعة 6:00 صباحاً، أو عند الضغط على "أرشفة اليوم الآن".'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {filteredArchives.map((arch) => {
                const safeCols = Array.isArray(arch.columns) ? arch.columns : [];
                const safeRows = Array.isArray(arch.rows) ? arch.rows : [];
                const cardCfg = resolveTableEntryConfig({ columns: safeCols, rows: safeRows });
                const rowParam = cardCfg.mode === 'rows';
                const cardBaseSet = new Set(cardCfg.baseColIds);
                const readingsCount = rowParam
                  ? safeCols.filter((c) => !cardBaseSet.has(c.id)).length
                  : safeRows.length;
                const localizedDept = getDeptNameById(arch.departmentId, arch.departmentName, lang);

                return (
                  <div
                    key={arch.id}
                    className="p-2.5 sm:p-3 rounded-xl border shadow-sm space-y-2 transition"
                    style={{ backgroundColor: cardBg, borderColor: borderCol }}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1 mb-1">
                          <span
                            className="px-1.5 py-0.5 rounded-full text-[9px] font-bold border"
                            style={{
                              backgroundColor: `${accentColor}22`,
                              borderColor: `${accentColor}55`,
                              color: accentColor,
                            }}
                          >
                            {localizedDept}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold border"
                            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                          >
                            {isEn ? `Day ${arch.operationalDay}` : `يوم ${arch.operationalDay}`}
                          </span>
                          {arch.approved && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold border border-emerald-500/40 bg-emerald-500/15 text-emerald-500">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              <span>{isEn ? 'Approved' : 'معتمد'}</span>
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-xs truncate" style={{ color: textCol }} title={arch.title}>
                          {arch.title}
                        </h4>
                        <div className="text-[10px] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5" style={{ color: mutedCol }}>
                          <span>
                            {readingsCount}{' '}
                            {isEn ? (rowParam ? 'col(s)' : 'row(s)') : rowParam ? 'عمود قراءة' : 'قراءة'}
                          </span>
                          <span>•</span>
                          <span>
                            {new Date(arch.archivedAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        </div>
                      </div>
                      <Lock className="w-3.5 h-3.5 shrink-0 opacity-50" style={{ color: mutedCol }} />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t" style={{ borderColor: borderCol }}>
                      <button
                        onClick={() => setPreviewArchive(arch)}
                        className="btn-accent px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 hover:opacity-90"
                        style={{ backgroundColor: accentColor, color: accentText }}
                        data-keep-white="true"
                      >
                        <Eye className="w-3 h-3" />
                        <span>{isEn ? 'View' : 'عرض الجدول'}</span>
                      </button>

                      {!arch.approved && canApproveArchive && onApproveArchivedTable && (
                        <button
                          onClick={() => onApproveArchivedTable(arch.id)}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold border border-emerald-600/50 bg-emerald-600/15 text-emerald-500 hover:bg-emerald-600/25 flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{isEn ? 'Approve' : 'اعتماد'}</span>
                        </button>
                      )}

                      {canExport && (
                        <button
                          onClick={() =>
                            exportCustomTableToExcel(
                              `${arch.title}_${arch.operationalDay}`,
                              safeCols,
                              safeRows
                            )
                          }
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold border border-emerald-700/50 bg-emerald-600/15 text-emerald-500 hover:bg-emerald-600/25 flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>{isEn ? 'Excel' : 'إكسل'}</span>
                        </button>
                      )}

                      {canDeleteArchive && (confirmDeleteId === arch.id ? (
                        <div className={`flex items-center gap-1 ${isRtl ? 'mr-auto' : 'ml-auto'}`}>
                          <button
                            onClick={() => {
                              onDeleteArchivedTable(arch.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white"
                            data-keep-white="true"
                          >
                            {isEn ? 'Delete' : 'حذف'}
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 rounded-md text-[10px] border"
                            style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: mutedCol }}
                          >
                            {isEn ? 'Cancel' : 'إلغاء'}
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(arch.id)}
                          className={`p-1 rounded-lg border text-rose-500 hover:opacity-80 ${isRtl ? 'mr-auto' : 'ml-auto'}`}
                          style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                          title={isEn ? 'Delete from archive' : 'حذف من الأرشيف'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Readings Filters */}
          <div
            className="border p-4 rounded-2xl flex flex-wrap items-center gap-4"
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
          >
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4" style={{ color: accentColor }} />
              <span className="text-xs font-semibold" style={{ color: textCol }}>
                {isEn ? 'Department:' : 'فلترة حسب القسم:'}
              </span>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="border rounded-xl px-3 py-1.5 text-xs focus:outline-none"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              >
                <option value="all">{isEn ? `All ${departments.length} Departments` : `جميع الأقسام الـ ${departments.length}`}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {getDeptDisplayName(d, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold" style={{ color: textCol }}>
                {isEn ? 'Status:' : 'فلترة حسب الحالة:'}
              </span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border rounded-xl px-3 py-1.5 text-xs focus:outline-none"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              >
                <option value="all">{isEn ? 'All Statuses' : 'جميع الحالات'}</option>
                <option value="normal">{isEn ? 'Normal' : 'طبيعي'}</option>
                <option value="warning">{isEn ? 'Warning' : 'تحذير'}</option>
                <option value="critical">{isEn ? 'Critical' : 'حرج'}</option>
              </select>
            </div>

            <div className={`text-xs ${isRtl ? 'mr-auto' : 'ml-auto'}`} style={{ color: mutedCol }}>
              {isEn ? `Showing ${filteredReadings.length} matching records` : `عرض ${filteredReadings.length} نتيجة مطابقة`}
            </div>
          </div>

          {/* Readings Table */}
          <div
            className="border rounded-2xl overflow-hidden shadow-xl"
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
          >
            <div className="overflow-x-auto">
              <table className={`w-full text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                <thead
                  className="uppercase font-semibold border-b"
                  style={{ backgroundColor: cardAltBg, color: mutedCol, borderColor: borderCol }}
                >
                  <tr>
                    <th className="p-3">{isEn ? 'Department' : 'القسم'}</th>
                    <th className="p-3">{isEn ? 'Unit' : 'الوحدة'}</th>
                    <th className="p-3">{isEn ? 'Date & Time' : 'التاريخ والوقت'}</th>
                    <th className="p-3">{isEn ? 'Pressure (bar)' : 'الضغط (بار)'}</th>
                    <th className="p-3">{isEn ? 'Flow (m³/h)' : 'التدفق (م³/س)'}</th>
                    <th className="p-3">{isEn ? 'Salinity TDS' : 'الملوحة TDS'}</th>
                    <th className="p-3">pH</th>
                    <th className="p-3">{isEn ? 'Status' : 'الحالة'}</th>
                    <th className="p-3">{isEn ? 'Recorded By & Notes' : 'المسؤول والملاحظات'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: borderCol, color: textCol }}>
                  {filteredReadings.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-8" style={{ color: mutedCol }}>
                        {isEn ? 'No data matches the current filters.' : 'لا توجد بيانات مطابقة لخيارات الفلترة الحالية.'}
                      </td>
                    </tr>
                  ) : (
                    filteredReadings.map((r) => (
                      <tr key={r.id}>
                        <td className="p-3 font-bold">{deptMap.get(r.departmentId) || getDeptNameById(r.departmentId, r.departmentId, lang)}</td>
                        <td className="p-3">{r.unitIndex ? (isEn ? `Unit #${r.unitIndex}` : `وحدة #${r.unitIndex}`) : '-'}</td>
                        <td className="p-3 tabular-nums">{new Date(r.timestamp).toLocaleString(locale)}</td>
                        <td className="p-3 font-semibold" style={{ color: accentColor }}>
                          {r.pressure ?? '-'}
                        </td>
                        <td className="p-3">{r.flow ?? '-'}</td>
                        <td className="p-3">{r.tds ?? '-'}</td>
                        <td className="p-3">{r.ph ?? '-'}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              r.status === 'warning'
                                ? 'bg-amber-500/20 text-amber-500'
                                : r.status === 'critical'
                                ? 'bg-red-500/20 text-red-500'
                                : 'bg-emerald-500/20 text-emerald-500'
                            }`}
                          >
                            {statusLabel(r.status)}
                          </span>
                        </td>
                        <td className="p-3 max-w-xs truncate">
                          <div className="font-semibold">{r.recordedBy}</div>
                          <div className="text-[11px] truncate" style={{ color: mutedCol }}>
                            {r.notes}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {previewArchive && renderArchiveTablePreview(archivedTables.find((a) => a.id === previewArchive.id) || previewArchive)}
    </div>
  );
};
