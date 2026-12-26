import React, { useEffect, useMemo, useState } from 'react';
import { Department, RoleDefinition, User } from '../types';
import { ThemeOption } from './SettingsView';
import {
  Lang,
  compressImageToDataUrl,
  getDeptDisplayName,
  getLocale,
  getRoleDisplayInfo,
} from '../utils/i18n';
import {
  ALL_PERMISSIONS,
  canAccessAllDepartments,
  getRoleDefinition,
  isOwnDepartmentOnly,
} from '../utils/permissions';
import {
  Camera,
  Trash2,
  Save,
  User as UserIcon,
  Mail,
  Phone,
  AtSign,
  Briefcase,
  Building2,
  Shield,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Cloud,
} from 'lucide-react';

interface ProfileViewProps {
  currentUser: User;
  departments: Department[];
  roles: RoleDefinition[];
  isCloudConnected?: boolean;
  isCloudAdmin?: boolean;
  onUpdateProfile: (
    updatedUser: User
  ) => Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }>;
  activeTheme?: ThemeOption;
  lang?: Lang;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  departments,
  roles,
  isCloudConnected = false,
  isCloudAdmin = false,
  onUpdateProfile,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const isRtl = lang === 'ar';
  const locale = getLocale(lang);

  const cardBg = activeTheme ? activeTheme.card : '#131c29';
  const cardAltBg = activeTheme ? activeTheme.cardAlt : '#0e1724';
  const borderCol = activeTheme ? activeTheme.border : '#1f3347';
  const textCol = activeTheme ? activeTheme.text : '#f1f5f9';
  const mutedCol = activeTheme ? activeTheme.muted : '#94a3b8';
  const accentColor = activeTheme ? activeTheme.accent : '#00b4d8';
  const accentText = activeTheme ? activeTheme.accentText : '#ffffff';

  const [name, setName] = useState(currentUser.name || '');
  const [title, setTitle] = useState(currentUser.title || '');
  const [email, setEmail] = useState(currentUser.email || '');
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [username, setUsername] = useState(
    currentUser.username || currentUser.email?.split('@')[0] || ''
  );
  const [avatar, setAvatar] = useState<string | undefined>(currentUser.avatar);
  const [saving, setSaving] = useState(false);
  const [processingImg, setProcessingImg] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setName(currentUser.name || '');
    setTitle(currentUser.title || '');
    setEmail(currentUser.email || '');
    setPhone(currentUser.phone || '');
    setUsername(currentUser.username || currentUser.email?.split('@')[0] || '');
    setAvatar(currentUser.avatar);
  }, [currentUser]);

  const roleDef = useMemo(
    () => getRoleDefinition(currentUser.role, roles),
    [currentUser.role, roles]
  );
  const roleInfo = useMemo(
    () =>
      roleDef
        ? getRoleDisplayInfo(roleDef.id, roleDef.name, roleDef.description, lang)
        : { name: currentUser.role, description: '' },
    [roleDef, currentUser.role, lang]
  );

  const deptMap = useMemo(
    () => new Map(departments.map((d) => [d.id, getDeptDisplayName(d, lang)])),
    [departments, lang]
  );

  const primaryDeptLabel = currentUser.departmentId
    ? deptMap.get(currentUser.departmentId) || currentUser.departmentId
    : isEn
    ? 'General Management'
    : 'الإدارة العامة';

  const seesAllDepts = canAccessAllDepartments(currentUser, roles);
  const ownDeptOnly = isOwnDepartmentOnly(currentUser, roles);
  const allowedDeptLabels = useMemo(() => {
    if (seesAllDepts) return [isEn ? 'All Plant Departments' : 'جميع أقسام المحطة'];
    if (ownDeptOnly) return [primaryDeptLabel];
    const list =
      Array.isArray(currentUser.allowedDepartmentIds) &&
      currentUser.allowedDepartmentIds.length > 0
        ? currentUser.allowedDepartmentIds
        : currentUser.departmentId
        ? [currentUser.departmentId]
        : [];
    if (list.length === 0) return [isEn ? 'Not assigned' : 'غير محدد'];
    return list.map((id) => deptMap.get(id) || id);
  }, [seesAllDepts, ownDeptOnly, primaryDeptLabel, currentUser, deptMap, isEn]);

  const canEditEmail = !isCloudConnected || isCloudAdmin || !currentUser.authUid;

  const hasChanges =
    name.trim() !== (currentUser.name || '').trim() ||
    title.trim() !== (currentUser.title || '').trim() ||
    email.trim() !== (currentUser.email || '').trim() ||
    phone.trim() !== (currentUser.phone || '').trim() ||
    username.trim() !== (currentUser.username || currentUser.email?.split('@')[0] || '').trim() ||
    (avatar || '') !== (currentUser.avatar || '');

  const showFlash = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessingImg(true);
    setNotice(null);
    try {
      let dataUrl = await compressImageToDataUrl(file, 360, 360, 0.78);
      if (dataUrl.length > 145000) {
        dataUrl = await compressImageToDataUrl(file, 240, 240, 0.65);
      }
      if (dataUrl.length > 145000) {
        showFlash(
          'error',
          isEn
            ? 'Selected photo is too large. Please pick a smaller image.'
            : 'حجم الصورة كبير جداً. يرجى اختيار صورة أصغر.'
        );
        return;
      }
      setAvatar(dataUrl);
      showFlash(
        'success',
        isEn
          ? 'Photo ready. Tap "Save Changes" to confirm.'
          : 'تم تجهيز الصورة. اضغط "حفظ البيانات والصورة" للاعتماد.'
      );
    } catch {
      showFlash(
        'error',
        isEn ? 'Failed to load the selected image.' : 'تعذر قراءة الصورة المختارة.'
      );
    } finally {
      setProcessingImg(false);
    }
  };

  const handleRemovePhoto = () => {
    setAvatar(undefined);
    showFlash(
      'success',
      isEn
        ? 'Photo cleared. Tap "Save Changes" to confirm.'
        : 'تمت إزالة الصورة. اضغط "حفظ البيانات والصورة" للاعتماد.'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleanName = name.trim();
    const cleanTitle = title.trim();
    const cleanEmail = canEditEmail ? email.trim() : currentUser.email;
    const cleanPhone = phone.trim();
    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');

    if (!cleanName) {
      showFlash('error', isEn ? 'Please enter your name.' : 'يرجى كتابة الاسم.');
      return;
    }
    if (!cleanEmail) {
      showFlash('error', isEn ? 'Please enter a valid email.' : 'يرجى كتابة البريد الإلكتروني.');
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const updatedUser: User = {
        ...currentUser,
        name: cleanName,
        title: cleanTitle || currentUser.title || roleInfo.name,
        email: cleanEmail,
        phone: cleanPhone || undefined,
        username: cleanUsername || currentUser.username,
        avatar: avatar || undefined,
      };
      const res = await onUpdateProfile(updatedUser);
      if (!res.ok) {
        showFlash(
          'error',
          res.error || (isEn ? 'Failed to update profile.' : 'فشل حفظ تعديلات الملف الشخصي.')
        );
        return;
      }
      showFlash(
        'success',
        res.syncedCloud
          ? isEn
            ? 'Profile & photo saved and synced to cloud.'
            : 'تم حفظ بيانات الملف الشخصي والصورة ومزامنتها سحابياً بنجاح.'
          : isEn
          ? 'Profile & photo saved successfully.'
          : 'تم حفظ بيانات الملف الشخصي والصورة بنجاح.'
      );
    } finally {
      setSaving(false);
    }
  };

  const initialChar = (name || currentUser.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="w-full p-3 space-y-3.5 text-xs">
      {/* Header Banner */}
      <div
        className="p-3.5 rounded-2xl border shadow-sm space-y-3"
        style={{ backgroundColor: cardBg, borderColor: borderCol }}
      >
        <div className="flex items-center gap-3">
          {/* Interactive Avatar Preview */}
          <div className="relative shrink-0">
            <div
              className="w-20 h-20 rounded-2xl border overflow-hidden flex items-center justify-center shadow-md"
              style={{
                borderColor: `${accentColor}66`,
                backgroundColor: avatar ? cardAltBg : accentColor,
                color: accentText,
              }}
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt={name || currentUser.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl font-extrabold">{initialChar}</span>
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base font-bold truncate" style={{ color: textCol }}>
              {currentUser.name}
            </h2>
            <div className="text-[11px] font-semibold truncate" style={{ color: accentColor }}>
              {currentUser.title || roleInfo.name}
            </div>
            <div className="text-[11px] truncate" style={{ color: mutedCol }}>
              <span>{roleInfo.name}</span>
              <span aria-hidden="true"> · </span>
              <span>{primaryDeptLabel}</span>
            </div>
          </div>
        </div>

        {/* User Photo Controls */}
        <div
          className="pt-2.5 border-t flex items-center gap-2"
          style={{ borderColor: borderCol }}
        >
          <label
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition hover:opacity-90"
            style={{
              backgroundColor: `${accentColor}1a`,
              borderColor: `${accentColor}55`,
              color: accentColor,
            }}
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>
              {processingImg
                ? isEn
                  ? 'Processing...'
                  : 'جاري تجهيز الصورة...'
                : avatar
                ? isEn
                  ? 'Change Photo'
                  : 'تغيير الصورة'
                : isEn
                ? 'Add Photo'
                : 'إضافة صورة'}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              disabled={processingImg}
              className="hidden"
            />
          </label>

          {avatar && (
            <button
              type="button"
              onClick={handleRemovePhoto}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-rose-500/20 transition"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Remove' : 'حذف'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {notice && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-950/80 border-emerald-700 text-emerald-200'
              : 'bg-rose-950/80 border-rose-700 text-rose-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span className="flex-1">{notice.text}</span>
        </div>
      )}

      {/* Editable Personal Info Form */}
      <form
        onSubmit={handleSubmit}
        className="p-3.5 rounded-2xl border shadow-sm space-y-3"
        style={{ backgroundColor: cardBg, borderColor: borderCol }}
      >
        <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: borderCol }}>
          <h3 className="text-xs font-bold" style={{ color: textCol }}>
            {isEn ? 'Personal Information & Specialty' : 'البيانات الشخصية والتخصص'}
          </h3>
          {hasChanges && (
            <span className="text-[10px] font-bold text-amber-400">
              {isEn ? 'Unsaved changes' : 'تعديلات غير محفوظة'}
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: textCol }}>
              {isEn ? 'Full Name' : 'الاسم الكامل'}
            </label>
            <div
              className="flex items-center gap-2 px-3 rounded-xl border min-h-[44px]"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
            >
              <UserIcon className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full bg-transparent text-xs focus:outline-none py-2"
                style={{ color: textCol }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: textCol }}>
              {isEn ? 'Specialty / Job Title' : 'التخصص / المسمى الوظيفي'}
            </label>
            <div
              className="flex items-center gap-2 px-3 rounded-xl border min-h-[44px]"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
            >
              <Briefcase className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isEn ? 'e.g. RO Plant Operator' : 'مثال: مشغل محطة تحلية'}
                className="w-full bg-transparent text-xs focus:outline-none py-2"
                style={{ color: textCol }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: textCol }}>
              {isEn ? 'Email Address' : 'البريد الإلكتروني'}
            </label>
            <div
              className="flex items-center gap-2 px-3 rounded-xl border min-h-[44px]"
              style={{
                backgroundColor: cardAltBg,
                borderColor: borderCol,
                opacity: canEditEmail ? 1 : 0.78,
              }}
            >
              <Mail className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                readOnly={!canEditEmail}
                className={`w-full bg-transparent text-xs focus:outline-none py-2 ${isRtl ? 'text-right' : 'text-left'}`}
                style={{ color: textCol }}
              />
            </div>
            {!canEditEmail && (
              <p className="text-[10px] mt-1" style={{ color: mutedCol }}>
                {isEn
                  ? 'Linked to your Google sign-in account.'
                  : 'مرتبط بحساب الدخول عبر Google ولا يمكن تغييره من هنا.'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: textCol }}>
                {isEn ? 'Username' : 'اسم المستخدم للدخول'}
              </label>
              <div
                className="flex items-center gap-2 px-3 rounded-xl border min-h-[44px]"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <AtSign className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                <input
                  type="text"
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`w-full bg-transparent text-xs focus:outline-none py-2 font-mono ${isRtl ? 'text-right' : 'text-left'}`}
                  style={{ color: textCol }}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: textCol }}>
                {isEn ? 'Phone Number' : 'رقم الهاتف'}
              </label>
              <div
                className="flex items-center gap-2 px-3 rounded-xl border min-h-[44px]"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
              >
                <Phone className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+966 50 000 0000"
                  className={`w-full bg-transparent text-xs focus:outline-none py-2 tabular-nums ${isRtl ? 'text-right' : 'text-left'}`}
                  style={{ color: textCol }}
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || !hasChanges}
          data-keep-white="true"
          className="btn-accent w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-bold shadow flex items-center justify-center gap-2 transition hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: accentColor, color: accentText }}
        >
          <Save className="w-4 h-4 shrink-0" />
          <span>
            {saving
              ? isEn
                ? 'Saving...'
                : 'جاري الحفظ...'
              : isEn
              ? 'Save Changes & Photo'
              : 'حفظ البيانات والصورة'}
          </span>
        </button>
      </form>

      {/* Available Account & Role Metadata */}
      <div
        className="p-3.5 rounded-2xl border shadow-sm space-y-2.5"
        style={{ backgroundColor: cardBg, borderColor: borderCol }}
      >
        <h3
          className="text-xs font-bold border-b pb-2"
          style={{ color: textCol, borderColor: borderCol }}
        >
          {isEn ? 'Account & Access Details' : 'تفاصيل الحساب والصلاحيات المتاحة'}
        </h3>

        <div className="divide-y text-[11px]" style={{ borderColor: borderCol }}>
          <div className="py-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5" style={{ color: mutedCol }}>
              <Shield className="w-3.5 h-3.5" style={{ color: roleDef?.color || accentColor }} />
              <span>{isEn ? 'Role' : 'الدور الوظيفي'}</span>
            </span>
            <span className="font-bold text-end" style={{ color: textCol }}>
              {roleInfo.name}
            </span>
          </div>

          <div className="py-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5" style={{ color: mutedCol }}>
              <Building2 className="w-3.5 h-3.5" style={{ color: accentColor }} />
              <span>{isEn ? 'Primary Dept.' : 'القسم الأساسي'}</span>
            </span>
            <span className="font-semibold text-end" style={{ color: textCol }}>
              {primaryDeptLabel}
            </span>
          </div>

          <div className="py-2 space-y-1">
            <div style={{ color: mutedCol }}>
              {isEn ? 'Allowed Departments' : 'الأقسام المسموح بالوصول إليها'}
            </div>
            <div className="font-semibold leading-relaxed" style={{ color: textCol }}>
              {allowedDeptLabels.join(' · ')}
            </div>
          </div>

          <div className="py-2 flex items-center justify-between gap-2">
            <span style={{ color: mutedCol }}>
              {isEn ? 'Permissions Count' : 'الصلاحيات الممنوحة'}
            </span>
            <span className="font-bold tabular-nums" style={{ color: textCol }}>
              {roleDef?.permissions.length ?? 0} / {ALL_PERMISSIONS.length}
            </span>
          </div>

          <div className="py-2 flex items-center justify-between gap-2">
            <span style={{ color: mutedCol }}>{isEn ? 'Account Status' : 'حالة الحساب'}</span>
            <span
              className="font-bold"
              style={{
                color: currentUser.status === 'disabled' ? '#fb7185' : '#34d399',
              }}
            >
              {currentUser.status === 'disabled'
                ? isEn
                  ? 'Disabled'
                  : 'معطّل'
                : isEn
                ? 'Active'
                : 'نشط'}
            </span>
          </div>

          <div className="py-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5" style={{ color: mutedCol }}>
              <Cloud className="w-3.5 h-3.5" style={{ color: accentColor }} />
              <span>{isEn ? 'Cloud Sync Link' : 'الربط السحابي'}</span>
            </span>
            <span className="font-semibold" style={{ color: textCol }}>
              {currentUser.authUid
                ? isEn
                  ? 'Linked'
                  : 'مرتبط بحساب Google'
                : isEn
                ? 'Local session'
                : 'جلسة محلية'}
            </span>
          </div>

          {currentUser.passwordUpdatedAt && (
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5" style={{ color: mutedCol }}>
                <KeyRound className="w-3.5 h-3.5" style={{ color: accentColor }} />
                <span>{isEn ? 'Password Updated' : 'آخر تحديث لكلمة المرور'}</span>
              </span>
              <span className="tabular-nums" style={{ color: mutedCol }}>
                {new Date(currentUser.passwordUpdatedAt).toLocaleDateString(locale)}
              </span>
            </div>
          )}

          <div className="py-2 flex items-center justify-between gap-2">
            <span style={{ color: mutedCol }}>{isEn ? 'Account ID' : 'معرّف الحساب'}</span>
            <span className="font-mono text-[10px]" style={{ color: mutedCol }}>
              {currentUser.id}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
