import express from 'express';
import multer from 'multer';
import { transcribeSpeech } from '../services/speechToText.js';
import { synthesizeSpeech } from '../services/textToSpeech.js';
import { sendServiceError } from './chat.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.post('/stt', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({
        ok: false,
        error: 'Audio file is required in multipart field "audio".',
      });
    }

    const { language = 'ta-IN', mode = 'transcribe', provider } = req.body || {};
    const result = await transcribeSpeech({
      audioBuffer: req.file.buffer,
      mimeType: req.file.mimetype || 'audio/webm',
      filename: req.file.originalname || 'recording.webm',
      language,
      mode,
      provider,
    });

    return res.json({ ok: true, ...result });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.post('/tts', async (req, res) => {
  try {
    const { text, language = 'ta-IN', speaker, pace, provider } = req.body || {};
    if (!text || !String(text).trim()) {
      return res.status(400).json({ ok: false, error: 'Text is required for TTS.' });
    }

    const result = await synthesizeSpeech({
      text: String(text),
      language,
      speaker,
      pace,
      provider,
    });

    return res.json({ ok: true, ...result });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

export default router;
