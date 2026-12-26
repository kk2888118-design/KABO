import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  Bot,
  Brain,
  Camera,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  Gauge,
  GraduationCap,
  Layers,
  Link2,
  Loader2,
  MessageCircle,
  Monitor,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  AiBrainState,
  AiControlScreenProfile,
  AiKnowledgeLesson,
  AiLessonCategory,
  AiScreenTagMapping,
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
import { compressMeterImageDataUrl } from '../utils/aiMeterMapper';
import { Lang, getDeptDisplayName } from '../utils/i18n';
import {
  AI_INDUSTRIAL_COURSES,
  AiCourseDefinition,
  buildAiKnowledgePromptContext,
  buildPlantIntelligenceSnapshot,
  computeAiMastery,
  computeCrossDepartmentCorrelations,
  formatStationReportText,
} from '../utils/plantIntelligence';
import { ThemeOption } from './SettingsView';
import { isTimeColumnMeta, resolveTableEntryConfig } from '../utils/plantUtils';

interface AiTrainingCenterViewProps {
  departments: Department[];
  readings: MeterReading[];
  customTables: CustomTable[];
  alerts: PlantAlert[];
  workOrders: WorkOrder[];
  handovers: ShiftHandover[];
  maintenanceTasks: MaintenanceTask[];
  thresholds: DepartmentThresholds;
  energyConfig: EnergyCostConfig;
  aiBrain: AiBrainState;
  onUpdateAiBrain: (updater: (prev: AiBrainState) => AiBrainState) => void;
  onDispatchReportAlert: (summaryMsg: string, level: 'info' | 'warning' | 'critical') => void;
  currentUserName: string;
  activeTheme: ThemeOption;
  lang?: Lang;
}

type StudioTab = 'link' | 'screens' | 'courses' | 'report';

export const AiTrainingCenterView: React.FC<AiTrainingCenterViewProps> = ({
  departments,
  readings,
  customTables,
  alerts,
  workOrders,
  handovers,
  maintenanceTasks,
  thresholds,
  energyConfig,
  aiBrain,
  onUpdateAiBrain,
  onDispatchReportAlert,
  currentUserName,
  activeTheme,
  lang = 'ar',
}) => {
  const isEn = lang === 'en';
  const [activeTab, setActiveTab] = useState<StudioTab>('link');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Control Screen Trainer state
  const [screenDeptId, setScreenDeptId] = useState<string>(() =>
    departments.find((d) => d.id !== 'design')?.id || 'all'
  );
  const [screenName, setScreenName] = useState('');
  const [operatorNotes, setOperatorNotes] = useState('');
  const [screenPreview, setScreenPreview] = useState<string | null>(null);
  const [draftScreenStudy, setDraftScreenStudy] = useState<{
    screenName: string;
    accuracyScore: number;
    visualNotes: string;
    calibrationHints: string;
    detectedTags: AiScreenTagMapping[];
    learnedRuleTitle: string;
    learnedRuleContent: string;
  } | null>(null);
  const screenCameraInputRef = useRef<HTMLInputElement | null>(null);

  // Manual rule state
  const [manualTitle, setManualTitle] = useState('');
  const [manualDept, setManualDept] = useState('all');
  const [manualCat, setManualCat] = useState<AiLessonCategory>('control_screen');
  const [manualContent, setManualContent] = useState('');

  // Station report copy feedback
  const [copiedReportId, setCopiedReportId] = useState<string | null>(null);

  const cardBg = activeTheme.card;
  const cardAltBg = activeTheme.cardAlt;
  const borderCol = activeTheme.border;
  const textCol = activeTheme.text;
  const mutedCol = activeTheme.muted;
  const accentColor = activeTheme.accent;
  const accentText = activeTheme.accentText;

  const operationalDepts = useMemo(
    () => departments.filter((d) => d.id !== 'design'),
    [departments]
  );

  const plantSnapshot = useMemo(
    () =>
      buildPlantIntelligenceSnapshot({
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
      }),
    [departments, readings, customTables, alerts, workOrders, handovers, maintenanceTasks, thresholds, energyConfig, lang]
  );

  const correlations = useMemo(
    () => computeCrossDepartmentCorrelations(plantSnapshot.deptSnapshots, lang),
    [plantSnapshot.deptSnapshots, lang]
  );

  const masteryPct = useMemo(() => computeAiMastery(aiBrain), [aiBrain]);
  const completedCoursesCount = useMemo(
    () => Object.values(aiBrain.courses).filter((c) => c.status === 'completed').length,
    [aiBrain.courses]
  );

  const showToast = (msg: string) => {
    setNoticeMsg(msg);
    window.setTimeout(() => setNoticeMsg(null), 4000);
  };

  // Extract target fields for the chosen department so screen training maps directly to its active table
  const getDeptTableFields = (deptId: string) => {
    const tbl = customTables.find((t) => t.targetDepartmentId === deptId || t.targetDepartmentId === 'all');
    if (!tbl) return [];
    const cols = Array.isArray(tbl.columns) ? tbl.columns : [];
    const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
    const cfg = resolveTableEntryConfig({
      columns: cols,
      rows,
      entryMode: tbl.entryMode,
      paramColId: tbl.paramColId,
      unitColId: tbl.unitColId,
    });
    if (cfg.mode === 'rows') {
      return rows
        .map((r, idx) => {
          const p = r[cfg.paramColId];
          if (!p) return null;
          return {
            key: `row_${idx}`,
            label: String(p).trim(),
            unit: cfg.unitColId && r[cfg.unitColId] ? String(r[cfg.unitColId]).trim() : '',
          };
        })
        .filter(Boolean);
    }
    return cols
      .filter((c) => !isTimeColumnMeta(c) && !c.formula)
      .map((c) => ({ key: c.id, label: c.name, unit: '' }));
  };

  // 1. Self-Learn from live connected plant data
  const handleRunSelfLearn = async () => {
    setBusyAction('self_learn');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gemini/ai-train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'self_learn',
          plantSnapshot,
          aiKnowledgeContext: buildAiKnowledgePromptContext(aiBrain),
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Self-learning failed');

      const nowIso = new Date().toISOString();
      const newLessons: AiKnowledgeLesson[] = (Array.isArray(data.learnedLessons) ? data.learnedLessons : []).map(
        (l: any, idx: number) => ({
          id: `lesson-self-${Date.now()}-${idx}`,
          title: String(l.title || (isEn ? 'Auto-Learned Pattern' : 'قاعدة مكتسبة ذاتياً')),
          category: l.category || 'cross_link',
          departmentId: String(l.departmentId || 'all'),
          content: String(l.content || ''),
          source: 'self_learned',
          confidence: 92,
          createdAt: nowIso,
          createdBy: 'RO. KABO AI Self-Learn',
        })
      );

      onUpdateAiBrain((prev) => ({
        ...prev,
        lastSelfLearnAt: nowIso,
        lessons: [...newLessons, ...prev.lessons].slice(0, 60),
      }));

      showToast(
        isEn
          ? `AI analyzed all departments and learned ${newLessons.length} new cross-plant rules!`
          : `أتم المساعد دراسة كل الأقسام واكتسب ${newLessons.length} قاعدة ربط وتشغيل جديدة!`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || (isEn ? 'Self-learning failed.' : 'تعذر إتمام التعلم الذاتي.'));
    } finally {
      setBusyAction(null);
    }
  };

  // 2. Complete an Industrial Course
  const handleRunCourse = async (course: AiCourseDefinition) => {
    setBusyAction(course.id);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gemini/ai-train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'course',
          course: {
            id: course.id,
            title: isEn ? course.titleEn : course.titleAr,
            focusCategory: course.focusCategory,
            syllabus: course.syllabus,
          },
          plantSnapshot,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Course failed');

      const nowIso = new Date().toISOString();
      const score = Math.min(100, Math.max(85, Number(data.score || 95)));
      const keyLearnings: string[] = Array.isArray(data.keyLearnings) ? data.keyLearnings : [];
      const rules: AiKnowledgeLesson[] = (Array.isArray(data.rules) ? data.rules : []).map(
        (r: any, idx: number) => ({
          id: `lesson-course-${course.id}-${Date.now()}-${idx}`,
          title: String(r.title || (isEn ? course.titleEn : course.titleAr)),
          category: course.focusCategory,
          departmentId: String(r.departmentId || 'all'),
          content: String(r.content || ''),
          source: 'course',
          confidence: score,
          createdAt: nowIso,
          createdBy: isEn ? course.titleEn : course.titleAr,
        })
      );

      onUpdateAiBrain((prev) => ({
        ...prev,
        courses: {
          ...prev.courses,
          [course.id]: {
            courseId: course.id,
            title: isEn ? course.titleEn : course.titleAr,
            status: 'completed',
            score,
            completedAt: nowIso,
            keyLearnings,
          },
        },
        lessons: [...rules, ...prev.lessons].slice(0, 60),
      }));

      showToast(
        isEn
          ? `Completed "${course.titleEn}" (${score}%) and saved ${rules.length} rules!`
          : `أنهى المساعد "${course.titleAr}" بنسبة ${score}% وحفظ ${rules.length} قاعدة!`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || (isEn ? 'Failed to run course.' : 'فشل إتمام الدورة التدريبية.'));
    } finally {
      setBusyAction(null);
    }
  };

  // 3. Study Control Panel / PLC / HMI Photo
  const handleSelectScreenPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressMeterImageDataUrl(reader.result, 1280, 0.85);
        setScreenPreview(compressed);
        setDraftScreenStudy(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeControlScreen = async () => {
    if (!screenPreview) return;
    setBusyAction('study_screen');
    setErrorMsg(null);
    try {
      const dept = departments.find((d) => d.id === screenDeptId);
      const res = await fetch('/api/gemini/ai-train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'study_screen',
          image: screenPreview,
          screenName: screenName.trim() || (dept ? `${getDeptDisplayName(dept, lang)} HMI` : 'Control Panel'),
          departmentId: screenDeptId,
          departmentName: dept ? getDeptDisplayName(dept, lang) : 'General',
          operatorExplanation: operatorNotes.trim(),
          tableFields: getDeptTableFields(screenDeptId),
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to analyze control screen');
      setDraftScreenStudy({
        screenName: data.screenName || screenName.trim() || 'PLC / HMI Screen',
        accuracyScore: Number(data.accuracyScore || 92),
        visualNotes: String(data.visualNotes || ''),
        calibrationHints: String(data.calibrationHints || ''),
        detectedTags: Array.isArray(data.detectedTags) ? data.detectedTags : [],
        learnedRuleTitle: String(data.learnedRuleTitle || ''),
        learnedRuleContent: String(data.learnedRuleContent || ''),
      });
    } catch (err: any) {
      setErrorMsg(err?.message || (isEn ? 'Failed to study control screen.' : 'تعذر تحليل شاشة التحكم.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveScreenProfile = () => {
    if (!draftScreenStudy) return;
    const nowIso = new Date().toISOString();
    const profile: AiControlScreenProfile = {
      id: `scr-${Date.now()}`,
      screenName: draftScreenStudy.screenName,
      departmentId: screenDeptId,
      detectedTags: draftScreenStudy.detectedTags,
      visualNotes: draftScreenStudy.visualNotes,
      calibrationHints: draftScreenStudy.calibrationHints,
      accuracyScore: draftScreenStudy.accuracyScore,
      trainedAt: nowIso,
      trainedBy: currentUserName,
    };
    const rule: AiKnowledgeLesson | null = draftScreenStudy.learnedRuleContent
      ? {
          id: `lesson-scr-${Date.now()}`,
          title: draftScreenStudy.learnedRuleTitle || draftScreenStudy.screenName,
          category: 'control_screen',
          departmentId: screenDeptId,
          content: draftScreenStudy.learnedRuleContent,
          source: 'control_screen_study',
          confidence: draftScreenStudy.accuracyScore,
          createdAt: nowIso,
          createdBy: currentUserName,
        }
      : null;

    onUpdateAiBrain((prev) => ({
      ...prev,
      screenProfiles: [profile, ...prev.screenProfiles].slice(0, 20),
      lessons: rule ? [rule, ...prev.lessons].slice(0, 60) : prev.lessons,
    }));

    setDraftScreenStudy(null);
    setScreenPreview(null);
    setScreenName('');
    setOperatorNotes('');
    showToast(
      isEn
        ? 'Control screen learned! Future scans of this panel will use these exact tags.'
        : 'تم تدريب المساعد على شاشة التحكم بنجاح! سيعتمد هذا التعريف في كل قراءة قادمة.'
    );
  };

  // 4. Add Manual Rule
  const handleAddManualRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualContent.trim()) return;
    const newLesson: AiKnowledgeLesson = {
      id: `lesson-man-${Date.now()}`,
      title: manualTitle.trim(),
      category: manualCat,
      departmentId: manualDept,
      content: manualContent.trim(),
      source: 'manual',
      confidence: 100,
      createdAt: new Date().toISOString(),
      createdBy: currentUserName,
    };
    onUpdateAiBrain((prev) => ({
      ...prev,
      lessons: [newLesson, ...prev.lessons].slice(0, 60),
    }));
    setManualTitle('');
    setManualContent('');
    showToast(isEn ? 'Rule taught to AI Assistant!' : 'تم تعليم القاعدة للمساعد الذكي بنجاح!');
  };

  // 5. Generate Complete Station Status Report
  const handleGenerateStationReport = async () => {
    setBusyAction('station_report');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gemini/station-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plantSnapshot,
          correlations: correlations.map((c) => ({
            from: c.fromLabel,
            to: c.toLabel,
            status: c.status,
            summary: isEn ? c.summaryEn : c.summaryAr,
          })),
          aiKnowledgeContext: buildAiKnowledgePromptContext(aiBrain),
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to generate station report');

      const report: StationStatusReport = {
        id: `rep-${Date.now()}`,
        generatedAt: new Date().toISOString(),
        generatedBy: currentUserName,
        overallStatus:
          data.overallStatus === 'critical' || data.overallStatus === 'warning'
            ? data.overallStatus
            : 'normal',
        healthScore: Math.min(100, Math.max(0, Number(data.healthScore ?? 85))),
        executiveSummary: String(data.executiveSummary || ''),
        crossDepartmentLinks: Array.isArray(data.crossDepartmentLinks) ? data.crossDepartmentLinks : [],
        departmentSummaries: Array.isArray(data.departmentSummaries) ? data.departmentSummaries : [],
        criticalAlerts: Array.isArray(data.criticalAlerts) ? data.criticalAlerts : [],
        recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
      };

      onUpdateAiBrain((prev) => ({
        ...prev,
        reports: [report, ...prev.reports].slice(0, 12),
      }));
      showToast(
        isEn ? 'Complete Plant Status Report generated!' : 'تم إعداد تقرير وضع المحطة الكاملة بنجاح!'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || (isEn ? 'Failed to generate report.' : 'تعذر إنشاء تقرير المحطة.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyReport = async (report: StationStatusReport) => {
    const txt = formatStationReportText(report, lang);
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedReportId(report.id);
      window.setTimeout(() => setCopiedReportId(null), 2500);
    } catch {
      setErrorMsg(isEn ? 'Clipboard copy failed.' : 'تعذر نسخ التقرير تلقائياً.');
    }
  };

  const handleDownloadTxtReport = (report: StationStatusReport) => {
    const txt = formatStationReportText(report, lang);
    const blob = new Blob([`\uFEFF${txt}`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RO_KABO_Plant_Report_${report.generatedAt.slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const latestReport = aiBrain.reports[0] || null;

  return (
    <div className="p-3 space-y-3 text-xs">
      {/* Hidden native camera input for control screen capture */}
      <input
        ref={screenCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleSelectScreenPhoto}
        className="hidden"
      />

      {/* Top AI Academy Hero Card */}
      <div
        className="rounded-2xl border p-3.5 shadow-sm space-y-3"
        style={{ backgroundColor: cardBg, borderColor: `${accentColor}44` }}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              <Brain className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-black truncate" style={{ color: textCol }}>
                {isEn ? 'Industrial AI Academy & Plant Brain' : 'تعليم المساعد الصناعي وربط المحطة'}
              </h2>
              <p className="text-[11px] leading-snug mt-0.5" style={{ color: mutedCol }}>
                {isEn
                  ? 'Train AI on PLC/HMI screens, run courses, link all departments & send complete plant reports.'
                  : 'علّم المساعد لوحة التحكم والقراءات، أتمم الدورات والتعلم الذاتي، واربط الأقسام لإصدار تقارير المحطة.'}
              </p>
            </div>
          </div>

          <div
            className="px-2.5 py-1.5 rounded-xl border text-center shrink-0"
            style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
          >
            <div className="text-sm font-black tabular-nums" style={{ color: accentColor }}>
              {masteryPct}%
            </div>
            <div className="text-[9px] font-bold" style={{ color: mutedCol }}>
              {isEn ? 'AI Skill' : 'ذكاء المساعد'}
            </div>
          </div>
        </div>

        {/* Stats Strip & Auto-Learn Toggle */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="p-2 rounded-xl border text-center" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
            <div className="text-xs font-black tabular-nums" style={{ color: textCol }}>
              {completedCoursesCount}/{AI_INDUSTRIAL_COURSES.length}
            </div>
            <div className="text-[9.5px]" style={{ color: mutedCol }}>
              {isEn ? 'Courses' : 'دورات مكتملة'}
            </div>
          </div>
          <div className="p-2 rounded-xl border text-center" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
            <div className="text-xs font-black tabular-nums" style={{ color: textCol }}>
              {aiBrain.screenProfiles.length}
            </div>
            <div className="text-[9.5px]" style={{ color: mutedCol }}>
              {isEn ? 'HMI Screens' : 'شاشات تحكم'}
            </div>
          </div>
          <div className="p-2 rounded-xl border text-center" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
            <div className="text-xs font-black tabular-nums" style={{ color: textCol }}>
              {aiBrain.lessons.length}
            </div>
            <div className="text-[9.5px]" style={{ color: mutedCol }}>
              {isEn ? 'Learned Rules' : 'قواعد متعلمة'}
            </div>
          </div>
        </div>

        <label
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border cursor-pointer"
          style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="text-[11px] font-bold truncate" style={{ color: textCol }}>
              {isEn ? 'Continuous Auto-Learning across readings' : 'التعلم الذاتي التلقائي وربط القراءات'}
            </span>
          </div>
          <input
            type="checkbox"
            checked={aiBrain.autoLearnEnabled}
            onChange={(e) =>
              onUpdateAiBrain((prev) => ({ ...prev, autoLearnEnabled: e.target.checked }))
            }
            className="accent-cyan-500 w-4 h-4 shrink-0"
          />
        </label>
      </div>

      {/* Notices & Errors */}
      {noticeMsg && (
        <div className="p-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{noticeMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300 text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-200 font-bold">
            ×
          </button>
        </div>
      )}

      {/* 4 Mobile Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
        {[
          { id: 'link' as const, icon: Link2, label: isEn ? 'Link & Learn' : 'الربط والذات' },
          { id: 'screens' as const, icon: Monitor, label: isEn ? 'HMI Screens' : 'شاشات التحكم' },
          { id: 'courses' as const, icon: GraduationCap, label: isEn ? 'Courses' : 'الدورات' },
          { id: 'report' as const, icon: FileText, label: isEn ? 'Full Report' : 'تقرير المحطة' },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className="py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center gap-1 transition"
              style={
                active
                  ? { backgroundColor: accentColor, color: accentText }
                  : { color: mutedCol }
              }
              data-keep-white={active ? 'true' : undefined}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-full">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Cross-Department Links & Autonomous Self-Learning */}
      {activeTab === 'link' && (
        <div className="space-y-3">
          {/* Autonomous Self-Learning Trigger */}
          <div className="rounded-2xl border p-3.5 space-y-2.5" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-xs flex items-center gap-1.5" style={{ color: textCol }}>
                <Bot className="w-4 h-4" style={{ color: accentColor }} />
                <span>{isEn ? 'Autonomous AI Self-Learning' : 'التعلم الذاتي للمساعد من بيانات المحطة'}</span>
              </div>
              {aiBrain.lastSelfLearnAt && (
                <span className="text-[10px]" style={{ color: mutedCol }}>
                  {new Date(aiBrain.lastSelfLearnAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: mutedCol }}>
              {isEn
                ? 'AI scans every department table, meter reading, and fault log to learn cross-stage patterns automatically.'
                : 'يفحص المساعد جداول كل الأقسام والقراءات والتنبيهات ليتعلم تلقائياً العلاقة بين الفلاتر والكيماويات والـ RO والكهرباء.'}
            </p>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleRunSelfLearn}
              className="btn-accent w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow transition hover:opacity-90 disabled:opacity-55"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              {busyAction === 'self_learn' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>
                {busyAction === 'self_learn'
                  ? isEn ? 'AI is studying all plant data...' : 'جاري التعلم الذاتي وتحليل كل الأقسام...'
                  : isEn ? 'Run Self-Learning Cycle Now' : 'تشغيل التعلم الذاتي الآن'}
              </span>
            </button>
          </div>

          {/* Live Cross-Department Chain */}
          <div className="rounded-2xl border p-3.5 space-y-2.5" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="font-bold text-xs flex items-center gap-1.5" style={{ color: textCol }}>
              <Layers className="w-4 h-4" style={{ color: accentColor }} />
              <span>{isEn ? 'Connected Plant Stage Links (Live)' : 'ربط الأقسام والقراءات ببعض (مباشر)'}</span>
            </div>

            <div className="space-y-2">
              {correlations.map((c) => (
                <div
                  key={c.id}
                  className="p-2.5 rounded-xl border space-y-1"
                  style={{
                    backgroundColor: cardAltBg,
                    borderColor:
                      c.status === 'critical'
                        ? '#e11d48'
                        : c.status === 'warning'
                        ? '#f59e0b'
                        : borderCol,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                    <span style={{ color: accentColor }}>
                      {c.fromLabel} ⇄ {c.toLabel}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] ${
                        c.status === 'critical'
                          ? 'bg-rose-500/20 text-rose-400'
                          : c.status === 'warning'
                          ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-emerald-500/20 text-emerald-400'
                      }`}
                    >
                      {c.status === 'critical'
                        ? isEn ? 'Critical' : 'حرج'
                        : c.status === 'warning'
                        ? isEn ? 'Warning' : 'تحذير'
                        : isEn ? 'Synced' : 'مترابط'}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: textCol }}>
                    {isEn ? c.summaryEn : c.summaryAr}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* All Departments Live Snapshot */}
          <div className="rounded-2xl border p-3.5 space-y-2" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="font-bold text-xs flex items-center gap-1.5" style={{ color: textCol }}>
              <Activity className="w-4 h-4" style={{ color: accentColor }} />
              <span>{isEn ? 'All Departments Live Feed' : 'حالة القراءات الحالية بكل قسم'}</span>
            </div>
            <div className="space-y-1.5">
              {plantSnapshot.deptSnapshots.map((ds) => (
                <div
                  key={ds.departmentId}
                  className="p-2.5 rounded-xl border flex flex-col gap-1"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[11.5px]" style={{ color: textCol }}>
                      {ds.departmentName}
                    </span>
                    <span
                      className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full ${
                        ds.status === 'critical'
                          ? 'bg-rose-500/20 text-rose-400'
                          : ds.status === 'warning'
                          ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-emerald-500/20 text-emerald-400'
                      }`}
                    >
                      {ds.status === 'critical'
                        ? isEn ? 'Critical' : 'حرج'
                        : ds.status === 'warning'
                        ? isEn ? 'Warning' : 'تنبيه'
                        : isEn ? 'Normal' : 'طبيعي'}
                    </span>
                  </div>
                  <div className="text-[10.5px] leading-snug" style={{ color: mutedCol }}>
                    {ds.tableMetrics.length > 0
                      ? ds.tableMetrics
                          .slice(0, 4)
                          .map((m) => `${m.label}: ${m.value}${m.unit ? ` ${m.unit}` : ''}`)
                          .join(' · ')
                      : ds.latestStandard
                      ? `P: ${ds.latestStandard.pressure ?? '—'} · F: ${ds.latestStandard.flow ?? '—'} · TDS: ${ds.latestStandard.tds ?? '—'}`
                      : isEn
                      ? 'No readings logged yet'
                      : 'لا توجد قراءات مسجلة حالياً'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Control Panel / PLC / HMI Screen Trainer */}
      {activeTab === 'screens' && (
        <div className="space-y-3">
          <div className="rounded-2xl border p-3.5 space-y-3" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="font-bold text-xs flex items-center gap-1.5" style={{ color: textCol }}>
              <Monitor className="w-4 h-4" style={{ color: accentColor }} />
              <span>{isEn ? 'Teach AI Control Panel / HMI Screen' : 'تعليم المساعد لوحة وشاشة التحكم (PLC / HMI)'}</span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: mutedCol }}>
              {isEn
                ? 'Upload or snap your actual PLC/HMI screen or gauge panel and explain what each reading means. AI memorizes the exact layout so future meter scans are accurate.'
                : 'ارفع أو صوّر شاشة التحكم أو لوحة العدادات واكتب له وصفاً سريعاً، وسيحفظ المساعد أماكن الرموز والأرقام ليقرأها بشكل صحيح دائماً.'}
            </p>

            <div className="grid grid-cols-1 gap-2">
              <div>
                <label className="block text-[10.5px] font-bold mb-1" style={{ color: mutedCol }}>
                  {isEn ? 'Target Department' : 'القسم التابع للشاشة'}
                </label>
                <select
                  value={screenDeptId}
                  onChange={(e) => setScreenDeptId(e.target.value)}
                  className="w-full h-10 rounded-xl border px-3 text-xs font-semibold focus:outline-none"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                >
                  <option value="all">{isEn ? 'All Plant / Main SCADA' : 'المحطة كاملة / SCADA الرئيسية'}</option>
                  {operationalDepts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {getDeptDisplayName(d, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold mb-1" style={{ color: mutedCol }}>
                  {isEn ? 'Screen / Panel Name' : 'اسم الشاشة أو اللوحة'}
                </label>
                <input
                  type="text"
                  value={screenName}
                  onChange={(e) => setScreenName(e.target.value)}
                  placeholder={isEn ? 'e.g. SWRO Main HMI Screen #1' : 'مثال: شاشة تحكم SWRO الرئيسية أو لوحة HPP'}
                  className="w-full h-10 rounded-xl border px-3 text-xs focus:outline-none"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold mb-1" style={{ color: mutedCol }}>
                  {isEn ? 'Teach AI what is on this screen (Optional)' : 'اشرح للمساعد معاني القراءات بالصورة (اختياري)'}
                </label>
                <textarea
                  rows={2}
                  value={operatorNotes}
                  onChange={(e) => setOperatorNotes(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g. Top left PT-101 is Feed Pressure (bar), red indicator means Pump Trip...'
                      : 'مثال: الرقم العلوي يسار ضغط التغذية بالبار، والسفلي ملوحة المنتج ppm، والنقطة العشرية بعد رقمين...'
                  }
                  className="w-full rounded-xl border p-2.5 text-xs focus:outline-none"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => screenCameraInputRef.current?.click()}
                  className="py-2.5 rounded-xl border font-bold text-[11px] flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                >
                  <Camera className="w-3.5 h-3.5" style={{ color: accentColor }} />
                  <span>{isEn ? 'Capture Screen' : 'تصوير الشاشة'}</span>
                </button>
                <label
                  className="py-2.5 rounded-xl border font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                >
                  <Upload className="w-3.5 h-3.5" style={{ color: accentColor }} />
                  <span>{isEn ? 'Upload Screen' : 'رفع صورة الشاشة'}</span>
                  <input type="file" accept="image/*" onChange={handleSelectScreenPhoto} className="hidden" />
                </label>
              </div>
            </div>

            {screenPreview && (
              <div className="space-y-2.5 pt-1">
                <img
                  src={screenPreview}
                  alt="Control Screen Preview"
                  className="w-full max-h-48 object-contain rounded-xl border bg-black"
                  style={{ borderColor: borderCol }}
                />
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleAnalyzeControlScreen}
                  className="btn-accent w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow disabled:opacity-55"
                  style={{ backgroundColor: accentColor, color: accentText }}
                  data-keep-white="true"
                >
                  {busyAction === 'study_screen' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>
                    {busyAction === 'study_screen'
                      ? isEn ? 'Studying tags & widgets...' : 'جاري دراسة الشاشة وتعلم مؤشراتها...'
                      : isEn ? 'Analyze & Train AI on This Screen' : 'تحليل وتدريب المساعد على الشاشة'}
                  </span>
                </button>
              </div>
            )}

            {draftScreenStudy && (
              <div className="p-3 rounded-xl border space-y-2.5" style={{ backgroundColor: cardAltBg, borderColor: accentColor }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-xs" style={{ color: accentColor }}>
                    {draftScreenStudy.screenName}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                    {isEn ? `Accuracy ${draftScreenStudy.accuracyScore}%` : `دقة الفهم ${draftScreenStudy.accuracyScore}%`}
                  </span>
                </div>
                <p className="text-[11px]" style={{ color: textCol }}>
                  {draftScreenStudy.visualNotes}
                </p>
                {draftScreenStudy.calibrationHints && (
                  <div className="text-[10.5px] p-2 rounded-lg border" style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}>
                    {draftScreenStudy.calibrationHints}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-bold" style={{ color: textCol }}>
                    {isEn ? 'Recognized Tags & Readings (editable):' : 'المؤشرات والقراءات المكتشفة (يمكنك تعديلها لتدريب أدق):'}
                  </div>
                  {draftScreenStudy.detectedTags.map((tg, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-lg border grid grid-cols-2 gap-1.5"
                      style={{ backgroundColor: cardBg, borderColor: borderCol }}
                    >
                      <input
                        type="text"
                        value={tg.tag}
                        onChange={(e) => {
                          const next = [...draftScreenStudy.detectedTags];
                          next[idx] = { ...tg, tag: e.target.value };
                          setDraftScreenStudy({ ...draftScreenStudy, detectedTags: next });
                        }}
                        className="px-2 py-1 rounded border text-[10.5px] font-bold"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: accentColor }}
                        placeholder="Tag"
                      />
                      <input
                        type="text"
                        value={tg.lastValue || ''}
                        onChange={(e) => {
                          const next = [...draftScreenStudy.detectedTags];
                          next[idx] = { ...tg, lastValue: e.target.value };
                          setDraftScreenStudy({ ...draftScreenStudy, detectedTags: next });
                        }}
                        className="px-2 py-1 rounded border text-[10.5px] font-mono font-bold"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                        placeholder="Value"
                      />
                      <input
                        type="text"
                        value={tg.meaning}
                        onChange={(e) => {
                          const next = [...draftScreenStudy.detectedTags];
                          next[idx] = { ...tg, meaning: e.target.value };
                          setDraftScreenStudy({ ...draftScreenStudy, detectedTags: next });
                        }}
                        className="col-span-2 px-2 py-1 rounded border text-[10.5px]"
                        style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                        placeholder={isEn ? 'Meaning' : 'المعنى والحقل المقابل'}
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSaveScreenProfile}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow"
                  data-keep-white="true"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isEn ? 'Save & Lock Screen in AI Memory' : 'حفظ وتثبيت الشاشة في ذاكرة المساعد'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Saved Control Screen Profiles */}
          <div className="rounded-2xl border p-3.5 space-y-2" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="font-bold text-xs flex items-center gap-1.5" style={{ color: textCol }}>
              <Gauge className="w-4 h-4" style={{ color: accentColor }} />
              <span>{isEn ? 'Learned Control Screens' : `شاشات التحكم المحفوظة (${aiBrain.screenProfiles.length})`}</span>
            </div>
            {aiBrain.screenProfiles.length === 0 ? (
              <p className="text-[11px] py-3 text-center" style={{ color: mutedCol }}>
                {isEn
                  ? 'No control screens memorized yet. Upload a PLC/HMI photo above.'
                  : 'لم يتم تدريب المساعد على أي شاشة تحكم بعد. ارفع صورة الشاشة بالأعلى.'}
              </p>
            ) : (
              <div className="space-y-2">
                {aiBrain.screenProfiles.map((sp) => (
                  <div
                    key={sp.id}
                    className="p-2.5 rounded-xl border space-y-1.5"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[11.5px]" style={{ color: textCol }}>
                        {sp.screenName}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAiBrain((prev) => ({
                            ...prev,
                            screenProfiles: prev.screenProfiles.filter((x) => x.id !== sp.id),
                          }))
                        }
                        className="p-1 rounded text-rose-400 hover:bg-rose-500/15"
                        title={isEn ? 'Remove screen profile' : 'حذف'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[10.5px]" style={{ color: mutedCol }}>
                      {sp.visualNotes}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {sp.detectedTags.slice(0, 6).map((t, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded border text-[9.5px] font-semibold"
                          style={{ backgroundColor: cardBg, borderColor: borderCol, color: accentColor }}
                        >
                          {t.tag}: {t.meaning}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AI Training Courses & Manual Rules */}
      {activeTab === 'courses' && (
        <div className="space-y-3">
          {/* Courses List */}
          <div className="rounded-2xl border p-3.5 space-y-2.5" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="font-bold text-xs flex items-center gap-1.5" style={{ color: textCol }}>
              <GraduationCap className="w-4 h-4" style={{ color: accentColor }} />
              <span>{isEn ? 'Industrial AI Training Courses' : 'الدورات التدريبية لتطوير المساعد الصناعي'}</span>
            </div>

            <div className="space-y-2">
              {AI_INDUSTRIAL_COURSES.map((course) => {
                const prog = aiBrain.courses[course.id];
                const completed = prog?.status === 'completed';
                const running = busyAction === course.id;
                return (
                  <div
                    key={course.id}
                    className="p-3 rounded-xl border space-y-2"
                    style={{
                      backgroundColor: cardAltBg,
                      borderColor: completed ? '#10b98166' : borderCol,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold"
                            style={{ backgroundColor: `${accentColor}22`, color: accentColor }}
                          >
                            {isEn ? course.badgeEn : course.badgeAr}
                          </span>
                          {completed && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-bold inline-flex items-center gap-0.5">
                              <Award className="w-2.5 h-2.5" />
                              {isEn ? `Completed (${prog.score}%)` : `مكتملة (${prog.score}%)`}
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-[11.5px]" style={{ color: textCol }}>
                          {isEn ? course.titleEn : course.titleAr}
                        </div>
                        <p className="text-[10.5px] leading-snug mt-0.5" style={{ color: mutedCol }}>
                          {isEn ? course.descriptionEn : course.descriptionAr}
                        </p>
                      </div>
                    </div>

                    {completed && prog.keyLearnings.length > 0 && (
                      <ul className="text-[10px] space-y-0.5 px-2 py-1.5 rounded-lg border" style={{ backgroundColor: cardBg, borderColor: borderCol, color: mutedCol }}>
                        {prog.keyLearnings.slice(0, 3).map((kl, i) => (
                          <li key={i}>• {kl}</li>
                        ))}
                      </ul>
                    )}

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleRunCourse(course)}
                      className="w-full py-2 rounded-lg border font-bold text-[11px] flex items-center justify-center gap-1.5 transition hover:opacity-90 disabled:opacity-50"
                      style={
                        completed
                          ? { backgroundColor: cardBg, borderColor: borderCol, color: accentColor }
                          : { backgroundColor: accentColor, borderColor: accentColor, color: accentText }
                      }
                      data-keep-white={!completed ? 'true' : undefined}
                    >
                      {running ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <GraduationCap className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {running
                          ? isEn ? 'Training AI...' : 'جاري تدريب المساعد على الدورة...'
                          : completed
                          ? isEn ? 'Retake & Refresh Course' : 'تحديث وإعادة تدريب الدورة'
                          : isEn ? 'Enroll & Train AI' : 'بدء الدورة وتدريب المساعد'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Manual Rule Teaching Form */}
          <form
            onSubmit={handleAddManualRule}
            className="rounded-2xl border p-3.5 space-y-2.5"
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
          >
            <div className="font-bold text-xs flex items-center gap-1.5" style={{ color: textCol }}>
              <BookOpen className="w-4 h-4" style={{ color: accentColor }} />
              <span>{isEn ? 'Teach a Custom Rule / Calibration' : 'تعليم المساعد قاعدة أو معايرة يدوياً'}</span>
            </div>

            <input
              type="text"
              required
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder={isEn ? 'Rule title (e.g. SWRO HPP Pressure Calibration)' : 'عنوان القاعدة (مثال: معايرة عداد ضغط SWRO)'}
              className="w-full h-9 rounded-xl border px-3 text-xs focus:outline-none"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={manualDept}
                onChange={(e) => setManualDept(e.target.value)}
                className="h-9 rounded-xl border px-2 text-[11px] focus:outline-none"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              >
                <option value="all">{isEn ? 'All Departments' : 'جميع الأقسام'}</option>
                {operationalDepts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {getDeptDisplayName(d, lang)}
                  </option>
                ))}
              </select>

              <select
                value={manualCat}
                onChange={(e) => setManualCat(e.target.value as AiLessonCategory)}
                className="h-9 rounded-xl border px-2 text-[11px] focus:outline-none"
                style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
              >
                <option value="control_screen">{isEn ? 'Control Screen' : 'لوحة/شاشة تحكم'}</option>
                <option value="calibration">{isEn ? 'Meter Accuracy' : 'دقة ومعايرة عداد'}</option>
                <option value="cross_link">{isEn ? 'Cross-Dept Link' : 'ربط أقسام'}</option>
                <option value="fault_rule">{isEn ? 'Fault Rule' : 'تشخيص عطل'}</option>
                <option value="sop">{isEn ? 'Operating SOP' : 'تعليمات تشغيل'}</option>
              </select>
            </div>

            <textarea
              rows={2}
              required
              value={manualContent}
              onChange={(e) => setManualContent(e.target.value)}
              placeholder={
                isEn
                  ? 'Write exact instructions for the AI to follow when reading meters or diagnosing...'
                  : 'اكتب التعليمات الدقيقة للمساعد (مثال: إذا ارتفع فرق الضغط عن 1.5 بار في MMF يجب تنبيه المشغل للغسيل العكسي)...'
              }
              className="w-full rounded-xl border p-2.5 text-xs focus:outline-none"
              style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
            />

            <button
              type="submit"
              className="btn-accent w-full py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Save Rule to AI Memory' : 'حفظ القاعدة في ذاكرة المساعد'}</span>
            </button>
          </form>

          {/* Learned Rules List */}
          {aiBrain.lessons.length > 0 && (
            <div className="rounded-2xl border p-3.5 space-y-2" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
              <div className="font-bold text-xs" style={{ color: textCol }}>
                {isEn ? `AI Knowledge Base (${aiBrain.lessons.length})` : `قاعدة المعرفة المكتسبة (${aiBrain.lessons.length})`}
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {aiBrain.lessons.map((l) => (
                  <div
                    key={l.id}
                    className="p-2.5 rounded-xl border space-y-1"
                    style={{ backgroundColor: cardAltBg, borderColor: borderCol }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-[11px]" style={{ color: textCol }}>
                        {l.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAiBrain((prev) => ({
                            ...prev,
                            lessons: prev.lessons.filter((x) => x.id !== l.id),
                          }))
                        }
                        className="p-0.5 text-rose-400 hover:bg-rose-500/15 rounded shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-[10.5px] leading-relaxed" style={{ color: mutedCol }}>
                      {l.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Complete Plant Status Report & Dispatch */}
      {activeTab === 'report' && (
        <div className="space-y-3">
          <div className="rounded-2xl border p-3.5 space-y-2.5" style={{ backgroundColor: cardBg, borderColor: borderCol }}>
            <div className="font-bold text-xs flex items-center gap-1.5" style={{ color: textCol }}>
              <Zap className="w-4 h-4 text-amber-500" />
              <span>{isEn ? 'Complete Interconnected Plant Report' : 'تقرير وضع المحطة الكاملة (كل الأقسام)'}</span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: mutedCol }}>
              {isEn
                ? 'Compiles live readings, deployed tables, cross-department links, active faults & maintenance across all departments into an executive report ready to send.'
                : 'يجمع قراءات وجداول كل الأقسام ويربطها ببعض مع الأعطال والإنذارات لإصدار تقرير فوري شامل وإرساله.'}
            </p>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleGenerateStationReport}
              className="btn-accent w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow transition hover:opacity-90 disabled:opacity-55"
              style={{ backgroundColor: accentColor, color: accentText }}
              data-keep-white="true"
            >
              {busyAction === 'station_report' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {busyAction === 'station_report'
                  ? isEn ? 'Compiling Complete Plant Report...' : 'جاري تحليل المحطة وإعداد التقرير الشامل...'
                  : isEn ? 'Generate Full Plant Report Now' : 'إنشاء تقرير وضع المحطة الكاملة الآن'}
              </span>
            </button>
          </div>

          {latestReport && (
            <div
              className="rounded-2xl border p-3.5 space-y-3"
              style={{
                backgroundColor: cardBg,
                borderColor:
                  latestReport.overallStatus === 'critical'
                    ? '#e11d48'
                    : latestReport.overallStatus === 'warning'
                    ? '#f59e0b'
                    : '#10b98166',
              }}
            >
              <div className="flex items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: borderCol }}>
                <div>
                  <div className="text-xs font-black" style={{ color: textCol }}>
                    {isEn ? 'Latest Plant Status Report' : 'أحدث تقرير لوضع المحطة'}
                  </div>
                  <div className="text-[10px]" style={{ color: mutedCol }}>
                    {new Date(latestReport.generatedAt).toLocaleString()} · {latestReport.generatedBy}
                  </div>
                </div>
                <div className="text-center px-2.5 py-1 rounded-xl border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                  <div
                    className={`text-sm font-black tabular-nums ${
                      latestReport.overallStatus === 'critical'
                        ? 'text-rose-400'
                        : latestReport.overallStatus === 'warning'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {latestReport.healthScore}%
                  </div>
                  <div className="text-[9px] font-bold" style={{ color: mutedCol }}>
                    {isEn ? 'Health' : 'كفاءة المحطة'}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-xl border text-[11px] leading-relaxed" style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}>
                {latestReport.executiveSummary}
              </div>

              {latestReport.crossDepartmentLinks.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold" style={{ color: accentColor }}>
                    {isEn ? 'Cross-Department Correlations:' : 'ترابط الأقسام والقراءات:'}
                  </div>
                  <ul className="space-y-1 text-[11px]" style={{ color: textCol }}>
                    {latestReport.crossDepartmentLinks.map((item, i) => (
                      <li key={i} className="p-2 rounded-lg border" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                        • {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {latestReport.departmentSummaries.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold" style={{ color: textCol }}>
                    {isEn ? 'Department Breakdown:' : 'ملخص وضع كل قسم:'}
                  </div>
                  <div className="space-y-1.5">
                    {latestReport.departmentSummaries.map((ds, i) => (
                      <div key={i} className="p-2 rounded-xl border space-y-0.5" style={{ backgroundColor: cardAltBg, borderColor: borderCol }}>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                          <span style={{ color: textCol }}>{ds.departmentName}</span>
                          <span
                            className={`text-[9.5px] ${
                              ds.status === 'critical'
                                ? 'text-rose-400'
                                : ds.status === 'warning'
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {ds.status === 'critical'
                              ? isEn ? 'Critical' : 'حرج'
                              : ds.status === 'warning'
                              ? isEn ? 'Warning' : 'تحذير'
                              : isEn ? 'Normal' : 'طبيعي'}
                          </span>
                        </div>
                        <div className="text-[10.5px] font-mono" style={{ color: accentColor }}>
                          {ds.keyMetrics}
                        </div>
                        <div className="text-[10.5px]" style={{ color: mutedCol }}>
                          {ds.note}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {latestReport.criticalAlerts.length > 0 && (
                <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 space-y-1 text-[11px] text-rose-300">
                  <div className="font-bold text-rose-400">
                    {isEn ? 'Priority Faults & Alerts:' : 'الأعطال والتنبيهات العاجلة:'}
                  </div>
                  {latestReport.criticalAlerts.map((a, i) => (
                    <div key={i}>• {a}</div>
                  ))}
                </div>
              )}

              {latestReport.recommendations.length > 0 && (
                <div className="p-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 space-y-1 text-[11px] text-emerald-300">
                  <div className="font-bold text-emerald-400">
                    {isEn ? 'Recommended Actions:' : 'التوصيات التشغيلية الفورية:'}
                  </div>
                  {latestReport.recommendations.map((r, i) => (
                    <div key={i}>✓ {r}</div>
                  ))}
                </div>
              )}

              {/* Dispatch / Send Actions */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const summary = `[${isEn ? 'Plant Report' : 'تقرير وضع المحطة'} · ${latestReport.healthScore}%] ${latestReport.executiveSummary.slice(0, 320)}`;
                    const lvl = latestReport.overallStatus === 'normal' ? 'info' : latestReport.overallStatus;
                    onDispatchReportAlert(summary, lvl);
                    onUpdateAiBrain((prev) => ({
                      ...prev,
                      reports: prev.reports.map((r) =>
                        r.id === latestReport.id ? { ...r, dispatchedToApp: true } : r
                      ),
                    }));
                    showToast(
                      isEn
                        ? 'Plant Report broadcasted inside app alerts!'
                        : 'تم إرسال تقرير وضع المحطة لجميع المستخدمين في التنبيهات!'
                    );
                  }}
                  className="btn-accent py-2 px-2 rounded-xl font-bold text-[10.5px] flex items-center justify-center gap-1 shadow"
                  style={{ backgroundColor: accentColor, color: accentText }}
                  data-keep-white="true"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Broadcast in App' : 'إرسال بتطبيق المحطة'}</span>
                </button>

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(formatStationReportText(latestReport, lang))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10.5px] flex items-center justify-center gap-1 shadow"
                  data-keep-white="true"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Send WhatsApp' : 'إرسال عبر واتساب'}</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleCopyReport(latestReport)}
                  className="py-2 px-2 rounded-xl border font-bold text-[10.5px] flex items-center justify-center gap-1"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                >
                  <ClipboardCopy className="w-3.5 h-3.5" style={{ color: accentColor }} />
                  <span>
                    {copiedReportId === latestReport.id
                      ? isEn ? 'Copied!' : 'تم النسخ ✓'
                      : isEn ? 'Copy Report' : 'نسخ التقرير'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadTxtReport(latestReport)}
                  className="py-2 px-2 rounded-xl border font-bold text-[10.5px] flex items-center justify-center gap-1"
                  style={{ backgroundColor: cardAltBg, borderColor: borderCol, color: textCol }}
                >
                  <FileText className="w-3.5 h-3.5" style={{ color: accentColor }} />
                  <span>{isEn ? 'Download File' : 'حفظ كملف'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
