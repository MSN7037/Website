import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Structured Syllabus & Efficiency Diagnostics (gemini-4-hydrogen)
  app.post('/api/gemini/analyze', async (req, res) => {
    try {
      const { courseTitle, metrics, chapters, recentLogs } = req.body as {
        courseTitle?: string;
        metrics?: Record<string, unknown>;
        chapters?: Array<Record<string, unknown>>;
        recentLogs?: Array<Record<string, unknown>>;
      };

      if (!Array.isArray(chapters)) {
        return res.status(400).json({ error: 'Chapters array is required.' });
      }

      const ai = createGeminiClient();

      const prompt = [
        `Analyze this mathematics student's progress for "${String(courseTitle || 'Mathematics Course').slice(0, 120)}".`,
        `Metrics: ${JSON.stringify(metrics ?? {}).slice(0, 1500)}`,
        `Chapters: ${JSON.stringify(chapters.slice(0, 25)).slice(0, 3500)}`,
        `Recent Study Logs: ${JSON.stringify((recentLogs ?? []).slice(0, 15)).slice(0, 2000)}`,
        'Return an actionable efficiency diagnosis, priority chapter focus, and 3 concrete next study actions.',
      ].join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are an analytical academic coach specializing in mathematics mastery and study pacing.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: 'Short 1-sentence progress diagnosis.' },
              bottleneckChapter: { type: Type.STRING, description: 'Chapter needing immediate attention.' },
              recommendedDailyQuestions: {
                type: Type.INTEGER,
                description: 'Suggested daily question count to stay on schedule.',
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Three concrete study actions.',
              },
            },
            required: ['headline', 'bottleneckChapter', 'recommendedDailyQuestions', 'recommendations'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ analysis: parsed, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to analyze syllabus.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      return res.status(status).json({ error: message });
    }
  });

  // Fast Daily Motivation & Math Reflection (gemini-3.1-flash-lite)
  app.post('/api/gemini/quote', async (req, res) => {
    try {
      const { currentTopic, syllabusPct } = req.body as {
        currentTopic?: string;
        syllabusPct?: number;
      };

      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Give one authentic, inspiring mathematical quote (by a real mathematician or philosopher) and a 1-sentence practical reflection tailored to a student currently studying "${String(currentTopic || 'Mathematics').slice(0, 80)}" at ${Number(syllabusPct ?? 0)}% syllabus completion.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              text: { type: Type.STRING },
              author: { type: Type.STRING },
              context: { type: Type.STRING },
            },
            required: ['text', 'author', 'context'],
          },
        },
      });

      const quote = JSON.parse((response.text ?? '{}').trim());
      return res.json({ quote, model: 'gemini-3.1-flash-lite' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate daily quote.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      return res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
