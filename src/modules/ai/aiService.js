import { LANGUAGES } from './aiContent';
import { API_BASE, apiRequest, getAccessToken } from '../../services/apiClient';

const STORAGE_KEYS = {
  language: 'udyora_ai_language',
  chatHistory: 'udyora_ai_chat_history',
  chatThreads: 'udyora_ai_chat_threads',
  activeThreadId: 'udyora_ai_active_thread_id',
  ideaAnalysis: 'udyora_ai_last_idea_analysis',
  businessPlan: 'udyora_ai_last_business_plan',
  actionChecklist: 'udyora_ai_last_action_checklist',
  schemeRecommendations: 'udyora_ai_last_scheme_recommendations',
  checklist: 'udyora_ai_compliance_checklist',
};

const LEGACY_SHARED_KEYS = [
  STORAGE_KEYS.chatHistory,
  STORAGE_KEYS.chatThreads,
  STORAGE_KEYS.activeThreadId,
  STORAGE_KEYS.ideaAnalysis,
  STORAGE_KEYS.businessPlan,
  STORAGE_KEYS.actionChecklist,
  STORAGE_KEYS.schemeRecommendations,
  STORAGE_KEYS.checklist,
];

let activeAiUserId = '';

export function setActiveAiUserId(userId) {
  activeAiUserId = String(userId || '').trim();
}

export function getActiveAiUserId() {
  return activeAiUserId;
}

function getScopedKey(baseKey, userId = activeAiUserId) {
  const uid = String(userId || '').trim();
  return uid ? `${baseKey}__u_${encodeURIComponent(uid)}` : '';
}

/**
 * Deletes legacy un-scoped global AI localStorage keys so old shared data
 * can never leak into any user's session.
 */
export function wipeLegacyGlobalAiStorage() {
  try {
    LEGACY_SHARED_KEYS.forEach((key) => {
      localStorage.removeItem(key);
    });
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Clears all AI cached state for a specific user (called on logout / account switch).
 */
export function clearAiUserCache(userId = activeAiUserId) {
  wipeLegacyGlobalAiStorage();
  const uid = String(userId || '').trim();
  if (!uid) return;
  try {
    LEGACY_SHARED_KEYS.forEach((key) => {
      const scoped = getScopedKey(key, uid);
      if (scoped) localStorage.removeItem(scoped);
    });
  } catch {
    // Ignore
  }
}

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function loadStoredLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.language);
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'ta';
}

export function saveStoredLanguage(code) {
  try {
    localStorage.setItem(STORAGE_KEYS.language, code);
  } catch {
    // Ignore
  }
}

export function deriveThreadTitle(messages = []) {
  const firstUser = messages.find((m) => m.role === 'user' && m.text?.trim());
  if (!firstUser) return 'New conversation';
  const clean = firstUser.text.trim().replace(/\s+/g, ' ');
  return clean.length > 44 ? `${clean.slice(0, 44)}...` : clean;
}

export function createChatThread(language = 'ta') {
  const now = new Date().toISOString();
  return {
    id: generateUuid(),
    title: 'New conversation',
    language,
    createdAt: now,
    updatedAt: now,
    messages: [],
    isLocalDraft: true,
  };
}

export function loadChatThreads(defaultLanguage = 'ta', userId = activeAiUserId) {
  const key = getScopedKey(STORAGE_KEYS.chatThreads, userId);
  if (!key) return [];
  try {
    const rawThreads = localStorage.getItem(key);
    if (rawThreads) {
      const parsed = JSON.parse(rawThreads);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore
  }
  return [];
}

export function saveChatThreads(threads, userId = activeAiUserId) {
  const key = getScopedKey(STORAGE_KEYS.chatThreads, userId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify((threads || []).slice(0, 30)));
  } catch {
    // Ignore
  }
}

export function loadActiveThreadId(userId = activeAiUserId) {
  const key = getScopedKey(STORAGE_KEYS.activeThreadId, userId);
  if (!key) return '';
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export function saveActiveThreadId(id, userId = activeAiUserId) {
  const key = getScopedKey(STORAGE_KEYS.activeThreadId, userId);
  if (!key) return;
  try {
    if (id) {
      localStorage.setItem(key, id);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore
  }
}

export function loadJsonState(keyName, fallback = null, userId = activeAiUserId) {
  const base = STORAGE_KEYS[keyName];
  if (!base) return fallback;
  const key = getScopedKey(base, userId);
  if (!key) return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJsonState(keyName, value, userId = activeAiUserId) {
  const base = STORAGE_KEYS[keyName];
  if (!base) return;
  const key = getScopedKey(base, userId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore
  }
}

async function parseApiJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Server error (${res.status})`);
    err.code = data?.code || 'API_ERROR';
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function fetchAiBackendStatus() {
  try {
    const res = await fetch(`${API_BASE}/ai/status`);
    if (!res.ok) throw new Error('Status check failed');
    return await res.json();
  } catch {
    return {
      ok: false,
      anyLlmConfigured: false,
      primaryProvider: 'gemini',
      secondaryProvider: 'gemini',
      voice: { sttConfigured: false, ttsConfigured: false },
      unreachable: true,
    };
  }
}

export async function updateAiProviderConfig({ primaryProvider, secondaryProvider }) {
  return apiRequest('/ai/config', {
    method: 'POST',
    body: JSON.stringify({ primaryProvider, secondaryProvider }),
  });
}

export async function fetchAiConversationsApi() {
  if (!getAccessToken()) return [];
  const data = await apiRequest('/ai/conversations');
  return Array.isArray(data?.conversations) ? data.conversations : [];
}

export async function deleteAiConversationApi(conversationId) {
  if (!getAccessToken() || !conversationId) return { ok: true };
  return apiRequest(`/ai/conversations/${encodeURIComponent(conversationId)}`, {
    method: 'DELETE',
  });
}

export async function clearAllAiConversationsApi() {
  if (!getAccessToken()) return { ok: true };
  return apiRequest('/ai/conversations', { method: 'DELETE' });
}

export async function sendChatMessage({ message, language, history = [], conversationId = '' }) {
  return apiRequest('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message, language, history, conversationId }),
  });
}

/**
 * Streams Lakshmi's reply token-by-token over SSE (/api/ai/chat/stream) for ChatGPT-style UX.
 */
export async function sendChatMessageStream({ message, language, history = [], onToken }) {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE}/ai/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message, language, history }),
  });

  if (!res.ok || !res.body) {
    return parseApiJson(res);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult = null;
  let streamError = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const rawEvent of events) {
      const lines = rawEvent.split('\n');
      let eventType = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) eventType = line.slice(6).trim();
        if (line.startsWith('data:')) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr);
        if (eventType === 'token' && parsed.delta) {
          onToken?.(parsed.delta);
        } else if (eventType === 'done') {
          finalResult = parsed;
        } else if (eventType === 'error') {
          streamError = new Error(parsed.error || 'AI stream error');
        }
      } catch {
        // Ignore partial chunk
      }
    }
  }

  if (streamError) throw streamError;
  if (!finalResult) throw new Error('Stream ended before receiving completion.');
  return finalResult;
}

export async function analyzeBusinessIdeaApi({ payload, language }) {
  return apiRequest('/ai/business/analyze', {
    method: 'POST',
    body: JSON.stringify({ language, payload }),
  });
}

export async function generateBusinessPlanApi({ payload, language }) {
  return apiRequest('/ai/business/plan', {
    method: 'POST',
    body: JSON.stringify({ language, payload }),
  });
}

export async function generateActionChecklistApi({ payload, language }) {
  return apiRequest('/ai/business/checklist', {
    method: 'POST',
    body: JSON.stringify({ language, payload }),
  });
}

export async function recommendSchemesApi({ payload, language }) {
  return apiRequest('/ai/schemes/recommend', {
    method: 'POST',
    body: JSON.stringify({ language, payload }),
  });
}

export async function searchSchemesApi(query = '') {
  return apiRequest(`/ai/schemes/search?q=${encodeURIComponent(query)}`);
}

export async function fetchAllSchemesApi() {
  return apiRequest('/ai/schemes');
}

export async function fetchBusinessIntelligenceContextApi() {
  if (!getAccessToken()) return null;
  return apiRequest('/intelligence/context');
}

export async function fetchProactiveInsightsApi() {
  if (!getAccessToken()) return null;
  return apiRequest('/intelligence/insights');
}

export async function updateInsightStatusApi(insightKey, status, businessId = null) {
  return apiRequest(`/intelligence/insights/${encodeURIComponent(insightKey)}/status`, {
    method: 'POST',
    body: JSON.stringify({ status, businessId }),
  });
}

export async function executeConfirmedAiActionApi({ actionType, payload = {} }) {
  return apiRequest('/intelligence/actions/execute', {
    method: 'POST',
    body: JSON.stringify({ actionType, confirmed: true, payload }),
  });
}

export async function fetchDomainComplianceApi() {
  if (!getAccessToken()) return null;
  return apiRequest('/compliance');
}

export async function saveBusinessPlanApi(payload) {
  return apiRequest('/business-plans', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchSavedBusinessPlansApi() {
  if (!getAccessToken()) return [];
  const data = await apiRequest('/business-plans');
  return Array.isArray(data?.businessPlans) ? data.businessPlans : [];
}

export async function requestAiGeneration({ task, language, payload, history = [] }) {
  return apiRequest('/ai/generate', {
    method: 'POST',
    body: JSON.stringify({ task, language, payload, history }),
  });
}

// --- Sarvam Saaras v4 STT (MediaRecorder -> Backend) & Bulbul v4 Flash TTS ---

export function getSpeechLocale(languageCode) {
  return LANGUAGES.find((l) => l.code === languageCode)?.speechLocale || 'ta-IN';
}

export function getVoiceCapabilities(languageCode) {
  const hasWindow = typeof window !== 'undefined';
  const hasMediaRecorder = hasWindow && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  const SpeechRec = hasWindow
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;
  const hasTtsApi = hasWindow && 'speechSynthesis' in window;
  const locale = getSpeechLocale(languageCode);

  let matchingVoice = null;
  let voicesLoaded = false;

  if (hasTtsApi) {
    const voices = window.speechSynthesis.getVoices() || [];
    voicesLoaded = voices.length > 0;
    matchingVoice =
      voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(languageCode.toLowerCase())) ||
      null;
  }

  return {
    mediaRecorderSupported: hasMediaRecorder,
    recognitionSupported: Boolean(SpeechRec),
    ttsSupported: hasTtsApi,
    ttsLanguageSupported: hasTtsApi ? Boolean(matchingVoice) : false,
    voicesLoaded,
    matchingVoice,
    locale,
  };
}

/**
 * Records microphone audio via MediaRecorder and sends it to POST /api/ai/voice/stt (Sarvam Saaras v4).
 */
export function startSarvamAudioRecording({ languageCode = 'ta', mode = 'transcribe', onStatusChange, onTranscript, onError }) {
  let mediaRecorder = null;
  let stream = null;
  let chunks = [];
  let stopped = false;

  async function init() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError?.('Audio recording is not supported in this browser.');
      return;
    }

    onStatusChange?.('requesting');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        onError?.('Microphone permission denied. Please allow microphone access in your browser.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        onError?.('No microphone found on this device.');
      } else {
        onError?.(`Microphone error: ${err?.message || name}`);
      }
      return;
    }

    if (stopped) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) =>
      MediaRecorder.isTypeSupported(m)
    );

    mediaRecorder = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream);
    chunks = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    mediaRecorder.onstop = async () => {
      stream?.getTracks().forEach((t) => t.stop());
      if (chunks.length === 0) {
        onError?.('No audio was captured. Tap the mic and speak clearly.');
        return;
      }

      onStatusChange?.('transcribing');
      try {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
        const audioBlob = new Blob(chunks, { type: mimeType });
        const formData = new FormData();
        formData.append('audio', audioBlob, `voice.${ext}`);
        formData.append('language', getSpeechLocale(languageCode));
        formData.append('mode', mode);

        const token = getAccessToken();
        const res = await fetch(`${API_BASE}/ai/voice/stt`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: formData,
        });
        const data = await parseApiJson(res);
        if (!data.transcript) {
          onError?.('Could not hear clear words in the recording. Please try again.');
          return;
        }
        onTranscript?.(data);
      } catch (err) {
        onError?.(err?.message || 'Sarvam speech transcription failed.');
      }
    };

    mediaRecorder.start();
    onStatusChange?.('recording');
  }

  init();

  return {
    stop() {
      stopped = true;
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
      } else {
        stream?.getTracks().forEach((t) => t.stop());
      }
    },
  };
}

/**
 * Browser Web Speech API fallback (only used when backend SARVAM_API_KEY is not configured).
 */
export function startBrowserSpeechRecognition({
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
    onError?.('Browser speech recognition is unavailable here. Use Chrome/Edge or type your question.');
    return null;
  }

  let cancelled = false;
  let recognition = null;
  let finalEmitted = false;
  let latestTranscript = '';

  const controller = {
    stop() {
      cancelled = true;
      try {
        recognition?.stop?.();
      } catch {
        // Ignore
      }
    },
  };

  async function begin() {
    onStatusChange?.('requesting');
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        onError?.(`Microphone access failed: ${err?.message || err?.name}`);
        onEnd?.();
        return;
      }
    }
    if (cancelled) return;

    recognition = new SpeechRec();
    recognition.lang = getSpeechLocale(languageCode);
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onaudiostart = () => onStatusChange?.('recording');
    recognition.onspeechstart = () => onStatusChange?.('hearing');

    recognition.onresult = (event) => {
      let combined = '';
      let hasFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i]?.[0]?.transcript || '';
        if (event.results[i].isFinal) hasFinal = true;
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
      const code = event?.error || 'unknown';
      if (code === 'aborted' && (finalEmitted || cancelled)) return;
      if (code === 'network') {
        onError?.('Browser speech recognition hit a network error. Please try again or type your question.');
      } else {
        onError?.(`Speech input stopped (${code}).`);
      }
    };

    recognition.onend = () => {
      if (!finalEmitted && latestTranscript.trim()) {
        finalEmitted = true;
        onResult?.(latestTranscript.trim());
      }
      onEnd?.();
    };

    try {
      recognition.start();
    } catch (err) {
      onError?.(err?.message || 'Failed to start browser speech recognition.');
      onEnd?.();
    }
  }

  begin();
  return controller;
}

/**
 * Generates Sarvam Bulbul v4 Flash Tamil/English audio via POST /api/ai/voice/tts.
 * Returns { audioUrl, model, speaker } for native <audio> playback.
 */
export async function generateSarvamTtsAudio({ text, languageCode = 'ta' }) {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE}/ai/voice/tts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      text,
      language: getSpeechLocale(languageCode),
    }),
  });
  const data = await parseApiJson(res);
  const byteString = atob(data.audioBase64);
  const bytes = new Uint8Array(byteString.length);
  for (let i = 0; i < byteString.length; i += 1) {
    bytes[i] = byteString.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
  const audioUrl = URL.createObjectURL(blob);
  return {
    audioUrl,
    model: data.model,
    speaker: data.speaker,
  };
}

export function speakWithBrowserFallback({ text, languageCode, onEnd, onError }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onError?.('Text-to-speech is not supported in this browser.');
    return false;
  }

  window.speechSynthesis.cancel();
  const caps = getVoiceCapabilities(languageCode);
  if (caps.voicesLoaded && !caps.matchingVoice) {
    onError?.(`No ${languageCode.toUpperCase()} speech voice installed on this device.`);
    return false;
  }

  const cleanText = String(text || '')
    .replace(/\*\*/g, '')
    .replace(/[#`*]/g, '')
    .trim();
  if (!cleanText) return false;

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = caps.locale;
  if (caps.matchingVoice) utterance.voice = caps.matchingVoice;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onError?.('Browser audio playback failed.');
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopBrowserSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
