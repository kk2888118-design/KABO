import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Clock, Plus, Send, AlertCircle } from 'lucide-react';
import { ShiftHandover, ShiftType } from '../types';
import { Lang } from '../utils/i18n';

interface ShiftHandoverPanelProps {
  departmentId: string;
  departmentName: string;
  currentUserName: string;
  handovers: ShiftHandover[];
  onCreateHandover: (data: Omit<ShiftHandover, 'id' | 'status' | 'createdAt'>) => void;
  onAcceptHandover: (handoverId: string, acceptedBy: string, acceptedNote?: string) => void;
  canCreate: boolean;
  cardBg: string;
  cardAltBg: string;
  borderCol: string;
  textCol: string;
  mutedCol: string;
  accentColor: string;
  lang?: Lang;
}

const DEFAULT_CHECKLIST = [
  { ar: 'ضغوط وتدفقات التشغيل طبيعية', en: 'Operating pressures & flows normal' },
  { ar: 'لا توجد تسريبات في الخطوط أو الطلمبات', en: 'No leaks in lines or pumps' },
  { ar: 'مستويات الكيماويات كافية للوردية التالية', en: 'Chemical dosing levels sufficient' },
  { ar: 'لوحة التحكم (PLC/HMI) خالية من الإنذارات', en: 'PLC/HMI clear of alarms' },
  { ar: 'نظافة الموقع وترتيب المعدات', en: 'Site cleanliness & housekeeping' },
];

export const ShiftHandoverPanel: React.FC<ShiftHandoverPanelProps> = ({
  departmentId,
  departmentName,
  currentUserName,
  handovers,
  onCreateHandover,
  onAcceptHandover,
  canCreate,
  cardBg,
  cardAltBg,
  borderCol,
  textCol,
  mutedCol,
  accentColor,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [showForm, setShowForm] = useState(false);
  const [shift, setShift] = useState<ShiftType>('morning');
  const [summary, setSummary] = useState('');
  const [openFaults, setOpenFaults] = useState('');
  const [checks, setChecks] = useState<boolean[]>(DEFAULT_CHECKLIST.map(() => true));
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [acceptNote, setAcceptNote] = useState('');

  const deptHandovers = useMemo(
    () => handovers.filter((h) => h.departmentId === departmentId),
    [handovers, departmentId]
  );

  const shiftLabel = (s: ShiftType) => {
    if (s === 'morning') return isEn ? 'Morning Shift' : 'الوردية الصباحية';
    if (s === 'evening') return isEn ? 'Evening Shift' : 'الوردية المسائية';
    return isEn ? 'Night Shift' : 'الوردية الليلية';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    onCreateHandover({
      departmentId,
      shift,
      fromUser: currentUserName,
      summary: summary.trim(),
      openFaults: openFaults.trim(),
      checklistDone: checks.filter(Boolean).length,
      checklistTotal: DEFAULT_CHECKLIST.length,
    });
    setSummary('');
    setOpenFaults('');
    setChecks(DEFAULT_CHECKLIST.map(() => true));
    setShowForm(false);
  };

  return (
    <div
      className="rounded-2xl border p-4 shadow-md space-y-4"
      style={{ backgroundColor: cardBg, borderColor: borderCol }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4" style={{ color: accentColor }} />
          <h3 className="text-sm font-bold" style={{ color: textCol }}>
            {isEn ? `Shift Handover — ${departmentName}` : `تسليم واستلام الوردية — ${departmentName}`}
          </h3>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow transition hover:opacity-90"
            style={{ backgroundColor: accentColor, color: '#ffffff' }}
            data-keep-white="true"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? 'New Handover' : 'تسليم وردية جديدة'}</span>
          </button>
        )}
      </div>

      {showForm && canCreate && (
        <form
          onSubmit={handleSubmit}
          className="p-3.5 rounded-xl border space-y-3"
          style={{ backgroundColor: cardAltBg, borderColor: `${accentColor}66` }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: mutedCol }}>
                {isEn ? 'Shift' : 'الوردية'}
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as ShiftType)}
                className="w-full px-3 py-2 rounded-lg border text-xs focus:outline-none"
                style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
              >
                <option value="morning">{shiftLabel('morning')}</option>
                <option value="evening">{shiftLabel('evening')}</option>
                <option value="night">{shiftLabel('night')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: mutedCol }}>
                {isEn ? 'Handed over by' : 'اسم المُسلِّم'}
              </label>
              <input
                type="text"
                disabled
                value={currentUserName}
                className="w-full px-3 py-2 rounded-lg border text-xs opacity-80"
                style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: mutedCol }}>
              {isEn ? 'Shift Summary & Important Notes *' : 'ملخص حالة القسم والملاحظات المهمة *'}
            </label>
            <textarea
              required
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={
                isEn
                  ? 'e.g., Units 1-4 running smoothly, slight pressure drop on Unit 3...'
                  : 'مثال: الوحدات تعمل بشكل مستقر، تم ملاحظة انخفاض بسيط في الضغط بالوحدة 3...'
              }
              className="w-full px-3 py-2 rounded-lg border text-xs focus:outline-none"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: mutedCol }}>
              {isEn ? 'Open Faults / Pending Actions' : 'الأعطال المفتوحة أو المهام المعلّقة'}
            </label>
            <textarea
              rows={2}
              value={openFaults}
              onChange={(e) => setOpenFaults(e.target.value)}
              placeholder={
                isEn ? 'Leave empty if no open faults...' : 'اتركه فارغاً في حال عدم وجود أعطال مفتوحة...'
              }
              className="w-full px-3 py-2 rounded-lg border text-xs focus:outline-none"
              style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold" style={{ color: mutedCol }}>
              {isEn ? 'Quick Handover Checklist' : 'قائمة التحقق السريعة'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {DEFAULT_CHECKLIST.map((item, idx) => (
                <label
                  key={idx}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer"
                  style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                >
                  <input
                    type="checkbox"
                    checked={checks[idx]}
                    onChange={() =>
                      setChecks((prev) => prev.map((c, i) => (i === idx ? !c : c)))
                    }
                    className="accent-cyan-500"
                  />
                  <span>{isEn ? item.en : item.ar}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg border text-xs"
              style={{ borderColor: borderCol, color: mutedCol }}
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white inline-flex items-center gap-1.5"
              style={{ backgroundColor: accentColor }}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isEn ? 'Submit Handover' : 'حفظ وإرسال التسليم'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Handover History List */}
      {deptHandovers.length === 0 ? (
        <div
          className="p-8 rounded-xl border border-dashed text-center text-xs"
          style={{ borderColor: borderCol, color: mutedCol }}
        >
          {isEn
            ? 'No shift handovers recorded for this department yet.'
            : 'لم يتم تسجيل أي تسليم ورديات لهذا القسم بعد.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {deptHandovers.map((h) => {
            const isAccepted = h.status === 'accepted';
            const dt = new Date(h.createdAt);
            const dateStr = Number.isNaN(dt.getTime())
              ? h.createdAt
              : dt.toLocaleString(isEn ? 'en-US' : 'ar-EG', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
            return (
              <div
                key={h.id}
                className="p-3 rounded-xl border space-y-2"
                style={{
                  backgroundColor: cardAltBg,
                  borderColor: isAccepted ? 'rgba(16,185,129,0.4)' : 'rgba(245,158,11,0.45)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{ backgroundColor: `${accentColor}22`, color: accentColor }}
                    >
                      {shiftLabel(h.shift)}
                    </span>
                    <span className="text-xs font-bold" style={{ color: textCol }}>
                      {isEn ? 'From:' : 'من:'} {h.fromUser}
                    </span>
                    <span className="text-[10px]" style={{ color: mutedCol }}>
                      {dateStr}
                    </span>
                  </div>

                  {isAccepted ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>
                        {isEn ? `Accepted by ${h.acceptedBy}` : `تم الاستلام بواسطة ${h.acceptedBy}`}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40">
                      <Clock className="w-3 h-3" />
                      <span>{isEn ? 'Pending Sign-off' : 'بانتظار الاستلام'}</span>
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed" style={{ color: textCol }}>
                  {h.summary}
                </p>

                {h.openFaults && (
                  <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      <strong>{isEn ? 'Open faults:' : 'أعطال مفتوحة:'}</strong> {h.openFaults}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px]" style={{ color: mutedCol }}>
                  <span>
                    {isEn ? 'Checklist:' : 'قائمة التحقق:'} {h.checklistDone}/{h.checklistTotal}
                  </span>
                  {h.acceptedNote && (
                    <span className="text-emerald-300">
                      {isEn ? 'Note:' : 'ملاحظة المستلم:'} {h.acceptedNote}
                    </span>
                  )}
                </div>

                {!isAccepted && (
                  acceptingId === h.id ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={acceptNote}
                        onChange={(e) => setAcceptNote(e.target.value)}
                        placeholder={isEn ? 'Optional sign-off note...' : 'ملاحظة عند الاستلام (اختياري)...'}
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                        style={{ backgroundColor: cardBg, borderColor: borderCol, color: textCol }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onAcceptHandover(h.id, currentUserName, acceptNote.trim() || undefined);
                          setAcceptingId(null);
                          setAcceptNote('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        {isEn ? 'Confirm Sign-off' : 'تأكيد الاستلام والتوقيع'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAcceptingId(null);
                          setAcceptNote('');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs"
                        style={{ borderColor: borderCol, color: mutedCol }}
                      >
                        {isEn ? 'Cancel' : 'إلغاء'}
                      </button>
                    </div>
                  ) : (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setAcceptingId(h.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Accept & Sign Off Shift' : 'استلام وتوقيع الوردية'}</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
