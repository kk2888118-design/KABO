import React, { useState, useRef } from 'react';
import { Sparkles, Bot, X, Send, Loader2, Trash2, Paperclip, FileText, Brain } from 'lucide-react';
import { Department, MeterReading } from '../types';
import { Lang } from '../utils/i18n';
import { ThemeOption } from './SettingsView';

interface FloatingAiWidgetProps {
  departments: Department[];
  readings: MeterReading[];
  activeTheme: ThemeOption;
  aiEnabled?: boolean;
  plantContextPayload?: Record<string, unknown>;
  onOpenAiTraining?: () => void;
  lang?: Lang;
}

interface AttachedFile {
  data: string;
  name: string;
  isImage: boolean;
  mimeType: string;
  size: number;
}

export const FloatingAiWidget: React.FC<FloatingAiWidgetProps> = ({
  departments,
  readings,
  activeTheme,
  aiEnabled = true,
  plantContextPayload,
  onOpenAiTraining,
  lang = 'ar',
}) => {
  if (!aiEnabled) return null;

  const isEn = lang === 'en';
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; image?: string; fileName?: string }>>([
    {
      role: 'assistant',
      text: isEn
        ? 'Hello! I am your 24/7 RO. KABO AI Plant Expert. You can type questions, attach files (.pdf, .csv), or upload meter photos for instant AI analysis!'
        : 'أهلاً بك! أنا مساعدك الذكي الخبير لمحطة تحلية المياه RO. KABO. يمكنك كتابة استفسارك، إرفاق ملفات هندسية، أو رفع صور عدادات المحطة لتحليلها فوراً!',
    },
  ]);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<AttachedFile | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImg = file.type.startsWith('image/');
    const reader = new FileReader();
    reader.onload = (evt) => {
      const raw = evt.target?.result as string;
      if (!raw) return;
      if (isImg) {
        // Compress image
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_W = 600;
          const scale = Math.min(1, MAX_W / img.width);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            setAttachment({
              data: canvas.toDataURL('image/jpeg', 0.8),
              name: file.name,
              isImage: true,
              mimeType: 'image/jpeg',
              size: file.size,
            });
          } else {
            setAttachment({
              data: raw,
              name: file.name,
              isImage: true,
              mimeType: file.type || 'image/jpeg',
              size: file.size,
            });
          }
        };
        img.src = raw;
      } else {
        setAttachment({
          data: raw,
          name: file.name,
          isImage: false,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
        });
      }
    };
    reader.readAsDataURL(file);
    if (e.target) e.target.value = '';
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !attachment) || loading) return;

    const currentAttachment = attachment;
    const msg = input.trim() || (isEn ? `Analyze attached ${currentAttachment?.isImage ? 'image' : 'file'}: ${currentAttachment?.name}` : `يرجى تحليل ${currentAttachment?.isImage ? 'الصورة' : 'الملف'}: ${currentAttachment?.name}`);
    setInput('');
    setAttachment(null);

    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        text: msg,
        image: currentAttachment?.isImage ? currentAttachment.data : undefined,
        fileName: currentAttachment ? currentAttachment.name : undefined,
      },
    ]);
    setLoading(true);

    try {
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: msg,
          attachment: currentAttachment
            ? {
                data: currentAttachment.data,
                mimeType: currentAttachment.mimeType,
                fileName: currentAttachment.name,
              }
            : undefined,
          contextData: {
            departmentsCount: departments.length,
            readingsCount: readings.length,
            language: lang,
            ...(plantContextPayload || {}),
          },
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply || (isEn ? 'Failed to get AI response.' : 'تعذر الحصول على رد من المساعد الذكي.'),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: isEn ? 'Connection error with AI assistant.' : 'خطأ في الاتصال بالمساعد الذكي.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf,.txt,.csv,.json"
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Floating Trigger Button (constrained cleanly inside mobile shell) */}
      <div className="fixed bottom-3.5 inset-x-0 z-40 pointer-events-none flex justify-center">
        <div className="w-full max-w-[430px] px-3 flex justify-end">
          <button
            onClick={() => setIsOpen((prev) => !prev)}
            data-keep-white="true"
            className="pointer-events-auto w-11 h-11 rounded-full shadow-xl flex items-center justify-center text-white transition-all transform hover:scale-105 active:scale-95 group relative"
            style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            title={isEn ? 'Ask AI Assistant' : 'المساعد الذكي وتحليل الصور'}
          >
            <Sparkles className="w-5 h-5 animate-pulse" />
            <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white animate-ping" />
            <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white" />
          </button>
        </div>
      </div>

      {/* Floating Chat Modal / Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-3 bg-black/55 backdrop-blur-xs animate-fadeIn">
          <div
            className="w-full max-w-[420px] h-[74vh] max-h-[540px] rounded-t-2xl sm:rounded-2xl border shadow-2xl flex flex-col overflow-hidden transition-all"
            style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
          >
            {/* Header */}
            <div
              className="p-4 border-b flex items-center justify-between shrink-0"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow"
                  style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                >
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold" style={{ color: activeTheme.text }}>
                    {isEn ? 'RO. KABO AI Plant Expert & Vision' : 'المساعد الذكي وتحليل صور العدادات'}
                  </div>
                  <div className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>{isEn ? 'Upload gauge/meter photos anytime' : 'يمكنك رفع صور العدادات للتحليل الفوري'}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {onOpenAiTraining && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onOpenAiTraining();
                    }}
                    className="px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 hover:opacity-85 transition"
                    style={{
                      backgroundColor: `${activeTheme.accent}18`,
                      borderColor: `${activeTheme.accent}55`,
                      color: activeTheme.accent,
                    }}
                    title={isEn ? 'AI Training & Plant Report' : 'تدريب المساعد وتقرير المحطة'}
                  >
                    <Brain className="w-3 h-3" />
                    <span>{isEn ? 'Train / Report' : 'تدريب / تقرير'}</span>
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-xl border hover:opacity-80 transition"
                  style={{ borderColor: activeTheme.border, color: activeTheme.text }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] p-3 rounded-2xl leading-relaxed space-y-2 ${
                      m.role === 'user'
                        ? 'rounded-br-sm'
                        : 'rounded-bl-sm border shadow-xs'
                    }`}
                    style={
                      m.role === 'user'
                        ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
                        : { backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }
                    }
                  >
                    {m.image && (
                      <div className="w-full h-40 rounded-xl overflow-hidden border border-white/20">
                        <img src={m.image} alt="Uploaded gauge" className="w-full h-full object-cover" />
                      </div>
                    )}
                    {m.fileName && !m.image && (
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-black/20 border border-white/20 text-xs">
                        <FileText className="w-4 h-4 shrink-0 text-cyan-200" />
                        <span className="font-semibold truncate max-w-[200px]">{m.fileName}</span>
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">{m.text}</div>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div
                    className="p-3 rounded-2xl border rounded-bl-sm flex items-center gap-2 shadow-xs"
                    style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.muted }}
                  >
                    <Loader2 className="w-4 h-4 animate-spin" style={{ color: activeTheme.accent }} />
                    <span>{isEn ? 'AI is analyzing plant data & files...' : 'المساعد الذكي يحلل البيانات والملفات الهندسية...'}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Selected Attachment Preview before sending */}
            {attachment && (
              <div
                className="px-3 py-2 border-t flex items-center justify-between gap-2 shrink-0"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  {attachment.isImage ? (
                    <div className="w-9 h-9 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                      <img src={attachment.data} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-cyan-950/60 border border-cyan-800 flex items-center justify-center shrink-0 text-cyan-400">
                      <FileText className="w-4 h-4" />
                    </div>
                  )}
                  <div className="truncate">
                    <span className="text-[11px] font-bold block truncate max-w-[220px]" style={{ color: activeTheme.text }}>
                      {attachment.name}
                    </span>
                    <span className="text-[9px] block" style={{ color: activeTheme.muted }}>
                      {(attachment.size / 1024).toFixed(0)} KB • {attachment.isImage ? (isEn ? 'Image attached' : 'صورة مرفقة') : (isEn ? 'File attached' : 'ملف مرفق')}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="p-1 rounded-lg bg-rose-600/20 text-rose-400 hover:bg-rose-600/30 transition shrink-0"
                  title={isEn ? 'Remove attachment' : 'إزالة المرفق'}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={handleSend}
              className="p-3 border-t shrink-0 flex items-center gap-2"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 rounded-xl border hover:opacity-80 transition shrink-0 flex items-center justify-center"
                style={{ borderColor: activeTheme.border, color: activeTheme.accent, backgroundColor: activeTheme.inputBg }}
                title={isEn ? 'Upload plant photo or file (.pdf, .csv, .txt)' : 'إرفاق صورة أو ملف (.pdf, .csv, .txt)'}
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isEn ? 'Ask AI or attach photo/file...' : 'اسأل المساعد أو أرفق صورة/ملف للتحليل...'}
                className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none transition"
                style={{
                  backgroundColor: activeTheme.inputBg,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              />
              <button
                type="submit"
                disabled={loading || (!input.trim() && !attachment)}
                data-keep-white="true"
                className="p-2.5 rounded-xl font-bold transition flex items-center justify-center shrink-0 disabled:opacity-50 shadow"
                style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
