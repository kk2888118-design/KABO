import React, { useRef, useState } from 'react';
import { BrandingConfig } from '../types';
import { ThemeOption } from './SettingsView';
import { compressImageToDataUrl, Lang, TEXTS } from '../utils/i18n';
import { Crown, Eye, Image as ImageIcon, Lock, Trash2, Upload, Sparkles } from 'lucide-react';

interface BrandingSettingsCardProps {
  branding: BrandingConfig;
  onUpdateBranding: (next: BrandingConfig) => void;
  onPreviewWelcome: () => void;
  isFounder: boolean;
  activeTheme: ThemeOption;
  lang: Lang;
}

export const BrandingSettingsCard: React.FC<BrandingSettingsCardProps> = ({
  branding,
  onUpdateBranding,
  onPreviewWelcome,
  isFounder,
  activeTheme,
  lang,
}) => {
  const t = TEXTS[lang];
  const loginLogoRef = useRef<HTMLInputElement>(null);
  const appLogoRef = useRef<HTMLInputElement>(null);
  const welcomeImgRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState('');

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'loginLogo' | 'appLogo' | 'welcomeImage'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');

    if (!file.type.startsWith('image/')) {
      setUploadError(lang === 'ar' ? 'يرجى اختيار ملف صورة صالح.' : 'Please choose a valid image file.');
      return;
    }

    try {
      const maxDim = field === 'welcomeImage' ? 1280 : 512;
      const quality = field === 'welcomeImage' ? 0.82 : 0.9;
      const dataUrl = await compressImageToDataUrl(file, maxDim, maxDim, quality);
      onUpdateBranding({ ...branding, [field]: dataUrl });
    } catch {
      setUploadError(lang === 'ar' ? 'تعذّر قراءة الصورة. جرّب صورة أصغر حجماً.' : 'Could not read image. Try a smaller file.');
    }
  };

  return (
    <div
      className="p-4 sm:p-6 rounded-2xl border shadow-xl space-y-5 transition-all duration-300"
      style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}66` }}
    >
      {/* Header */}
      <div
        className="flex flex-wrap items-start justify-between gap-3 border-b pb-3.5"
        style={{ borderColor: activeTheme.border }}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
              style={{
                backgroundColor: `${activeTheme.accent}20`,
                borderColor: `${activeTheme.accent}55`,
                color: activeTheme.accent,
              }}
            >
              <Crown className="w-3 h-3" />
              <span>{t.founderOnlyBadge}</span>
            </span>
            {!isFounder && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border"
                style={{
                  backgroundColor: activeTheme.cardAlt,
                  borderColor: activeTheme.border,
                  color: activeTheme.muted,
                }}
              >
                <Lock className="w-3 h-3" />
                <span>{t.readOnlyBranding}</span>
              </span>
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-bold" style={{ color: activeTheme.text }}>
            {t.brandingTitle}
          </h2>
          <p className="text-xs" style={{ color: activeTheme.muted }}>
            {t.brandingSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onPreviewWelcome}
          data-keep-white="true"
          className="btn-accent px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow shrink-0 hover:opacity-95 transition"
          style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{t.previewWelcome}</span>
        </button>
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-950/40 text-rose-200 text-xs">
          {uploadError}
        </div>
      )}

      {/* 3 Image Uploaders: Login Logo, App Logo, Welcome Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Login Page Logo */}
        <div
          className="p-3.5 rounded-xl border flex flex-col gap-3"
          style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: activeTheme.text }}>
              {t.loginLogoLabel}
            </span>
            <ImageIcon className="w-4 h-4 opacity-60" style={{ color: activeTheme.accent }} />
          </div>

          <div
            className="h-28 rounded-xl border border-dashed flex items-center justify-center overflow-hidden p-2"
            style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border }}
          >
            {branding.loginLogo ? (
              <img src={branding.loginLogo} alt="Login Logo" className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-[11px] opacity-60 text-center" style={{ color: activeTheme.muted }}>
                {lang === 'ar' ? 'الشعار الافتراضي' : 'Default Emblem'}
              </span>
            )}
          </div>

          {isFounder && (
            <div className="flex items-center gap-2">
              <input
                ref={loginLogoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e, 'loginLogo')}
              />
              <button
                type="button"
                onClick={() => loginLogoRef.current?.click()}
                className="flex-1 py-1.5 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                style={{
                  backgroundColor: `${activeTheme.accent}18`,
                  borderColor: `${activeTheme.accent}66`,
                  color: activeTheme.accent,
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t.uploadImage}</span>
              </button>
              {branding.loginLogo && (
                <button
                  type="button"
                  onClick={() => onUpdateBranding({ ...branding, loginLogo: undefined })}
                  className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 transition"
                  title={t.removeImage}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* App / Navbar Logo */}
        <div
          className="p-3.5 rounded-xl border flex flex-col gap-3"
          style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: activeTheme.text }}>
              {t.appLogoLabel}
            </span>
            <Sparkles className="w-4 h-4 opacity-60" style={{ color: activeTheme.accent }} />
          </div>

          <div
            className="h-28 rounded-xl border border-dashed flex items-center justify-center overflow-hidden p-2"
            style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border }}
          >
            {branding.appLogo ? (
              <img src={branding.appLogo} alt="App Logo" className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-[11px] opacity-60 text-center" style={{ color: activeTheme.muted }}>
                {lang === 'ar' ? 'الشعار الافتراضي' : 'Default Emblem'}
              </span>
            )}
          </div>

          {isFounder && (
            <div className="flex items-center gap-2">
              <input
                ref={appLogoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e, 'appLogo')}
              />
              <button
                type="button"
                onClick={() => appLogoRef.current?.click()}
                className="flex-1 py-1.5 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                style={{
                  backgroundColor: `${activeTheme.accent}18`,
                  borderColor: `${activeTheme.accent}66`,
                  color: activeTheme.accent,
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t.uploadImage}</span>
              </button>
              {branding.appLogo && (
                <button
                  type="button"
                  onClick={() => onUpdateBranding({ ...branding, appLogo: undefined })}
                  className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 transition"
                  title={t.removeImage}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Welcome Image */}
        <div
          className="p-3.5 rounded-xl border flex flex-col gap-3"
          style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: activeTheme.text }}>
              {t.welcomeImageLabel}
            </span>
            <ImageIcon className="w-4 h-4 opacity-60" style={{ color: activeTheme.accent }} />
          </div>

          <div
            className="h-28 rounded-xl border border-dashed flex items-center justify-center overflow-hidden"
            style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border }}
          >
            {branding.welcomeImage ? (
              <img src={branding.welcomeImage} alt="Welcome Banner" className="w-full h-full object-cover" />
            ) : (
              <span className="text-[11px] opacity-60 text-center px-2" style={{ color: activeTheme.muted }}>
                {lang === 'ar' ? 'بدون صورة حالياً' : 'No banner uploaded'}
              </span>
            )}
          </div>

          {isFounder && (
            <div className="flex items-center gap-2">
              <input
                ref={welcomeImgRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e, 'welcomeImage')}
              />
              <button
                type="button"
                onClick={() => welcomeImgRef.current?.click()}
                className="flex-1 py-1.5 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                style={{
                  backgroundColor: `${activeTheme.accent}18`,
                  borderColor: `${activeTheme.accent}66`,
                  color: activeTheme.accent,
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t.uploadImage}</span>
              </button>
              {branding.welcomeImage && (
                <button
                  type="button"
                  onClick={() => onUpdateBranding({ ...branding, welcomeImage: undefined })}
                  className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 transition"
                  title={t.removeImage}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Welcome Title & Message Inputs + Toggle */}
      <div className="space-y-3 pt-1">
        <label
          className={`inline-flex items-center gap-2 text-xs font-semibold ${isFounder ? 'cursor-pointer' : 'opacity-70'}`}
          style={{ color: activeTheme.text }}
        >
          <input
            type="checkbox"
            checked={branding.welcomeEnabled}
            disabled={!isFounder}
            onChange={(e) => onUpdateBranding({ ...branding, welcomeEnabled: e.target.checked })}
            className="w-4 h-4 rounded accent-cyan-500"
          />
          <span>{t.welcomeEnabledLabel}</span>
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold" style={{ color: activeTheme.muted }}>
              {t.welcomeTitleArLabel}
            </label>
            <input
              type="text"
              dir="rtl"
              disabled={!isFounder}
              value={branding.welcomeTitleAr}
              onChange={(e) => onUpdateBranding({ ...branding, welcomeTitleAr: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none disabled:opacity-65"
              style={{
                backgroundColor: activeTheme.inputBg,
                borderColor: activeTheme.border,
                color: activeTheme.text,
              }}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold" style={{ color: activeTheme.muted }}>
              {t.welcomeTitleEnLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              disabled={!isFounder}
              value={branding.welcomeTitleEn}
              onChange={(e) => onUpdateBranding({ ...branding, welcomeTitleEn: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none disabled:opacity-65"
              style={{
                backgroundColor: activeTheme.inputBg,
                borderColor: activeTheme.border,
                color: activeTheme.text,
              }}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold" style={{ color: activeTheme.muted }}>
              {t.welcomeMsgArLabel}
            </label>
            <textarea
              rows={2}
              dir="rtl"
              disabled={!isFounder}
              value={branding.welcomeMessageAr}
              onChange={(e) => onUpdateBranding({ ...branding, welcomeMessageAr: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none resize-none disabled:opacity-65"
              style={{
                backgroundColor: activeTheme.inputBg,
                borderColor: activeTheme.border,
                color: activeTheme.text,
              }}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold" style={{ color: activeTheme.muted }}>
              {t.welcomeMsgEnLabel}
            </label>
            <textarea
              rows={2}
              dir="ltr"
              disabled={!isFounder}
              value={branding.welcomeMessageEn}
              onChange={(e) => onUpdateBranding({ ...branding, welcomeMessageEn: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none resize-none disabled:opacity-65"
              style={{
                backgroundColor: activeTheme.inputBg,
                borderColor: activeTheme.border,
                color: activeTheme.text,
              }}
            />
          </div>
        </div>

        <p className="text-[10px]" style={{ color: activeTheme.muted }}>
          {t.brandingSavedHint}
        </p>
      </div>
    </div>
  );
};
