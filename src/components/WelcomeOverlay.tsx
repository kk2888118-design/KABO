import React, { useEffect } from 'react';
import { BrandingConfig, User } from '../types';
import { ThemeOption } from './SettingsView';
import { Lang, TEXTS } from '../utils/i18n';
import { ArrowLeft, ArrowRight, Droplets, Sparkles, X } from 'lucide-react';

interface WelcomeOverlayProps {
  user: User;
  branding: BrandingConfig;
  activeTheme: ThemeOption;
  lang: Lang;
  onEnter: () => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  user,
  branding,
  activeTheme,
  lang,
  onEnter,
}) => {
  const t = TEXTS[lang];
  const isRtl = lang === 'ar';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') onEnter();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEnter]);

  const title = isRtl ? branding.welcomeTitleAr : branding.welcomeTitleEn;
  const message = isRtl ? branding.welcomeMessageAr : branding.welcomeMessageEn;
  const logoSrc = branding.appLogo || branding.loginLogo;
  const EnterIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onEnter}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden transition-all"
        style={{
          backgroundColor: activeTheme.card,
          borderColor: `${activeTheme.accent}66`,
        }}
      >
        {/* Top Welcome Banner Image designed by Founder */}
        {branding.welcomeImage ? (
          <div className="relative w-full aspect-[16/9] max-h-64 bg-slate-950 overflow-hidden">
            <img
              src={branding.welcomeImage}
              alt={title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
            <button
              type="button"
              onClick={onEnter}
              className={`absolute top-3 ${isRtl ? 'left-3' : 'right-3'} p-1.5 rounded-full bg-black/50 text-white hover:bg-black/70 transition`}
              data-keep-white="true"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <div className={`absolute bottom-3 ${isRtl ? 'right-4' : 'left-4'} flex items-center gap-2`}>
              {logoSrc && (
                <img
                  src={logoSrc}
                  alt="Logo"
                  className="w-10 h-10 rounded-xl object-contain bg-white/90 p-1 shadow"
                />
              )}
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shadow"
                style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                data-keep-white="true"
              >
                <Sparkles className="w-3 h-3" />
                <span>{t.welcomeTag}</span>
              </span>
            </div>
          </div>
        ) : (
          <div
            className="relative p-6 flex flex-col items-center justify-center text-center"
            style={{
              background: `linear-gradient(135deg, ${activeTheme.accent}33, ${activeTheme.cardAlt})`,
            }}
          >
            <button
              type="button"
              onClick={onEnter}
              className={`absolute top-3 ${isRtl ? 'left-3' : 'right-3'} p-1.5 rounded-full border transition hover:opacity-80`}
              style={{
                backgroundColor: activeTheme.card,
                borderColor: activeTheme.border,
                color: activeTheme.muted,
              }}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            {logoSrc ? (
              <img
                src={logoSrc}
                alt="Logo"
                className="w-20 h-20 rounded-2xl object-contain p-2 border shadow-md"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              />
            ) : (
              <div
                data-keep-white="true"
                className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg"
                style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
              >
                <Droplets className="w-8 h-8" />
              </div>
            )}
          </div>
        )}

        {/* Content */}
        <div className="p-6 text-center space-y-3">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border"
            style={{
              backgroundColor: `${activeTheme.accent}18`,
              borderColor: `${activeTheme.accent}44`,
              color: activeTheme.accent,
            }}
          >
            <span>{user.name}</span>
            <span className="opacity-60">•</span>
            <span className="font-medium opacity-90">{user.title}</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black" style={{ color: activeTheme.text }}>
            {title || t.welcomeTag}
          </h2>

          <p
            className="text-xs sm:text-sm leading-relaxed max-w-md mx-auto whitespace-pre-line"
            style={{ color: activeTheme.muted }}
          >
            {message}
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={onEnter}
              data-keep-white="true"
              className="btn-accent px-6 py-2.5 rounded-xl font-bold text-sm shadow-lg inline-flex items-center gap-2 transition hover:opacity-95"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            >
              <span>{t.enterDashboard}</span>
              <EnterIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
