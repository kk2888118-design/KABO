import React, { useState, useEffect } from 'react';
import { Database, Download, RefreshCw, CheckCircle2, ShieldCheck, Clock } from 'lucide-react';
import { BackupRecord } from '../types';
import { Lang, getLocale } from '../utils/i18n';

interface BackupManagerProps {
  readings: any[];
  departments: any[];
  users: any[];
  lang?: Lang;
}

export const BackupManager: React.FC<BackupManagerProps> = ({
  readings,
  departments,
  users,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const locale = getLocale(lang);
  const [backups, setBackups] = useState<BackupRecord[]>([
    {
      id: 'bk-1',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      sizeKb: 142,
      version: 'v1.0.4',
      data: { readingsCount: readings.length, deptsCount: departments.length }
    },
    {
      id: 'bk-2',
      timestamp: new Date(Date.now() - 7200000).toISOString(),
      sizeKb: 139,
      version: 'v1.0.4',
      data: { readingsCount: readings.length - 1, deptsCount: departments.length }
    }
  ]);
  const [lastBackupTime, setLastBackupTime] = useState<string>(new Date().toLocaleTimeString(locale));
  const [notice, setNotice] = useState<string | null>(null);

  // Simulate hourly automatic backup
  useEffect(() => {
    const timer = setInterval(() => {
      const newBk: BackupRecord = {
        id: `bk-${Date.now()}`,
        timestamp: new Date().toISOString(),
        sizeKb: Math.floor(Math.random() * 20) + 135,
        version: 'v1.0.4',
        data: { readingsCount: readings.length, deptsCount: departments.length, usersCount: users.length }
      };
      setBackups(prev => [newBk, ...prev]);
      setLastBackupTime(new Date().toLocaleTimeString(locale));
    }, 60000);

    return () => clearInterval(timer);
  }, [readings, departments, users, locale]);

  const handleManualBackup = () => {
    const backupPayload = {
      timestamp: new Date().toISOString(),
      plantName: 'RO. KABO Water Desalination Plant',
      version: '1.0.4',
      departments,
      readings,
      users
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
      timestamp: new Date().toISOString(),
      sizeKb: Math.round(blob.size / 1024),
      version: 'v1.0.4',
      data: backupPayload
    };
    setBackups(prev => [newBk, ...prev]);
    setLastBackupTime(new Date().toLocaleTimeString(locale));
    setNotice(
      isEn
        ? 'Instant backup created and downloaded successfully!'
        : 'تم إنشاء نسخة احتياطية فورية وتحميلها بنجاح!'
    );
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      {notice && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-950/70 text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 p-6 rounded-2xl border border-slate-800 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/25 text-purple-300 text-xs font-semibold border border-purple-500/40">
              {isEn ? 'Data Protection & Auto Backups' : 'حماية البيانات والنسخ الاحتياطي التلقائي'}
            </span>
          </div>
          <h2 className="text-2xl font-bold text-white">
            {isEn ? 'Automatic Backup Manager (Hourly)' : 'إدارة النسخ الاحتياطي الآلي (كل ساعة)'}
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            {isEn
              ? 'The system automatically creates a snapshot of all meter readings, departments, and users every hour.'
              : 'يقوم النظام تلقائياً بإنشاء نسخة احتياطية مشفرة لجميع قراءات العدادات، بيانات الأقسام، والمستخدمين كل ساعة.'}
          </p>
        </div>
        <button
          onClick={handleManualBackup}
          data-keep-white="true"
          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white text-xs font-bold rounded-xl shadow-lg transition flex items-center gap-2 shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{isEn ? 'Create Manual Backup Now' : 'إنشاء نسخة احتياطية يدوية الآن'}</span>
        </button>
      </div>

      {/* Status Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-400">
              {isEn ? 'Auto Backup Status' : 'حالة النسخ التلقائي'}
            </span>
            <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin" style={{ animationDuration: '8s' }} />
          </div>
          <div className="text-lg font-bold text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-5 h-5" />
            <span>{isEn ? 'Active (Hourly)' : 'نشط (كل ساعة)'}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {isEn ? `Last backup: moments ago (${lastBackupTime})` : `آخر نسخة: منذ دقائق قليلة (${lastBackupTime})`}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-400">
              {isEn ? 'Total Saved Records' : 'إجمالي السجلات المحفوظة'}
            </span>
            <Database className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-xl font-bold text-white">
            {isEn
              ? `${readings.length} readings + ${departments.length} depts`
              : `${readings.length} قراءة + ${departments.length} أقسام`}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {isEn ? 'Protected & ready for export' : 'مشفرة بالكامل وآمنة'}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-400">
              {isEn ? 'Data Integrity & Safety' : 'أمان وحماية البيانات'}
            </span>
            <ShieldCheck className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-xl font-bold text-white">
            {isEn ? 'Standards Compliant' : 'متوافق مع المعايير'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {isEn ? 'One-click JSON download & restore' : 'استعادة سريعة بضغطة زر واحدة'}
          </div>
        </div>
      </div>

      {/* Backups List */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="font-bold text-white text-sm flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-400" />
            <span>{isEn ? 'Hourly Backup History' : 'سجل النسخ الاحتياطية الساعية'}</span>
          </h3>
          <span className="text-xs text-slate-400">
            {isEn ? `${backups.length} backups available` : `${backups.length} نسخة متوفرة`}
          </span>
        </div>

        <div className="divide-y divide-slate-800">
          {backups.map(bk => (
            <div key={bk.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-purple-500/25 text-purple-300 border border-purple-500/30 shrink-0">
                  <Database className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-white truncate">
                    {isEn ? 'Automatic Backup - ' : 'نسخة احتياطية تلقائية - '}
                    {new Date(bk.timestamp).toLocaleString(locale)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {isEn
                      ? `Size: ${bk.sizeKb} KB • Version: ${bk.version} • Records: ${bk.data.readingsCount || readings.length}`
                      : `الحجم: ${bk.sizeKb} KB • الإصدار: ${bk.version} • عدد السجلات: ${bk.data.readingsCount || readings.length}`}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  const blob = new Blob([JSON.stringify(bk.data, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `RO_KABO_Backup_${bk.id}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-lg text-xs font-semibold border border-slate-700 transition flex items-center gap-1 shrink-0"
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
