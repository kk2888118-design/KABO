import React, { useState } from 'react';
import { BrandingConfig, User } from '../types';
import { ThemeOption } from './SettingsView';
import { Lang, LanguageToggle, TEXTS } from '../utils/i18n';
import {
  Droplets,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  LogIn,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface LoginViewProps {
  users: User[];
  branding: BrandingConfig;
  activeTheme: ThemeOption;
  lang: Lang;
  onToggleLang: () => void;
  onLoginSuccess: (user: User, rememberMe: boolean) => void;
  onRequestPasswordReset: (userId: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  branding,
  activeTheme,
  lang,
  onToggleLang,
  onLoginSuccess,
  onRequestPasswordReset,
}) => {
  const t = TEXTS[lang];
  const isRtl = lang === 'ar';

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [forgotInput, setForgotInput] = useState('');
  const [forgotStatus, setForgotStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [forgotMessage, setForgotMessage] = useState('');
  const [showDemoHint, setShowDemoHint] = useState(false);

  const logoSrc = branding.loginLogo || branding.appLogo;

  // Convert Arabic-Indic / Persian digits to standard ASCII digits & normalize spaces
  const normalizeDigits = (val: string) =>
    val
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

  const normalizeText = (val: string) =>
    normalizeDigits(val).trim().replace(/\s+/g, ' ').toLowerCase();

  const findMatchingUser = (input: string): User | undefined => {
    const q = normalizeText(input);
    if (!q) return undefined;

    // 1. Exact match on email, email prefix, username, or full name
    const exact = users.find((u) => {
      const email = normalizeText(u.email || '');
      const emailPrefix = email.split('@')[0] || '';
      const uname = normalizeText(u.username || '');
      const name = normalizeText(u.name || '');
      return email === q || emailPrefix === q || (uname && uname === q) || name === q;
    });
    if (exact) return exact;

    // 2. Common founder aliases ("admin", "founder", "المؤسس", "مؤسس", "راشد")
    if (q === 'admin' || q === 'founder' || q === 'المؤسس' || q === 'مؤسس' || q === 'راشد') {
      const founder =
        users.find((u) => u.role === 'founder' && u.status !== 'disabled') ||
        users.find((u) => u.role === 'founder');
      if (founder) return founder;
    }

    // 3. Partial match on name or email prefix
    return users.find((u) => {
      const name = normalizeText(u.name || '');
      const emailPrefix = normalizeText((u.email || '').split('@')[0] || '');
      return (q.length >= 3 && name.includes(q)) || (q.length >= 3 && emailPrefix.includes(q));
    });
  };

  const defaultFounder =
    users.find((u) => u.role === 'founder' && u.status !== 'disabled') ||
    users.find((u) => u.status !== 'disabled') ||
    users[0];

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = normalizeText(username);
    const cleanPass = normalizeDigits(password).trim();

    if (!cleanUser || !cleanPass) {
      setError(t.emptyFields);
      return;
    }

    const matched = findMatchingUser(cleanUser);
    if (!matched) {
      setError(
        lang === 'ar'
          ? 'اسم المستخدم غير موجود. جرّب: rashid أو اضغط "دخول سريع كمؤسس" بالأسفل.'
          : 'Username not found. Try "rashid" or use Quick Founder Login below.'
      );
      return;
    }

    if (matched.status === 'disabled') {
      setError(t.disabledAccount);
      return;
    }

    const hasCustomPassword = Boolean(matched.password && matched.password.length > 0);
    const expectedPassword = hasCustomPassword ? matched.password! : '123456';
    if (cleanPass !== expectedPassword) {
      setError(
        lang === 'ar'
          ? hasCustomPassword
            ? 'الرقم السري غير صحيح. يمكنك تعديله من قسم المستخدمين والصلاحيات أو طلب الاستعادة.'
            : 'الرقم السري غير صحيح. الرقم الافتراضي هو: 123456'
          : hasCustomPassword
          ? 'Incorrect password. Update it from Users & Permissions or request a reset.'
          : 'Incorrect password. Default password is: 123456'
      );
      return;
    }

    onLoginSuccess(matched, rememberMe);
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotStatus('idle');
    setForgotMessage('');

    const matched = findMatchingUser(forgotInput);
    if (!matched) {
      setForgotStatus('error');
      setForgotMessage(t.forgotNotFound);
      return;
    }

    onRequestPasswordReset(matched.id);
    setForgotStatus('success');
    setForgotMessage(t.forgotSuccess);
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden font-['Cairo'] transition-colors duration-300"
      style={{ backgroundColor: activeTheme.bg, color: activeTheme.text }}
    >
      {/* Subtle decorative ambient glow derived from active theme accent */}
      <div
        className="pointer-events-none absolute -top-32 -start-32 w-80 h-80 rounded-full blur-3xl opacity-20"
        style={{ backgroundColor: activeTheme.accent }}
      />
      <div
        className="pointer-events-none absolute -bottom-32 -end-32 w-96 h-96 rounded-full blur-3xl opacity-15"
        style={{ backgroundColor: activeTheme.accent }}
      />

      {/* Ultra-compact AR/EN language toggle icon */}
      <div className={`fixed top-3.5 ${isRtl ? 'left-3.5' : 'right-3.5'} z-20`}>
        <LanguageToggle
          lang={lang}
          onToggle={onToggleLang}
          accentColor={activeTheme.accent}
        />
      </div>

      {/* Main Login Card */}
      <main
        className="w-full max-w-md relative z-10 rounded-2xl border p-6 sm:p-8 shadow-2xl transition-all duration-300"
        style={{
          backgroundColor: activeTheme.card,
          borderColor: `${activeTheme.accent}44`,
        }}
      >
        {/* Logo & Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          {logoSrc ? (
            <div
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border p-2 flex items-center justify-center mb-3 shadow-lg overflow-hidden"
              style={{
                backgroundColor: activeTheme.cardAlt,
                borderColor: `${activeTheme.accent}44`,
              }}
            >
              <img
                src={logoSrc}
                alt="RO. KABO Logo"
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div
              data-keep-white="true"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center mb-3 shadow-lg"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            >
              <Droplets className="w-9 h-9 sm:w-10 sm:h-10" />
            </div>
          )}

          <h1
            className="text-xl sm:text-2xl font-black tracking-wide"
            style={{ color: activeTheme.accent }}
          >
            RO. KABO
          </h1>
          <p className="text-xs mt-1" style={{ color: activeTheme.muted }}>
            {t.loginSubtitle}
          </p>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="text-center pb-1">
              <h2 className="text-base font-bold" style={{ color: activeTheme.text }}>
                {t.loginTitle}
              </h2>
            </div>

            {error && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/40 text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            {/* Username Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold"
                style={{ color: activeTheme.text }}
              >
                {t.usernameLabel}
              </label>
              <div className="relative">
                <UserIcon
                  className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 ${
                    isRtl ? 'right-3' : 'left-3'
                  } opacity-70`}
                  style={{ color: activeTheme.accent }}
                />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  className={`w-full rounded-xl border py-2.5 ${
                    isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'
                  } text-xs sm:text-sm focus:outline-none transition`}
                  style={{
                    backgroundColor: activeTheme.inputBg,
                    borderColor: activeTheme.border,
                    color: activeTheme.text,
                  }}
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold"
                style={{ color: activeTheme.text }}
              >
                {t.passwordLabel}
              </label>
              <div className="relative">
                <Lock
                  className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 ${
                    isRtl ? 'right-3' : 'left-3'
                  } opacity-70`}
                  style={{ color: activeTheme.accent }}
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  className={`w-full rounded-xl border py-2.5 ${
                    isRtl ? 'pr-9 pl-10' : 'pl-9 pr-10'
                  } text-xs sm:text-sm focus:outline-none transition`}
                  style={{
                    backgroundColor: activeTheme.inputBg,
                    borderColor: activeTheme.border,
                    color: activeTheme.text,
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className={`absolute top-1/2 -translate-y-1/2 ${
                    isRtl ? 'left-3' : 'right-3'
                  } opacity-70 hover:opacity-100 transition`}
                  style={{ color: activeTheme.muted }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
              <label
                className="inline-flex items-center gap-2 cursor-pointer select-none"
                style={{ color: activeTheme.muted }}
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-cyan-500"
                />
                <span>{t.rememberMe}</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setForgotInput(username);
                  setForgotStatus('idle');
                  setForgotMessage('');
                }}
                className="font-semibold hover:underline transition"
                style={{ color: activeTheme.accent }}
              >
                {t.forgotPassword}
              </button>
            </div>

            {/* Login Submit Button */}
            <button
              type="submit"
              data-keep-white="true"
              className="btn-accent w-full py-2.5 rounded-xl font-bold text-sm shadow-lg transition hover:opacity-95 active:scale-[0.99] flex items-center justify-center gap-2"
              style={{
                backgroundColor: activeTheme.accent,
                color: activeTheme.accentText,
              }}
            >
              <LogIn className="w-4 h-4" />
              <span>{t.loginBtn}</span>
            </button>

            {/* Visible Default Credentials + One-Click Quick Login (only while founder uses default password) */}
            {defaultFounder && !(defaultFounder.password && defaultFounder.password.length > 0) && (
              <div
                className="pt-3 border-t space-y-2.5"
                style={{ borderColor: activeTheme.border }}
              >
                <div
                  className="p-2.5 rounded-xl border text-[11px] flex flex-col gap-1.5"
                  style={{
                    backgroundColor: activeTheme.cardAlt,
                    borderColor: activeTheme.border,
                    color: activeTheme.muted,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{lang === 'ar' ? 'اسم المستخدم (المؤسس):' : 'Founder Username:'}</span>
                    <strong className="font-mono select-all" style={{ color: activeTheme.text }}>
                      {(defaultFounder.username && defaultFounder.username.trim()) ||
                        (defaultFounder.email.split('@')[0] || 'rashid')}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>{lang === 'ar' ? 'الرقم السري الافتراضي:' : 'Default Password:'}</span>
                    <strong className="font-mono select-all" style={{ color: activeTheme.accent }}>
                      123456
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onLoginSuccess(defaultFounder, rememberMe)}
                  className="w-full py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition hover:opacity-90"
                  style={{
                    backgroundColor: `${activeTheme.accent}18`,
                    borderColor: `${activeTheme.accent}66`,
                    color: activeTheme.accent,
                  }}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'ar'
                      ? `دخول سريع بحساب المؤسس (${defaultFounder.name})`
                      : `Quick Sign In as Founder`}
                  </span>
                </button>
              </div>
            )}

            {/* Collapsible list of other default accounts (hidden once customized) */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowDemoHint((prev) => !prev)}
                className="w-full flex items-center justify-center gap-1 text-[10px] opacity-75 hover:opacity-100 transition"
                style={{ color: activeTheme.muted }}
              >
                <span>{lang === 'ar' ? 'تلميح حسابات النظام الافتراضية' : 'Default system accounts hint'}</span>
                {showDemoHint ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
              {showDemoHint && (
                <div
                  className="mt-2 p-2.5 rounded-xl border text-[10px] space-y-1.5"
                  style={{
                    backgroundColor: activeTheme.cardAlt,
                    borderColor: activeTheme.border,
                    color: activeTheme.muted,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{lang === 'ar' ? 'المدير:' : 'Manager:'}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUsername('khaled.m');
                        setPassword('123456');
                      }}
                      className="font-mono font-bold hover:underline"
                      style={{ color: activeTheme.accent }}
                    >
                      khaled.m / 123456
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>{lang === 'ar' ? 'مشرف SWRO:' : 'SWRO Sup:'}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUsername('ziad.swro');
                        setPassword('123456');
                      }}
                      className="font-mono font-bold hover:underline"
                      style={{ color: activeTheme.accent }}
                    >
                      ziad.swro / 123456
                    </button>
                  </div>
                </div>
              )}
            </div>
          </form>
        ) : (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div className="text-center space-y-1">
              <div
                className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center mb-1"
                style={{
                  backgroundColor: `${activeTheme.accent}20`,
                  color: activeTheme.accent,
                }}
              >
                <KeyRound className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold" style={{ color: activeTheme.text }}>
                {t.forgotTitle}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: activeTheme.muted }}>
                {t.forgotSubtitle}
              </p>
            </div>

            {forgotStatus === 'success' && (
              <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-950/40 text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{forgotMessage}</span>
              </div>
            )}
            {forgotStatus === 'error' && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/40 text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{forgotMessage}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="forgot-username"
                className="block text-xs font-semibold"
                style={{ color: activeTheme.text }}
              >
                {t.usernameLabel}
              </label>
              <input
                id="forgot-username"
                type="text"
                value={forgotInput}
                onChange={(e) => setForgotInput(e.target.value)}
                placeholder={t.usernamePlaceholder}
                className="w-full rounded-xl border px-3 py-2.5 text-xs sm:text-sm focus:outline-none"
                style={{
                  backgroundColor: activeTheme.inputBg,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              />
            </div>

            <button
              type="submit"
              data-keep-white="true"
              className="btn-accent w-full py-2.5 rounded-xl font-bold text-sm shadow transition hover:opacity-95"
              style={{
                backgroundColor: activeTheme.accent,
                color: activeTheme.accentText,
              }}
            >
              {t.sendRequestBtn}
            </button>

            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition hover:opacity-90"
              style={{
                backgroundColor: activeTheme.cardAlt,
                borderColor: activeTheme.border,
                color: activeTheme.muted,
              }}
            >
              <BackIcon className="w-3.5 h-3.5" />
              <span>{t.backToLogin}</span>
            </button>
          </form>
        )}
      </main>
    </div>
  );
};
