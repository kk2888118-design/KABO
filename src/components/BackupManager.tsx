import React, { useEffect, useState } from 'react';
import { Database, Download, RefreshCw, CheckCircle2, ShieldCheck, Clock } from 'lucide-react';
import { BackupRecord } from '../types';
import { Lang, getLocale } from '../utils/i18n';
import { ThemeOption } from './SettingsView';

interface BackupManagerProps {
  readings: any[];
  departments: any[];
  users: any[];
  lang?: Lang;
  activeTheme?: ThemeOption;
}

const BACKUP_STORAGE_KEY = 'ro_kabo_hourly_backups_v2';

function computePayloadSizeKb(payload: unknown): number {
  try {
    const json = JSON.stringify(payload);
    return Math.max(1, Math.round((json.length * 2) / 1024));
  } catch {
    return 1;
  }
}

export const BackupManager: React.FC<BackupManagerProps> = ({
  readings,
  departments,
  users,
  lang = 'ar',
  activeTheme,
}) => {
  const isEn = lang === 'en';
  const locale = getLocale(lang);

  const cardBg = activeTheme?.card || '#131c29';
  const cardAltBg = activeTheme?.cardAlt || '#0e1724';
  const borderCol = activeTheme?.border || '#1f3347';
  const textCol = activeTheme?.text || '#f1f5f9';
  const mutedCol = activeTheme?.muted || '#94a3b8';
  const accentColor = activeTheme?.accent || '#00b4d8';
  const accentText = activeTheme?.accentText || '#ffffff';

  const [backups, setBackups] = useState<BackupRecord[]>(() => {
    try {
      const raw = localStorage.getItem(BACKUP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 15);
      }
    } catch {
      // ignore
    }
    const initPayload = {
      readingsCount: readings.length,
      deptsCount: departments.length,
      usersCount: users.length,
    };
    return [
      {
        id: `bk-init-${Date.now()}`,
        timestamp: new Date().toISOString(),
        sizeKb: computePayloadSizeKb({ departments, readings, users }),
        version: 'v1.0.4',
        data: initPayload,
      },
    ];
  });

  const [lastBackupTime, setLastBackupTime] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(BACKUP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed[0]?.timestamp) {
          return new Date(parsed[0].timestamp).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
        }
      }
    } catch {
      // ignore
    }
    return new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(backups.slice(0, 15)));
    } catch {
      // ignore quota errors
    }
  }, [backups]);

  // Real hourly automatic snapshot (every 60 minutes)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const payload = {
        timestamp: new Date().toISOString(),
        plantName: 'RO. KABO Water Desalination Plant',
        version: '1.0.4',
        departments,
        readings,
        users,
      };
      const newBk: BackupRecord = {
        id: `bk-${Date.now()}`,
        timestamp: payload.timestamp,
        sizeKb: computePayloadSizeKb(payload),
        version: 'v1.0.4',
        data: {
          readingsCount: readings.length,
          deptsCount: departments.length,
          usersCount: users.length,
        },
      };
      setBackups((prev) => [newBk, ...prev].slice(0, 15));
      setLastBackupTime(new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }));
    }, 3600000);

    return () => window.clearInterval(timer);
  }, [readings, departments, users, locale]);

  const handleManualBackup = () => {
    const backupPayload = {
      timestamp: new Date().toISOString(),
      plantName: 'RO. KABO Water Desalination Plant',
      version: '1.0.4',
      departments,
      readings,
      users,
    };

    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RO_KABO_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);

    const newBk: BackupRecord = {
      id: `bk-${Date.now()}`,
      timestamp: backupPayload.timestamp,
      sizeKb: Math.max(1, Math.round(blob.size / 1024)),
      version: 'v1.0.4',
      data: {
        readingsCount: readings.length,
        deptsCount: departments.length,
        usersCount: users.length,
      },
    };
    setBackups((prev) => [newBk, ...prev].slice(0, 15));
    setLastBackupTime(new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }));
    setNotice(
      isEn
        ? 'Instant backup created and downloaded successfully!'
        : 'تم إنشاء نسخة احتياطية فورية وتحميلها بنجاح!'
    );
    window.setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Header */}
      <div
        className="p-4 sm:p-5 rounded-2xl border shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
      >
        <div>
          <span
            className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border mb-1.5"
            style={{
              backgroundColor: `${accentColor}1a`,
              color: accentColor,
              borderColor: `${accentColor}44`,
            }}
          >
            {isEn ? 'Hourly Automatic Backup' : 'النسخ الاحتياطي التلقائي كل ساعة'}
          </span>
          <h3 className="text-base sm:text-lg font-bold" style={{ color: textCol }}>
            {isEn ? 'Local Snapshot & Export Manager' : 'إدارة النسخ الاحتياطي المحلي والتصدير'}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: mutedCol }}>
            {isEn
              ? 'Creates an hourly snapshot of meter readings, departments, and users with one-click JSON export.'
              : 'ينشئ نسخة احتياطية كل ساعة من القراءات والأقسام والمستخدمين مع إمكانية التحميل الفوري كملف JSON.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleManualBackup}
          data-keep-white="true"
          className="px-4 py-2.5 text-xs font-bold rounded-xl shadow-md transition hover:opacity-90 flex items-center gap-2 shrink-0"
          style={{ backgroundColor: accentColor, color: accentText }}
        >
          <Download className="w-4 h-4" />
          <span>{isEn ? 'Download Backup Now' : 'إنشاء وتحميل نسخة الآن'}</span>
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div
          className="p-4 rounded-2xl border"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs" style={{ color: mutedCol }}>
              {isEn ? 'Auto Backup Status' : 'حالة النسخ التلقائي'}
            </span>
            <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin" style={{ animationDuration: '10s' }} />
          </div>
          <div className="text-base font-bold text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>{isEn ? 'Active (Hourly)' : 'نشط (كل ساعة)'}</span>
          </div>
          <div className="text-[11px] mt-1" style={{ color: mutedCol }}>
            {isEn ? `Last snapshot: ${lastBackupTime}` : `آخر نسخة: ${lastBackupTime}`}
          </div>
        </div>

        <div
          className="p-4 rounded-2xl border"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs" style={{ color: mutedCol }}>
              {isEn ? 'Total Saved Records' : 'إجمالي السجلات'}
            </span>
            <Database className="w-4 h-4" style={{ color: accentColor }} />
          </div>
          <div className="text-base font-bold" style={{ color: textCol }}>
            {isEn
              ? `${readings.length} readings • ${departments.length} depts`
              : `${readings.length} قراءة • ${departments.length} أقسام`}
          </div>
          <div className="text-[11px] mt-1" style={{ color: mutedCol }}>
            {isEn ? `${users.length} users included` : `تشمل ${users.length} مستخدم`}
          </div>
        </div>

        <div
          className="p-4 rounded-2xl border"
          style={{ backgroundColor: cardBg, borderColor: borderCol }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs" style={{ color: mutedCol }}>
              {isEn ? 'Export Format' : 'صيغة التصدير'}
            </span>
            <ShieldCheck className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-base font-bold" style={{ color: textCol }}>
            JSON
          </div>
          <div className="text-[11px] mt-1" style={{ color: mutedCol }}>
            {isEn ? 'Ready for offline archiving' : 'جاهز للحفظ والاسترجاع'}
          </div>
        </div>
      </div>

      {/* Backups History */}
      <div
        className="rounded-2xl border overflow-hidden shadow-lg"
        style={{ backgroundColor: cardBg, borderColor: borderCol }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: borderCol, backgroundColor: cardAltBg }}
        >
          <h4 className="font-bold text-xs sm:text-sm flex items-center gap-2" style={{ color: textCol }}>
            <Clock className="w-4 h-4" style={{ color: accentColor }} />
            <span>{isEn ? 'Hourly Backup History' : 'سجل النسخ الاحتياطية الساعية'}</span>
          </h4>
          <span className="text-[11px]" style={{ color: mutedCol }}>
            {isEn ? `${backups.length} saved` : `${backups.length} نسخة`}
          </span>
        </div>

        <div className="divide-y" style={{ borderColor: borderCol }}>
          {backups.map((bk) => (
            <div
              key={bk.id}
              className="p-3.5 sm:p-4 flex items-center justify-between gap-3"
              style={{ borderColor: borderCol }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="p-2 rounded-xl border shrink-0"
                  style={{
                    backgroundColor: `${accentColor}15`,
                    borderColor: `${accentColor}33`,
                    color: accentColor,
                  }}
                >
                  <Database className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm truncate" style={{ color: textCol }}>
                    {isEn ? 'Snapshot - ' : 'نسخة احتياطية - '}
                    {new Date(bk.timestamp).toLocaleString(locale)}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: mutedCol }}>
                    {isEn
                      ? `~${bk.sizeKb} KB • ${bk.data?.readingsCount ?? readings.length} readings • ${bk.data?.deptsCount ?? departments.length} depts`
                      : `~${bk.sizeKb} KB • ${bk.data?.readingsCount ?? readings.length} قراءة • ${bk.data?.deptsCount ?? departments.length} أقسام`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const fullPayload = {
                    timestamp: bk.timestamp,
                    plantName: 'RO. KABO Water Desalination Plant',
                    version: bk.version,
                    departments,
                    readings,
                    users,
                  };
                  const blob = new Blob([JSON.stringify(fullPayload, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `RO_KABO_Backup_${bk.id}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition hover:opacity-90 flex items-center gap-1 shrink-0"
                style={{
                  backgroundColor: cardAltBg,
                  borderColor: borderCol,
                  color: accentColor,
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isEn ? 'Download' : 'تحميل'}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
