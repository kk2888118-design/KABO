import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Play,
  Plus,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { Department, WorkOrder, WorkOrderSeverity, WorkOrderStatus } from '../types';
import { Lang, getDeptDisplayName } from '../utils/i18n';
import { ThemeOption } from './SettingsView';

interface WorkOrdersViewProps {
  departments: Department[];
  orders: WorkOrder[];
  currentUserName: string;
  onCreateOrder: (data: Omit<WorkOrder, 'id' | 'status' | 'createdAt'>) => void;
  onStartOrder: (id: string, assignedTo: string) => void;
  onResolveOrder: (id: string, resolutionNotes: string) => void;
  onDeleteOrder: (id: string) => void;
  canManage: boolean;
  canCreate?: boolean;
  activeTheme: ThemeOption;
  lang?: Lang;
}

function formatDowntime(startIso: string, endIso?: string, isEn?: boolean): string {
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '—';
  const totalMin = Math.round((end - start) / 60000);
  if (totalMin < 60) return isEn ? `${totalMin}m` : `${totalMin} د`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return isEn ? `${hrs}h ${mins}m` : `${hrs} س ${mins} د`;
}

export const WorkOrdersView: React.FC<WorkOrdersViewProps> = ({
  departments,
  orders,
  currentUserName,
  onCreateOrder,
  onStartOrder,
  onResolveOrder,
  onDeleteOrder,
  canManage,
  canCreate = true,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [statusFilter, setStatusFilter] = useState<'all' | WorkOrderStatus>('all');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolutionDraft, setResolutionDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Draft form
  const [title, setTitle] = useState('');
  const [deptId, setDeptId] = useState(departments[0]?.id || 'swro');
  const [unitIndex, setUnitIndex] = useState('');
  const [severity, setSeverity] = useState<WorkOrderSeverity>('high');
  const [desc, setDesc] = useState('');
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const counts = useMemo(
    () => ({
      open: orders.filter((o) => o.status === 'open').length,
      in_progress: orders.filter((o) => o.status === 'in_progress').length,
      resolved: orders.filter((o) => o.status === 'resolved').length,
    }),
    [orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.title.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.reportedBy.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 480;
        let { width, height } = img;
        if (width > max || height > max) {
          const r = Math.min(max / width, max / height);
          width = Math.round(width * r);
          height = Math.round(height * r);
        }
        const c = document.createElement('canvas');
        c.width = width;
        c.height = height;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setPhoto(c.toDataURL('image/jpeg', 0.72));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateOrder({
      departmentId: deptId,
      unitIndex: unitIndex ? Number(unitIndex) : undefined,
      title: title.trim(),
      description: desc.trim(),
      severity,
      reportedBy: currentUserName,
      imageDataUrl: photo,
    });
    setTitle('');
    setDesc('');
    setUnitIndex('');
    setPhoto(undefined);
    setShowForm(false);
  };

  const sevMeta = (s: WorkOrderSeverity) => {
    if (s === 'critical') return { label: isEn ? 'Critical' : 'حرج', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
    if (s === 'high') return { label: isEn ? 'High' : 'عالي', cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40' };
    if (s === 'medium') return { label: isEn ? 'Medium' : 'متوسط', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
    return { label: isEn ? 'Low' : 'منخفض', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/40' };
  };

  const statusMeta = (s: WorkOrderStatus) => {
    if (s === 'resolved') return { label: isEn ? 'Resolved' : 'تم الإصلاح', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
    if (s === 'in_progress') return { label: isEn ? 'In Progress' : 'قيد الإصلاح', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' };
    return { label: isEn ? 'Open' : 'مفتوح', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
  };

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-6 space-y-4">
      <div
        className="p-4 sm:p-5 rounded-2xl border shadow-md flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
      >
        <div>
          <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2" style={{ color: activeTheme.text }}>
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <span>{isEn ? 'Fault Tickets & Work Orders' : 'بلاغات الأعطال وأوامر العمل'}</span>
          </h2>
          <p className="text-[11px] mt-0.5" style={{ color: activeTheme.muted }}>
            {isEn
              ? 'Report faults with photos, track repair workflow, and measure total downtime.'
              : 'رفع بلاغات الأعطال بالصور ومتابعة الإصلاح (مفتوح ← قيد الإصلاح ← تم الإصلاح) وحساب زمن التوقف.'}
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow"
            style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            data-keep-white="true"
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Report Fault' : 'رفع بلاغ عطل جديد'}</span>
          </button>
        )}
      </div>

      {/* Add Fault Form */}
      {canCreate && showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-2xl border space-y-3 shadow-lg"
          style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}66` }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Fault Title *' : 'عنوان العطل *'}
              </label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isEn ? 'e.g., Leak in HPP discharge valve' : 'مثال: تسريب في محبس طرد مضخة الضغط العالي'}
                className="w-full px-3 py-2 rounded-lg border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Department' : 'القسم'}
              </label>
              <select
                value={deptId}
                onChange={(e) => setDeptId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {getDeptDisplayName(d, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Severity' : 'درجة الأهمية'}
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as WorkOrderSeverity)}
                className="w-full px-3 py-2 rounded-lg border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              >
                <option value="critical">{isEn ? 'Critical' : 'حرج (إيقاف فوري)'}</option>
                <option value="high">{isEn ? 'High' : 'عالي'}</option>
                <option value="medium">{isEn ? 'Medium' : 'متوسط'}</option>
                <option value="low">{isEn ? 'Low' : 'منخفض'}</option>
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder={isEn ? 'Describe the fault details...' : 'وصف تفاصيل العطل ومكانه بدقة...'}
            className="w-full px-3 py-2 rounded-lg border text-xs"
            style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              >
                <Camera className="w-3.5 h-3.5" style={{ color: activeTheme.accent }} />
                <span>{photo ? (isEn ? 'Change Photo' : 'تغيير الصورة') : (isEn ? 'Attach Photo' : 'إرفاق صورة العطل')}</span>
              </button>
              <input
                type="number"
                min={1}
                value={unitIndex}
                onChange={(e) => setUnitIndex(e.target.value)}
                placeholder={isEn ? 'Unit #' : 'رقم الوحدة'}
                className="w-24 px-2.5 py-1.5 rounded-lg border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
              {photo && <img src={photo} alt="" className="w-9 h-9 rounded-lg object-cover border" style={{ borderColor: activeTheme.border }} />}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3 py-1.5 rounded-lg border text-xs"
                style={{ borderColor: activeTheme.border, color: activeTheme.muted }}
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-bold shadow"
                style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                data-keep-white="true"
              >
                {isEn ? 'Submit Ticket' : 'إرسال البلاغ'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: isEn ? `All (${orders.length})` : `الكل (${orders.length})` },
            { id: 'open', label: isEn ? `Open (${counts.open})` : `مفتوح (${counts.open})` },
            { id: 'in_progress', label: isEn ? `In Progress (${counts.in_progress})` : `قيد الإصلاح (${counts.in_progress})` },
            { id: 'resolved', label: isEn ? `Resolved (${counts.resolved})` : `تم الإصلاح (${counts.resolved})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusFilter(t.id as typeof statusFilter)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border transition"
              style={
                statusFilter === t.id
                  ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText, borderColor: activeTheme.accent }
                  : { backgroundColor: activeTheme.card, color: activeTheme.muted, borderColor: activeTheme.border }
              }
              data-keep-white={statusFilter === t.id ? 'true' : undefined}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className={`w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 opacity-60 ${lang === 'ar' ? 'right-3' : 'left-3'}`} style={{ color: activeTheme.muted }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isEn ? 'Search tickets...' : 'بحث في البلاغات...'}
            className={`w-full py-1.5 rounded-xl border text-xs ${lang === 'ar' ? 'pr-8 pl-3' : 'pl-8 pr-3'}`}
            style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border, color: activeTheme.text }}
          />
        </div>
      </div>

      {/* Tickets List */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed text-center text-xs" style={{ borderColor: activeTheme.border, color: activeTheme.muted }}>
          {isEn ? 'No fault tickets yet. Everything is running smoothly!' : 'لا توجد بلاغات أعطال مطابقة حالياً.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((order) => {
            const sev = sevMeta(order.severity);
            const st = statusMeta(order.status);
            const dept = departments.find((d) => d.id === order.departmentId);
            return (
              <div
                key={order.id}
                className="p-4 rounded-2xl border shadow-sm space-y-3"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              >
                <div className="flex items-start gap-3">
                  {order.imageDataUrl && (
                    <img
                      src={order.imageDataUrl}
                      alt={order.title}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border"
                      style={{ borderColor: activeTheme.border }}
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${sev.cls}`}>
                        {sev.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.cls}`}>
                        {st.label}
                      </span>
                      <span className="text-[10px]" style={{ color: activeTheme.muted }}>
                        {dept ? getDeptDisplayName(dept, lang) : order.departmentId}
                        {order.unitIndex ? ` #${order.unitIndex}` : ''}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm" style={{ color: activeTheme.text }}>
                      {order.title}
                    </h4>
                    {order.description && (
                      <p className="text-xs leading-relaxed" style={{ color: activeTheme.muted }}>
                        {order.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]" style={{ color: activeTheme.muted }}>
                  <span>
                    {isEn ? 'Reported by:' : 'المُبلِّغ:'} <strong style={{ color: activeTheme.text }}>{order.reportedBy}</strong>
                    {order.assignedTo && (
                      <>
                        {' '}• {isEn ? 'Tech:' : 'الفني:'} <strong style={{ color: activeTheme.text }}>{order.assignedTo}</strong>
                      </>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold" style={{ color: order.status === 'resolved' ? '#10b981' : '#f59e0b' }}>
                    <Clock className="w-3 h-3" />
                    <span>
                      {isEn ? 'Downtime:' : 'زمن التوقف:'} {formatDowntime(order.createdAt, order.resolvedAt, isEn)}
                    </span>
                  </span>
                </div>

                {order.resolutionNotes && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px]">
                    <strong>{isEn ? 'Resolution:' : 'تفاصيل الإصلاح:'}</strong> {order.resolutionNotes}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {order.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => onStartOrder(order.id, currentUserName)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" />
                        <span>{isEn ? 'Start Repair' : 'بدء الإصلاح'}</span>
                      </button>
                    )}
                    {order.status !== 'resolved' && (
                      resolvingId === order.id ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            value={resolutionDraft}
                            onChange={(e) => setResolutionDraft(e.target.value)}
                            placeholder={isEn ? 'Resolution notes...' : 'ما تم إصلاحه...'}
                            className="px-2.5 py-1.5 rounded-lg border text-xs"
                            style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onResolveOrder(order.id, resolutionDraft.trim() || (isEn ? 'Fixed & tested' : 'تم الإصلاح والتجربة'));
                              setResolvingId(null);
                              setResolutionDraft('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                          >
                            {isEn ? 'Confirm' : 'تأكيد'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setResolvingId(order.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Mark Resolved' : 'تم الإصلاح'}</span>
                        </button>
                      )
                    )}
                  </div>

                  {canManage && (
                    confirmDeleteId === order.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteOrder(order.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold"
                      >
                        {isEn ? 'Confirm' : 'تأكيد الحذف'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(order.id)}
                        className="p-1.5 rounded-lg border text-rose-400 border-rose-500/30 hover:bg-rose-500/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
