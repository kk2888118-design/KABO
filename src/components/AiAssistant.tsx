import React, { useEffect, useState } from 'react';
import { Sparkles, Send, Bot, User as UserIcon, Loader2 } from 'lucide-react';
import { MeterReading, Department } from '../types';
import { Lang } from '../utils/i18n';

interface AiAssistantProps {
  departments: Department[];
  readings: MeterReading[];
  lang?: Lang;
}

const getWelcomeMessage = (lang: Lang) =>
  lang === 'en'
    ? 'Welcome! I am the AI Assistant for the RO. KABO water desalination plant. I can help analyze meter readings, diagnose high-pressure alarms, salinity drift, and pump issues across all 11 departments. How can I help you today?'
    : 'مرحباً بك! أنا مساعد الذكاء الاصطناعي لـ محطة تحلية المياه RO. KABO. يمكنني تحليل قراءات العدادات، تشخيص أعطال الضغط العالي، ملوحة المياه، ومشاكل المضخات عبر الأقسام الـ 11. كيف يمكنني مساعدتك اليوم؟';

export const AiAssistant: React.FC<AiAssistantProps> = ({ departments, readings, lang = 'ar' }) => {
  const isEn = lang === 'en';
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; isGreeting?: boolean }>>([
    { role: 'assistant', text: getWelcomeMessage(lang), isGreeting: true }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) => (m.isGreeting ? { ...m, text: getWelcomeMessage(lang) } : m))
    );
  }, [lang]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          contextData: { departmentsCount: departments.length, recentReadingsCount: readings.length, language: lang }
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
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 p-6 rounded-2xl border border-slate-800 shadow-xl flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold border border-amber-500/30">
              {isEn ? 'RO. KABO Smart Plant Assistant' : 'المساعد الذكي الخبير لمحطة RO. KABO'}
            </span>
          </div>
          <h2 className="text-2xl font-bold text-white">
            {isEn ? 'AI Fault Analysis & Process Diagnostics' : 'تحليل الأعطال وتشخيص العمليات بالذكاء الاصطناعي'}
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            {isEn
              ? 'Ask about any department (SWRO, MMF, Chemicals, Electrical, Maintenance) for instant engineering guidance.'
              : 'اسأل عن أي قسم (SWRO, MMF, الكيمكال، الكهرباء، الصيانة) واحصل على توصيات هندسية فورية.'}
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
                className={`max-w-xl p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-800 text-slate-200 border border-slate-700/80'
                }`}
              >
                {m.text}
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
                  {isEn ? 'Analyzing plant engineering data...' : 'المساعد الذكي يقوم بتحليل البيانات الهندسية...'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form onSubmit={handleSend} className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={
              isEn
                ? 'Type your question (e.g. Why is differential pressure rising on SWRO train 3?)...'
                : 'اكتب سؤالك أو استفسارك هنا (مثال: ما سبب ارتفاع الضغط التفاضلي في وحدة SWRO رقم 3؟)...'
            }
            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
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
