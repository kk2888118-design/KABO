import React, { useEffect, useState } from 'react';
import { SirenBroadcast, SirenSeverity, User } from '../types';
import { ThemeOption } from './SettingsView';
import { Lang, getLocale, getRoleDisplayName } from '../utils/i18n';
import { startSirenSound, stopSirenSound, unlockAudio } from '../utils/plantUtils';
import {
  Siren,
  X,
  Send,
  Volume2,
  StopCircle,
  AlertTriangle,
  Megaphone,
  History,
  CheckCircle2,
} from 'lucide-react';

interface SirenBroadcastModalProps {
  currentUser: User;
  activeSiren: SirenBroadcast | null;
  history: SirenBroadcast[];
  activeTheme: ThemeOption;
  lang: Lang;
  onTriggerSiren: (message: string, severity: SirenSeverity) => Promise<boolean>;
  onStopSiren: () => Promise<void>;
  onClose: () => void;
}

export const SirenBroadcastModal: React.FC<SirenBroadcastModalProps> = ({
  currentUser,
  activeSiren,
  history,
  activeTheme,
  lang,
  onTriggerSiren,
  onStopSiren,
  onClose,
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<SirenSeverity>('emergency');
  const [testing, setTesting] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    return () => {
      if (testing) stopSirenSound();
    };
  }, [testing]);

  const templates = isEn
    ? [
        'Emergency shutdown required on SWRO trains immediately — report to control room.',
        'High TDS alarm detected in product tank. All shift operators stand by.',
        'Urgent safety inspection / evacuation drill starting now across the plant.',
      ]
    : [
        'حالة طوارئ — يرجى التوجه فوراً إلى غرفة التحكم الرئيسية ومراجعة خطوط SWRO.',
        'ارتفاع عاجل في الملوحة أو الضغط — يرجى إيقاف الضخ مؤقتاً وفحص العدادات فوراً.',
        'تنبيه سلامة عام: يرجى التجمع في نقطة التجمع المعتمدة الآن لحين إشعار آخر.',
      ];

  const handleToggleTest = async () => {
    if (testing) {
      stopSirenSound();
      setTesting(false);
    } else {
      const ok = await startSirenSound(severity);
      setTesting(ok);
      if (!ok) {
        setStatusMsg({
          type: 'err',
          text: isEn
            ? 'Browser blocked audio — please check device volume and try tapping again.'
            : 'المتصفح منع تشغيل الصوت — تأكد من رفع صوت الجهاز واضغط مرة أخرى.',
        });
      }
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    void unlockAudio();
    if (!message.trim()) {
      setStatusMsg({
        type: 'err',
        text: isEn ? 'Please enter the alert message first.' : 'يرجى كتابة رسالة الإنذار أولاً.',
      });
      return;
    }
    if (testing) {
      stopSirenSound();
      setTesting(false);
    }
    setSending(true);
    setStatusMsg(null);
    const ok = await onTriggerSiren(message.trim(), severity);
    setSending(false);
    if (ok) {
      setMessage('');
      onClose();
    } else {
      setStatusMsg({
        type: 'err',
        text: isEn ? 'Failed to broadcast alert. Please retry.' : 'تعذر إرسال الإنذار حالياً. حاول مرة أخرى.',
      });
    }
  };

  const severityOptions: Array<{
    id: SirenSeverity;
    label: string;
    desc: string;
    color: string;
    Icon: typeof Siren;
  }> = [
    {
      id: 'emergency',
      label: isEn ? 'Emergency Siren' : 'سرينة طوارئ',
      desc: isEn ? 'Loud klaxon + flashing red' : 'صوت سرينة عالي + شاشة حمراء',
      color: '#ef4444',
      Icon: Siren,
    },
    {
      id: 'warning',
      label: isEn ? 'Urgent Warning' : 'تحذير عاجل',
      desc: isEn ? 'Alternating tone + amber' : 'نغمة تحذير + شاشة برتقالية',
      color: '#f59e0b',
      Icon: AlertTriangle,
    },
    {
      id: 'announcement',
      label: isEn ? 'Broadcast' : 'تعميم إداري',
      desc: isEn ? 'Attention chime + cyan' : 'رنة تنبيه + رسالة واضحة',
      color: '#06b6d4',
      Icon: Megaphone,
    },
  ];

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[90] flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4"
        style={{ backgroundColor: activeTheme.card, borderColor: '#ef444466' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: activeTheme.border }}>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-600/20 border border-rose-500/50 flex items-center justify-center text-rose-500">
              <Siren className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold" style={{ color: activeTheme.text }}>
                {isEn ? 'Emergency Siren Broadcast' : 'بث سرينة الإنذار للجميع'}
              </h3>
              <p className="text-[11px]" style={{ color: activeTheme.muted }}>
                {isEn
                  ? 'Appears instantly on every user’s screen with a siren sound'
                  : 'تظهر فوراً على شاشة جميع المستخدمين مصحوبة بصوت سرينة'}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              if (testing) stopSirenSound();
              onClose();
            }}
            style={{ color: activeTheme.muted }}
            className="p-1.5 rounded-lg hover:opacity-80"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Siren Banner */}
        {activeSiren && (
          <div className="p-3.5 rounded-xl border border-rose-500/60 bg-rose-950/50 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                <span>{isEn ? 'Active Siren Running Now' : 'يوجد إنذار سرينة نشط حالياً'}</span>
              </div>
              <p className="text-[11px] text-rose-100 mt-1 truncate">{activeSiren.message}</p>
            </div>
            <button
              type="button"
              onClick={onStopSiren}
              data-keep-white="true"
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <StopCircle className="w-3.5 h-3.5" />
              <span>{isEn ? 'Stop for All' : 'إيقاف للجميع'}</span>
            </button>
          </div>
        )}

        {statusMsg && (
          <div
            className={`p-2.5 rounded-xl border text-xs font-semibold ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                : 'bg-rose-950/60 border-rose-700 text-rose-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <form onSubmit={handleSend} className="space-y-4">
          {/* Severity Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold" style={{ color: activeTheme.text }}>
              {isEn ? 'Alert Level & Siren Tone' : 'مستوى الإنذار ونغمة السرينة'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {severityOptions.map((opt) => {
                const selected = severity === opt.id;
                const Icon = opt.Icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (testing) {
                        stopSirenSound();
                        setTesting(false);
                      }
                      setSeverity(opt.id);
                    }}
                    className={`p-2.5 rounded-xl border transition ${isRtl ? 'text-right' : 'text-left'}`}
                    style={{
                      backgroundColor: selected ? `${opt.color}22` : activeTheme.cardAlt,
                      borderColor: selected ? opt.color : activeTheme.border,
                    }}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs" style={{ color: selected ? opt.color : activeTheme.text }}>
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{opt.label}</span>
                    </div>
                    <div className="text-[10px] mt-1" style={{ color: activeTheme.muted }}>
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Message Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold" style={{ color: activeTheme.text }}>
              {isEn ? 'Manager Message' : 'رسالة المدير / الإدارة'}
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              required
              maxLength={600}
              placeholder={
                isEn
                  ? 'Write the urgent message that will appear to everyone...'
                  : 'اكتب الرسالة الطارئة التي ستظهر لجميع المستخدمين...'
              }
              className="w-full rounded-xl border p-3 text-xs sm:text-sm focus:outline-none"
              style={{
                backgroundColor: activeTheme.cardAlt,
                borderColor: activeTheme.border,
                color: activeTheme.text,
              }}
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {templates.map((tpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setMessage(tpl)}
                  className="text-[10px] px-2 py-1 rounded-lg border hover:opacity-80 transition truncate max-w-full"
                  style={{
                    backgroundColor: activeTheme.cardAlt,
                    borderColor: activeTheme.border,
                    color: activeTheme.muted,
                  }}
                >
                  {tpl.slice(0, 42)}...
                </button>
              ))}
            </div>
          </div>

          {/* Sender preview + Test Siren */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px]" style={{ color: activeTheme.muted }}>
              {isEn ? 'Sent as:' : 'باسم:'}{' '}
              <strong style={{ color: activeTheme.text }}>
                {currentUser.name} ({getRoleDisplayName(currentUser.role, lang)})
              </strong>
            </span>
            <button
              type="button"
              onClick={handleToggleTest}
              className="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition"
              style={{
                backgroundColor: testing ? '#ef444422' : activeTheme.cardAlt,
                borderColor: testing ? '#ef4444' : activeTheme.border,
                color: testing ? '#ef4444' : activeTheme.accent,
              }}
            >
              {testing ? <StopCircle className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>
                {testing
                  ? isEn ? 'Stop Test' : 'إيقاف التجربة'
                  : isEn ? 'Test Siren Sound' : 'تجربة صوت السرينة'}
              </span>
            </button>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: activeTheme.border }}>
            <button
              type="button"
              onClick={() => {
                if (testing) stopSirenSound();
                onClose();
              }}
              className="px-4 py-2 rounded-xl border text-xs"
              style={{
                backgroundColor: activeTheme.cardAlt,
                borderColor: activeTheme.border,
                color: activeTheme.muted,
              }}
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              disabled={sending || !message.trim()}
              data-keep-white="true"
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 shadow-lg flex items-center gap-2 transition"
            >
              <Send className="w-4 h-4" />
              <span>
                {sending
                  ? isEn ? 'Broadcasting...' : 'جاري الإرسال...'
                  : isEn ? 'Broadcast Siren to All' : 'إطلاق السرينة وإرسال للجميع'}
              </span>
            </button>
          </div>
        </form>

        {/* Recent History */}
        {history.length > 0 && (
          <div className="pt-3 border-t space-y-2" style={{ borderColor: activeTheme.border }}>
            <div className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: activeTheme.muted }}>
              <History className="w-3.5 h-3.5" />
              <span>{isEn ? 'Recent Broadcasts' : 'آخر الإنذارات المرسلة'}</span>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {history.slice(0, 6).map((h) => (
                <div
                  key={h.id}
                  className="p-2.5 rounded-xl border text-[11px] flex items-start justify-between gap-2"
                  style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate" style={{ color: activeTheme.text }}>
                      {h.message}
                    </div>
                    <div className="text-[10px] mt-0.5" style={{ color: activeTheme.muted }}>
                      {h.senderName} • {new Date(h.triggeredAt).toLocaleString(getLocale(lang), { dateStyle: 'short', timeStyle: 'short' })}
                    </div>
                  </div>
                  {h.active ? (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 font-bold shrink-0">
                      {isEn ? 'Live' : 'نشط'}
                    </span>
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
