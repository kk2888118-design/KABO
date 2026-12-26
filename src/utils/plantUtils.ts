import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';
import { MeterReading, Department, User } from '../types';

// =========================================================================
// Dual Audio Engine: HTML5 PCM WAV <audio> + Web Audio API fallback
// Works reliably across Android Chrome, iOS Safari, Desktop, and iframes.
// =========================================================================
let sharedAudioCtx: AudioContext | null = null;
let sirenTimer: number | null = null;
let sirenOscPrimary: OscillatorNode | null = null;
let sirenOscSecondary: OscillatorNode | null = null;
let sirenGain: GainNode | null = null;
let sirenAudioEl: HTMLAudioElement | null = null;
let sirenActive = false;
let audioUnlocked = false;
const wavUrlCache = new Map<string, string>();

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/** Encodes mono floating-point PCM samples (-1..1) into a playable WAV Blob URL. */
function encodeWavBlobUrl(samples: Float32Array, sampleRate = 22050): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

function getWavUrl(kind: 'emergency' | 'warning' | 'announcement' | 'alert_critical' | 'alert_warning' | 'alert_test' | 'alert_success' | 'silent'): string {
  const cached = wavUrlCache.get(kind);
  if (cached) return cached;

  const sr = 22050;
  let duration = 0.05;
  if (kind === 'emergency') duration = 1.4;
  else if (kind === 'warning') duration = 1.0;
  else if (kind === 'announcement') duration = 1.5;
  else if (kind === 'alert_critical') duration = 0.95;
  else if (kind === 'alert_warning') duration = 0.5;
  else if (kind === 'alert_test') duration = 0.55;
  else if (kind === 'alert_success') duration = 0.35;

  const total = Math.floor(sr * duration);
  const samples = new Float32Array(total);
  let phase = 0;

  for (let i = 0; i < total; i++) {
    const t = i / sr;
    let freq = 440;
    let amp = 0;

    if (kind === 'emergency') {
      // Loud industrial klaxon sweep (620Hz <-> 1380Hz) with rich harmonic grit
      const cycle = t / duration;
      const tri = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2;
      freq = 620 + tri * 760;
      phase += (2 * Math.PI * freq) / sr;
      const wave = 0.65 * Math.sin(phase) + 0.25 * Math.sin(phase * 2) + 0.1 * Math.sign(Math.sin(phase));
      samples[i] = wave * 0.85;
      continue;
    } else if (kind === 'warning') {
      // Urgent alternating high-low plant alarm
      const isHigh = t < 0.44;
      const isGap = t > 0.88;
      freq = isHigh ? 820 : 520;
      amp = isGap ? 0.02 : 0.72;
      phase += (2 * Math.PI * freq) / sr;
      const wave = 0.7 * Math.sin(phase) + 0.3 * Math.sign(Math.sin(phase));
      samples[i] = wave * amp;
      continue;
    } else if (kind === 'announcement') {
      // Crisp double chime followed by short pause
      if (t < 0.28) {
        freq = 587.33;
        amp = 0.55 * Math.exp(-t * 3.5);
      } else if (t < 1.0) {
        freq = 880;
        amp = 0.6 * Math.exp(-(t - 0.28) * 3.2);
      }
      phase += (2 * Math.PI * freq) / sr;
      samples[i] = Math.sin(phase) * amp;
      continue;
    } else if (kind === 'alert_critical') {
      const p = t % 0.31;
      if (p < 0.24) {
        freq = 1040 - (p / 0.24) * 440;
        amp = 0.78;
      }
      phase += (2 * Math.PI * freq) / sr;
      samples[i] = (0.65 * Math.sin(phase) + 0.35 * Math.sign(Math.sin(phase))) * amp;
      continue;
    } else if (kind === 'alert_warning') {
      if (t < 0.2) {
        freq = 660;
        amp = 0.62 * Math.exp(-t * 4);
      } else if (t >= 0.22 && t < 0.48) {
        freq = 494;
        amp = 0.62 * Math.exp(-(t - 0.22) * 4);
      }
      phase += (2 * Math.PI * freq) / sr;
      samples[i] = Math.sin(phase) * amp;
      continue;
    } else if (kind === 'alert_test') {
      if (t < 0.16) {
        freq = 523.25;
        amp = 0.58 * Math.exp(-t * 4);
      } else if (t < 0.32) {
        freq = 659.25;
        amp = 0.58 * Math.exp(-(t - 0.16) * 4);
      } else {
        freq = 783.99;
        amp = 0.65 * Math.exp(-(t - 0.32) * 3.5);
      }
      phase += (2 * Math.PI * freq) / sr;
      samples[i] = Math.sin(phase) * amp;
      continue;
    } else if (kind === 'alert_success') {
      if (t < 0.13) {
        freq = 587.33;
        amp = 0.48 * Math.exp(-t * 6);
      } else {
        freq = 783.99;
        amp = 0.5 * Math.exp(-(t - 0.13) * 5);
      }
      phase += (2 * Math.PI * freq) / sr;
      samples[i] = Math.sin(phase) * amp;
      continue;
    }
    samples[i] = 0;
  }

  const url = encodeWavBlobUrl(samples, sr);
  wavUrlCache.set(kind, url);
  return url;
}

/** Unlocks and resumes both Web Audio API and HTML5 Audio on a user gesture (Chrome/Safari/Android). */
export async function unlockAudio(): Promise<boolean> {
  let ok = false;
  const ctx = getAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      ok = ctx.state === 'running';
    } catch {
      // Ignore Web Audio unlock failure
    }
  }
  try {
    if (!audioUnlocked && typeof Audio !== 'undefined') {
      const silentEl = new Audio(getWavUrl('silent'));
      silentEl.volume = 0.01;
      await silentEl.play().catch(() => undefined);
      silentEl.pause();
      audioUnlocked = true;
      ok = true;
    }
  } catch {
    // Ignore HTML5 Audio unlock failure
  }
  return ok;
}

function scheduleTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  startOffset: number,
  duration: number,
  volume: number,
  wave: OscillatorType
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  const start = ctx.currentTime + startOffset;
  const end = start + duration;
  osc.frequency.setValueAtTime(freqStart, start);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), end);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.02, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.02);
}

export async function playAlertSound(
  type: 'warning' | 'critical' | 'success' | 'test' = 'warning'
): Promise<boolean> {
  // 1. Primary: HTML5 PCM WAV Audio (works reliably on mobile & desktop)
  try {
    if (typeof Audio !== 'undefined') {
      const wavKey =
        type === 'critical'
          ? 'alert_critical'
          : type === 'warning'
          ? 'alert_warning'
          : type === 'test'
          ? 'alert_test'
          : 'alert_success';
      const el = new Audio(getWavUrl(wavKey));
      el.volume = 1.0;
      await el.play();
      audioUnlocked = true;
      return true;
    }
  } catch {
    // Fall back to Web Audio API below
  }

  // 2. Fallback: Web Audio API oscillators
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (type === 'critical') {
      scheduleTone(ctx, 980, 520, 0, 0.26, 0.45, 'sawtooth');
      scheduleTone(ctx, 980, 520, 0.3, 0.26, 0.45, 'sawtooth');
      scheduleTone(ctx, 1100, 620, 0.6, 0.32, 0.45, 'sawtooth');
    } else if (type === 'warning') {
      scheduleTone(ctx, 660, 660, 0, 0.18, 0.35, 'triangle');
      scheduleTone(ctx, 494, 494, 0.2, 0.24, 0.35, 'triangle');
    } else if (type === 'test') {
      scheduleTone(ctx, 523.25, 523.25, 0, 0.14, 0.32, 'triangle');
      scheduleTone(ctx, 659.25, 659.25, 0.14, 0.14, 0.32, 'triangle');
      scheduleTone(ctx, 783.99, 783.99, 0.28, 0.24, 0.35, 'triangle');
    } else {
      scheduleTone(ctx, 587.33, 587.33, 0, 0.12, 0.25, 'sine');
      scheduleTone(ctx, 783.99, 783.99, 0.12, 0.18, 0.26, 'sine');
    }
    return ctx.state === 'running';
  } catch (e) {
    console.warn('Audio play failed:', e);
    return false;
  }
}

export function isSirenSoundPlaying(): boolean {
  return sirenActive;
}

export function stopSirenSound(): void {
  sirenActive = false;
  if (sirenTimer !== null) {
    window.clearInterval(sirenTimer);
    sirenTimer = null;
  }
  if (sirenAudioEl) {
    try {
      sirenAudioEl.pause();
      sirenAudioEl.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
    sirenAudioEl = null;
  }
  try {
    if (sirenGain && sharedAudioCtx && sharedAudioCtx.state === 'running') {
      sirenGain.gain.cancelScheduledValues(sharedAudioCtx.currentTime);
      sirenGain.gain.setValueAtTime(0.0001, sharedAudioCtx.currentTime);
    }
    if (sirenOscPrimary) {
      sirenOscPrimary.stop();
      sirenOscPrimary.disconnect();
    }
    if (sirenOscSecondary) {
      sirenOscSecondary.stop();
      sirenOscSecondary.disconnect();
    }
    if (sirenGain) {
      sirenGain.disconnect();
    }
  } catch {
    // Ignore stop errors on already-stopped nodes
  }
  sirenOscPrimary = null;
  sirenOscSecondary = null;
  sirenGain = null;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
  } catch {
    // Ignore vibrate errors
  }
}

/**
 * Starts a loud, continuous looping industrial siren sound.
 * Uses real PCM WAV HTML5 Audio first, with Web Audio API fallback.
 */
export async function startSirenSound(
  severity: 'emergency' | 'warning' | 'announcement' = 'emergency'
): Promise<boolean> {
  stopSirenSound();

  const triggerVibration = () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        if (severity === 'emergency') navigator.vibrate([350, 150, 350, 150, 350]);
        else if (severity === 'warning') navigator.vibrate([250, 150, 250]);
        else navigator.vibrate([120]);
      }
    } catch {
      // Ignore vibrate errors
    }
  };

  // 1. Primary: Real looping PCM WAV HTML5 <audio> element (loud & works reliably on mobile!)
  try {
    if (typeof Audio !== 'undefined') {
      const audio = new Audio(getWavUrl(severity));
      audio.loop = true;
      audio.volume = severity === 'emergency' ? 1.0 : severity === 'warning' ? 0.88 : 0.72;
      sirenAudioEl = audio;
      await audio.play();
      audioUnlocked = true;
      sirenActive = true;
      triggerVibration();
      const vibPeriod = severity === 'emergency' ? 1400 : severity === 'warning' ? 1100 : 1800;
      sirenTimer = window.setInterval(() => {
        if (sirenActive) triggerVibration();
      }, vibPeriod);
      return true;
    }
  } catch {
    if (sirenAudioEl) {
      try {
        sirenAudioEl.pause();
      } catch {
        // ignore
      }
      sirenAudioEl = null;
    }
  }

  // 2. Fallback: Web Audio API oscillators
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return false;
    }

    sirenActive = true;

    const gain = ctx.createGain();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();

    const masterVol = severity === 'emergency' ? 0.42 : severity === 'warning' ? 0.3 : 0.22;
    gain.gain.setValueAtTime(masterVol, ctx.currentTime);

    osc1.type = severity === 'emergency' ? 'sawtooth' : severity === 'warning' ? 'square' : 'triangle';
    osc2.type = severity === 'emergency' ? 'triangle' : 'sine';

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    const runSweep = () => {
      if (!sirenActive || !sharedAudioCtx || sharedAudioCtx.state !== 'running') return;
      const now = sharedAudioCtx.currentTime;
      if (severity === 'emergency') {
        osc1.frequency.cancelScheduledValues(now);
        osc2.frequency.cancelScheduledValues(now);
        osc1.frequency.setValueAtTime(620, now);
        osc1.frequency.linearRampToValueAtTime(1320, now + 0.65);
        osc1.frequency.linearRampToValueAtTime(620, now + 1.3);
        osc2.frequency.setValueAtTime(310, now);
        osc2.frequency.linearRampToValueAtTime(660, now + 0.65);
        osc2.frequency.linearRampToValueAtTime(310, now + 1.3);
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(masterVol, now);
      } else if (severity === 'warning') {
        osc1.frequency.setValueAtTime(780, now);
        osc1.frequency.setValueAtTime(520, now + 0.45);
        osc2.frequency.setValueAtTime(390, now);
        osc2.frequency.setValueAtTime(260, now + 0.45);
        gain.gain.setValueAtTime(masterVol, now);
        gain.gain.setValueAtTime(0.02, now + 0.85);
      } else {
        osc1.frequency.setValueAtTime(587.33, now);
        osc1.frequency.setValueAtTime(880, now + 0.25);
        osc2.frequency.setValueAtTime(293.66, now);
        osc2.frequency.setValueAtTime(440, now + 0.25);
        gain.gain.setValueAtTime(masterVol, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.9);
      }
      triggerVibration();
    };

    osc1.start();
    osc2.start();
    sirenOscPrimary = osc1;
    sirenOscSecondary = osc2;
    sirenGain = gain;

    runSweep();
    const periodMs = severity === 'emergency' ? 1320 : severity === 'warning' ? 1000 : 1800;
    sirenTimer = window.setInterval(runSweep, periodMs);
    return true;
  } catch (e) {
    console.warn('Siren play failed:', e);
    stopSirenSound();
    return false;
  }
}

// Export Readings to Excel
export function exportToExcel(readings: MeterReading[], departments: Department[], filename = 'RO_KABO_Plant_Report.xlsx') {
  const deptMap = new Map(departments.map(d => [d.id, d.name]));
  const data = readings.map(r => ({
    'رقم المعرف': r.id,
    'القسم': deptMap.get(r.departmentId) || r.departmentId,
    'الوحدة/المحطة': r.unitIndex ? `وحدة ${r.unitIndex}` : 'رئيسي',
    'التاريخ والوقت': new Date(r.timestamp).toLocaleString('ar-SA'),
    'المسؤول': r.recordedBy,
    'الضغط (بار)': r.pressure ?? '-',
    'التدفق (م3/س)': r.flow ?? '-',
    'الملوحة TDS (ppm)': r.tds ?? '-',
    'درجة الحموضة pH': r.ph ?? '-',
    'الحرارة (°C)': r.temperature ?? '-',
    'الطاقة (kW)': r.power ?? '-',
    'نسبة الاسترجاع (%)': r.recovery ?? '-',
    'الحالة': r.status === 'normal' ? 'طبيعي' : r.status === 'warning' ? 'تحذير' : 'حرج',
    'الملاحظات': r.notes,
    'توصيات الذكاء الاصطناعي': r.aiRecommendations || '-'
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'قراءات المحطة');
  XLSX.writeFile(workbook, filename);
}

// Export PDF Report
export function exportToPDF(readings: MeterReading[], departments: Department[], title = 'تقرير محطة تحلية المياه RO. KABO') {
  const doc = new jsPDF({ orientation: 'landscape' });
  const deptMap = new Map(departments.map(d => [d.id, d.name]));

  // Header
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('RO. KABO Water Desalination Plant - Official Report', 14, 20);

  doc.setFontSize(11);
  doc.setFont('Helvetica', 'normal');
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 28);
  doc.text(`Total Readings Logged: ${readings.length}`, 14, 34);

  let y = 45;
  doc.setFillColor(14, 116, 144); // Cyan / Blue header
  doc.rect(14, y, 268, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text('Department', 18, y + 6);
  doc.text('Unit', 70, y + 6);
  doc.text('Time', 100, y + 6);
  doc.text('By', 145, y + 6);
  doc.text('Press(bar)', 180, y + 6);
  doc.text('Flow', 210, y + 6);
  doc.text('TDS', 235, y + 6);
  doc.text('Status', 260, y + 6);

  y += 12;
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);

  readings.slice(0, 20).forEach((r, idx) => {
    if (y > 180) {
      doc.addPage();
      y = 20;
    }
    const deptName = deptMap.get(r.departmentId) || r.departmentId;
    doc.text(deptName.substring(0, 25), 18, y);
    doc.text(r.unitIndex ? `#${r.unitIndex}` : '-', 70, y);
    doc.text(new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 100, y);
    doc.text((r.recordedBy || '').substring(0, 15), 145, y);
    doc.text(r.pressure?.toString() || '-', 180, y);
    doc.text(r.flow?.toString() || '-', 210, y);
    doc.text(r.tds?.toString() || '-', 235, y);
    doc.text(r.status.toUpperCase(), 260, y);
    y += 8;
  });

  doc.save('RO_KABO_Plant_Report.pdf');
}

// Compute operational day key (YYYY-MM-DD) anchored at 06:00 AM local time.
// Between 00:00 and 05:59, readings belong to the previous calendar day's 24h cycle.
export function getOperationalDayKey(date: Date = new Date()): string {
  const d = new Date(date);
  if (d.getHours() < 6) {
    d.setDate(d.getDate() - 1);
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isTimeColumnMeta(col: { id?: string; name?: string }): boolean {
  const id = (col.id || '').trim().toLowerCase();
  const cleanName = (col.name || '').trim().toLowerCase();
  return (
    id === 'time' ||
    id === 'timestamp' ||
    cleanName === 'الوقت' ||
    cleanName === 'التوقيت' ||
    cleanName === 'وقت القراءة' ||
    cleanName === 'time' ||
    cleanName === 'timestamp'
  );
}

const PARAM_HEADER_RE = /^(param|parameter|description|description\s*\/\s*parameter|item|element|meter|name|البيان|البند|العنصر|العناصر|المعيار|المعامل|العداد|الاسم|بيان|بند|عنصر|وصف|الوصف|البيان\s*\/\s*المعيار)/i;
const UNIT_HEADER_RE = /^(unit|units|uom|الوحدة|وحدة|وحدة\s*القياس)$/i;
const TIME_HEADER_RE = /^\d{1,2}[:.]\d{2}(\s*(am|pm|ص|م))?$/i;

export function resolveTableEntryConfig(table?: {
  columns?: { id: string; name: string; type?: 'number' | 'text'; formula?: string }[];
  rows?: Record<string, any>[];
  entryMode?: 'columns' | 'rows';
  paramColId?: string;
  unitColId?: string;
}): {
  mode: 'columns' | 'rows';
  paramColId: string;
  unitColId: string;
  baseColIds: string[];
} {
  const cols = (Array.isArray(table?.columns) ? table!.columns : []).filter(
    (c): c is { id: string; name: string; type?: 'number' | 'text'; formula?: string } =>
      !!c && typeof c === 'object'
  );
  const rows = (Array.isArray(table?.rows) ? table!.rows : []).filter(
    (r): r is Record<string, any> => !!r && typeof r === 'object'
  );

  // Explicit param/unit IDs (e.g. Veolia Summary)
  const hasExplicitParamCol = cols.some((c) => c.id === 'param');
  const hasExplicitUnitCol = cols.some((c) => c.id === 'unit');
  if (hasExplicitParamCol || (rows.length > 0 && rows[0]?.param !== undefined && rows[0]?.param !== '')) {
    const paramColId = hasExplicitParamCol ? 'param' : cols[0]?.id || 'param';
    const unitColId = hasExplicitUnitCol
      ? 'unit'
      : cols.find((c) => c.id !== paramColId && UNIT_HEADER_RE.test((c.name || '').trim()))?.id || '';
    const baseColIds = [paramColId, ...(unitColId ? [unitColId] : [])];
    return {
      mode: table?.entryMode === 'columns' ? 'columns' : 'rows',
      paramColId,
      unitColId,
      baseColIds,
    };
  }

  // User-chosen explicit mode
  if (table?.entryMode === 'rows') {
    const paramColId =
      table.paramColId && cols.some((c) => c.id === table.paramColId)
        ? table.paramColId
        : cols[0]?.id || 'col_1';
    const unitColId =
      table.unitColId && cols.some((c) => c.id === table.unitColId)
        ? table.unitColId
        : cols.find((c) => c.id !== paramColId && UNIT_HEADER_RE.test((c.name || '').trim()))?.id || '';
    return {
      mode: 'rows',
      paramColId,
      unitColId,
      baseColIds: [paramColId, ...(unitColId ? [unitColId] : [])],
    };
  }

  if (table?.entryMode === 'columns') {
    return { mode: 'columns', paramColId: '', unitColId: '', baseColIds: [] };
  }

  // Smart auto-detection for imported Excel matrix tables (e.g. Parameter | Unit | 8:00 AM | 10:00 AM)
  const firstCol = cols[0];
  const secondCol = cols[1];
  const firstIsParam = !!firstCol && PARAM_HEADER_RE.test((firstCol.name || '').trim());
  const secondIsUnit = !!secondCol && UNIT_HEADER_RE.test((secondCol.name || '').trim());
  const timeHeaderCount = cols.slice(1).filter((c) => TIME_HEADER_RE.test((c.name || '').trim())).length;

  if (firstCol && rows.length > 0 && ((firstIsParam && secondIsUnit) || timeHeaderCount >= 2)) {
    const unitColId = secondIsUnit ? secondCol.id : '';
    return {
      mode: 'rows',
      paramColId: firstCol.id,
      unitColId,
      baseColIds: [firstCol.id, ...(unitColId ? [unitColId] : [])],
    };
  }

  return { mode: 'columns', paramColId: '', unitColId: '', baseColIds: [] };
}

export function isRowParamTableShape(
  rows: Record<string, any>[],
  columns?: { id: string; name: string }[],
  entryMode?: 'columns' | 'rows',
  paramColId?: string,
  unitColId?: string
): boolean {
  if (columns && columns.length > 0) {
    return resolveTableEntryConfig({ columns, rows, entryMode, paramColId, unitColId }).mode === 'rows';
  }
  return Array.isArray(rows) && rows.length > 0 && !!rows[0]?.param;
}

// Export a single custom table to Excel
export function exportCustomTableToExcel(
  title: string,
  columns: { id: string; name: string; recordedBy?: string; recordedAt?: string; recordedUnit?: string }[],
  rows: Record<string, any>[],
  filename?: string
) {
  const hasMarginMeta = rows.some((r) => r && (r._recordedAt || r._recordedBy || r._recordedUnit));
  const data = rows.map((row) => {
    const obj: Record<string, any> = {};
    if (hasMarginMeta) {
      obj['الوحدة'] = row._recordedUnit || '';
      obj['الوقت'] = row._recordedAt || '';
      obj['اسم العضو'] = row._recordedBy || '';
    }
    columns.forEach((col) => {
      const metaParts = [col.recordedUnit, col.recordedBy].filter(Boolean);
      const header =
        metaParts.length > 0 && col.id !== 'param' && col.id !== 'unit'
          ? `${col.name} (${metaParts.join(' - ')})`
          : col.name;
      obj[header] = row[col.id] ?? '';
    });
    return obj;
  });
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'الجدول');
  const safeName = (filename || title).replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
  XLSX.writeFile(workbook, `${safeName}.xlsx`);
}

export function excelColIndexToLetters(idx: number): string {
  let n = idx + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function excelLettersToColIndex(letters: string): number {
  const upper = letters.toUpperCase();
  let idx = 0;
  for (let i = 0; i < upper.length; i++) {
    idx = idx * 26 + (upper.charCodeAt(i) - 64);
  }
  return idx - 1;
}

// Safe arithmetic & Excel-like formula evaluator (supports =, +, -, *, /, (), SUM/AVG/MIN/MAX/ABS/ROUND, ranges A:D, column letters & IDs)
export function evaluateTableFormula(
  formula: string,
  row: Record<string, any>,
  columns?: { id: string; type?: 'number' | 'text'; formula?: string }[]
): number | null {
  if (!formula || !formula.trim()) return null;
  let expr = formula.trim().replace(/^=+/, '').trim();
  if (!expr) return null;

  const resolveNum = (raw: any): number => {
    const num = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(/,/g, '').trim());
    return Number.isFinite(num) ? num : 0;
  };

  const resolveTokenNum = (token: string): number | null => {
    if (Object.prototype.hasOwnProperty.call(row, token)) {
      return resolveNum(row[token]);
    }
    if (columns && columns.length > 0) {
      const exactCol = columns.find((c) => c.id === token);
      if (exactCol) return resolveNum(row[exactCol.id]);
      const match = token.match(/^([A-Za-z]{1,2})\d*$/);
      if (match) {
        const colIdx = excelLettersToColIndex(match[1]);
        if (colIdx >= 0 && colIdx < columns.length) {
          return resolveNum(row[columns[colIdx].id]);
        }
      }
    }
    return null;
  };

  const expandRangeIfNeeded = (argText: string): string[] => {
    const rangeMatch = argText.trim().match(/^([A-Za-z]{1,2})\d*\s*:\s*([A-Za-z]{1,2})\d*$/);
    if (rangeMatch && columns && columns.length > 0) {
      const a = excelLettersToColIndex(rangeMatch[1]);
      const b = excelLettersToColIndex(rangeMatch[2]);
      const start = Math.max(0, Math.min(a, b));
      const end = Math.min(columns.length - 1, Math.max(a, b));
      const ids: string[] = [];
      for (let idx = start; idx <= end; idx++) {
        ids.push(columns[idx].id);
      }
      return ids;
    }
    return [argText.trim()];
  };

  const evalInner = (innerExpr: string): number => {
    const v = evaluateTableFormula(innerExpr, row, columns);
    return v !== null && Number.isFinite(v) ? v : 0;
  };

  // Resolve innermost Excel function calls (handles nested functions iteratively)
  const fnRegex = /\b(SUM|AVG|AVERAGE|MIN|MAX|ABS|ROUND)\s*\(([^()]*)\)/gi;
  let guard = 0;
  while (fnRegex.test(expr) && guard < 12) {
    guard++;
    expr = expr.replace(fnRegex, (_full, fnRaw: string, argsRaw: string) => {
      const fn = fnRaw.toUpperCase();
      const rawArgs = argsRaw
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const expandedArgs = rawArgs.flatMap((a) => expandRangeIfNeeded(a));
      const vals = expandedArgs.map((a) => evalInner(a));

      if (fn === 'SUM') {
        return String(vals.reduce((acc, v) => acc + v, 0));
      }
      if (fn === 'AVG' || fn === 'AVERAGE') {
        return vals.length > 0 ? String(vals.reduce((acc, v) => acc + v, 0) / vals.length) : '0';
      }
      if (fn === 'MIN') {
        return vals.length > 0 ? String(Math.min(...vals)) : '0';
      }
      if (fn === 'MAX') {
        return vals.length > 0 ? String(Math.max(...vals)) : '0';
      }
      if (fn === 'ABS') {
        return vals.length > 0 ? String(Math.abs(vals[0])) : '0';
      }
      if (fn === 'ROUND') {
        const num = vals[0] ?? 0;
        const digits = Math.max(0, Math.min(6, Math.round(vals[1] ?? 2)));
        const factor = Math.pow(10, digits);
        return String(Math.round(num * factor) / factor);
      }
      return '0';
    });
  }

  // Replace column IDs or Excel column letters (e.g., col_2, B, C2) with numeric values from the row
  const replaced = expr.replace(/[a-zA-Z_][a-zA-Z0-9_]*/g, (token) => {
    const resolved = resolveTokenNum(token);
    return resolved !== null ? String(resolved) : '0';
  });

  // Tokenize strictly (digits, dot, operators, parens, whitespace)
  const tokens: string[] = [];
  let i = 0;
  while (i < replaced.length) {
    const ch = replaced[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < replaced.length && /[0-9.]/.test(replaced[i])) {
        numStr += replaced[i];
        i++;
      }
      tokens.push(numStr);
      continue;
    }
    return null;
  }

  if (tokens.length === 0) return null;
  let pos = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const rhs = parseFactor();
      if (op === '*') {
        val = val * rhs;
      } else {
        val = rhs === 0 ? 0 : val / rhs;
      }
    }
    return val;
  };

  const parseFactor = (): number => {
    if (tokens[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (tokens[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (tokens[pos] === '(') {
      pos++;
      const val = parseExpr();
      if (tokens[pos] === ')') pos++;
      return val;
    }
    const num = parseFloat(tokens[pos++]);
    return Number.isFinite(num) ? num : 0;
  };

  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Math.round(result * 100) / 100;
  } catch {
    return null;
  }
}

export function applyFormulasToRow(
  row: Record<string, any>,
  columns: { id: string; type: 'number' | 'text'; formula?: string }[]
): Record<string, any> {
  const next = { ...row };
  columns.forEach((col) => {
    if (col.formula && col.formula.trim()) {
      const evaluated = evaluateTableFormula(col.formula, next, columns);
      if (evaluated !== null) {
        next[col.id] = evaluated;
      }
    }
  });
  return next;
}

