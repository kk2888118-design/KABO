import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';
import { MeterReading, Department, User } from '../types';

// Web Audio API Singleton Engine (reliably unlocks on desktop & mobile browsers)
let sharedAudioCtx: AudioContext | null = null;
let sirenTimer: number | null = null;
let sirenOscPrimary: OscillatorNode | null = null;
let sirenOscSecondary: OscillatorNode | null = null;
let sirenGain: GainNode | null = null;
let sirenActive = false;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/** Unlocks and resumes the shared AudioContext on a user gesture (required by Chrome/Safari/Android). */
export async function unlockAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Play a near-silent tick to fully unlock iOS Safari audio output
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    return ctx.state === 'running';
  } catch {
    return false;
  }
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
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (type === 'critical') {
      // Double sharp alarm pulse
      scheduleTone(ctx, 980, 520, 0, 0.26, 0.38, 'sawtooth');
      scheduleTone(ctx, 980, 520, 0.3, 0.26, 0.38, 'sawtooth');
      scheduleTone(ctx, 1100, 620, 0.6, 0.32, 0.38, 'sawtooth');
    } else if (type === 'warning') {
      // Two-tone attention chime
      scheduleTone(ctx, 660, 660, 0, 0.18, 0.28, 'triangle');
      scheduleTone(ctx, 494, 494, 0.2, 0.24, 0.28, 'triangle');
    } else if (type === 'test') {
      // Crisp test melody
      scheduleTone(ctx, 523.25, 523.25, 0, 0.14, 0.26, 'triangle');
      scheduleTone(ctx, 659.25, 659.25, 0.14, 0.14, 0.26, 'triangle');
      scheduleTone(ctx, 783.99, 783.99, 0.28, 0.24, 0.28, 'triangle');
    } else {
      // Soft confirmation chime
      scheduleTone(ctx, 587.33, 587.33, 0, 0.12, 0.2, 'sine');
      scheduleTone(ctx, 783.99, 783.99, 0.12, 0.18, 0.22, 'sine');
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
 * Returns `true` if audio is actively running, or `false` if browser autoplay blocked it until user taps.
 */
export async function startSirenSound(
  severity: 'emergency' | 'warning' | 'announcement' = 'emergency'
): Promise<boolean> {
  stopSirenSound();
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

    const masterVol = severity === 'emergency' ? 0.34 : severity === 'warning' ? 0.25 : 0.18;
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
        // Classic plant klaxon sweep (620Hz <-> 1320Hz)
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
        // Urgent alternating two-tone alert
        osc1.frequency.setValueAtTime(780, now);
        osc1.frequency.setValueAtTime(520, now + 0.45);
        osc2.frequency.setValueAtTime(390, now);
        osc2.frequency.setValueAtTime(260, now + 0.45);
        gain.gain.setValueAtTime(masterVol, now);
        gain.gain.setValueAtTime(0.02, now + 0.85);
      } else {
        // Calm announcement attention ping
        osc1.frequency.setValueAtTime(587.33, now);
        osc1.frequency.setValueAtTime(880, now + 0.25);
        osc2.frequency.setValueAtTime(293.66, now);
        osc2.frequency.setValueAtTime(440, now + 0.25);
        gain.gain.setValueAtTime(masterVol, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.9);
      }
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          if (severity === 'emergency') navigator.vibrate([300, 150, 300, 150, 300]);
          else if (severity === 'warning') navigator.vibrate([250, 150, 250]);
          else navigator.vibrate([120]);
        }
      } catch {
        // Ignore vibrate errors
      }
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
  columns: { id: string; name: string; recordedBy?: string; recordedAt?: string }[],
  rows: Record<string, any>[],
  filename?: string
) {
  const hasMarginMeta = rows.some((r) => r && (r._recordedAt || r._recordedBy));
  const data = rows.map((row) => {
    const obj: Record<string, any> = {};
    if (hasMarginMeta) {
      obj['الوقت'] = row._recordedAt || '';
      obj['اسم العضو'] = row._recordedBy || '';
    }
    columns.forEach((col) => {
      const header =
        col.recordedBy && col.id !== 'param' && col.id !== 'unit'
          ? `${col.name} (${col.recordedBy})`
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

// Safe arithmetic formula evaluator (supports +, -, *, /, parentheses, numbers, and column IDs)
export function evaluateTableFormula(formula: string, row: Record<string, any>): number | null {
  if (!formula || !formula.trim()) return null;
  const trimmed = formula.trim();

  // Replace column identifiers with numeric values from the row
  const replaced = trimmed.replace(/[a-zA-Z_][a-zA-Z0-9_]*/g, (token) => {
    const raw = row[token];
    const num = typeof raw === 'number' ? raw : parseFloat(String(raw ?? ''));
    return Number.isFinite(num) ? String(num) : '0';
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
    // Unsupported character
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
      const evaluated = evaluateTableFormula(col.formula, next);
      if (evaluated !== null) {
        next[col.id] = evaluated;
      }
    }
  });
  return next;
}

