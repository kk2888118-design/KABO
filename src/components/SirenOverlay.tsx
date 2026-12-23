import React, { useEffect, useState } from 'react';
import { SirenBroadcast } from '../types';
import { Lang, getLocale, getRoleDisplayName } from '../utils/i18n';
import { startSirenSound, stopSirenSound } from '../utils/plantUtils';
import { Siren, Volume2, VolumeX, CheckCircle2, StopCircle, AlertTriangle, Megaphone } from 'lucide-react';

interface SirenOverlayProps {
  siren: SirenBroadcast;
  lang: Lang;
  soundEnabled: boolean;
  canStopForAll: boolean;
  onDismissLocal: () => void;
  onStopForAll: () => void;
}

export const SirenOverlay: React.FC<SirenOverlayProps> = ({
  siren,
  lang,
  soundEnabled,
  canStopForAll,
  onDismissLocal,
  onStopForAll,
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const [isPlaying, setIsPlaying] = useState(false);
  const [userMuted, setUserMuted] = useState(false);

  const severityMeta =
    siren.severity === 'emergency'
      ? {
          title: isEn ? 'PLANT EMERGENCY SIREN' : 'إنذار طوارئ عام — سرينة المحطة',
          subtitle: isEn ? 'Urgent directive from plant management' : 'رسالة طارئة وعاجلة من إدارة المحطة',
          border: '#ef4444',
          bg: 'linear-gradient(135deg, rgba(127, 29, 29, 0.96), rgba(30, 8, 12, 0.97))',
          badgeBg: 'rgba(239, 68, 68, 0.25)',
          accent: '#f87171',
          Icon: Siren,
        }
      : siren.severity === 'warning'
      ? {
          title: isEn ? 'URGENT OPERATIONAL WARNING' : 'تحذير تشغيلي عاجل للجميع',
          subtitle: isEn ? 'Immediate attention required across teams' : 'يرجى الانتباه الفوري من جميع الفرق',
          border: '#f59e0b',
          bg: 'linear-gradient(135deg, rgba(120, 53, 15, 0.96), rgba(28, 16, 4, 0.97))',
          badgeBg: 'rgba(245, 158, 11, 0.25)',
          accent: '#fbbf24',
          Icon: AlertTriangle,
        }
      : {
          title: isEn ? 'IMPORTANT MANAGEMENT BROADCAST' : 'تعميم إداري هام للجميع',
          subtitle: isEn ? 'Official message from plant leadership' : 'رسالة رسمية من إدارة محطة RO. KABO',
          border: '#06b6d4',
          bg: 'linear-gradient(135deg, rgba(12, 74, 110, 0.96), rgba(8, 25, 40, 0.97))',
          badgeBg: 'rgba(6, 182, 212, 0.25)',
          accent: '#22d3ee',
          Icon: Megaphone,
        };

  const IconComp = severityMeta.Icon;

  useEffect(() => {
    let mounted = true;
    if (!soundEnabled || userMuted) {
      stopSirenSound();
      setIsPlaying(false);
      return;
    }

    startSirenSound(siren.severity).then((started) => {
      if (mounted) {
        setIsPlaying(started);
      }
    });

    return () => {
      mounted = false;
      stopSirenSound();
    };
  }, [siren.id, siren.severity, soundEnabled, userMuted]);

  const handleToggleAudio = async () => {
    if (isPlaying && !userMuted) {
      stopSirenSound();
      setUserMuted(true);
      setIsPlaying(false);
    } else {
      setUserMuted(false);
      const started = await startSirenSound(siren.severity);
      setIsPlaying(started);
    }
  };

  const handleDismiss = () => {
    stopSirenSound();
    onDismissLocal();
  };

  const handleStopAll = () => {
    stopSirenSound();
    onStopForAll();
  };

  const handleOverlayGesture = () => {
    if (soundEnabled && !userMuted && !isPlaying) {
      void startSirenSound(siren.severity).then((started) => {
        if (started) setIsPlaying(true);
      });
    }
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      onPointerDown={handleOverlayGesture}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-md"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.78)' }}
      role="alertdialog"
      aria-modal="true"
    >
      {/* Pulsing ambient emergency border glow */}
      <div
        className={`relative w-full max-w-xl rounded-3xl border-2 p-6 sm:p-8 shadow-2xl space-y-5 text-white ${
          siren.severity === 'emergency' ? 'animate-pulse' : ''
        }`}
        style={{
          background: severityMeta.bg,
          borderColor: severityMeta.border,
          boxShadow: `0 0 60px ${severityMeta.border}66, 0 25px 50px rgba(0,0,0,0.6)`,
          animationDuration: '2s',
        }}
        data-keep-white="true"
      >
        {/* Top Severity Header */}
        <div className="flex flex-col items-center text-center gap-3">
          <div
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 flex items-center justify-center shadow-xl"
            style={{
              backgroundColor: severityMeta.badgeBg,
              borderColor: severityMeta.border,
            }}
          >
            <IconComp
              className={`w-9 h-9 sm:w-11 sm:h-11 ${siren.severity === 'emergency' ? 'animate-bounce' : ''}`}
              style={{ color: severityMeta.accent }}
            />
          </div>

          <span
            className="px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase border"
            style={{
              backgroundColor: severityMeta.badgeBg,
              borderColor: severityMeta.border,
              color: '#ffffff',
            }}
            data-keep-white="true"
          >
            {severityMeta.subtitle}
          </span>

          <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight text-white" data-keep-white="true">
            {severityMeta.title}
          </h2>
        </div>

        {/* Manager's Broadcast Message */}
        <div
          className="rounded-2xl border p-4 sm:p-5 text-center space-y-2"
          style={{
            backgroundColor: 'rgba(0, 0, 0, 0.35)',
            borderColor: `${severityMeta.border}77`,
          }}
        >
          <p
            className="text-base sm:text-xl font-bold leading-relaxed whitespace-pre-wrap break-words text-white"
            data-keep-white="true"
          >
            {siren.message}
          </p>
        </div>

        {/* Sender Metadata */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-white/85" data-keep-white="true">
          <span className="font-bold">
            {isEn ? 'From:' : 'من:'} {siren.senderName} ({getRoleDisplayName(siren.senderRole, lang)})
          </span>
          <span>•</span>
          <span className="tabular-nums">
            {new Date(siren.triggeredAt).toLocaleString(getLocale(lang), {
              dateStyle: 'short',
              timeStyle: 'medium',
            })}
          </span>
        </div>

        {/* Audio Status / Unmute Helper (crucial for mobile browsers that require a tap to play audio) */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={handleToggleAudio}
            data-keep-white="true"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition"
            style={{
              backgroundColor: isPlaying && !userMuted ? 'rgba(255,255,255,0.16)' : severityMeta.border,
              borderColor: 'rgba(255,255,255,0.35)',
              color: '#ffffff',
            }}
          >
            {isPlaying && !userMuted ? (
              <>
                <Volume2 className="w-4 h-4 animate-pulse" />
                <span>{isEn ? 'Siren Playing — Tap to Mute' : 'صوت السرينة يعمل — اضغط للكتم'}</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4" />
                <span>{isEn ? 'Tap to Play Siren Sound' : 'اضغط هنا لتشغيل صوت السرينة'}</span>
              </>
            )}
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2 border-t border-white/15">
          <button
            type="button"
            onClick={handleDismiss}
            data-keep-white="true"
            className="flex-1 px-4 py-3 rounded-xl text-sm font-bold bg-white text-slate-900 hover:bg-slate-100 transition flex items-center justify-center gap-2 shadow-lg"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{isEn ? 'Acknowledge & Silence Here' : 'تم الاطلاع / إيقاف من شاشتي'}</span>
          </button>

          {canStopForAll && (
            <button
              type="button"
              onClick={handleStopAll}
              data-keep-white="true"
              className="px-4 py-3 rounded-xl text-sm font-bold border-2 border-white/50 bg-black/40 hover:bg-black/60 text-white transition flex items-center justify-center gap-2"
            >
              <StopCircle className="w-4 h-4 text-rose-300" />
              <span>{isEn ? 'Stop for Everyone' : 'إيقاف السرينة للجميع'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
