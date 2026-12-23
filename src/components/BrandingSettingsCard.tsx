import React, { useEffect, useRef, useState } from 'react';
import { BrandingConfig } from '../types';
import { ThemeOption } from './SettingsView';
import { compressImageToDataUrl, Lang, TEXTS } from '../utils/i18n';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  Image as ImageIcon,
  Lock,
  MessageSquareHeart,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';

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
  const isEn = lang === 'en';
  const loginLogoRef = useRef<HTMLInputElement>(null);
  const appLogoRef = useRef<HTMLInputElement>(null);
  const welcomeImgRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<BrandingConfig>(branding);
  const [dirty, setDirty] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync external updates (e.g. cloud pull) when there are no unsaved edits
  useEffect(() => {
    if (!dirty) {
      setDraft(branding);
    }
  }, [branding, dirty]);

  const updateDraft = (patch: Partial<BrandingConfig>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    setSavedNotice(false);
  };

  const handleSave = () => {
    if (!isFounder) return;
    onUpdateBranding(draft);
    setDirty(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleCancel = () => {
    setDraft(branding);
    setDirty(false);
    setUploadError('');
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'loginLogo' | 'appLogo' | 'welcomeImage'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');

    if (!file.type.startsWith('image/')) {
      setUploadError(isEn ? 'Please choose a valid image file.' : 'يرجى اختيار ملف صورة صالح.');
      return;
    }

    try {
      const maxDim = field === 'welcomeImage' ? 1280 : 512;
      const quality = field === 'welcomeImage' ? 0.82 : 0.9;
      const dataUrl = await compressImageToDataUrl(file, maxDim, maxDim, quality);
      updateDraft({ [field]: dataUrl });
    } catch {
      setUploadError(isEn ? 'Could not read image. Try a smaller file.' : 'تعذّر قراءة الصورة. جرّب صورة أصغر حجماً.');
    }
  };

  const handlePreview = () => {
    if (dirty && isFounder) {
      onUpdateBranding(draft);
      setDirty(false);
    }
    onPreviewWelcome();
  };

  const activeTitlePreview = isEn ? draft.welcomeTitleEn : draft.welcomeTitleAr;

  return (
    <div
      className="rounded-2xl border shadow-lg transition-all duration-300 overflow-hidden"
      style={{
        backgroundColor: activeTheme.card,
        borderColor: isOpen ? `${activeTheme.accent}88` : activeTheme.border,
      }}
    >
      {/* Compact Header Bar — Always tidy, click to open & edit */}
      <div
        className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none"
        onClick={() => setIsOpen((v) => !v)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((v) => !v);
          }
        }}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${activeTheme.accent}20`, color: activeTheme.accent }}
          >
            <MessageSquareHeart className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold truncate" style={{ color: activeTheme.text }}>
                {isEn ? 'Welcome Message & Logos' : 'رسالة الترحيب والشعارات'}
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  draft.welcomeEnabled
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                    : 'bg-slate-500/15 text-slate-400 border-slate-500/35'
                }`}
              >
                {draft.welcomeEnabled
                  ? isEn ? 'Enabled' : 'مفعّلة'
                  : isEn ? 'Disabled' : 'معطّلة'}
              </span>
              {dirty && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-amber-500/15 text-amber-400 border-amber-500/35">
                  {isEn ? 'Unsaved edits' : 'تعديلات غير محفوظة'}
                </span>
              )}
            </div>
            <p className="text-[11px] truncate mt-0.5" style={{ color: activeTheme.muted }}>
              {activeTitlePreview
                ? activeTitlePreview
                : isEn
                ? 'Click to customize welcome banner, message, and app logos.'
                : 'اضغط هنا لفتح إعدادات رسالة الترحيب والشعارات وتعديلها.'}
            </p>
          </div>
        </div>

        <div
          className="flex items-center gap-2 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={handlePreview}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition hover:opacity-90"
            style={{
              backgroundColor: activeTheme.cardAlt,
              borderColor: activeTheme.border,
              color: activeTheme.text,
            }}
          >
            <Eye className="w-3.5 h-3.5" style={{ color: activeTheme.accent }} />
            <span>{t.previewWelcome}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            data-keep-white={isOpen ? 'true' : undefined}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition hover:opacity-90 border"
            style={
              isOpen
                ? {
                    backgroundColor: activeTheme.accent,
                    color: activeTheme.accentText,
                    borderColor: activeTheme.accent,
                  }
                : {
                    backgroundColor: `${activeTheme.accent}1a`,
                    color: activeTheme.accent,
                    borderColor: `${activeTheme.accent}55`,
                  }
            }
          >
            {isOpen ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>{isEn ? 'Close' : 'إغلاق'}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>{isEn ? 'Open & Edit' : 'فتح وتعديل'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expandable Organized Editor */}
      {isOpen && (
        <div
          className="px-4 sm:px-6 pb-5 pt-4 space-y-5 border-t"
          style={{ borderColor: activeTheme.border }}
        >
          {/* Role Info Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
                style={{
                  backgroundColor: `${activeTheme.accent}18`,
                  borderColor: `${activeTheme.accent}44`,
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

            <label
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isFounder ? 'cursor-pointer' : 'opacity-65'
              }`}
              style={{
                backgroundColor: draft.welcomeEnabled ? 'rgba(16,185,129,0.12)' : activeTheme.cardAlt,
                borderColor: draft.welcomeEnabled ? 'rgba(16,185,129,0.4)' : activeTheme.border,
                color: draft.welcomeEnabled ? '#10b981' : activeTheme.muted,
              }}
            >
              <input
                type="checkbox"
                checked={draft.welcomeEnabled}
                disabled={!isFounder}
                onChange={(e) => updateDraft({ welcomeEnabled: e.target.checked })}
                className="w-4 h-4 rounded accent-emerald-500"
              />
              <span>{t.welcomeEnabledLabel}</span>
            </label>
          </div>

          {uploadError && (
            <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-950/40 text-rose-200 text-xs">
              {uploadError}
            </div>
          )}

          {/* Section 1: Welcome Text Fields */}
          <div
            className="p-4 rounded-2xl border space-y-3"
            style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
          >
            <div className="text-xs font-bold" style={{ color: activeTheme.text }}>
              {isEn ? '1. Welcome Message Content' : '1. محتوى رسالة الترحيب'}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold" style={{ color: activeTheme.muted }}>
                  {t.welcomeTitleArLabel}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  disabled={!isFounder}
                  value={draft.welcomeTitleAr}
                  onChange={(e) => updateDraft({ welcomeTitleAr: e.target.value })}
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
                  value={draft.welcomeTitleEn}
                  onChange={(e) => updateDraft({ welcomeTitleEn: e.target.value })}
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
                  rows={3}
                  dir="rtl"
                  disabled={!isFounder}
                  value={draft.welcomeMessageAr}
                  onChange={(e) => updateDraft({ welcomeMessageAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none resize-y disabled:opacity-65"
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
                  rows={3}
                  dir="ltr"
                  disabled={!isFounder}
                  value={draft.welcomeMessageEn}
                  onChange={(e) => updateDraft({ welcomeMessageEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none resize-y disabled:opacity-65"
                  style={{
                    backgroundColor: activeTheme.inputBg,
                    borderColor: activeTheme.border,
                    color: activeTheme.text,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Logos & Welcome Banner */}
          <div
            className="p-4 rounded-2xl border space-y-3"
            style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
          >
            <div className="text-xs font-bold" style={{ color: activeTheme.text }}>
              {isEn ? '2. App Logos & Welcome Banner Image' : '2. الشعارات وصورة شاشة الترحيب'}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Login Page Logo */}
              <div
                className="p-3 rounded-xl border flex flex-col gap-2.5"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: activeTheme.text }}>
                    {t.loginLogoLabel}
                  </span>
                  <ImageIcon className="w-4 h-4 opacity-60" style={{ color: activeTheme.accent }} />
                </div>

                <div
                  className="h-24 rounded-xl border border-dashed flex items-center justify-center overflow-hidden p-2"
                  style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border }}
                >
                  {draft.loginLogo ? (
                    <img src={draft.loginLogo} alt="Login Logo" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-[11px] opacity-60 text-center" style={{ color: activeTheme.muted }}>
                      {isEn ? 'Default Emblem' : 'الشعار الافتراضي'}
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
                        borderColor: `${activeTheme.accent}55`,
                        color: activeTheme.accent,
                      }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t.uploadImage}</span>
                    </button>
                    {draft.loginLogo && (
                      <button
                        type="button"
                        onClick={() => updateDraft({ loginLogo: undefined })}
                        className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 transition"
                        title={t.removeImage}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* App Logo */}
              <div
                className="p-3 rounded-xl border flex flex-col gap-2.5"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: activeTheme.text }}>
                    {t.appLogoLabel}
                  </span>
                  <Sparkles className="w-4 h-4 opacity-60" style={{ color: activeTheme.accent }} />
                </div>

                <div
                  className="h-24 rounded-xl border border-dashed flex items-center justify-center overflow-hidden p-2"
                  style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border }}
                >
                  {draft.appLogo ? (
                    <img src={draft.appLogo} alt="App Logo" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-[11px] opacity-60 text-center" style={{ color: activeTheme.muted }}>
                      {isEn ? 'Default Emblem' : 'الشعار الافتراضي'}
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
                        borderColor: `${activeTheme.accent}55`,
                        color: activeTheme.accent,
                      }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t.uploadImage}</span>
                    </button>
                    {draft.appLogo && (
                      <button
                        type="button"
                        onClick={() => updateDraft({ appLogo: undefined })}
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
                className="p-3 rounded-xl border flex flex-col gap-2.5"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: activeTheme.text }}>
                    {t.welcomeImageLabel}
                  </span>
                  <ImageIcon className="w-4 h-4 opacity-60" style={{ color: activeTheme.accent }} />
                </div>

                <div
                  className="h-24 rounded-xl border border-dashed flex items-center justify-center overflow-hidden"
                  style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border }}
                >
                  {draft.welcomeImage ? (
                    <img src={draft.welcomeImage} alt="Welcome Banner" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[11px] opacity-60 text-center px-2" style={{ color: activeTheme.muted }}>
                      {isEn ? 'No banner uploaded' : 'بدون صورة حالياً'}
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
                        borderColor: `${activeTheme.accent}55`,
                        color: activeTheme.accent,
                      }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t.uploadImage}</span>
                    </button>
                    {draft.welcomeImage && (
                      <button
                        type="button"
                        onClick={() => updateDraft({ welcomeImage: undefined })}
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
          </div>

          {/* Save Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-[11px]" style={{ color: activeTheme.muted }}>
              {savedNotice ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isEn ? 'Saved & synced to cloud!' : 'تم الحفظ والمزامنة مع السحابة بنجاح!'}</span>
                </span>
              ) : (
                <span>
                  {isEn
                    ? 'Click Save to apply changes and sync across devices.'
                    : 'اضغط «حفظ التعديلات» لتطبيق التغييرات ومزامنتها عبر الأجهزة.'}
                </span>
              )}
            </div>

            {isFounder && (
              <div className="flex items-center gap-2">
                {dirty && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition hover:opacity-90"
                    style={{
                      backgroundColor: activeTheme.cardAlt,
                      borderColor: activeTheme.border,
                      color: activeTheme.muted,
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Cancel' : 'تراجع'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!dirty && savedNotice}
                  data-keep-white="true"
                  className="btn-accent px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow transition hover:opacity-95 disabled:opacity-60"
                  style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Save Changes' : 'حفظ التعديلات'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
