import {
  AiBrainState,
  CustomTable,
  Department,
  DepartmentThresholds,
  EnergyCostConfig,
  MaintenanceTask,
  MeterReading,
  PlantAlert,
  ShiftHandover,
  StationStatusReport,
  WorkOrder,
} from '../types';
import { isTimeColumnMeta, resolveTableEntryConfig } from './plantUtils';
import { Lang, getDeptDisplayName } from './i18n';

export const INITIAL_AI_BRAIN_STATE: AiBrainState = {
  autoLearnEnabled: true,
  lessons: [],
  screenProfiles: [],
  courses: {},
  reports: [],
};

export interface AiCourseDefinition {
  id: string;
  titleAr: string;
  titleEn: string;
  badgeAr: string;
  badgeEn: string;
  focusCategory: 'control_screen' | 'calibration' | 'cross_link' | 'fault_rule' | 'sop';
  descriptionAr: string;
  descriptionEn: string;
  syllabus: string;
}

export const AI_INDUSTRIAL_COURSES: AiCourseDefinition[] = [
  {
    id: 'course-hmi-plc',
    titleAr: 'دورة قراءة شاشات التحكم PLC / HMI ولوحات SCADA',
    titleEn: 'PLC / HMI & SCADA Control Screen Vision Course',
    badgeAr: 'لوحات التحكم',
    badgeEn: 'Control Screens',
    focusCategory: 'control_screen',
    descriptionAr:
      'تدريب المساعد على تمييز رموز الشاشات الصناعية (PT, FT, LT, AIT, VFD Hz, Bar, PSI, m³/h, ppm) وألوان الإنذار وحالة المضخات (RUN/STOP/TRIP).',
    descriptionEn:
      'Trains the AI to recognize industrial HMI tags (PT, FT, LT, AIT, VFD Hz), alarm banners, and pump run/trip states.',
    syllabus:
      'HMI/SCADA tag mapping: PT=Pressure Transmitter (bar/psi), PIT=Pressure Indicator Transmitter, FT/FIT=Flow (m3/h or L/min), AIT/CT=Conductivity/TDS (uS/cm or ppm), LT=Level (%), DP/PDT=Differential Pressure. Color conventions: Green=Running/Normal, Red=Stopped or Trip/Alarm depending on plant convention, Amber=Warning. Always inspect unit suffix before assigning numbers and watch decimal points on 7-segment LEDs.',
  },
  {
    id: 'course-cross-plant',
    titleAr: 'دورة ربط أقسام المحطة والتوازن الهيدروليكي',
    titleEn: 'Cross-Department Mass, Flow & Pressure Balance',
    badgeAr: 'ربط الأقسام',
    badgeEn: 'Cross-Plant Link',
    focusCategory: 'cross_link',
    descriptionAr:
      'فهم العلاقة السببية بين المأخذ (Intake) والفلاتر الرملية (MMF) والكيماويات والـ SWRO/BWRO والطاقة (kWh/m³).',
    descriptionEn:
      'Teaches causal links across Intake -> MMF -> Chemical Dosing -> BWRO/SWRO -> Energy & Product Water.',
    syllabus:
      'Desalination stage correlation: Feed Flow >= Permeate + Reject Flow (mass balance: Recovery % = Permeate / Feed * 100). If MMF Differential Pressure rises (> 0.8-1.2 bar), downstream cartridge filter inlet pressure drops and HPP cavitation risk rises. Chemical SMBS neutralizes chlorine before RO membranes to prevent oxidation (high permeate TDS + salt passage). Low Antiscalant dosing causes scaling on last stage RO (rising DP & drop in permeate flow).',
  },
  {
    id: 'course-fouling-cip',
    titleAr: 'دورة تشخيص اتساخ الأغشية والغسيل الكيميائي (CIP)',
    titleEn: 'Membrane Fouling, Scaling & CIP Diagnostics',
    badgeAr: 'الأغشية والغسيل',
    badgeEn: 'Membranes & CIP',
    focusCategory: 'fault_rule',
    descriptionAr:
      'اكتشاف مؤشرات الانسداد البيولوجي أو الترسيب الملحي مبكراً وتحديد موعد الغسيل الكيميائي CIP بدقة.',
    descriptionEn:
      'Early detection of biofouling vs scaling from normalized permeate flow, differential pressure, and salt rejection.',
    syllabus:
      'CIP triggers: 10-15% drop in normalized permeate flow, 15% rise in transmembrane differential pressure (DP), or 10% increase in salt passage (product TDS). First stage DP rise signals particulate/biofouling from MMF/cartridge bypass; second/tail stage DP rise signals mineral scaling (CaCO3, CaSO4, Silica) linked to antiscalant or pH dosing drift.',
  },
  {
    id: 'course-calibration',
    titleAr: 'دورة معايرة العدادات وتلافي أخطاء القراءة البصرية',
    titleEn: 'Analog/Digital Gauge Reading & Calibration Precision',
    badgeAr: 'دقة القراءات',
    badgeEn: 'Reading Accuracy',
    focusCategory: 'calibration',
    descriptionAr:
      'ضبط دقة استخراج الأرقام من العدادات التناظرية والرقمية وتوحيد الوحدات (Bar ↔ PSI, µS/cm ↔ PPM).',
    descriptionEn:
      'Prevents parallax, unit-scale confusion (bar vs psi, uS/cm vs ppm), and OCR decimal errors.',
    syllabus:
      'Analog & digital meter accuracy: Check inner vs outer dual-scale ring (1 bar = 14.5038 psi; 1 MPa = 10 bar). Conductivity uS/cm * ~0.5..0.65 = TDS ppm depending on brackish vs seawater calibration curve. Verify zero-flow with pump running indicates closed valve or broken transmitter. Never confuse setpoint SV with actual process value PV on digital controllers.',
  },
  {
    id: 'course-chemicals',
    titleAr: 'دورة حقن الكيماويات وجودة المياه (pH / TDS / ORP)',
    titleEn: 'Chemical Dosing, ORP, Chlorine & pH Control',
    badgeAr: 'الكيماويات',
    badgeEn: 'Chemicals',
    focusCategory: 'sop',
    descriptionAr:
      'ربط قراءات خزانات الجرعات (الكلور، الحامض، مضاد الترسب، ميتا بايسلفيت) مع جودة المنتج وسلامة الأغشية.',
    descriptionEn:
      'Connects dosing stroke/level readings (NaOCl, Acid, Antiscalant, SMBS) to RO membrane safety and product pH/TDS.',
    syllabus:
      'RO feed ORP > 250-300 mV or free chlorine > 0.05 ppm risks irreversible polyamide membrane oxidation; SMBS dosing must stay proportional to feed flow. Feed pH target ~6.5-7.2 reduces LSI scaling potential. Product remineralization/alkalinity post-RO balances pH 7.0-8.2.',
  },
  {
    id: 'course-energy-elec',
    titleAr: 'دورة كفاءة الطاقة وحماية اللوحات الكهربائية والـ VFD',
    titleEn: 'Specific Energy (kWh/m³) & VFD Electrical Protection',
    badgeAr: 'الطاقة والكهرباء',
    badgeEn: 'Energy & VFD',
    focusCategory: 'fault_rule',
    descriptionAr:
      'تحليل شاشات الـ VFD والأمبير والفولت والقدرة (kW) لحساب الاستهلاك النوعي للطاقة وكشف أعطال المضخات.',
    descriptionEn:
      'Analyzes VFD displays (Hz, Amps, Volts, kW, fault codes OC/OV/OL/Trip) and computes specific energy consumption.',
    syllabus:
      'Specific Energy Consumption SEC = Power (kW) / Permeate Flow (m3/h). Typical SWRO SEC ~2.8-4.5 kWh/m3 with ERD; BWRO ~0.8-1.8 kWh/m3. High Amps with low flow suggests pump mechanical wear or closed discharge valve. VFD fault codes: OC=Overcurrent, OV=Overvoltage, UV=Undervoltage, OL=Overload, OH=Overheat.',
  },
];

export interface DeptLatestSnapshot {
  departmentId: string;
  departmentName: string;
  code: string;
  unitCount: number;
  latestStandard?: MeterReading;
  tableMetrics: Array<{ label: string; value: string; unit?: string; outOfRange?: boolean }>;
  activeAlertsCount: number;
  openWorkOrdersCount: number;
  status: 'normal' | 'warning' | 'critical';
}

export interface CrossDepartmentLinkInsight {
  id: string;
  fromLabel: string;
  toLabel: string;
  status: 'normal' | 'warning' | 'critical';
  summaryAr: string;
  summaryEn: string;
}

export function extractLatestTableMetrics(
  deptTables: CustomTable[]
): Array<{ label: string; value: string; unit?: string; outOfRange?: boolean }> {
  const results: Array<{ label: string; value: string; unit?: string; outOfRange?: boolean }> = [];
  for (const tbl of deptTables) {
    const cols = Array.isArray(tbl.columns) ? tbl.columns : [];
    const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
    if (cols.length === 0 || rows.length === 0) continue;

    const cfg = resolveTableEntryConfig({
      columns: cols,
      rows,
      entryMode: tbl.entryMode,
      paramColId: tbl.paramColId,
      unitColId: tbl.unitColId,
    });

    if (cfg.mode === 'rows') {
      const baseSet = new Set(cfg.baseColIds);
      const readingCols = cols.filter((c) => !baseSet.has(c.id));
      const latestCol = readingCols[readingCols.length - 1];
      if (!latestCol) continue;
      for (const r of rows) {
        const param = r[cfg.paramColId];
        if (!param) continue;
        const val = r[latestCol.id];
        if (val === undefined || val === null || String(val).trim() === '') continue;
        const unit = cfg.unitColId && r[cfg.unitColId] ? String(r[cfg.unitColId]).trim() : undefined;
        results.push({ label: String(param).trim(), value: String(val).trim(), unit });
      }
    } else {
      const latestRow = rows[rows.length - 1];
      for (const col of cols) {
        if (isTimeColumnMeta(col)) continue;
        const val = latestRow[col.id];
        if (val === undefined || val === null || String(val).trim() === '') continue;
        const num = Number(val);
        const outOfRange =
          Number.isFinite(num) &&
          ((typeof col.min === 'number' && num < col.min) || (typeof col.max === 'number' && num > col.max));
        results.push({
          label: col.name,
          value: String(val).trim(),
          outOfRange,
        });
      }
    }
  }
  return results.slice(0, 18);
}

export function buildPlantIntelligenceSnapshot(params: {
  departments: Department[];
  readings: MeterReading[];
  customTables: CustomTable[];
  alerts: PlantAlert[];
  workOrders: WorkOrder[];
  handovers: ShiftHandover[];
  maintenanceTasks: MaintenanceTask[];
  thresholds: DepartmentThresholds;
  energyConfig: EnergyCostConfig;
  lang: Lang;
}) {
  const {
    departments,
    readings,
    customTables,
    alerts,
    workOrders,
    handovers,
    maintenanceTasks,
    thresholds,
    energyConfig,
    lang,
  } = params;

  const activeAlerts = alerts.filter((a) => !a.resolved);
  const openOrders = workOrders.filter((w) => w.status !== 'resolved');
  const todayIso = new Date().toISOString().slice(0, 10);

  const deptSnapshots: DeptLatestSnapshot[] = departments
    .filter((d) => d.id !== 'design')
    .map((dept) => {
      const deptReadings = readings.filter((r) => r.departmentId === dept.id);
      const latestStd = deptReadings[0];
      const deptTables = customTables.filter(
        (t) => t.targetDepartmentId === dept.id || t.targetDepartmentId === 'all'
      );
      const tableMetrics = extractLatestTableMetrics(deptTables);
      const deptAlerts = activeAlerts.filter((a) => a.departmentId === dept.id);
      const deptOrders = openOrders.filter((o) => o.departmentId === dept.id);

      let status: 'normal' | 'warning' | 'critical' = 'normal';
      if (
        latestStd?.status === 'critical' ||
        deptAlerts.some((a) => a.level === 'critical') ||
        deptOrders.some((o) => o.severity === 'critical')
      ) {
        status = 'critical';
      } else if (
        latestStd?.status === 'warning' ||
        deptAlerts.some((a) => a.level === 'warning') ||
        tableMetrics.some((m) => m.outOfRange) ||
        deptOrders.length > 0
      ) {
        status = 'warning';
      }

      return {
        departmentId: dept.id,
        departmentName: getDeptDisplayName(dept, lang),
        code: dept.code,
        unitCount: dept.unitCount,
        latestStandard: latestStd,
        tableMetrics,
        activeAlertsCount: deptAlerts.length,
        openWorkOrdersCount: deptOrders.length,
        status,
      };
    });

  return {
    generatedAt: new Date().toISOString(),
    departmentsCount: deptSnapshots.length,
    totalReadingsCount: readings.length,
    activeAlertsCount: activeAlerts.length,
    openWorkOrdersCount: openOrders.length,
    pendingHandoversCount: handovers.filter((h) => h.status === 'pending').length,
    overdueMaintenanceCount: maintenanceTasks.filter((m) => m.nextDueAt && m.nextDueAt <= todayIso).length,
    energyTargetSec: energyConfig.targetSec,
    deptSnapshots,
    activeAlerts: activeAlerts.slice(0, 15).map((a) => ({
      departmentId: a.departmentId,
      level: a.level,
      message: a.message,
      timestamp: a.timestamp,
    })),
    openWorkOrders: openOrders.slice(0, 15).map((o) => ({
      departmentId: o.departmentId,
      severity: o.severity,
      title: o.title,
      status: o.status,
    })),
    thresholds,
  };
}

function findMetricNumber(
  snap: DeptLatestSnapshot | undefined,
  stdKey: 'pressure' | 'flow' | 'tds' | 'ph' | 'power' | 'recovery' | 'temperature',
  keywords: string[]
): number | null {
  if (!snap) return null;
  const stdVal = snap.latestStandard?.[stdKey];
  if (typeof stdVal === 'number' && Number.isFinite(stdVal)) return stdVal;
  for (const m of snap.tableMetrics) {
    const low = m.label.toLowerCase();
    if (keywords.some((kw) => low.includes(kw))) {
      const n = Number(String(m.value).replace(/,/g, ''));
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

export function computeCrossDepartmentCorrelations(
  deptSnapshots: DeptLatestSnapshot[],
  _lang: Lang
): CrossDepartmentLinkInsight[] {
  const byHint = (hints: string[]) =>
    deptSnapshots.find((d) =>
      hints.some((h) => `${d.departmentId} ${d.code} ${d.departmentName}`.toLowerCase().includes(h))
    );

  const mmf = byHint(['mmf', 'filter', 'رملي']);
  const bwro = byHint(['bwro']);
  const swro = byHint(['swro', 'البحر']);
  const chem = byHint(['chem', 'samry', 'كيماو', 'سمري']);
  const elec = byHint(['elec', 'power', 'كهرب', 'طاقة']);

  const links: CrossDepartmentLinkInsight[] = [];

  // 1. MMF -> BWRO/SWRO Hydraulic Link
  const mmfPress = findMetricNumber(mmf, 'pressure', ['press', 'dp', 'ضغط']);
  const roPrimary = swro || bwro;
  const roPress = findMetricNumber(roPrimary, 'pressure', ['feed', 'press', 'ضغط']);
  const roFlow = findMetricNumber(roPrimary, 'flow', ['flow', 'permeate', 'منتج', 'تدفق']);
  const roStatus =
    mmf?.status === 'critical' || roPrimary?.status === 'critical'
      ? 'critical'
      : mmf?.status === 'warning' || roPrimary?.status === 'warning'
      ? 'warning'
      : 'normal';

  links.push({
    id: 'link-mmf-ro',
    fromLabel: mmf?.departmentName || 'MMF',
    toLabel: roPrimary?.departmentName || 'SWRO / BWRO',
    status: roStatus,
    summaryAr:
      mmfPress !== null || roFlow !== null
        ? `ضغط الفلاتر (${mmfPress ?? '—'} bar) ← تغذية/ضغط الـ RO (${roPress ?? '—'} bar) · الإنتاج: ${roFlow ?? '—'} m³/h`
        : 'مرتبط هيدروليكياً: توازن الفلترة الرملية يغذي مضخات الضغط العالي',
    summaryEn:
      mmfPress !== null || roFlow !== null
        ? `MMF (${mmfPress ?? '—'} bar) -> RO Feed (${roPress ?? '—'} bar) · Permeate: ${roFlow ?? '—'} m³/h`
        : 'Hydraulically linked: MMF outlet feeds RO cartridge & HPP suction',
  });

  // 2. Chemical Dosing -> RO Quality (TDS / pH)
  const roTds = findMetricNumber(roPrimary, 'tds', ['tds', 'salinity', 'أملاح', 'ملوح']);
  const roPh = findMetricNumber(roPrimary, 'ph', ['ph', 'حموض']);
  const chemStatus =
    chem?.status === 'critical' || (roTds !== null && roTds > 650)
      ? 'critical'
      : chem?.status === 'warning' || (roTds !== null && roTds > 450)
      ? 'warning'
      : 'normal';

  links.push({
    id: 'link-chem-quality',
    fromLabel: chem?.departmentName || 'الكيماويات',
    toLabel: roPrimary?.departmentName || 'جودة المنتج (RO)',
    status: chemStatus,
    summaryAr: `ربط الحقن الكيميائي بجودة الأغشية: الملوحة ${roTds ?? '—'} ppm · الرقم الهيدروجيني pH: ${roPh ?? '—'}`,
    summaryEn: `Chemical dosing <-> Membrane quality link: TDS ${roTds ?? '—'} ppm · pH ${roPh ?? '—'}`,
  });

  // 3. Electrical Power <-> Total RO Production (SEC Energy Link)
  const totalPower =
    findMetricNumber(elec, 'power', ['power', 'kw', 'قدرة', 'طاقة']) ??
    findMetricNumber(roPrimary, 'power', ['power', 'kw', 'قدرة']);
  const secVal =
    totalPower !== null && roFlow !== null && roFlow > 0
      ? Math.round((totalPower / roFlow) * 100) / 100
      : null;

  links.push({
    id: 'link-elec-sec',
    fromLabel: elec?.departmentName || 'الكهرباء والطاقة',
    toLabel: 'كفاءة الإنتاج النوعي',
    status: elec?.status === 'critical' ? 'critical' : secVal !== null && secVal > 4.5 ? 'warning' : 'normal',
    summaryAr:
      secVal !== null
        ? `القدرة المسحوبة ${totalPower} kW ÷ الإنتاج ${roFlow} m³/h = ${secVal} kWh/m³`
        : `القدرة المسحوبة: ${totalPower ?? '—'} kW · مربوطة بمعدل التدفق المنتج`,
    summaryEn:
      secVal !== null
        ? `Power ${totalPower} kW / Flow ${roFlow} m³/h = ${secVal} kWh/m³ SEC`
        : `Electrical Power: ${totalPower ?? '—'} kW linked to permeate output`,
  });

  return links;
}

export function buildAiKnowledgePromptContext(brain: AiBrainState, departmentId?: string) {
  const relevantLessons = brain.lessons
    .filter((l) => !departmentId || l.departmentId === 'all' || l.departmentId === departmentId)
    .slice(0, 35);
  const relevantScreens = brain.screenProfiles
    .filter((s) => !departmentId || s.departmentId === 'all' || s.departmentId === departmentId)
    .slice(0, 12);

  return {
    masteryPct: computeAiMastery(brain),
    completedCoursesCount: Object.values(brain.courses).filter((c) => c.status === 'completed').length,
    learnedRules: relevantLessons.map((l) => ({
      title: l.title,
      category: l.category,
      dept: l.departmentId,
      rule: l.content,
      source: l.source,
    })),
    controlScreenProfiles: relevantScreens.map((s) => ({
      screenName: s.screenName,
      departmentId: s.departmentId,
      calibrationHints: s.calibrationHints,
      tags: s.detectedTags.slice(0, 20),
    })),
  };
}

export function computeAiMastery(brain: AiBrainState): number {
  const completedCourses = Object.values(brain.courses).filter((c) => c.status === 'completed').length;
  const courseScore = Math.min(45, Math.round((completedCourses / AI_INDUSTRIAL_COURSES.length) * 45));
  const lessonScore = Math.min(30, brain.lessons.length * 4);
  const screenScore = Math.min(25, brain.screenProfiles.length * 8);
  return Math.min(100, Math.max(10, 10 + courseScore + lessonScore + screenScore));
}

export function formatStationReportText(report: StationStatusReport, lang: Lang): string {
  const isEn = lang === 'en';
  const statusBadge =
    report.overallStatus === 'critical'
      ? isEn ? 'CRITICAL' : 'حالة حرجة ⚠️'
      : report.overallStatus === 'warning'
      ? isEn ? 'WARNING' : 'تحت المراقبة (تحذير)'
      : isEn ? 'NORMAL' : 'مستقرة (طبيعي ✅)';

  const lines: string[] = [
    isEn ? `=== RO. KABO COMPLETE PLANT REPORT ===` : `=== التقرير الشامل لوضع محطة RO. KABO ===`,
    `${isEn ? 'Status' : 'الحالة العامة'}: ${statusBadge} | ${isEn ? 'Health Score' : 'مؤشر الكفاءة'}: ${report.healthScore}%`,
    `${isEn ? 'Time' : 'التاريخ والوقت'}: ${new Date(report.generatedAt).toLocaleString()}`,
    `${isEn ? 'Prepared by' : 'إعداد'}: ${report.generatedBy}`,
    '',
    `${isEn ? 'Executive Summary' : 'الملخص التنفيذي'}:`,
    report.executiveSummary,
  ];

  if (report.crossDepartmentLinks.length > 0) {
    lines.push('', isEn ? 'Cross-Department Links:' : 'ترابط الأقسام والقراءات:');
    report.crossDepartmentLinks.forEach((c) => lines.push(`• ${c}`));
  }

  if (report.departmentSummaries.length > 0) {
    lines.push('', isEn ? 'Departments:' : 'حالة كل قسم:');
    report.departmentSummaries.forEach((d) => {
      lines.push(`- ${d.departmentName} [${d.status}]: ${d.keyMetrics} — ${d.note}`);
    });
  }

  if (report.criticalAlerts.length > 0) {
    lines.push('', isEn ? 'Priority Faults & Alerts:' : 'الأعطال والتنبيهات الهامة:');
    report.criticalAlerts.forEach((a) => lines.push(`! ${a}`));
  }

  if (report.recommendations.length > 0) {
    lines.push('', isEn ? 'Recommendations:' : 'التوصيات التشغيلية:');
    report.recommendations.forEach((r) => lines.push(`✓ ${r}`));
  }

  return lines.join('\n');
}
