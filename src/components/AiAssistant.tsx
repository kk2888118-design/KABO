import React, { useEffect, useState, useRef } from 'react';
import { Sparkles, Send, Bot, User as UserIcon, Loader2, Paperclip, X, FileText, Image as ImageIcon } from 'lucide-react';
import { MeterReading, Department } from '../types';
import { Lang } from '../utils/i18n';

interface AiAssistantProps {
  departments: Department[];
  readings: MeterReading[];
  plantContextPayload?: Record<string, unknown>;
  lang?: Lang;
}

interface FileAttachment {
  name: string;
  size: number;
  mimeType: string;
  data: string; // Base64 data URL
  isImage: boolean;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  attachment?: FileAttachment;
  isGreeting?: boolean;
}

const getWelcomeMessage = (lang: Lang) =>
  lang === 'en'
    ? 'Welcome! I am the AI Assistant for the RO. KABO water desalination plant. I can help analyze meter readings, diagnose high-pressure alarms, salinity drift, and pump issues. You can also attach photos of meters or engineering files (.pdf, .csv, .txt) for instant analysis. How can I help you today?'
    : 'مرحباً بك! أنا مساعد الذكاء الاصطناعي الخبير لمحطة تحلية المياه RO. KABO. يمكنني تحليل قراءات العدادات، تشخيص أعطال الضغط العالي، ملوحة المياه، ومشاكل المضخات عبر الأقسام. يمكنك الآن أيضاً إرفاق صور العدادات أو الملفات الهندسية (.pdf, .csv, .txt) لتحليلها فوراً. كيف يمكنني مساعدتك اليوم؟';

export const AiAssistant: React.FC<AiAssistantProps> = ({
  departments,
  readings,
  plantContextPayload,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', text: getWelcomeMessage(lang), isGreeting: true }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [attachment, setAttachment] = useState<FileAttachment | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) => (m.isGreeting ? { ...m, text: getWelcomeMessage(lang) } : m))
    );
  }, [lang]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImg = file.type.startsWith('image/');
    const reader = new FileReader();

    reader.onload = (evt) => {
      const raw = evt.target?.result as string;
      if (!raw) return;

      if (isImg) {
        // Compress image using canvas
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_W = 1000;
          const scale = Math.min(1, MAX_W / img.width);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const compressed = canvas.toDataURL('image/jpeg', 0.8);
            setAttachment({
              name: file.name,
              size: file.size,
              mimeType: 'image/jpeg',
              data: compressed,
              isImage: true,
            });
          } else {
            setAttachment({
              name: file.name,
              size: file.size,
              mimeType: file.type || 'image/jpeg',
              data: raw,
              isImage: true,
            });
          }
        };
        img.src = raw;
      } else {
        // Document / PDF / text file
        setAttachment({
          name: file.name,
          size: file.size,
          mimeType: file.type || 'application/octet-stream',
          data: raw,
          isImage: false,
        });
      }
    };

    reader.readAsDataURL(file);
    if (e.target) e.target.value = '';
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !attachment) || loading) return;

    const userMsg = input.trim();
    const currentAttachment = attachment;
    setInput('');
    setAttachment(null);

    setMessages(prev => [
      ...prev,
      {
        role: 'user',
        text: userMsg || (currentAttachment ? (isEn ? `Analyze attached file: ${currentAttachment.name}` : `يرجى فحص وتحليل الملف المرفق: ${currentAttachment.name}`) : ''),
        attachment: currentAttachment || undefined,
      }
    ]);
    setLoading(true);

    try {
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          attachment: currentAttachment
            ? {
                data: currentAttachment.data,
                mimeType: currentAttachment.mimeType,
                fileName: currentAttachment.name,
              }
            : undefined,
          contextData: {
            departmentsCount: departments.length,
            recentReadingsCount: readings.length,
            language: lang,
            ...(plantContextPayload || {}),
          }
        })
      });
      const data = await res.json();
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text:
            data.reply ||
            (isEn ? 'Sorry, failed to process the response.' : 'عذراً، حدث خطأ في معالجة الرد.'),
        }
      ]);
    } catch (err) {
      console.error('AI chat error:', err);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: isEn
            ? 'Sorry, could not connect to the AI assistant.'
            : 'عذراً، تعذر الاتصال بمساعد الذكاء الاصطناعي.',
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf,.txt,.csv,.json"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 p-6 rounded-2xl border border-slate-800 shadow-xl flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold border border-amber-500/30">
              {isEn ? 'RO. KABO Smart Plant Assistant' : 'المساعد الذكي الخبير لمحطة RO. KABO'}
            </span>
          </div>
          <h2 className="text-2xl font-bold text-white">
            {isEn ? 'AI Diagnostics & Multi-modal Vision' : 'تحليل الأعطال وفحص الصور والملفات بالذكاء الاصطناعي'}
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            {isEn
              ? 'Ask operational questions or attach photos of pressure gauges, flow meters, water tests, and logs for instant engineering guidance.'
              : 'اسأل عن أي قسم أو أرفق صور العدادات وتقارير الفحص والملفات الهندسية للحصول على توصيات دقيقة فورية.'}
          </p>
        </div>
        <div className="hidden sm:flex p-3 bg-amber-500/10 text-amber-400 rounded-2xl border border-amber-500/30">
          <Sparkles className="w-8 h-8 animate-pulse" />
        </div>
      </div>

      {/* Chat Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl flex flex-col h-[550px]">
        {/* Messages List */}
        <div className="flex-1 p-4 overflow-y-auto space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div
                data-keep-white={m.role === 'user' ? 'true' : undefined}
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  m.role === 'user' ? 'bg-cyan-600 text-white' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}
              >
                {m.role === 'user' ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                data-keep-white={m.role === 'user' ? 'true' : undefined}
                className={`max-w-xl p-4 rounded-2xl text-xs sm:text-sm leading-relaxed space-y-2 ${
                  m.role === 'user'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-800 text-slate-200 border border-slate-700/80'
                }`}
              >
                {/* Render Attachment inside bubble if present */}
                {m.attachment && (
                  <div className="mb-2">
                    {m.attachment.isImage ? (
                      <div className="max-w-xs rounded-xl overflow-hidden border border-white/20">
                        <img src={m.attachment.data} alt={m.attachment.name} className="w-full h-auto max-h-56 object-cover" />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 p-2 rounded-lg bg-black/20 border border-white/20 text-xs">
                        <FileText className="w-4 h-4 shrink-0 text-cyan-200" />
                        <span className="font-semibold truncate max-w-[200px]">{m.attachment.name}</span>
                        <span className="text-[10px] opacity-75">
                          ({(m.attachment.size / 1024).toFixed(0)} KB)
                        </span>
                      </div>
                    )}
                  </div>
                )}
                <div className="whitespace-pre-wrap">{m.text}</div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-800 p-4 rounded-2xl text-slate-300 flex items-center gap-2 text-xs">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>
                  {isEn ? 'Analyzing plant engineering data & attachment...' : 'المساعد الذكي يقوم بفحص المرفقات وتحليل البيانات الهندسية...'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Selected Attachment Preview bar */}
        {attachment && (
          <div className="px-4 py-2.5 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 overflow-hidden">
              {attachment.isImage ? (
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={attachment.data} alt="Preview" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-lg bg-cyan-950/60 border border-cyan-800 flex items-center justify-center shrink-0 text-cyan-400">
                  <FileText className="w-5 h-5" />
                </div>
              )}
              <div className="truncate">
                <div className="text-xs font-bold text-white truncate max-w-sm">{attachment.name}</div>
                <div className="text-[10px] text-slate-400">
                  {(attachment.size / 1024).toFixed(0)} KB • {attachment.isImage ? (isEn ? 'Image attached' : 'صورة مرفقة') : (isEn ? 'Document attached' : 'ملف مرفق')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              className="p-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 transition shrink-0"
              title={isEn ? 'Remove attachment' : 'إزالة المرفق'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleSend} className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-slate-300 hover:text-white transition flex items-center justify-center shrink-0 group"
            title={isEn ? 'Attach image or file (.pdf, .csv, .txt)' : 'إرفاق صورة أو ملف (.pdf, .csv, .txt)'}
          >
            <Paperclip className="w-4 h-4 group-hover:scale-110 transition" />
          </button>
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={
              isEn
                ? 'Type your question or attach a photo/file...'
                : 'اكتب استفسارك أو أرفق صورة عداد أو ملف للفحص...'
            }
            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={loading || (!input.trim() && !attachment)}
            data-keep-white="true"
            className="px-5 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition shadow-lg shadow-cyan-500/20 shrink-0"
          >
            <span>{isEn ? 'Send' : 'إرسال'}</span>
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
