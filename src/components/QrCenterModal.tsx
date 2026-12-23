import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, QrCode, X, ArrowRight } from 'lucide-react';
import { Department } from '../types';
import { Lang, getDeptDisplayName } from '../utils/i18n';
import { ThemeOption } from './SettingsView';

interface QrCenterModalProps {
  departments: Department[];
  initialDeptId?: string;
  onJumpToDepartment: (deptId: string, unit?: number) => void;
  onClose: () => void;
  activeTheme: ThemeOption;
  lang?: Lang;
}

export const QrCenterModal: React.FC<QrCenterModalProps> = ({
  departments,
  initialDeptId,
  onJumpToDepartment,
  onClose,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [selectedDeptId, setSelectedDeptId] = useState(initialDeptId || departments[0]?.id || 'swro');
  const [unit, setUnit] = useState(1);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [manualCode, setManualCode] = useState('');

  const selectedDept = departments.find((d) => d.id === selectedDeptId) || departments[0];
  const deepUrl = `${window.location.origin}${window.location.pathname}?dept=${encodeURIComponent(selectedDeptId)}&unit=${unit}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(deepUrl, { width: 260, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [deepUrl]);

  const handleManualJump = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = manualCode.trim();
    if (!raw) return;
    try {
      const url = new URL(raw, window.location.origin);
      const deptParam = url.searchParams.get('dept');
      const unitParam = url.searchParams.get('unit');
      if (deptParam && departments.some((d) => d.id === deptParam)) {
        onJumpToDepartment(deptParam, unitParam ? Number(unitParam) : undefined);
        onClose();
        return;
      }
    } catch {
      // ignore invalid URL
    }
    const found = departments.find(
      (d) =>
        d.id.toLowerCase() === raw.toLowerCase() ||
        d.code.toLowerCase() === raw.toLowerCase()
    );
    if (found) {
      onJumpToDepartment(found.id);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div
        className="w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: activeTheme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: activeTheme.text }}>
            <QrCode className="w-5 h-5" style={{ color: activeTheme.accent }} />
            <span>{isEn ? 'Unit QR Label Generator & Quick Jump' : 'باركود الوحدات (QR) والفتح السريع'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg opacity-70 hover:opacity-100"
            style={{ color: activeTheme.muted }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Department / Unit' : 'القسم / الوحدة'}
              </label>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {getDeptDisplayName(d, lang)} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                {isEn ? 'Unit #' : 'رقم الوحدة'}
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, selectedDept?.unitCount || 1)}
                value={unit}
                onChange={(e) => setUnit(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-xl border text-xs"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
              />
            </div>
          </div>

          {/* Printable Sticker Card */}
          <div
            className="p-5 rounded-2xl border-2 border-dashed bg-white text-slate-900 flex flex-col items-center text-center gap-2"
            style={{ borderColor: activeTheme.accent }}
            data-keep-white="true"
          >
            <div className="text-[11px] font-black tracking-widest text-slate-500">RO. KABO</div>
            {qrDataUrl && (
              <img src={qrDataUrl} alt="QR Code" className="w-48 h-48 rounded-lg" />
            )}
            <div className="font-black text-base text-slate-900">
              {selectedDept ? getDeptDisplayName(selectedDept, lang) : selectedDeptId}
            </div>
            <div className="text-xs font-bold text-cyan-700">
              {selectedDept?.code} • {isEn ? `Unit #${unit}` : `وحدة رقم ${unit}`}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 shadow"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
              data-keep-white="true"
            >
              <Printer className="w-4 h-4" />
              <span>{isEn ? 'Print QR Sticker' : 'طباعة ملصق الباركود'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onJumpToDepartment(selectedDeptId, unit);
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{isEn ? 'Open Unit' : 'فتح الوحدة'}</span>
            </button>
          </div>

          <form onSubmit={handleManualJump} className="pt-3 border-t flex gap-2" style={{ borderColor: activeTheme.border }}>
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder={isEn ? 'Paste QR link or dept code (e.g. SWRO)' : 'الصق رابط QR أو كود القسم (مثال: SWRO)'}
              className="flex-1 px-3 py-2 rounded-xl border text-xs"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl border text-xs font-bold"
              style={{ borderColor: activeTheme.accent, color: activeTheme.accent }}
            >
              {isEn ? 'Go' : 'انتقال'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
