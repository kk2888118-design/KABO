import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  Plus,
  Trash2,
  Wrench,
  CalendarClock,
  Minus,
} from 'lucide-react';
import {
  Department,
  InventoryCategory,
  InventoryItem,
  MaintenanceCategory,
  MaintenanceTask,
} from '../types';
import { Lang, getDeptDisplayName } from '../utils/i18n';
import { ThemeOption } from './SettingsView';

interface MaintenanceCipViewProps {
  departments: Department[];
  tasks: MaintenanceTask[];
  inventory: InventoryItem[];
  currentUserName: string;
  onAddTask: (task: Omit<MaintenanceTask, 'id'>) => void;
  onCompleteTask: (taskId: string, completedBy: string) => void;
  onDeleteTask: (taskId: string) => void;
  onAddInventoryItem: (item: Omit<InventoryItem, 'id'>) => void;
  onAdjustInventory: (itemId: string, delta: number) => void;
  onDeleteInventoryItem: (itemId: string) => void;
  canManage: boolean;
  activeTheme: ThemeOption;
  lang?: Lang;
}

function addDaysISO(baseDate: string, days: number): string {
  const d = new Date(baseDate);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    now.setDate(now.getDate() + days);
    return now.toISOString().slice(0, 10);
  }
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysUntil(dateStr: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export const MaintenanceCipView: React.FC<MaintenanceCipViewProps> = ({
  departments,
  tasks,
  inventory,
  currentUserName,
  onAddTask,
  onCompleteTask,
  onDeleteTask,
  onAddInventoryItem,
  onAdjustInventory,
  onDeleteInventoryItem,
  canManage,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [tab, setTab] = useState<'tasks' | 'inventory'>('tasks');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showInvForm, setShowInvForm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);
  const [confirmDeleteInvId, setConfirmDeleteInvId] = useState<string | null>(null);

  // Task draft
  const [tTitle, setTTitle] = useState('');
  const [tDeptId, setTDeptId] = useState(departments[0]?.id || 'swro');
  const [tCat, setTCat] = useState<MaintenanceCategory>('cip');
  const [tInterval, setTInterval] = useState(30);
  const [tSpareId, setTSpareId] = useState('');
  const [tSpareQty, setTSpareQty] = useState(1);
  const [tNotes, setTNotes] = useState('');

  // Inventory draft
  const [iName, setIName] = useState('');
  const [iCat, setICat] = useState<InventoryCategory>('filters');
  const [iQty, setIQty] = useState(10);
  const [iMin, setIMin] = useState(5);
  const [iUnit, setIUnit] = useState(isEn ? 'pcs' : 'قطعة');
  const [iLocation, setILocation] = useState('');

  const lowStockItems = useMemo(
    () => inventory.filter((item) => item.quantity <= item.minQuantity),
    [inventory]
  );

  const overdueCount = useMemo(
    () => tasks.filter((t) => daysUntil(t.nextDueAt) < 0).length,
    [tasks]
  );

  const dueSoonCount = useMemo(
    () => tasks.filter((t) => {
      const d = daysUntil(t.nextDueAt);
      return d >= 0 && d <= 3;
    }).length,
    [tasks]
  );

  const catLabel = (c: MaintenanceCategory) => {
    const map: Record<MaintenanceCategory, { ar: string; en: string }> = {
      cip: { ar: 'غسيل أغشية CIP', en: 'CIP Wash' },
      filter: { ar: 'تغيير فلاتر', en: 'Filter Change' },
      pump: { ar: 'صيانة طلمبات', en: 'Pump Service' },
      electrical: { ar: 'فحص كهربائي', en: 'Electrical Check' },
      calibration: { ar: 'معايرة حساسات', en: 'Calibration' },
    };
    return isEn ? map[c].en : map[c].ar;
  };

  const invCatLabel = (c: InventoryCategory) => {
    const map: Record<InventoryCategory, { ar: string; en: string }> = {
      filters: { ar: 'فلاتر', en: 'Filters' },
      chemicals: { ar: 'كيماويات', en: 'Chemicals' },
      membranes: { ar: 'أغشية RO', en: 'Membranes' },
      mechanical: { ar: 'ميكانيكا', en: 'Mechanical' },
      electrical: { ar: 'كهرباء', en: 'Electrical' },
      other: { ar: 'أخرى', en: 'Other' },
    };
    return isEn ? map[c].en : map[c].ar;
  };

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2800);
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    onAddTask({
      title: tTitle.trim(),
      departmentId: tDeptId,
      category: tCat,
      intervalDays: Math.max(1, Number(tInterval) || 30),
      lastDoneAt: today,
      nextDueAt: addDaysISO(today, Math.max(1, Number(tInterval) || 30)),
      sparePartId: tSpareId || undefined,
      sparePartQty: tSpareId ? Math.max(0, Number(tSpareQty) || 0) : undefined,
      notes: tNotes.trim(),
    });
    setTTitle('');
    setTNotes('');
    setTSpareId('');
    setShowTaskForm(false);
    flashNotice(isEn ? 'Maintenance task added.' : 'تمت إضافة مهمة الصيانة بنجاح.');
  };

  const handleAddInvSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!iName.trim()) return;
    onAddInventoryItem({
      name: iName.trim(),
      category: iCat,
      quantity: Math.max(0, Number(iQty) || 0),
      minQuantity: Math.max(0, Number(iMin) || 0),
      unit: iUnit.trim() || (isEn ? 'pcs' : 'قطعة'),
      location: iLocation.trim() || undefined,
    });
    setIName('');
    setILocation('');
    setShowInvForm(false);
    flashNotice(isEn ? 'Spare part added to warehouse.' : 'تمت إضافة الصنف إلى المخزن.');
  };

  return (
    <div className="p-3 sm:p-5 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div
        className="p-4 rounded-2xl border shadow-md flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
      >
        <div>
          <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2" style={{ color: activeTheme.text }}>
            <Wrench className="w-5 h-5" style={{ color: activeTheme.accent }} />
            <span>{isEn ? 'Periodic Maintenance, CIP & Spare Parts' : 'الصيانة الدورية والـ CIP والمخزن'}</span>
          </h2>
          <p className="text-[11px] mt-0.5" style={{ color: activeTheme.muted }}>
            {isEn
              ? 'Automatic due-date alerts and warehouse spare-parts deduction on task completion.'
              : 'متابعة مواعيد غسيل الأغشية والصيانة مع خصم تلقائي لقطع الغيار من المخزن عند التنفيذ.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
          {overdueCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
              {isEn ? `${overdueCount} Overdue` : `${overdueCount} متأخرة`}
            </span>
          )}
          {dueSoonCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {isEn ? `${dueSoonCount} Due Soon` : `${dueSoonCount} قريبة`}
            </span>
          )}
          {lowStockItems.length > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/40">
              {isEn ? `${lowStockItems.length} Low Stock` : `${lowStockItems.length} نقص مخزون`}
            </span>
          )}
        </div>
      </div>

      {notice && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('tasks')}
            className="px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition"
            style={
              tab === 'tasks'
                ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText, borderColor: activeTheme.accent }
                : { backgroundColor: activeTheme.card, color: activeTheme.muted, borderColor: activeTheme.border }
            }
          >
            <CalendarClock className="w-4 h-4" />
            <span>{isEn ? `Maintenance & CIP (${tasks.length})` : `جدول الصيانة والـ CIP (${tasks.length})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('inventory')}
            className="px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition"
            style={
              tab === 'inventory'
                ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText, borderColor: activeTheme.accent }
                : { backgroundColor: activeTheme.card, color: activeTheme.muted, borderColor: activeTheme.border }
            }
          >
            <Package className="w-4 h-4" />
            <span>{isEn ? `Spare Parts (${inventory.length})` : `المخزن وقطع الغيار (${inventory.length})`}</span>
          </button>
        </div>

        {canManage && tab === 'tasks' && (
          <button
            type="button"
            onClick={() => setShowTaskForm((v) => !v)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow"
            style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Add Task' : 'إضافة مهمة صيانة'}</span>
          </button>
        )}

        {canManage && tab === 'inventory' && (
          <button
            type="button"
            onClick={() => setShowInvForm((v) => !v)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow"
            style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Add Part' : 'إضافة صنف للمخزن'}</span>
          </button>
        )}
      </div>

      {/* Tasks Tab */}
      {tab === 'tasks' && (
        <div className="space-y-3">
          {showTaskForm && canManage && (
            <form
              onSubmit={handleAddTaskSubmit}
              className="p-4 rounded-2xl border space-y-3"
              style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}66` }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Task Title *' : 'اسم المهمة *'}
                  </label>
                  <input
                    required
                    type="text"
                    value={tTitle}
                    onChange={(e) => setTTitle(e.target.value)}
                    placeholder={isEn ? 'e.g., SWRO Train 1 CIP Wash' : 'مثال: غسيل CIP لوحدة SWRO-1'}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Department' : 'القسم'}
                  </label>
                  <select
                    value={tDeptId}
                    onChange={(e) => setTDeptId(e.target.value)}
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
                    {isEn ? 'Category' : 'النوع'}
                  </label>
                  <select
                    value={tCat}
                    onChange={(e) => setTCat(e.target.value as MaintenanceCategory)}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  >
                    {(['cip', 'filter', 'pump', 'electrical', 'calibration'] as MaintenanceCategory[]).map((c) => (
                      <option key={c} value={c}>
                        {catLabel(c)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Interval (days)' : 'التكرار (بالأيام)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={tInterval}
                    onChange={(e) => setTInterval(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Linked Spare Part (auto-deduct)' : 'ربط بصنف من المخزن (خصم تلقائي)'}
                  </label>
                  <select
                    value={tSpareId}
                    onChange={(e) => setTSpareId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  >
                    <option value="">{isEn ? 'None' : 'بدون خصم'}</option>
                    {inventory.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.quantity} {i.unit})
                      </option>
                    ))}
                  </select>
                </div>
                {tSpareId && (
                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                      {isEn ? 'Qty to deduct' : 'الكمية المخصومة عند التنفيذ'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={tSpareQty}
                      onChange={(e) => setTSpareQty(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border text-xs"
                      style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                    />
                  </div>
                )}
              </div>
              <input
                type="text"
                value={tNotes}
                onChange={(e) => setTNotes(e.target.value)}
                placeholder={isEn ? 'Optional notes...' : 'ملاحظات إضافية (اختياري)...'}
                className="w-full px-3 py-2 rounded-lg border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTaskForm(false)}
                  className="px-3 py-1.5 rounded-lg border text-xs"
                  style={{ borderColor: activeTheme.border, color: activeTheme.muted }}
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-bold"
                  style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                >
                  {isEn ? 'Save Task' : 'حفظ المهمة'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tasks.map((task) => {
              const days = daysUntil(task.nextDueAt);
              const statusTone = days < 0 ? 'overdue' : days <= 3 ? 'soon' : 'ok';
              const dept = departments.find((d) => d.id === task.departmentId);
              const linkedItem = inventory.find((i) => i.id === task.sparePartId);

              return (
                <div
                  key={task.id}
                  className="p-4 rounded-2xl border shadow-sm space-y-2.5"
                  style={{
                    backgroundColor: activeTheme.card,
                    borderColor:
                      statusTone === 'overdue'
                        ? 'rgba(244,63,94,0.6)'
                        : statusTone === 'soon'
                        ? 'rgba(245,158,11,0.55)'
                        : activeTheme.border,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{ backgroundColor: `${activeTheme.accent}22`, color: activeTheme.accent }}
                        >
                          {catLabel(task.category)}
                        </span>
                        <span className="text-[10px]" style={{ color: activeTheme.muted }}>
                          {dept ? getDeptDisplayName(dept, lang) : task.departmentId}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm" style={{ color: activeTheme.text }}>
                        {task.title}
                      </h4>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        statusTone === 'overdue'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : statusTone === 'soon'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      }`}
                    >
                      {days < 0
                        ? isEn
                          ? `Overdue ${Math.abs(days)}d`
                          : `متأخرة ${Math.abs(days)} يوم`
                        : days === 0
                        ? isEn
                          ? 'Due Today'
                          : 'مستحقة اليوم'
                        : isEn
                        ? `In ${days}d`
                        : `بعد ${days} يوم`}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[10px]" style={{ color: activeTheme.muted }}>
                    <div>
                      <div>{isEn ? 'Last Done' : 'آخر تنفيذ'}</div>
                      <div className="font-bold tabular-nums mt-0.5" style={{ color: activeTheme.text }}>
                        {task.lastDoneAt}
                      </div>
                    </div>
                    <div>
                      <div>{isEn ? 'Next Due' : 'الموعد القادم'}</div>
                      <div className="font-bold tabular-nums mt-0.5" style={{ color: activeTheme.text }}>
                        {task.nextDueAt}
                      </div>
                    </div>
                    <div>
                      <div>{isEn ? 'Every' : 'التكرار'}</div>
                      <div className="font-bold tabular-nums mt-0.5" style={{ color: activeTheme.text }}>
                        {task.intervalDays} {isEn ? 'days' : 'يوم'}
                      </div>
                    </div>
                  </div>

                  {linkedItem && (
                    <div className="px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 border" style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.muted }}>
                      <span>
                        {isEn ? 'Auto-deducts:' : 'يخصم تلقائياً:'}{' '}
                        <strong style={{ color: activeTheme.text }}>
                          {task.sparePartQty || 0} {linkedItem.unit} {linkedItem.name}
                        </strong>
                      </span>
                      <span className={linkedItem.quantity <= linkedItem.minQuantity ? 'text-rose-400 font-bold' : ''}>
                        {isEn ? `Stock: ${linkedItem.quantity}` : `المتوفر: ${linkedItem.quantity}`}
                      </span>
                    </div>
                  )}

                  {task.notes && (
                    <p className="text-[11px]" style={{ color: activeTheme.muted }}>
                      {task.notes}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onCompleteTask(task.id, currentUserName);
                        flashNotice(
                          linkedItem
                            ? isEn
                              ? `Task completed & ${task.sparePartQty || 0} ${linkedItem.unit} deducted from stock.`
                              : `تم تنفيذ المهمة وخصم ${task.sparePartQty || 0} ${linkedItem.unit} من ${linkedItem.name}.`
                            : isEn
                            ? 'Task marked complete. Next date scheduled.'
                            : 'تم تسجيل تنفيذ المهمة وجدولة الموعد القادم تلقائياً.'
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Mark Done' : 'تم التنفيذ'}</span>
                    </button>

                    {canManage && (
                      confirmDeleteTaskId === task.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTask(task.id);
                              setConfirmDeleteTaskId(null);
                            }}
                            className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold"
                          >
                            {isEn ? 'Confirm' : 'تأكيد الحذف'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTaskId(null)}
                            className="px-2 py-1 rounded border text-[10px]"
                            style={{ borderColor: activeTheme.border, color: activeTheme.muted }}
                          >
                            {isEn ? 'Cancel' : 'إلغاء'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTaskId(task.id)}
                          className="p-1.5 rounded-lg border text-rose-400 border-rose-500/30 hover:bg-rose-500/15 transition"
                          title={isEn ? 'Delete task' : 'حذف المهمة'}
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
        </div>
      )}

      {/* Inventory Tab */}
      {tab === 'inventory' && (
        <div className="space-y-3">
          {showInvForm && canManage && (
            <form
              onSubmit={handleAddInvSubmit}
              className="p-4 rounded-2xl border space-y-3"
              style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}66` }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Item Name *' : 'اسم الصنف *'}
                  </label>
                  <input
                    required
                    type="text"
                    value={iName}
                    onChange={(e) => setIName(e.target.value)}
                    placeholder={isEn ? 'e.g., 5 Micron Cartridge Filter' : 'مثال: فلتر كارتريدج 5 ميكرون'}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Category' : 'التصنيف'}
                  </label>
                  <select
                    value={iCat}
                    onChange={(e) => setICat(e.target.value as InventoryCategory)}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  >
                    {(['filters', 'chemicals', 'membranes', 'mechanical', 'electrical', 'other'] as InventoryCategory[]).map((c) => (
                      <option key={c} value={c}>
                        {invCatLabel(c)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Unit' : 'الوحدة'}
                  </label>
                  <input
                    type="text"
                    value={iUnit}
                    onChange={(e) => setIUnit(e.target.value)}
                    placeholder={isEn ? 'pcs / L / drum' : 'قطعة / لتر / برميل'}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Quantity' : 'الرصيد الحالي'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={iQty}
                    onChange={(e) => setIQty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Min Alert Qty' : 'حد التنبيه الأدنى'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={iMin}
                    onChange={(e) => setIMin(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'Location' : 'الموقع بالمخزن'}
                  </label>
                  <input
                    type="text"
                    value={iLocation}
                    onChange={(e) => setILocation(e.target.value)}
                    placeholder={isEn ? 'e.g., Shelf A2' : 'مثال: رف A2'}
                    className="w-full px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInvForm(false)}
                  className="px-3 py-1.5 rounded-lg border text-xs"
                  style={{ borderColor: activeTheme.border, color: activeTheme.muted }}
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-bold"
                  style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                >
                  {isEn ? 'Save Item' : 'حفظ الصنف'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {inventory.map((item) => {
              const isLow = item.quantity <= item.minQuantity;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl border shadow-sm space-y-3"
                  style={{
                    backgroundColor: activeTheme.card,
                    borderColor: isLow ? 'rgba(244,63,94,0.55)' : activeTheme.border,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                        style={{ backgroundColor: `${activeTheme.accent}22`, color: activeTheme.accent }}
                      >
                        {invCatLabel(item.category)}
                      </span>
                      <h4 className="font-bold text-sm mt-1" style={{ color: activeTheme.text }}>
                        {item.name}
                      </h4>
                      {item.location && (
                        <div className="text-[10px]" style={{ color: activeTheme.muted }}>
                          {item.location}
                        </div>
                      )}
                    </div>
                    {isLow && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 shrink-0">
                        <AlertTriangle className="w-3 h-3" />
                        <span>{isEn ? 'Low' : 'منخفض'}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <div className="text-[10px]" style={{ color: activeTheme.muted }}>
                        {isEn ? `Available (min ${item.minQuantity})` : `المتوفر (الحد الأدنى ${item.minQuantity})`}
                      </div>
                      <div className="text-xl font-black tabular-nums" style={{ color: isLow ? '#fb7185' : activeTheme.text }}>
                        {item.quantity} <span className="text-xs font-normal" style={{ color: activeTheme.muted }}>{item.unit}</span>
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onAdjustInventory(item.id, -1)}
                          className="w-7 h-7 rounded-lg border flex items-center justify-center hover:bg-rose-500/15 text-rose-400 transition"
                          style={{ borderColor: activeTheme.border }}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustInventory(item.id, 1)}
                          className="w-7 h-7 rounded-lg border flex items-center justify-center hover:bg-emerald-500/15 text-emerald-400 transition"
                          style={{ borderColor: activeTheme.border }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteInvId === item.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteInventoryItem(item.id);
                              setConfirmDeleteInvId(null);
                            }}
                            className="px-2 h-7 rounded-lg bg-rose-600 text-white text-[10px] font-bold"
                          >
                            {isEn ? 'OK' : 'تأكيد'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteInvId(item.id)}
                            className="w-7 h-7 rounded-lg border flex items-center justify-center text-rose-400/80 hover:bg-rose-500/15 transition"
                            style={{ borderColor: activeTheme.border }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
