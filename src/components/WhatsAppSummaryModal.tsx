import React, { useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, X } from 'lucide-react';
import {
  InventoryItem,
  MaintenanceTask,
  MeterReading,
  PlantAlert,
  ShiftHandover,
  WorkOrder,
} from '../types';
import { Lang } from '../utils/i18n';
import { ThemeOption } from './SettingsView';

interface WhatsAppSummaryModalProps {
  readings: MeterReading[];
  alerts: PlantAlert[];
  workOrders: WorkOrder[];
  maintenanceTasks: MaintenanceTask[];
  inventory: InventoryItem[];
  handovers: ShiftHandover[];
  onClose: () => void;
  activeTheme: ThemeOption;
  lang?: Lang;
}

export const WhatsAppSummaryModal: React.FC<WhatsAppSummaryModalProps> = ({
  readings,
  alerts,
  workOrders,
  maintenanceTasks,
  inventory,
  handovers,
  onClose,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [copied, setCopied] = useState(false);

  const generatedText = useMemo(() => {
    const today = new Date().toLocaleDateString(isEn ? 'en-US' : 'ar-EG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const latestFlow = readings.find((r) => typeof r.flow === 'number' && r.flow > 0)?.flow;
    const latestTds = readings.find((r) => typeof r.tds === 'number' && r.tds > 0)?.tds;
    const latestPower = readings.find((r) => typeof r.power === 'number' && r.power > 0)?.power;
    const sec = latestFlow && latestPower ? (latestPower / latestFlow).toFixed(2) : null;

    const activeAlerts = alerts.filter((a) => !a.resolved);
    const openOrders = workOrders.filter((o) => o.status !== 'resolved');
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const overdueMaint = maintenanceTasks.filter((t) => new Date(t.nextDueAt).getTime() < now.getTime());
    const lowStock = inventory.filter((i) => i.quantity <= i.minQuantity);
    const pendingHandovers = handovers.filter((h) => h.status === 'pending');

    if (isEn) {
      return [
        `📊 *RO. KABO Daily Plant Summary*`,
        `📅 ${today}`,
        ``,
        `💧 Production Flow: ${latestFlow ?? '—'} m³/h`,
        `🧪 Salinity (TDS): ${latestTds ?? '—'} ppm`,
        `⚡ Power: ${latestPower ?? '—'} kW${sec ? ` (SEC: ${sec} kWh/m³)` : ''}`,
        ``,
        `🚨 Active Alerts: ${activeAlerts.length}`,
        `🛠️ Open Fault Tickets: ${openOrders.length}`,
        `🧰 Overdue Maintenance/CIP: ${overdueMaint.length}`,
        `📦 Low Stock Items: ${lowStock.length}`,
        `📋 Pending Shift Handovers: ${pendingHandovers.length}`,
        activeAlerts[0] ? `\n⚠️ Top Alert: ${activeAlerts[0].message}` : '',
        openOrders[0] ? `\n🔧 Priority Fault: ${openOrders[0].title}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    }

    return [
      `📊 *التقرير اليومي لمحطة RO. KABO*`,
      `📅 ${today}`,
      ``,
      `💧 معدل الإنتاج: ${latestFlow ?? '—'} م³/س`,
      `🧪 ملوحة المنتج (TDS): ${latestTds ?? '—'} ppm`,
      `⚡ استهلاك الكهرباء: ${latestPower ?? '—'} kW${sec ? ` (الكفاءة: ${sec} kWh/m³)` : ''}`,
      ``,
      `🚨 التنبيهات النشطة: ${activeAlerts.length}`,
      `🛠️ بلاغات الأعطال المفتوحة: ${openOrders.length}`,
      `🧰 مهام الصيانة/CIP المتأخرة: ${overdueMaint.length}`,
      `📦 أصناف منخفضة بالمخزن: ${lowStock.length}`,
      `📋 تسليمات وردية بانتظار التوقيع: ${pendingHandovers.length}`,
      activeAlerts[0] ? `\n⚠️ أبرز تنبيه: ${activeAlerts[0].message}` : '',
      openOrders[0] ? `\n🔧 عطل قيد المتابعة: ${openOrders[0].title}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [readings, alerts, workOrders, maintenanceTasks, inventory, handovers, isEn]);

  const [text, setText] = useState(generatedText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div
        className="w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: activeTheme.card, borderColor: 'rgba(16,185,129,0.5)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: activeTheme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: activeTheme.text }}>
            <MessageCircle className="w-5 h-5 text-emerald-400" />
            <span>{isEn ? 'Daily WhatsApp Summary' : 'ملخص اليوم الجاهز لواتساب'}</span>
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
          <textarea
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full p-3.5 rounded-2xl border text-xs sm:text-sm leading-relaxed focus:outline-none"
            style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="flex-1 px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? (isEn ? 'Copied!' : 'تم النسخ!') : (isEn ? 'Copy Text' : 'نسخ التقرير')}</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow transition"
              data-keep-white="true"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{isEn ? 'Send on WhatsApp' : 'إرسال عبر واتساب'}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
