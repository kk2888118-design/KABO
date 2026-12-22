import express from 'express';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  const PORT = 3000;

  // Initialize Gemini API client
  const apiKey = process.env.GEMINI_API_KEY || '';
  const ai = new GoogleGenAI({ apiKey });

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

      const response = await ai.models.generateContent({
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

      const response = await ai.models.generateContent({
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

  // API: AI Plant Assistant Chat & Diagnostics
  app.post('/api/gemini/chat', async (req, res) => {
    try {
      const { message, contextData } = req.body;
      const systemInstruction = `You are RO. KABO AI Plant Supervisor, an expert AI engineer for water desalination plants (SWRO, BWRO, MMF, Chemical/Samry, EDI & MB, HR, Maintenance, Electrical, Finance, Design).
You help engineers and managers analyze daily readings, troubleshoot high pressure, low permeate flow, membrane fouling, chemical dosing errors, and electrical faults. Give precise, professional, and helpful responses in Arabic.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [
          {
            role: 'user',
            parts: [
              { text: `Context data: ${JSON.stringify(contextData || {})}\n\nUser Question: ${message}` }
            ]
          }
        ],
        config: {
          systemInstruction,
        }
      });

      res.json({ reply: response.text || 'عذراً، لم أتمكن من معالجة الطلب.' });
    } catch (err: any) {
      console.error('Gemini chat error:', err);
      res.status(500).json({ error: err.message || 'Chat error' });
    }
  });

  // Vite middleware setup in development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
