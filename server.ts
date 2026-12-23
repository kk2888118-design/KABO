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
    const { message, severity, senderName, senderRole, senderId } = req.body || {};
    const cleanMsg = typeof message === 'string' ? message.trim() : '';
    if (!cleanMsg) {
      return res.status(400).json({ error: 'Message is required' });
    }
    const validSeverity: ServerSirenBroadcast['severity'] =
      severity === 'warning' || severity === 'announcement' ? severity : 'emergency';

    const siren: ServerSirenBroadcast = {
      id: `siren-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      message: cleanMsg.slice(0, 600),
      severity: validSeverity,
      senderName: typeof senderName === 'string' && senderName.trim() ? senderName.trim() : 'Plant Manager',
      senderRole: typeof senderRole === 'string' && senderRole.trim() ? senderRole.trim() : 'manager',
      senderId: typeof senderId === 'string' ? senderId : '',
      triggeredAt: new Date().toISOString(),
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

  // API: AI Meter Image Analysis
  app.post('/api/gemini/analyze-image', async (req, res) => {
    try {
      const { image, department, meterType } = req.body;
      if (!image) {
        return res.status(400).json({ error: 'No image provided' });
      }

      // Extract base64 payload
      const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
      const mimeTypeMatch = image.match(/^data:(image\/\w+);base64,/);
      const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : 'image/jpeg';

      const prompt = `You are an expert water desalination plant engineer analyzing an instrument gauge, meter, or control panel for department: "${department || 'General'}" and meter type "${meterType || 'General'}".
Examine the image carefully and extract all visible digital or analog meter readings (such as Pressure in bar/psi, Flow rate in m3/h, TDS in ppm, pH, Temperature in °C, Power in kW, Recovery rate %, etc.).
Return a strict JSON object with:
{
  "readings": {
    "pressure": number or null,
    "flow": number or null,
    "tds": number or null,
    "ph": number or null,
    "temperature": number or null,
    "power": number or null,
    "recovery": number or null,
    "customMetricName": string,
    "customMetricValue": number or null
  },
  "status": "normal" | "warning" | "critical",
  "notes": "Detailed engineering observation in Arabic about the gauge status, anomalies, or maintenance needs.",
  "recommendations": "Actionable recommendation in Arabic."
}
Only output valid JSON.`;

      const response = await getAiClient().models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  data: base64Data,
                  mimeType: mimeType,
                },
              },
            ],
          },
        ],
      });

      const responseText = response.text || '{}';
      // Clean markdown code blocks if any
      const cleanedJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);
      res.json(parsed);
    } catch (err: any) {
      console.error('Gemini image analysis error:', err);
      res.status(500).json({ error: err.message || 'Failed to analyze image' });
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

  // API: AI Plant Assistant Chat & Diagnostics (with Image & File Attachment support)
  app.post('/api/gemini/chat', async (req, res) => {
    try {
      const { message, contextData, attachment } = req.body || {};
      const systemInstruction = `You are RO. KABO AI Plant Supervisor, an expert senior AI engineer for water desalination plants (SWRO, BWRO, MMF, Chemical/Samry, EDI & MB, HR, Maintenance, Electrical, Finance, Design).
You help engineers and operators analyze daily readings, troubleshoot high pressure, low permeate flow, membrane fouling, chemical dosing errors, and electrical faults. You can also analyze attached photos of analog/digital meters, control panels, piping, lab reports, equipment specifications, chemical test sheets, and technical documents. Give precise, professional, and actionable responses in Arabic (or English if prompted in English).`;

      const parts: any[] = [];
      const userText = typeof message === 'string' && message.trim()
        ? message.trim()
        : (attachment ? `يرجى فحص وتحليل الملف المرفق: ${attachment.fileName || 'file'} وتقديم التقرير الفني والملاحظات التشغيلية.` : 'مرحباً، كيف يمكنك مساعدتي اليوم؟');

      parts.push({
        text: `Plant Context: ${JSON.stringify(contextData || {})}\n\nUser Message/Query: ${userText}`
      });

      if (attachment && typeof attachment.data === 'string') {
        const cleanBase64 = attachment.data.replace(/^data:[^;]+;base64,/, '');
        const mime = typeof attachment.mimeType === 'string' && attachment.mimeType.trim()
          ? attachment.mimeType.trim()
          : 'application/pdf';

        parts.push({
          inlineData: {
            data: cleanBase64,
            mimeType: mime,
          },
        });
      }

      const response = await getAiClient().models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [
          {
            role: 'user',
            parts,
          },
        ],
        config: {
          systemInstruction,
        },
      });

      res.json({ reply: response.text || 'عذراً، لم أتمكن من معالجة الطلب.' });
    } catch (err: any) {
      console.error('Gemini chat error:', err);
      res.status(500).json({ error: err.message || 'Chat error' });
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
Your job is to search the web for real, authoritative books, technical manuals, manufacturer handbooks (e.g., DuPont FilmTec, Hydranautics, Toray, WHO, FAO, EPA, Desalination textbooks), and verified engineering references matching the user's request.
Output language for titles (keep official technical terms clear), categories, summaries, and readable study content: ${targetLang === 'en' ? 'English' : 'Arabic (with clear English technical terms where helpful)'}.
Rules:
1. Return ${requestedCount} distinct books/references. Avoid duplicating already-installed titles: ${existingList.length ? existingList.join(' | ') : 'None'}.
2. Every book MUST include a rich, practical multi-section study guide inside "content" (key chapters, core equations/operating limits, practical takeaways, and troubleshooting points — roughly 250-450 words formatted cleanly with line breaks and section headers) so operators and engineers can immediately read and benefit inside the built-in reader.
3. Only put real URLs discovered from search results in "externalUrl" (prefer official PDF links or publisher/documentation pages); if no direct URL is verified, set "externalUrl" to "".
4. Choose "coverColor" ONLY from: ${COVER_PALETTE.join(', ')}.`;

      const userPrompt = `Find ${requestedCount} real, high-value engineering books or technical manuals about: "${cleanQuery || cleanCategory}"${cleanCategory ? ` (Category focus: ${cleanCategory})` : ''}. Return strict JSON matching the schema.`;

      const extractInteractionTextAndSources = (interaction: any) => {
        let textOut = '';
        const sourcesMap = new Map<string, { title: string; url: string }>();
        const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
        for (const step of steps) {
          if (step?.type === 'model_output') {
            const parts = Array.isArray(step?.content) ? step.content : [];
            for (const part of parts) {
              if (part?.type === 'text' && typeof part.text === 'string') {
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

      let interaction: any;
      let collectedSources: Array<{ title: string; url: string }> = [];

      try {
        interaction = await (ai.interactions as any).create({
          model: 'gemini-helium',
          input: userPrompt,
          system_instruction: systemInstruction,
          tools: [{ type: 'google_search' }],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: booksSchema,
          },
          store: false,
        });
        const extracted = extractInteractionTextAndSources(interaction);
        collectedSources = extracted.sources;
      } catch (singleCallErr: any) {
        // Fallback: Step 1 grounded search -> Step 2 structured JSON extraction (only if tools + json_schema combined is rejected)
        const researchInteraction = await (ai.interactions as any).create({
          model: 'gemini-helium',
          input: `Search for ${requestedCount} real, authoritative books, technical manuals, or PDF guides on: "${cleanQuery || cleanCategory}"${cleanCategory ? ` (Category: ${cleanCategory})` : ''}. List their exact titles, authors/publishers, page counts, official reference URLs/PDF links, summaries, and key technical topics/equations covered. Avoid duplicating: ${existingList.join(' | ') || 'None'}.`,
          system_instruction: systemInstruction,
          tools: [{ type: 'google_search' }],
          store: false,
        });
        const step1 = extractInteractionTextAndSources(researchInteraction);
        collectedSources = step1.sources;

        if (!step1.textOut) {
          throw singleCallErr;
        }

        interaction = await (ai.interactions as any).create({
          model: 'gemini-helium',
          input: `Convert the following grounded research into the exact JSON schema.\n\nResearch:\n${step1.textOut}\n\nVerified URLs:\n${collectedSources.map((s) => `- ${s.title}: ${s.url}`).join('\n')}`,
          system_instruction: systemInstruction,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: booksSchema,
          },
          store: false,
        });
      }

      const finalExtracted = extractInteractionTextAndSources(interaction);
      if (finalExtracted.sources.length > 0) {
        for (const s of finalExtracted.sources) {
          if (!collectedSources.some((existing) => existing.url === s.url)) {
            collectedSources.push(s);
          }
        }
      }

      const rawJson = (finalExtracted.textOut || '{}')
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(rawJson);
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
      res.status(status).json({
        error: err?.message || 'Failed to fetch books from AI assistant',
      });
    }
  });

  const httpServer = http.createServer(app);

  // Vite middleware setup in development — initialize after binding port 3000
  // so health probes pass immediately and HMR never opens standalone port 24678.
  if (process.env.NODE_ENV !== 'production') {
    const viteReadyPromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        },
        appType: 'spa',
      });
      return vite.middlewares;
    })();
    viteReadyPromise.catch((err) => {
      console.error('Vite middleware initialization error:', err);
    });

    app.use(async (req, res, next) => {
      try {
        const middlewares = await viteReadyPromise;
        middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
