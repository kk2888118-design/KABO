import express from 'express';
import http from 'http';
import { fileURLToPath } from 'url';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  const PORT = 3000;

  // Lazy Gemini API client initialization so missing key never affects server boot
  let aiClient: GoogleGenAI | null = null;
  const getAiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY || '';
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }
    if (!aiClient) {
      aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return aiClient;
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'running' });
  });

  // =====================================================================
  // Real-Time Emergency Siren Broadcast (Server-Authoritative via SSE)
  // =====================================================================
  interface ServerSirenBroadcast {
    id: string;
    message: string;
    severity: 'emergency' | 'warning' | 'announcement';
    senderName: string;
    senderRole: string;
    senderId: string;
    triggeredAt: string;
    active: boolean;
    stoppedBy?: string;
    stoppedAt?: string;
  }

  let activeSiren: ServerSirenBroadcast | null = null;
  let sirenHistory: ServerSirenBroadcast[] = [];
  const sirenClients = new Set<express.Response>();

  const broadcastSirenEvent = (eventName: string, payload: unknown) => {
    const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sirenClients) {
      try {
        client.write(data);
      } catch {
        sirenClients.delete(client);
      }
    }
  };

  app.get('/api/siren/current', (_req, res) => {
    res.json({ activeSiren, history: sirenHistory });
  });

  app.get('/api/siren/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sirenClients.add(res);
    res.write(`event: init\ndata: ${JSON.stringify({ activeSiren, history: sirenHistory })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sirenClients.delete(res);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sirenClients.delete(res);
    });
  });

  app.post('/api/siren/trigger', (req, res) => {
    const { id, triggeredAt, message, severity, senderName, senderRole, senderId } = req.body || {};
    const cleanMsg = typeof message === 'string' ? message.trim() : '';
    if (!cleanMsg) {
      return res.status(400).json({ error: 'Message is required' });
    }
    const validSeverity: ServerSirenBroadcast['severity'] =
      severity === 'warning' || severity === 'announcement' ? severity : 'emergency';
    const cleanId =
      typeof id === 'string' && /^[a-zA-Z0-9_\-]{6,80}$/.test(id.trim())
        ? id.trim()
        : `siren-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanTriggeredAt =
      typeof triggeredAt === 'string' && triggeredAt.trim().length <= 64 && !Number.isNaN(Date.parse(triggeredAt))
        ? triggeredAt.trim()
        : new Date().toISOString();

    const siren: ServerSirenBroadcast = {
      id: cleanId,
      message: cleanMsg.slice(0, 600),
      severity: validSeverity,
      senderName: typeof senderName === 'string' && senderName.trim() ? senderName.trim().slice(0, 120) : 'Plant Manager',
      senderRole: typeof senderRole === 'string' && senderRole.trim() ? senderRole.trim().slice(0, 64) : 'manager',
      senderId: typeof senderId === 'string' ? senderId.slice(0, 128) : '',
      triggeredAt: cleanTriggeredAt,
      active: true,
    };

    activeSiren = siren;
    sirenHistory = [siren, ...sirenHistory].slice(0, 30);
    broadcastSirenEvent('siren:triggered', { activeSiren: siren, history: sirenHistory });
    res.json({ ok: true, activeSiren: siren });
  });

  app.post('/api/siren/stop', (req, res) => {
    const { stoppedBy } = req.body || {};
    const stoppedAt = new Date().toISOString();
    const who = typeof stoppedBy === 'string' && stoppedBy.trim() ? stoppedBy.trim() : 'Manager';
    if (activeSiren) {
      const updated: ServerSirenBroadcast = {
        ...activeSiren,
        active: false,
        stoppedBy: who,
        stoppedAt,
      };
      sirenHistory = sirenHistory.map((s) => (s.id === updated.id ? updated : s));
    }
    activeSiren = null;
    broadcastSirenEvent('siren:stopped', { stoppedBy: who, stoppedAt, history: sirenHistory });
    res.json({ ok: true });
  });

  // =====================================================================
  // Shared General Settings: Active Launcher Preset (1..50)
  // =====================================================================
  let globalLauncherId = 1;

  app.get('/api/settings/launcher', (_req, res) => {
    res.json({ launcherId: globalLauncherId });
  });

  app.post('/api/settings/launcher', (req, res) => {
    const raw = Number(req.body?.launcherId);
    if (!Number.isInteger(raw) || raw < 1 || raw > 50) {
      return res.status(400).json({ error: 'launcherId must be an integer between 1 and 50' });
    }
    globalLauncherId = raw;
    res.json({ ok: true, launcherId: globalLauncherId });
  });

  // API: AI Meter Image Analysis (Schema-aware extraction + automatic fault detection)
  app.post('/api/gemini/analyze-image', async (req, res) => {
    try {
      const {
        image,
        department,
        departmentId,
        meterType,
        unitCount,
        selectedUnit,
        tableTitle,
        tableFields,
        thresholds,
        aiKnowledgeContext,
        lang,
      } = req.body || {};

      if (!image || typeof image !== 'string') {
        return res.status(400).json({ error: 'No image provided' });
      }

      // Extract base64 payload and MIME type cleanly (supports jpeg, png, webp, heic, etc.)
      const dataUrlMatch = image.match(/^data:([^;]+);base64,(.+)$/s);
      const mimeType = dataUrlMatch?.[1]?.trim() || 'image/jpeg';
      const base64Data = (dataUrlMatch?.[2] || image.replace(/^data:[^;]+;base64,/, '')).trim();

      if (!base64Data) {
        return res.status(400).json({ error: 'Invalid image payload' });
      }

      const targetLang = lang === 'en' ? 'en' : 'ar';
      const safeFields = Array.isArray(tableFields)
        ? tableFields
            .filter((f: any) => f && typeof f.key === 'string' && typeof f.label === 'string')
            .slice(0, 60)
            .map((f: any) => ({
              key: f.key,
              label: f.label,
              unit: typeof f.unit === 'string' ? f.unit : '',
              type: f.type === 'text' ? 'text' : 'number',
              min: typeof f.min === 'number' ? f.min : undefined,
              max: typeof f.max === 'number' ? f.max : undefined,
            }))
        : [];

      const analyzeSchema = {
        type: 'object',
        properties: {
          detectedUnitIndex: { type: 'integer' },
          detectedMeters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                value: { type: 'string' },
                numericValue: { type: 'number' },
                hasNumericValue: { type: 'boolean' },
                unit: { type: 'string' },
                matchedFieldKey: { type: 'string' },
                confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                status: { type: 'string', enum: ['normal', 'warning', 'critical'] },
                reason: { type: 'string' },
              },
              required: [
                'label',
                'value',
                'hasNumericValue',
                'unit',
                'matchedFieldKey',
                'confidence',
                'status',
                'reason',
              ],
            },
          },
          mappedFields: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                fieldKey: { type: 'string' },
                value: { type: 'string' },
                numericValue: { type: 'number' },
                hasNumericValue: { type: 'boolean' },
                unit: { type: 'string' },
              },
              required: ['fieldKey', 'value', 'hasNumericValue', 'unit'],
            },
          },
          standardReadings: {
            type: 'object',
            properties: {
              pressure: { type: 'string' },
              flow: { type: 'string' },
              tds: { type: 'string' },
              ph: { type: 'string' },
              temperature: { type: 'string' },
              power: { type: 'string' },
              recovery: { type: 'string' },
            },
            required: ['pressure', 'flow', 'tds', 'ph', 'temperature', 'power', 'recovery'],
          },
          status: { type: 'string', enum: ['normal', 'warning', 'critical'] },
          faults: { type: 'array', items: { type: 'string' } },
          recommendedWorkOrderTitle: { type: 'string' },
          notes: { type: 'string' },
          recommendations: { type: 'string' },
        },
        required: [
          'detectedUnitIndex',
          'detectedMeters',
          'mappedFields',
          'standardReadings',
          'status',
          'faults',
          'recommendedWorkOrderTitle',
          'notes',
          'recommendations',
        ],
      };

      const trainedRulesText = Array.isArray(aiKnowledgeContext?.learnedRules) && aiKnowledgeContext.learnedRules.length > 0
        ? aiKnowledgeContext.learnedRules
            .slice(0, 20)
            .map((r: any) => `- [${r.category || 'rule'}] ${r.title}: ${r.rule}`)
            .join('\n')
        : 'None';

      const trainedScreensText = Array.isArray(aiKnowledgeContext?.controlScreenProfiles) && aiKnowledgeContext.controlScreenProfiles.length > 0
        ? JSON.stringify(aiKnowledgeContext.controlScreenProfiles.slice(0, 8))
        : 'None';

      const systemInstruction = `You are the senior instrumentation & reliability engineer for the RO. KABO seawater/brackish desalination plant.
Your task is to inspect photos of analog gauges, digital transmitters, flowmeters, chemical dosing pumps, electrical panels, or PLC/HMI screens, accurately extract EVERY visible reading, map values to the provided department table fields, and immediately detect ANY faults, errors, alarms, physical damage, or out-of-range conditions.

Rules:
1. NEVER invent or guess numbers you cannot read. If a gauge/display is blurry, blank, or unpowered, flag it clearly in "faults" and omit uncertain values or mark confidence "low".
2. Carefully read dial needles (watch units: bar vs psi vs MPa, m3/h vs L/min, ppm vs uS/cm) and HMI/PLC screen tags. Always verify decimal dots on 7-segment displays and distinguish Setpoint (SV) vs actual Process Value (PV).
3. Map every extracted value to the best matching item from "tableFields" using its exact "fieldKey" in BOTH "mappedFields" and "detectedMeters[].matchedFieldKey" (use "" if no field in tableFields fits).
4. In "standardReadings", put clean numeric strings (e.g. "58.4") for any detected main metrics, or "" if not shown in the image.
5. Check carefully for faults/anomalies:
   - Out-of-range values compared to "tableFields[].min/max" or plant "thresholds".
   - Red alarm banners, warning lamps, tripped breakers, VFD fault codes (e.g. E04, OC, OV, OL, TRIP), broken glass, stuck needle, cavitation/vibration signs, water/chemical leaks, zero flow with pump running, high differential pressure (DP).
   - List every fault concisely in "faults" (${targetLang === 'en' ? 'in English' : 'in Arabic'}) and set "status" to "critical" for alarms/trips/severe hazards or "warning" for borderline anomalies.
6. If the equipment label in the photo indicates a specific unit/train/pump number between 1 and ${Number(unitCount) || 1}, set "detectedUnitIndex" to that integer; otherwise set 0.
7. Strictly apply the operator-taught Control Screen Profiles and Plant Calibration Rules provided below if they match the screen/gauge in the photo!
8. Write "notes", "recommendations", "faults", and "recommendedWorkOrderTitle" clearly in ${targetLang === 'en' ? 'English' : 'Arabic'}.

Learned Plant Rules & Calibrations:
${trainedRulesText}

Learned Control Screen / Panel Profiles:
${trainedScreensText}`;

      const contextPayload = {
        department: department || 'General',
        departmentId: departmentId || '',
        meterType: meterType || 'Gauge / Meter',
        unitCount: Number(unitCount) || 1,
        selectedUnit: selectedUnit ?? null,
        tableTitle: tableTitle || '',
        tableFields: safeFields,
        thresholds: thresholds || {},
      };

      const userText = `Analyze this desalination plant meter/equipment/screen photo and extract all readings for the active department table.\nContext JSON:\n${JSON.stringify(contextPayload)}`;

      const ai = getAiClient();
      const extractTextFromInteraction = (interaction: any) => {
        if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
          return interaction.output_text;
        }
        let textOut = '';
        const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
        for (const step of steps) {
          if (step?.type === 'model_output') {
            const parts = Array.isArray(step?.content) ? step.content : [];
            for (const part of parts) {
              if (part?.type === 'text' && typeof part.text === 'string') {
                textOut += part.text;
              }
            }
          }
        }
        if (!textOut && Array.isArray(interaction?.outputs)) {
          for (const out of interaction.outputs) {
            if (out?.type === 'text' && typeof out.text === 'string') {
              textOut += out.text;
            }
          }
        }
        return textOut;
      };

      const parseStrictJson = (rawText: string) => {
        let cleaned = (rawText || '{}')
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          cleaned = cleaned.slice(firstBrace, lastBrace + 1);
        }
        return JSON.parse(cleaned);
      };

      let parsed: any = null;
      let lastErr: any = null;

      for (const modelName of ['gemini-3.5-flash-lite', 'gemini-helium']) {
        try {
          const interaction = await (ai.interactions as any).create({
            model: modelName,
            input: [
              { type: 'image', mime_type: mimeType, data: base64Data },
              { type: 'text', text: userText },
            ],
            system_instruction: systemInstruction,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: analyzeSchema,
            },
            store: false,
          });
          const rawOut = extractTextFromInteraction(interaction);
          parsed = parseStrictJson(rawOut);
          if (parsed && typeof parsed === 'object') break;
        } catch (err: any) {
          lastErr = err;
          console.warn(`analyze-image attempt with ${modelName} failed:`, err?.status || err?.message);
        }
      }

      if (!parsed || typeof parsed !== 'object') {
        throw lastErr || new Error('Failed to parse AI meter inspection response');
      }

      const toNumOrNull = (v: unknown): number | null => {
        if (typeof v === 'number' && Number.isFinite(v)) return v;
        if (typeof v === 'string') {
          const cleaned = v.replace(/,/g, '').trim();
          if (!cleaned) return null;
          const n = Number(cleaned);
          return Number.isFinite(n) ? n : null;
        }
        return null;
      };

      const sr = parsed.standardReadings || {};
      const normalized = {
        detectedUnitIndex:
          Number.isInteger(Number(parsed.detectedUnitIndex)) && Number(parsed.detectedUnitIndex) > 0
            ? Number(parsed.detectedUnitIndex)
            : null,
        detectedMeters: Array.isArray(parsed.detectedMeters) ? parsed.detectedMeters : [],
        mappedFields: Array.isArray(parsed.mappedFields) ? parsed.mappedFields : [],
        readings: {
          pressure: toNumOrNull(sr.pressure),
          flow: toNumOrNull(sr.flow),
          tds: toNumOrNull(sr.tds),
          ph: toNumOrNull(sr.ph),
          temperature: toNumOrNull(sr.temperature),
          power: toNumOrNull(sr.power),
          recovery: toNumOrNull(sr.recovery),
        },
        status:
          parsed.status === 'critical' || parsed.status === 'warning' ? parsed.status : 'normal',
        faults: Array.isArray(parsed.faults)
          ? parsed.faults.filter((f: unknown): f is string => typeof f === 'string' && Boolean(f.trim()))
          : [],
        recommendedWorkOrderTitle:
          typeof parsed.recommendedWorkOrderTitle === 'string'
            ? parsed.recommendedWorkOrderTitle.trim()
            : '',
        notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : '',
        recommendations:
          typeof parsed.recommendations === 'string' ? parsed.recommendations.trim() : '',
      };

      res.json(normalized);
    } catch (err: any) {
      console.error('Gemini image analysis error:', err);
      const status = Number(err?.status) >= 400 && Number(err?.status) < 600 ? Number(err.status) : 500;
      const rawMsg = typeof err?.message === 'string' ? err.message : '';
      const friendlyMsg =
        status === 429
          ? 'تم الوصول للحد المؤقت لطلبات الذكاء الاصطناعي، يرجى المحاولة بعد قليل.'
          : rawMsg.includes('GEMINI_API_KEY')
          ? 'مفتاح Gemini API غير مفعّل في الخادم.'
          : rawMsg || 'Failed to analyze image';
      res.status(status).json({ error: friendlyMsg });
    }
  });

  // API: AI Table Generator for Design Department
  app.post('/api/gemini/generate-table', async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'No prompt provided' });
      }

      const systemInstruction = `You are an expert water desalination plant senior design engineer. Based on the user prompt, generate a COMPLETE structured engineering table schema in Arabic that includes EVERY SINGLE column, parameter, and row requested by the user (do not omit, summarize, or truncate anything).
If the user asks for a daily parameter matrix (parameters as rows, units, and time slots as columns), set "entryMode": "rows", put the parameter name column first, the unit column second (if applicable), and set "paramColId" and "unitColId".
Otherwise (each reading as a new row with columns for each measurement), set "entryMode": "columns".
Return a strict JSON object with:
{
  "title": "Table title in Arabic",
  "entryMode": "columns" | "rows",
  "paramColId": "col_1 or null",
  "unitColId": "col_2 or null",
  "columns": [
    { "id": "col_1", "name": "Column name", "type": "number" | "text", "formula": "optional formula using column IDs like col_2 - col_3, or null" }
  ],
  "rows": [
    { "col_1": "value", "col_2": 123 }
  ]
}
Every row object MUST contain keys for all column IDs. Only output valid JSON.`;

      const response = await getAiClient().models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      });

      const responseText = response.text || '{}';
      const cleanedJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);
      res.json(parsed);
    } catch (err: any) {
      console.error('Gemini generate table error:', err);
      res.status(500).json({ error: err.message || 'Failed to generate table' });
    }
  });

  // API: AI Plant Assistant Chat & Diagnostics (Cross-Department Aware + Trained Knowledge)
  app.post('/api/gemini/chat', async (req, res) => {
    try {
      const { message, contextData, attachment } = req.body || {};
      const systemInstruction = `You are RO. KABO AI Plant Supervisor, an expert senior AI engineer for water desalination plants (Intake, MMF, BWRO, SWRO, Chemical/Samry, EDI & MB, Maintenance, Electrical/Power, Finance, Design).
You understand how ALL departments and readings connect across the plant (Intake -> MMF -> Chemical Dosing -> BWRO/SWRO -> Energy SEC -> Product Water).
Always consult the live cross-department snapshot and the operator-taught rules/control-screen profiles inside Plant Context to answer with real plant numbers and verified engineering accuracy.
You can analyze attached photos of analog/digital meters, PLC/HMI control panels, piping, lab reports, and technical documents. Give clear, concise, actionable answers in Arabic (or English if prompted in English).`;

      const userText = typeof message === 'string' && message.trim()
        ? message.trim()
        : (attachment ? `يرجى فحص وتحليل الملف المرفق: ${attachment.fileName || 'file'} وتقديم التقرير الفني والملاحظات التشغيلية.` : 'مرحباً، كيف يمكنك مساعدتي اليوم؟');

      const inputBlocks: any[] = [];
      if (attachment && typeof attachment.data === 'string') {
        const dataUrlMatch = attachment.data.match(/^data:([^;]+);base64,(.+)$/s);
        const mime = dataUrlMatch?.[1]?.trim() || (typeof attachment.mimeType === 'string' && attachment.mimeType.trim()) || 'image/jpeg';
        const cleanBase64 = (dataUrlMatch?.[2] || attachment.data.replace(/^data:[^;]+;base64,/, '')).trim();
        if (cleanBase64) {
          inputBlocks.push({
            type: mime.startsWith('image/') ? 'image' : 'document',
            mime_type: mime,
            data: cleanBase64,
          });
        }
      }
      inputBlocks.push({
        type: 'text',
        text: `Live Cross-Plant & Trained Knowledge Context:\n${JSON.stringify(contextData || {})}\n\nUser Query:\n${userText}`,
      });

      const ai = getAiClient();
      const extractChatText = (interaction: any): string => {
        if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
          return interaction.output_text.trim();
        }
        let out = '';
        const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
        for (const step of steps) {
          if (step?.type === 'model_output') {
            for (const part of step?.content || []) {
              if (part?.type === 'text' && typeof part.text === 'string') out += part.text;
            }
          }
        }
        return out.trim();
      };

      let reply = '';
      let lastErr: any = null;
      for (const modelName of ['gemini-helium', 'gemini-3.5-flash-lite']) {
        try {
          const interaction = await (ai.interactions as any).create({
            model: modelName,
            input: inputBlocks,
            system_instruction: systemInstruction,
            store: false,
          });
          reply = extractChatText(interaction);
          if (reply) break;
        } catch (err: any) {
          lastErr = err;
          console.warn(`chat attempt with ${modelName} failed:`, err?.status || err?.message);
        }
      }

      if (!reply && lastErr) throw lastErr;
      res.json({ reply: reply || 'عذراً، لم أتمكن من معالجة الطلب.' });
    } catch (err: any) {
      console.error('Gemini chat error:', err);
      const status = Number(err?.status) >= 400 && Number(err?.status) < 600 ? Number(err.status) : 500;
      res.status(status).json({ error: err?.message || 'Chat error' });
    }
  });

  // API: Industrial AI Training Studio (Courses, Self-Learning from Plant Data, Control Panel Vision Study)
  app.post('/api/gemini/ai-train', async (req, res) => {
    try {
      const {
        mode,
        course,
        plantSnapshot,
        aiKnowledgeContext,
        image,
        screenName,
        departmentId,
        departmentName,
        operatorExplanation,
        tableFields,
        lang,
      } = req.body || {};

      const targetLang = lang === 'en' ? 'en' : 'ar';
      const ai = getAiClient();

      const extractJsonFromInteraction = (interaction: any) => {
        let textOut =
          typeof interaction?.output_text === 'string' && interaction.output_text.trim()
            ? interaction.output_text
            : '';
        if (!textOut && Array.isArray(interaction?.steps)) {
          for (const step of interaction.steps) {
            if (step?.type === 'model_output') {
              for (const part of step?.content || []) {
                if (part?.type === 'text' && typeof part.text === 'string') textOut += part.text;
              }
            }
          }
        }
        let cleaned = (textOut || '{}')
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          cleaned = cleaned.slice(firstBrace, lastBrace + 1);
        }
        return JSON.parse(cleaned);
      };

      if (mode === 'study_screen') {
        if (!image || typeof image !== 'string') {
          return res.status(400).json({ error: 'Control screen photo is required' });
        }
        const dataUrlMatch = image.match(/^data:([^;]+);base64,(.+)$/s);
        const mimeType = dataUrlMatch?.[1]?.trim() || 'image/jpeg';
        const base64Data = (dataUrlMatch?.[2] || image.replace(/^data:[^;]+;base64,/, '')).trim();
        if (!base64Data) {
          return res.status(400).json({ error: 'Invalid screen image payload' });
        }

        const screenSchema = {
          type: 'object',
          properties: {
            screenName: { type: 'string' },
            accuracyScore: { type: 'integer' },
            visualNotes: { type: 'string' },
            calibrationHints: { type: 'string' },
            detectedTags: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  tag: { type: 'string' },
                  meaning: { type: 'string' },
                  targetField: { type: 'string' },
                  lastValue: { type: 'string' },
                  unit: { type: 'string' },
                  normalRange: { type: 'string' },
                },
                required: ['tag', 'meaning', 'targetField', 'lastValue', 'unit', 'normalRange'],
              },
            },
            learnedRuleTitle: { type: 'string' },
            learnedRuleContent: { type: 'string' },
          },
          required: [
            'screenName',
            'accuracyScore',
            'visualNotes',
            'calibrationHints',
            'detectedTags',
            'learnedRuleTitle',
            'learnedRuleContent',
          ],
        };

        const sys = `You are the RO. KABO AI Vision & Control Panel Trainee learning to read the plant's exact PLC / HMI / SCADA control screens and analog/digital instrument panels accurately.
Study the uploaded panel/screen image along with the human engineer's explanation and department table fields.
Extract EVERY visible screen widget, tag, indicator, dial, or numeric readout into "detectedTags" with exact tag name, engineering meaning, matching "targetField" key (if any in tableFields), currently visible "lastValue", unit, and safe "normalRange".
Write clear visual & calibration hints so future scans of this same control screen extract 100% accurate readings without decimal or unit confusion. Output in ${targetLang === 'en' ? 'English' : 'Arabic'}.`;

        const promptText = `Study & memorize this control panel / HMI screen for department "${departmentName || departmentId || 'General'}".
Screen label: ${screenName || 'Control Screen'}
Operator explanation / notes: ${operatorExplanation || 'None provided — inspect tags & gauges carefully'}
Department tableFields for mapping: ${JSON.stringify(Array.isArray(tableFields) ? tableFields.slice(0, 40) : [])}`;

        let parsed: any = null;
        let lastErr: any = null;
        for (const modelName of ['gemini-3.5-flash-lite', 'gemini-helium']) {
          try {
            const interaction = await (ai.interactions as any).create({
              model: modelName,
              input: [
                { type: 'image', mime_type: mimeType, data: base64Data },
                { type: 'text', text: promptText },
              ],
              system_instruction: sys,
              response_format: { type: 'text', mime_type: 'application/json', schema: screenSchema },
              store: false,
            });
            parsed = extractJsonFromInteraction(interaction);
            if (parsed && Array.isArray(parsed.detectedTags)) break;
          } catch (err: any) {
            lastErr = err;
          }
        }
        if (!parsed) throw lastErr || new Error('Failed to study control screen');
        return res.json(parsed);
      }

      if (mode === 'course') {
        if (!course || !course.title) {
          return res.status(400).json({ error: 'Course definition is required' });
        }
        const courseSchema = {
          type: 'object',
          properties: {
            score: { type: 'integer' },
            summary: { type: 'string' },
            keyLearnings: { type: 'array', items: { type: 'string' } },
            rules: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  departmentId: { type: 'string' },
                  content: { type: 'string' },
                },
                required: ['title', 'departmentId', 'content'],
              },
            },
          },
          required: ['score', 'summary', 'keyLearnings', 'rules'],
        };

        const sys = `You are the RO. KABO AI Assistant completing a rigorous industrial desalination & instrumentation training course.
Synthesize the course syllabus together with this specific plant's live departments and tables into concrete operational rules, calibration guidelines, and cross-department diagnostic checks. Output in ${targetLang === 'en' ? 'English' : 'Arabic'}.`;

        const promptText = `Complete Course: ${course.title}
Focus Category: ${course.focusCategory}
Syllabus: ${course.syllabus}
Plant Departments & Metrics Snapshot: ${JSON.stringify(plantSnapshot || {})}
Return score (90-100), summary, 3-5 concise keyLearnings, and 2-3 reusable engineering rules (with valid departmentId from snapshot or "all").`;

        let parsed: any = null;
        let lastErr: any = null;
        for (const modelName of ['gemini-3.5-flash-lite', 'gemini-helium']) {
          try {
            const interaction = await (ai.interactions as any).create({
              model: modelName,
              input: promptText,
              system_instruction: sys,
              response_format: { type: 'text', mime_type: 'application/json', schema: courseSchema },
              store: false,
            });
            parsed = extractJsonFromInteraction(interaction);
            if (parsed && Array.isArray(parsed.rules)) break;
          } catch (err: any) {
            lastErr = err;
          }
        }
        if (!parsed) throw lastErr || new Error('Failed to complete AI course');
        return res.json(parsed);
      }

      // Default mode === 'self_learn': autonomous analysis of all connected plant data
      const selfLearnSchema = {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          crossLinksDiscovered: { type: 'array', items: { type: 'string' } },
          learnedLessons: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                category: { type: 'string', enum: ['control_screen', 'calibration', 'cross_link', 'fault_rule', 'sop'] },
                departmentId: { type: 'string' },
                content: { type: 'string' },
              },
              required: ['title', 'category', 'departmentId', 'content'],
            },
          },
        },
        required: ['summary', 'crossLinksDiscovered', 'learnedLessons'],
      };

      const sys = `You are the RO. KABO Autonomous Industrial AI Brain performing self-learning across ALL plant departments, tables, alerts, and readings.
Discover real operational baselines, cross-department cause-and-effect links (MMF -> Chemical -> BWRO/SWRO -> Energy -> Product), recurring fault signatures, and reading validation rules directly from the provided live plant data. Output strictly in ${targetLang === 'en' ? 'English' : 'Arabic'}.`;

      const promptText = `Analyze live plant data and extract 3-5 high-value self-learned lessons connecting all departments and improving meter reading accuracy.
Live Plant Snapshot: ${JSON.stringify(plantSnapshot || {})}
Existing Knowledge: ${JSON.stringify(aiKnowledgeContext || {})}`;

      let parsed: any = null;
      let lastErr: any = null;
      for (const modelName of ['gemini-3.5-flash-lite', 'gemini-helium']) {
        try {
          const interaction = await (ai.interactions as any).create({
            model: modelName,
            input: promptText,
            system_instruction: sys,
            response_format: { type: 'text', mime_type: 'application/json', schema: selfLearnSchema },
            store: false,
          });
          parsed = extractJsonFromInteraction(interaction);
          if (parsed && Array.isArray(parsed.learnedLessons)) break;
        } catch (err: any) {
          lastErr = err;
        }
      }
      if (!parsed) throw lastErr || new Error('Self-learning cycle failed');
      res.json(parsed);
    } catch (err: any) {
      console.error('Gemini ai-train error:', err);
      const status = Number(err?.status) >= 400 && Number(err?.status) < 600 ? Number(err.status) : 500;
      res.status(status).json({ error: err?.message || 'AI training error' });
    }
  });

  // API: Complete Interconnected Plant Status Report
  app.post('/api/gemini/station-report', async (req, res) => {
    try {
      const { plantSnapshot, correlations, aiKnowledgeContext, lang } = req.body || {};
      const targetLang = lang === 'en' ? 'en' : 'ar';
      const ai = getAiClient();

      const reportSchema = {
        type: 'object',
        properties: {
          overallStatus: { type: 'string', enum: ['normal', 'warning', 'critical'] },
          healthScore: { type: 'integer' },
          executiveSummary: { type: 'string' },
          crossDepartmentLinks: { type: 'array', items: { type: 'string' } },
          departmentSummaries: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                departmentId: { type: 'string' },
                departmentName: { type: 'string' },
                status: { type: 'string', enum: ['normal', 'warning', 'critical'] },
                keyMetrics: { type: 'string' },
                note: { type: 'string' },
              },
              required: ['departmentId', 'departmentName', 'status', 'keyMetrics', 'note'],
            },
          },
          criticalAlerts: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'overallStatus',
          'healthScore',
          'executiveSummary',
          'crossDepartmentLinks',
          'departmentSummaries',
          'criticalAlerts',
          'recommendations',
        ],
      };

      const sys = `You are the Chief Desalination Plant AI Director for RO. KABO.
Generate a complete, executive, data-accurate Plant Status Report linking ALL plant departments together (Intake, MMF, BWRO, SWRO, Chemical Dosing, Electrical/Energy, Maintenance, Alerts, Work Orders).
Base EVERY number strictly on the provided live plantSnapshot (do not invent readings; say "لا توجد قراءة حديثة" / "No recent reading" if a department has no logged numbers yet).
Identify cross-stage cause-and-effect impacts, grade overall plant healthScore (0-100), summarize every department, list priority faults, and give concrete actionable recommendations. Write strictly in ${targetLang === 'en' ? 'English' : 'Arabic'}.`;

      const promptText = `Generate Complete Plant Status Report from this live snapshot:
Plant Snapshot: ${JSON.stringify(plantSnapshot || {})}
Deterministic Stage Links: ${JSON.stringify(correlations || [])}
Trained AI Knowledge: ${JSON.stringify(aiKnowledgeContext || {})}`;

      const extractReportJson = (interaction: any) => {
        let textOut =
          typeof interaction?.output_text === 'string' && interaction.output_text.trim()
            ? interaction.output_text
            : '';
        if (!textOut && Array.isArray(interaction?.steps)) {
          for (const step of interaction.steps) {
            if (step?.type === 'model_output') {
              for (const part of step?.content || []) {
                if (part?.type === 'text' && typeof part.text === 'string') textOut += part.text;
              }
            }
          }
        }
        let cleaned = (textOut || '{}')
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          cleaned = cleaned.slice(firstBrace, lastBrace + 1);
        }
        return JSON.parse(cleaned);
      };

      let parsed: any = null;
      let lastErr: any = null;
      for (const modelName of ['gemini-helium', 'gemini-3.5-flash-lite']) {
        try {
          const interaction = await (ai.interactions as any).create({
            model: modelName,
            input: promptText,
            system_instruction: sys,
            response_format: { type: 'text', mime_type: 'application/json', schema: reportSchema },
            store: false,
          });
          parsed = extractReportJson(interaction);
          if (parsed && typeof parsed.executiveSummary === 'string') break;
        } catch (err: any) {
          lastErr = err;
          console.warn(`station-report attempt with ${modelName} failed:`, err?.status || err?.message);
        }
      }

      if (!parsed) throw lastErr || new Error('Failed to generate station report');
      res.json(parsed);
    } catch (err: any) {
      console.error('Gemini station-report error:', err);
      const status = Number(err?.status) >= 400 && Number(err?.status) < 600 ? Number(err.status) : 500;
      res.status(status).json({ error: err?.message || 'Station report error' });
    }
  });

  // API: Dedicated AI Book Discovery & Fetching Assistant for Public Library
  app.post('/api/gemini/fetch-books', async (req, res) => {
    try {
      const { query, category, count, language, existingTitles } = req.body || {};
      const cleanQuery = typeof query === 'string' ? query.trim() : '';
      const cleanCategory = typeof category === 'string' ? category.trim() : '';
      const targetLang = language === 'en' ? 'en' : 'ar';
      const requestedCount = Math.min(8, Math.max(1, Number(count) || 4));
      const existingList = Array.isArray(existingTitles)
        ? existingTitles.filter((t): t is string => typeof t === 'string').slice(0, 40)
        : [];

      if (!cleanQuery && !cleanCategory) {
        return res.status(400).json({ error: 'Search query or category is required' });
      }

      const ai = getAiClient();
      const COVER_PALETTE = [
        'from-cyan-700 to-blue-900',
        'from-emerald-700 to-teal-900',
        'from-amber-700 to-orange-900',
        'from-indigo-700 to-violet-900',
        'from-rose-700 to-red-900',
        'from-slate-700 to-zinc-900',
      ];

      const booksSchema = {
        type: 'object',
        properties: {
          assistantMessage: { type: 'string' },
          books: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                author: { type: 'string' },
                category: { type: 'string' },
                pages: { type: 'integer' },
                summary: { type: 'string' },
                content: { type: 'string' },
                tags: { type: 'array', items: { type: 'string' } },
                externalUrl: { type: 'string' },
                coverColor: { type: 'string' },
              },
              required: ['title', 'author', 'category', 'pages', 'summary', 'content', 'tags', 'externalUrl', 'coverColor'],
            },
          },
        },
        required: ['assistantMessage', 'books'],
      };

      const systemInstruction = `You are "مساعد مكتبتي الذكي" (Maktabti Smart Librarian), an expert technical librarian specializing in water desalination (SWRO, BWRO, MMF, EDI, CIP, energy recovery, water chemistry, instrumentation, industrial electrical systems, and HSE).
Your job is to recommend real, authoritative engineering books, standard technical manuals, manufacturer handbooks (e.g., DuPont FilmTec, Hydranautics, Toray, WHO, FAO, EPA, Desalination textbooks), and well-known engineering references matching the user's request.
Output language for titles (keep official technical terms clear), categories, summaries, and readable study content: ${targetLang === 'en' ? 'English' : 'Arabic (with clear English technical terms where helpful)'}.
Rules:
1. Return ${requestedCount} distinct books/references. Avoid duplicating already-installed titles: ${existingList.length ? existingList.join(' | ') : 'None'}.
2. Every book MUST include a rich, practical multi-section study guide inside "content" (key chapters, core equations/operating limits, practical takeaways, and troubleshooting points — roughly 250-450 words formatted cleanly with line breaks and section headers) so operators and engineers can immediately read and benefit inside the built-in reader.
3. For "externalUrl", provide only well-known official publisher/organization documentation URLs if confident, or "" otherwise.
4. Choose "coverColor" ONLY from: ${COVER_PALETTE.join(', ')}.`;

      const userPrompt = `Recommend ${requestedCount} real, high-value engineering books or technical manuals about: "${cleanQuery || cleanCategory}"${cleanCategory ? ` (Category focus: ${cleanCategory})` : ''}. Return strict JSON matching the schema.`;

      const extractInteractionTextAndSources = (interaction: any) => {
        let textOut =
          typeof interaction?.output_text === 'string' && interaction.output_text.trim()
            ? interaction.output_text
            : '';
        const sourcesMap = new Map<string, { title: string; url: string }>();
        const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
        for (const step of steps) {
          if (step?.type === 'model_output') {
            const parts = Array.isArray(step?.content) ? step.content : [];
            for (const part of parts) {
              if (!textOut && part?.type === 'text' && typeof part.text === 'string') {
                textOut += part.text;
              }
              const annotations = Array.isArray(part?.annotations) ? part.annotations : [];
              for (const ann of annotations) {
                if (ann?.type === 'url_citation' && ann?.url) {
                  if (!sourcesMap.has(ann.url)) {
                    sourcesMap.set(ann.url, {
                      title: typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : ann.url,
                      url: ann.url,
                    });
                  }
                }
              }
            }
          }
        }
        if (!textOut && Array.isArray(interaction?.outputs)) {
          for (const out of interaction.outputs) {
            if (out?.type === 'text' && typeof out.text === 'string') {
              textOut += out.text;
            }
          }
        }
        return { textOut, sources: Array.from(sourcesMap.values()) };
      };

      const parseBooksJson = (rawText: string) => {
        let cleaned = (rawText || '{}')
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          cleaned = cleaned.slice(firstBrace, lastBrace + 1);
        }
        return JSON.parse(cleaned);
      };

      let interaction: any = null;
      let parsed: any = null;
      let collectedSources: Array<{ title: string; url: string }> = [];
      let lastErr: any = null;

      for (const modelName of ['gemini-3.5-flash-lite', 'gemini-helium']) {
        try {
          interaction = await (ai.interactions as any).create({
            model: modelName,
            input: userPrompt,
            system_instruction: systemInstruction,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: booksSchema,
            },
            store: false,
          });
          const extracted = extractInteractionTextAndSources(interaction);
          collectedSources = extracted.sources;
          parsed = parseBooksJson(extracted.textOut);
          if (Array.isArray(parsed?.books) && parsed.books.length > 0) {
            break;
          }
        } catch (err: any) {
          lastErr = err;
          console.warn(`fetch-books attempt with ${modelName} failed:`, err?.status || err?.message);
        }
      }

      if (!parsed || !Array.isArray(parsed?.books)) {
        if (lastErr) throw lastErr;
        parsed = { assistantMessage: '', books: [] };
      }

      const rawBooks = Array.isArray(parsed?.books) ? parsed.books : [];

      const books = rawBooks
        .filter((b: any) => b && typeof b.title === 'string' && b.title.trim())
        .map((b: any, idx: number) => {
          const content = typeof b.content === 'string' && b.content.trim() ? b.content.trim() : (b.summary || b.title);
          const words = content.split(/\s+/).length;
          const cover = COVER_PALETTE.includes(b.coverColor)
            ? b.coverColor
            : COVER_PALETTE[idx % COVER_PALETTE.length];
          const urlCandidate = typeof b.externalUrl === 'string' ? b.externalUrl.trim() : '';
          const safeUrl = /^https?:\/\//i.test(urlCandidate) ? urlCandidate : '';
          return {
            type: 'book' as const,
            title: b.title.trim(),
            author: typeof b.author === 'string' && b.author.trim() ? b.author.trim() : 'Technical Reference',
            category: typeof b.category === 'string' && b.category.trim() ? b.category.trim() : (cleanCategory || (targetLang === 'en' ? 'Desalination' : 'تحلية المياه')),
            pages: Number.isFinite(Number(b.pages)) && Number(b.pages) > 0 ? Math.round(Number(b.pages)) : 120,
            readMinutes: Math.max(3, Math.round(words / 160)),
            summary: typeof b.summary === 'string' && b.summary.trim() ? b.summary.trim() : content.slice(0, 160),
            content,
            tags: Array.isArray(b.tags)
              ? b.tags.filter((t: unknown): t is string => typeof t === 'string' && Boolean(t.trim())).slice(0, 5)
              : [],
            externalUrl: safeUrl || undefined,
            coverColor: cover,
          };
        });

      res.json({
        assistantMessage:
          typeof parsed?.assistantMessage === 'string' && parsed.assistantMessage.trim()
            ? parsed.assistantMessage.trim()
            : targetLang === 'en'
            ? `Found ${books.length} books matching your query.`
            : `تم جلب ${books.length} كتب ومراجع متخصصة بناءً على بحثك.`,
        books,
        sources: collectedSources.slice(0, 10),
      });
    } catch (err: any) {
      console.error('Gemini fetch-books error:', err);
      const status = Number(err?.status) >= 400 && Number(err?.status) < 600 ? Number(err.status) : 500;
      const rawMsg = typeof err?.message === 'string' ? err.message : '';
      const friendlyMsg =
        status === 429
          ? 'تم الوصول للحد المؤقت لطلبات الذكاء الاصطناعي، يرجى المحاولة مرة أخرى بعد قليل.'
          : rawMsg.includes('GEMINI_API_KEY')
          ? 'مفتاح Gemini API غير مفعّل في الخادم.'
          : rawMsg || 'Failed to fetch books from AI assistant';
      res.status(status).json({
        error: friendlyMsg,
      });
    }
  });

  const httpServer = http.createServer(app);

  // Vite middleware setup in development — initialize with HMR/watch disabled
  // so health probes pass immediately and Vite never binds standalone port 24678.
  if (process.env.NODE_ENV !== 'production') {
    let viteMiddlewaresPromise: Promise<any> | null = null;
    const getViteMiddlewares = () => {
      if (!viteMiddlewaresPromise) {
        viteMiddlewaresPromise = (async () => {
          const { createServer: createViteServer } = await import('vite');
          const vite = await createViteServer({
            server: {
              middlewareMode: true,
              allowedHosts: true,
              hmr: false,
              watch: null,
            },
            appType: 'spa',
          });
          return vite.middlewares;
        })();
        viteMiddlewaresPromise.catch((err) => {
          console.error('Vite middleware initialization error:', err);
          viteMiddlewaresPromise = null;
        });
      }
      return viteMiddlewaresPromise;
    };

    app.use(async (req, res, next) => {
      try {
        const middlewares = await getViteMiddlewares();
        middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });

    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://localhost:${PORT}`);
      void getViteMiddlewares();
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });

    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
