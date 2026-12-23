import React from 'react';
import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, UploadCloud, ShieldCheck, Loader2 } from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { Lang } from '../utils/i18n';
import { ThemeOption } from './SettingsView';

interface CloudSyncBarProps {
  fbUser: FirebaseUser | null;
  fbAdmin: boolean;
  authReady: boolean;
  syncing: boolean;
  lastSyncedAt: string | null;
  syncMessage: string | null;
  syncError: string | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onPullFromCloud: () => void;
  onPushAllToCloud: () => void;
  activeTheme: ThemeOption;
  lang?: Lang;
}

export const CloudSyncBar: React.FC<CloudSyncBarProps> = ({
  fbUser,
  fbAdmin,
  authReady,
  syncing,
  lastSyncedAt,
  syncMessage,
  syncError,
  onSignInGoogle,
  onSignOutGoogle,
  onPullFromCloud,
  onPushAllToCloud,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';

  return (
    <div
      className="p-4 sm:p-5 rounded-2xl border shadow-lg space-y-3"
      style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: fbUser ? 'rgba(16,185,129,0.18)' : `${activeTheme.accent}22`,
              color: fbUser ? '#10b981' : activeTheme.accent,
            }}
          >
            {fbUser ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-sm" style={{ color: activeTheme.text }}>
                {isEn ? 'Online Cloud Sync (Firebase)' : 'مزامنة البيانات والصور أونلاين (السحابة)'}
              </h3>
              {fbUser && fbAdmin && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{isEn ? 'Admin' : 'مشرف السحابة'}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] truncate" style={{ color: activeTheme.muted }}>
              {!authReady
                ? isEn
                  ? 'Checking cloud session...'
                  : 'جاري التحقق من حالة الاتصال السحابي...'
                : fbUser
                ? `${fbUser.email || fbUser.displayName}${
                    lastSyncedAt
                      ? ` • ${isEn ? 'Last sync:' : 'آخر مزامنة:'} ${lastSyncedAt}`
                      : ''
                  }`
                : isEn
                ? 'Sign in with Google for continuous cloud sync of users, roles, passwords, tables, archives, work orders, library, audit logs, thresholds, energy config, branding, settings, and unit photos.'
                : 'سجّل الدخول بحساب Google للمزامنة السحابية المستمرة لكل البيانات: المستخدمين، الأدوار، كلمات المرور، الجداول، الأرشيف، أوامر العمل، المكتبة، سجل التدقيق، الحدود، الطاقة، الهوية، الإعدادات، وصور الوحدات.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fbUser ? (
            <>
              <button
                type="button"
                disabled={syncing}
                onClick={onPullFromCloud}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: activeTheme.cardAlt,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              >
                {syncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{isEn ? 'Sync Now' : 'تحديث من السحابة'}</span>
              </button>
              <button
                type="button"
                disabled={syncing}
                onClick={onPushAllToCloud}
                className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: activeTheme.accent,
                  color: activeTheme.accentText,
                }}
                data-keep-white="true"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>{isEn ? 'Upload Local Data' : 'رفع البيانات للسحابة'}</span>
              </button>
              <button
                type="button"
                disabled={syncing}
                onClick={onSignOutGoogle}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 text-rose-400 border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isEn ? 'Disconnect' : 'فصل'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!authReady}
              onClick={onSignInGoogle}
              className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition hover:opacity-90 disabled:opacity-50 shadow"
              style={{
                backgroundColor: activeTheme.accent,
                color: activeTheme.accentText,
              }}
              data-keep-white="true"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isEn ? 'Connect Google Account' : 'ربط حساب Google للمزامنة'}</span>
            </button>
          )}
        </div>
      </div>

      {syncMessage && (
        <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
          {syncMessage}
        </div>
      )}
      {syncError && (
        <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold break-words">
          {syncError}
        </div>
      )}
    </div>
  );
};
