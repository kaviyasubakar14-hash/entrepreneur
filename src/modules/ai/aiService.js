import {
  LANGUAGES,
  buildDemoBusinessPlan,
  buildDemoChatResponse,
  buildDemoIdeaAnalysis,
} from './aiContent';

const STORAGE_KEYS = {
  language: 'udyora_ai_language',
  chatHistory: 'udyora_ai_chat_history',
  chatThreads: 'udyora_ai_chat_threads',
  activeThreadId: 'udyora_ai_active_thread_id',
  ideaAnalysis: 'udyora_ai_last_idea_analysis',
  businessPlan: 'udyora_ai_last_business_plan',
  checklist: 'udyora_ai_compliance_checklist',
};

export function deriveThreadTitle(messages = []) {
  const firstUser = messages.find((m) => m.role === 'user' && m.text?.trim());
  if (!firstUser) return 'New conversation';
  const clean = firstUser.text.trim().replace(/\s+/g, ' ');
  return clean.length > 44 ? `${clean.slice(0, 44)}...` : clean;
}

export function createChatThread(language = 'en') {
  const now = new Date().toISOString();
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'New conversation',
    language,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function loadChatThreads(defaultLanguage = 'en') {
  try {
    const rawThreads = localStorage.getItem(STORAGE_KEYS.chatThreads);
    if (rawThreads) {
      const parsed = JSON.parse(rawThreads);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }

    // Migrate any legacy flat chat history into a first past-chat thread
    const legacyRaw = localStorage.getItem(STORAGE_KEYS.chatHistory);
    if (legacyRaw) {
      const legacyMessages = JSON.parse(legacyRaw);
      if (Array.isArray(legacyMessages) && legacyMessages.length > 0) {
        const now = new Date().toISOString();
        const migrated = {
          id: `chat-${Date.now()}`,
          title: deriveThreadTitle(legacyMessages),
          language: defaultLanguage,
          createdAt: legacyMessages[0]?.timestamp || now,
          updatedAt: legacyMessages[legacyMessages.length - 1]?.timestamp || now,
          messages: legacyMessages.slice(-50),
        };
        localStorage.setItem(STORAGE_KEYS.chatThreads, JSON.stringify([migrated]));
        return [migrated];
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return [];
}

export function saveChatThreads(threads) {
  try {
    localStorage.setItem(STORAGE_KEYS.chatThreads, JSON.stringify(threads.slice(0, 30)));
  } catch {
    // Ignore storage access errors
  }
}

export function loadActiveThreadId() {
  try {
    return localStorage.getItem(STORAGE_KEYS.activeThreadId) || '';
  } catch {
    return '';
  }
}

export function saveActiveThreadId(id) {
  try {
    if (id) {
      localStorage.setItem(STORAGE_KEYS.activeThreadId, id);
    } else {
      localStorage.removeItem(STORAGE_KEYS.activeThreadId);
    }
  } catch {
    // Ignore
  }
}

export function loadStoredLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.language);
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

export function saveStoredLanguage(code) {
  try {
    localStorage.setItem(STORAGE_KEYS.language, code);
  } catch {
    // Ignore storage access errors
  }
}

export function loadChatHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.chatHistory);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(messages) {
  try {
    localStorage.setItem(STORAGE_KEYS.chatHistory, JSON.stringify(messages.slice(-50)));
  } catch {
    // Ignore storage access errors
  }
}

export function clearChatHistoryStorage() {
  try {
    localStorage.removeItem(STORAGE_KEYS.chatHistory);
  } catch {
    // Ignore
  }
}

export function loadJsonState(keyName, fallback = null) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[keyName]);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJsonState(keyName, value) {
  try {
    localStorage.setItem(STORAGE_KEYS[keyName], JSON.stringify(value));
  } catch {
    // Ignore
  }
}

export async function fetchAiBackendStatus() {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) throw new Error('Status check failed');
    return await res.json();
  } catch {
    return {
      configured: false,
      mode: 'demo',
      provider: null,
      unreachable: true,
    };
  }
}

/**
 * Calls the backend AI endpoint (/api/ai/generate).
 * Never stores or accesses LLM API keys in the frontend.
 * Falls back cleanly to clearly labelled Demo Mode if no backend key is configured.
 */
export async function requestAiGeneration({ task, language, payload, history = [] }) {
  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, language, payload, history }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `Server error (${res.status})`);
    }

    const result = await res.json();
    if (result.mode === 'live' && result.data) {
      return { mode: 'live', provider: result.provider, data: result.data };
    }

    // Backend explicitly signaled demo mode (no API key on server)
    return {
      mode: 'demo',
      reason: result.reason || 'No backend LLM API key configured.',
      data: getDemoFallback(task, payload, language),
    };
  } catch (err) {
    // Distinguish backend network failure vs. real API error
    if (err instanceof TypeError || /Failed to fetch|NetworkError/i.test(err.message)) {
      return {
        mode: 'demo',
        reason: 'Backend AI server is not running locally; showing clearly labelled Demo Mode responses.',
        data: getDemoFallback(task, payload, language),
      };
    }
    throw err;
  }
}

function getDemoFallback(task, payload, language) {
  if (task === 'idea-analysis') {
    return buildDemoIdeaAnalysis(payload || {}, language);
  }
  if (task === 'business-plan') {
    return buildDemoBusinessPlan(payload || {}, language);
  }
  if (task === 'compliance-guidance') {
    return buildDemoChatResponse(
      `${payload?.topic || 'Compliance & Funding'}: ${payload?.question || ''}`,
      language
    );
  }
  return buildDemoChatResponse(payload?.message || '', language);
}

// --- Voice Assistance Helpers (Honest Browser & Device Capability Detection) ---

export function getSpeechLocale(languageCode) {
  return LANGUAGES.find((l) => l.code === languageCode)?.speechLocale || 'en-IN';
}

export function getVoiceCapabilities(languageCode) {
  const hasWindow = typeof window !== 'undefined';
  const SpeechRec = hasWindow
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;
  const hasTtsApi = hasWindow && 'speechSynthesis' in window;
  const locale = getSpeechLocale(languageCode);
  const langPrefix = languageCode;

  let matchingVoice = null;
  let voicesLoaded = false;

  if (hasTtsApi) {
    const voices = window.speechSynthesis.getVoices() || [];
    voicesLoaded = voices.length > 0;
    matchingVoice =
      voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase())) ||
      null;
  }

  return {
    recognitionSupported: Boolean(SpeechRec),
    ttsSupported: hasTtsApi,
    ttsLanguageSupported: hasTtsApi ? Boolean(matchingVoice) : false,
    voicesLoaded,
    matchingVoice,
    locale,
  };
}

export function startVoiceRecognition({
  languageCode,
  onStatusChange,
  onInterimResult,
  onResult,
  onError,
  onEnd,
}) {
  const SpeechRec =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  if (!SpeechRec) {
    onError?.(
      'Voice mic is not supported in this browser. Open http://localhost:5173/ai/chat in Google Chrome or Microsoft Edge, or type your question below.'
    );
    return null;
  }

  let cancelled = false;
  let recognition = null;
  let finalEmitted = false;
  let audioStarted = false;
  let latestTranscript = '';
  let startupTimer = null;

  const controller = {
    stop() {
      cancelled = true;
      if (startupTimer) clearTimeout(startupTimer);
      try {
        recognition?.stop?.();
      } catch {
        // Ignore stop errors
      }
    },
  };

  async function begin() {
    onStatusChange?.('requesting');

    // Explicitly check microphone permission & hardware first so errors are never silent
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        if (cancelled) return;
        const name = err?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          onError?.('Microphone permission was denied. Click the lock/mic icon in your browser address bar to allow microphone access.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          onError?.('No microphone device was found on this computer. Connect a mic or type your question below.');
        } else {
          onError?.(`Could not access microphone (${err?.message || name || 'audio error'}).`);
        }
        onEnd?.();
        return;
      }
    }

    if (cancelled) return;

    recognition = new SpeechRec();
    recognition.lang = getSpeechLocale(languageCode);
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    startupTimer = setTimeout(() => {
      if (!audioStarted && !cancelled && !finalEmitted) {
        onError?.(
          'Microphone did not start capturing audio. Check your Windows/browser mic input device or open in Chrome/Edge.'
        );
        try {
          recognition.abort();
        } catch {
          // Ignore
        }
      }
    }, 6000);

    recognition.onaudiostart = () => {
      audioStarted = true;
      if (startupTimer) clearTimeout(startupTimer);
      onStatusChange?.('listening');
    };

    recognition.onspeechstart = () => {
      audioStarted = true;
      if (startupTimer) clearTimeout(startupTimer);
      onStatusChange?.('hearing');
    };

    recognition.onresult = (event) => {
      let combined = '';
      let hasFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        const piece = event.results[i]?.[0]?.transcript || '';
        combined += piece;
        if (event.results[i].isFinal) {
          hasFinal = true;
        }
      }
      const cleaned = combined.trim();
      if (cleaned) {
        latestTranscript = cleaned;
        onInterimResult?.(cleaned);
      }
      if (hasFinal && cleaned && !finalEmitted) {
        finalEmitted = true;
        onResult?.(cleaned);
      }
    };

    recognition.onerror = (event) => {
      if (startupTimer) clearTimeout(startupTimer);
      const code = event?.error || 'unknown';
      if (code === 'aborted' && (finalEmitted || cancelled)) {
        return;
      }
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        onError?.('Microphone permission was denied. Allow microphone access in your browser settings.');
      } else if (code === 'audio-capture') {
        onError?.('No working microphone was detected. Check your default mic in Windows Sound Settings.');
      } else if (code === 'network') {
        onError?.(
          'Browser speech recognition returned a network error (common in Brave/embedded browsers or offline networks). Please use regular Chrome or Edge with internet access, or type your question.'
        );
      } else if (code === 'language-not-supported') {
        onError?.(`Voice recognition for ${getSpeechLocale(languageCode)} is not supported on this browser/device.`);
      } else if (code === 'no-speech') {
        if (latestTranscript) {
          finalEmitted = true;
          onResult?.(latestTranscript);
          return;
        }
        onError?.('No speech was detected. Tap Mic and speak closer to your microphone.');
      } else {
        onError?.(`Voice input stopped (${code}).`);
      }
    };

    recognition.onend = () => {
      if (startupTimer) clearTimeout(startupTimer);
      // If user tapped Stop or silence ended recognition before isFinal flipped, flush captured words
      if (!finalEmitted && latestTranscript.trim()) {
        finalEmitted = true;
        onResult?.(latestTranscript.trim());
      }
      onEnd?.();
    };

    try {
      recognition.start();
    } catch (err) {
      if (startupTimer) clearTimeout(startupTimer);
      onError?.(err?.message || 'Could not start voice recognition.');
      onEnd?.();
    }
  }

  begin();
  return controller;
}

export function speakText({ text, languageCode, onEnd, onError }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onError?.('Text-to-speech is not supported in this browser.');
    return false;
  }

  window.speechSynthesis.cancel();
  const caps = getVoiceCapabilities(languageCode);

  if (caps.voicesLoaded && !caps.matchingVoice) {
    onError?.(
      `No ${languageCode.toUpperCase()} speech voice is installed on this browser/device. Try English or install OS language voices.`
    );
    return false;
  }

  const cleanText = String(text || '')
    .replace(/\*\*/g, '')
    .replace(/[#`]/g, '')
    .trim();

  if (!cleanText) return false;

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = caps.locale;
  if (caps.matchingVoice) {
    utterance.voice = caps.matchingVoice;
  }
  utterance.rate = 0.98;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onError?.('Audio playback failed on this device.');

  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
