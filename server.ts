import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { SOUTHERN_VIETNAMESE_VOICES, getVoiceById } from './src/types/voices.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createApp() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/voices', (_req, res) => {
    res.json({
      voices: SOUTHERN_VIETNAMESE_VOICES.map((v) => ({
        id: v.id,
        label: v.label,
        gender: v.gender,
        region: v.region,
        description: v.description,
      })),
    });
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const rawVoiceId = typeof req.body?.voiceId === 'string' ? req.body.voiceId.trim() : '';

      if (!rawText) {
        res.status(400).json({ error: 'Nội dung cần đọc không được để trống.' });
        return;
      }

      if (rawText.length > 2000) {
        res.status(400).json({ error: 'Nội dung đọc vượt quá giới hạn 2.000 ký tự.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({
          error: 'Chưa cấu hình GEMINI_API_KEY trong phần Settings > Secrets để sử dụng giọng đọc AI.',
        });
        return;
      }

      const voice = getVoiceById(rawVoiceId);

      const callTts = async (useSpeechMetadata: boolean) => {
        return ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                useSpeechMetadata
                  ? {
                      text: rawText,
                      speechMetadata: {
                        style: voice.speechStyle,
                      },
                    }
                  : {
                      text: rawText,
                    },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: voice.prebuiltVoice,
                },
              },
            },
          },
        });
      };

      let response;
      try {
        response = await callTts(true);
      } catch (firstErr: unknown) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        const isApiKeyErr =
          firstMsg.includes('API_KEY_INVALID') ||
          firstMsg.includes('API key not valid') ||
          firstMsg.includes('PERMISSION_DENIED');
        if (isApiKeyErr) {
          throw firstErr;
        }
        // Retry once without speechMetadata in case the backend rejects speechMetadata field
        console.warn('[TTS] Retrying without speechMetadata after error:', firstMsg);
        response = await callTts(false);
      }

      const part = response.candidates?.[0]?.content?.parts?.[0];
      const base64Audio = part?.inlineData?.data;
      const mimeType = part?.inlineData?.mimeType || 'audio/wav';

      if (!base64Audio) {
        res.status(502).json({
          error: 'Không nhận được dữ liệu âm thanh từ dịch vụ AI. Vui lòng thử lại.',
        });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType,
        voiceId: voice.id,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi không xác định khi tạo giọng đọc AI.';
      const status =
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        typeof (err as { status: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 500;

      console.error('[TTS ERROR]', status, message);

      const isKeyError =
        status === 403 ||
        message.includes('API_KEY_INVALID') ||
        message.includes('API key not valid') ||
        message.includes('PERMISSION_DENIED');

      if (isKeyError) {
        res.status(status).json({
          error: 'Không thể xác thực GEMINI_API_KEY. Vui lòng kiểm tra khóa API trong Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'Hệ thống đang bận do vượt hạn mức lượt gọi. Vui lòng đợi vài giây rồi thử lại.',
        });
        return;
      }

      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: `Lỗi tạo giọng đọc AI: ${message}`,
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: !hmrDisabled,
        watch: hmrDisabled ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
