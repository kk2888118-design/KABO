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
  Loader2,
} from 'lucide-react';
import { verifyPassword } from '../utils/passwordHash';

interface LoginViewProps {
  users: User[];
  branding: BrandingConfig;
  activeTheme: ThemeOption;
  lang: Lang;
  onToggleLang: () => void;
  onLoginSuccess: (user: User, rememberMe: boolean) => void;
  onRequestPasswordReset: (userId: string) => void;
  onGoogleLogin?: () => Promise<void>;
  cloudError?: string | null;
  cloudLoading?: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  branding,
  activeTheme,
  lang,
  onToggleLang,
  onLoginSuccess,
  onRequestPasswordReset,
  onGoogleLogin,
  cloudError,
  cloudLoading = false,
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
  const [checking, setChecking] = useState(false);

  const logoSrc = branding.loginLogo || branding.appLogo;

  // Convert Arabic-Indic / Persian digits to standard ASCII digits & normalize spaces
  const normalizeDigits = (val: string) =>
    val
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

  const normalizeText = (val: string) =>
    normalizeDigits(val).trim().replace(/\s+/g, ' ').toLowerCase();

  const getPasswordTimestamp = (u: User): number => {
    const t = u.passwordUpdatedAt ? Date.parse(u.passwordUpdatedAt) : NaN;
    return Number.isFinite(t) ? t : 0;
  };

  const hasCustomPassword = (u: User): boolean =>
    Boolean((u.passwordHash && u.passwordHash.length > 0) || (u.password && u.password.length > 0));

  const rankUsers = (list: User[]): User[] =>
    [...list].sort((a, b) => {
      const activeDiff = (a.status === 'disabled' ? 1 : 0) - (b.status === 'disabled' ? 1 : 0);
      if (activeDiff !== 0) return activeDiff;
      const pwdDiff = (hasCustomPassword(b) ? 1 : 0) - (hasCustomPassword(a) ? 1 : 0);
      if (pwdDiff !== 0) return pwdDiff;
      return getPasswordTimestamp(b) - getPasswordTimestamp(a);
    });

  const findMatchingUsers = (input: string): User[] => {
    const q = normalizeText(input);
    if (!q) return [];

    // 1. Exact match on email, email prefix, username, or full name
    const exact = users.filter((u) => {
      const email = normalizeText(u.email || '');
      const emailPrefix = email.split('@')[0] || '';
      const uname = normalizeText(u.username || '');
      const name = normalizeText(u.name || '');
      return email === q || emailPrefix === q || (uname && uname === q) || name === q;
    });
    if (exact.length > 0) return rankUsers(exact);

    // 2. Common founder aliases ("admin", "founder", "kabo", "المؤسس", "مؤسس", "راشد")
    if (q === 'admin' || q === 'founder' || q === 'kabo' || q === 'المؤسس' || q === 'مؤسس' || q === 'راشد') {
      const founders = users.filter((u) => u.role === 'founder');
      if (founders.length > 0) return rankUsers(founders);
    }

    // 3. Partial match on name or email prefix
    const partial = users.filter((u) => {
      const name = normalizeText(u.name || '');
      const emailPrefix = normalizeText((u.email || '').split('@')[0] || '');
      return (q.length >= 3 && name.includes(q)) || (q.length >= 3 && emailPrefix.includes(q));
    });
    return rankUsers(partial);
  };

  const findMatchingUser = (input: string): User | undefined => findMatchingUsers(input)[0];

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setError('');

    const cleanUser = normalizeText(username);
    const cleanPass = normalizeDigits(password).trim();

    if (!cleanUser || !cleanPass) {
      setError(t.emptyFields);
      return;
    }

    const candidates = findMatchingUsers(cleanUser);
    const matched = candidates[0];
    if (!matched) {
      setError(t.invalidCreds);
      return;
    }

    if (matched.status === 'disabled') {
      setError(t.disabledAccount);
      return;
    }

    setChecking(true);
    try {
      const storedSecret = matched.passwordHash || matched.password;
      const ok = await verifyPassword(cleanPass, storedSecret);
      if (!ok) {
        setError(t.invalidCreds);
        return;
      }
      onLoginSuccess(matched, rememberMe);
    } catch {
      setError(t.invalidCreds);
    } finally {
      setChecking(false);
    }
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
      className="min-h-screen w-full flex flex-col items-center justify-center p-3 relative overflow-hidden font-['Cairo'] transition-colors duration-300"
      style={{ backgroundColor: activeTheme.bg, color: activeTheme.text }}
    >
      {/* Subtle decorative ambient glow derived from active theme accent */}
      <div
        className="pointer-events-none absolute -top-32 -start-32 w-64 h-64 rounded-full blur-3xl opacity-20"
        style={{ backgroundColor: activeTheme.accent }}
      />
      <div
        className="pointer-events-none absolute -bottom-32 -end-32 w-72 h-72 rounded-full blur-3xl opacity-15"
        style={{ backgroundColor: activeTheme.accent }}
      />

      {/* Ultra-compact AR/EN language toggle icon */}
      <div className={`fixed top-3 ${isRtl ? 'left-3' : 'right-3'} z-20`}>
        <LanguageToggle
          lang={lang}
          onToggle={onToggleLang}
          accentColor={activeTheme.accent}
        />
      </div>

      {/* Main Login Card */}
      <main
        className="w-full max-w-[375px] relative z-10 rounded-2xl border p-4 sm:p-5 shadow-2xl transition-all duration-300"
        style={{
          backgroundColor: activeTheme.card,
          borderColor: `${activeTheme.accent}44`,
        }}
      >
        {/* Logo & Brand Header */}
        <div className="flex flex-col items-center text-center mb-4">
          {logoSrc ? (
            <div
              className="w-20 h-20 rounded-2xl border p-1.5 flex items-center justify-center mb-2.5 shadow-lg overflow-hidden"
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
              className="w-14 h-14 rounded-2xl flex items-center justify-center mb-2.5 shadow-lg"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            >
              <Droplets className="w-8 h-8" />
            </div>
          )}

          <h1
            className="text-lg font-black tracking-wide"
            style={{ color: activeTheme.accent }}
          >
            RO. KABO
          </h1>
          <p className="text-[11px] mt-0.5" style={{ color: activeTheme.muted }}>
            {t.loginSubtitle}
          </p>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-3">
            <div className="text-center pb-1">
              <h2 className="text-base font-bold" style={{ color: activeTheme.text }}>
                {t.loginTitle}
              </h2>
            </div>

            {(error || cloudError) && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/40 text-rose-200 text-xs flex items-start gap-2 break-words">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{cloudError || error}</span>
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
              disabled={checking || cloudLoading}
              data-keep-white="true"
              className="btn-accent w-full py-2.5 rounded-xl font-bold text-sm shadow-lg transition hover:opacity-95 active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-60"
              style={{
                backgroundColor: activeTheme.accent,
                color: activeTheme.accentText,
              }}
            >
              {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>{t.loginBtn}</span>
            </button>

            {onGoogleLogin && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  disabled={checking || cloudLoading}
                  onClick={() => void onGoogleLogin()}
                  className="w-full py-2.5 rounded-xl border font-bold text-xs shadow-sm transition hover:opacity-90 active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-60"
                  style={{
                    backgroundColor: activeTheme.cardAlt,
                    borderColor: `${activeTheme.accent}55`,
                    color: activeTheme.text,
                  }}
                >
                  {cloudLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" style={{ color: activeTheme.accent }} />}
                  <span>{lang === 'en' ? 'Sign in with Google (Cloud Sync)' : 'تسجيل الدخول بحساب Google (السحابة)'}</span>
                </button>
                <p className="text-[10px] text-center leading-relaxed" style={{ color: activeTheme.muted }}>
                  {lang === 'en'
                    ? 'New Google accounts receive read-only Guest access until approved and assigned a role by the administrator.'
                    : 'الحسابات الجديدة عبر Google تدخل بصلاحية ضيف (قراءة فقط) حتى يوافق المسؤول ويعيّن لها دوراً.'}
                </p>
              </div>
            )}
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
