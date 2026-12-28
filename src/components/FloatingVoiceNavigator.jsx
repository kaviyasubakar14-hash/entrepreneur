import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Compass,
  Keyboard,
  Loader2,
  Mic,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ROLE_HOME_ROUTE, useApp } from '../store';
import { useLanguage } from '../context/LanguageContext';
import { CODE_TO_NAME } from '../i18n/i18n';
import { getDomainMeta } from '../../shared/complianceEngine';
import {
  NAVIGATION_ROUTES,
  VOICE_HUD_COPY,
  VOICE_LANGUAGES,
  getSpeechLocaleForCode,
  interpretVoiceNavigationCommand,
} from '../services/voiceNavigationEngine';

export default function FloatingVoiceNavigator() {
  const { currentUser, updateSettings, updateProfile } = useApp();
  const { language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [voiceState, setVoiceState] = useState('idle'); // 'idle' | 'listening' | 'processing' | 'speaking' | 'error'
  const [hudVisible, setHudVisible] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [showCompactInput, setShowCompactInput] = useState(false);
  const [manualCommand, setManualCommand] = useState('');

  const recognitionRef = useRef(null);
  const autoHideTimerRef = useRef(null);
  const cancelledRef = useRef(false);
  const ttsSafetyTimerRef = useRef(null);

  const activeLang = VOICE_LANGUAGES.some((l) => l.code === language) ? language : 'en';
  const copy = VOICE_HUD_COPY[activeLang] || VOICE_HUD_COPY.en;

  const businessDomain = useMemo(() => {
    if (!currentUser) return '';
    const d = currentUser.details || {};
    if (d.businessDomain || d.industry) {
      return getDomainMeta(d.businessDomain || d.industry).label;
    }
    return '';
  }, [currentUser]);

  const clearTimers = useCallback(() => {
    if (autoHideTimerRef.current) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    if (ttsSafetyTimerRef.current) {
      window.clearTimeout(ttsSafetyTimerRef.current);
      ttsSafetyTimerRef.current = null;
    }
  }, []);

  const scheduleAutoCollapse = useCallback(
    (delayMs = 4200) => {
      clearTimers();
      autoHideTimerRef.current = window.setTimeout(() => {
        setHudVisible(false);
        setVoiceState('idle');
      }, delayMs);
    },
    [clearTimers]
  );

  const stopSpeaking = useCallback(() => {
    if (ttsSafetyTimerRef.current) {
      window.clearTimeout(ttsSafetyTimerRef.current);
      ttsSafetyTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const speakFeedback = useCallback(
    (message, langCode = activeLang) => {
      if (!message) {
        scheduleAutoCollapse(3000);
        return;
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceState('speaking');
        scheduleAutoCollapse(3600);
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(message);
        const locale = getSpeechLocaleForCode(langCode);
        utterance.lang = locale;
        const voices = window.speechSynthesis.getVoices() || [];
        const match =
          voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith(langCode.toLowerCase()));
        if (match) utterance.voice = match;

        setVoiceState('speaking');
        utterance.onend = () => {
          scheduleAutoCollapse(2600);
        };
        utterance.onerror = () => {
          scheduleAutoCollapse(3200);
        };

        window.speechSynthesis.speak(utterance);
        // Safety fallback if browser speechSynthesis never fires onend
        ttsSafetyTimerRef.current = window.setTimeout(() => {
          scheduleAutoCollapse(2800);
        }, 5500);
      } catch {
        setVoiceState('speaking');
        scheduleAutoCollapse(3200);
      }
    },
    [activeLang, scheduleAutoCollapse]
  );

  const stopListening = useCallback(() => {
    cancelledRef.current = true;
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // Ignore
    }
    recognitionRef.current = null;
    setVoiceState((prev) => (prev === 'listening' ? 'idle' : prev));
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      cancelledRef.current = true;
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // Ignore
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearTimers]);

  const executeNavigationResult = useCallback(
    async (rawText) => {
      setVoiceState('processing');
      setErrorText('');

      const context = {
        isAuthenticated: Boolean(currentUser),
        role: currentUser?.role || 'guest',
        businessDomain,
        businessSubdomain: currentUser?.details?.businessSubdomain || '',
        currentPath: location.pathname,
        currentSearch: location.search,
        language: activeLang,
      };

      let result = interpretVoiceNavigationCommand(rawText, context);

      // Optional backend Gemini disambiguation ONLY if deterministic engine could not match
      if (result.needsBackendFallback) {
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 3500);
          const res = await fetch('/api/navigation/interpret', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              transcript: rawText,
              language: activeLang,
              role: context.role,
              businessDomain,
              currentPath: location.pathname,
              routesCatalog: NAVIGATION_ROUTES.map((r) => ({
                id: r.id,
                path: r.path,
                allowedRoles: r.allowedRoles,
                requiresAuth: r.requiresAuth,
              })),
            }),
          });
          window.clearTimeout(timer);
          if (res.ok) {
            const data = await res.json();
            if (data?.intent === 'SWITCH_LANGUAGE' && data.targetLanguage) {
              result = {
                action: 'SWITCH_LANGUAGE',
                targetLanguage: data.targetLanguage,
                spokenMessage: data.spokenConfirmation || result.spokenMessage,
              };
            } else if (data?.intent === 'GO_BACK') {
              result = {
                action: 'GO_BACK',
                spokenMessage: data.spokenConfirmation || copy.wentBack,
              };
            } else if (data?.intent === 'NAVIGATE' && data.route) {
              const catalogMatch = NAVIGATION_ROUTES.find((r) => r.path === data.route);
              if (catalogMatch) {
                if (catalogMatch.requiresAuth && !context.isAuthenticated) {
                  result = {
                    action: 'AUTH_REQUIRED',
                    route: '/login',
                    spokenMessage: copy.authRequired.replace(
                      '{target}',
                      catalogMatch.labels[activeLang] || catalogMatch.labels.en
                    ),
                  };
                } else if (
                  Array.isArray(catalogMatch.allowedRoles) &&
                  !catalogMatch.allowedRoles.includes(context.role)
                ) {
                  result = {
                    action: 'ACCESS_DENIED',
                    route: null,
                    spokenMessage: copy.accessDenied
                      .replace('{target}', catalogMatch.labels[activeLang] || catalogMatch.labels.en)
                      .replace('{roles}', catalogMatch.allowedRoles.join(', ')),
                  };
                } else {
                  result = {
                    action: 'NAVIGATE',
                    route: catalogMatch.path,
                    spokenMessage:
                      data.spokenConfirmation ||
                      copy.navigatingTo.replace(
                        '{target}',
                        catalogMatch.labels[activeLang] || catalogMatch.labels.en
                      ),
                  };
                }
              }
            }
          }
        } catch {
          // Deterministic result remains authoritative
        }
      }

      let speakLang = activeLang;

      if (result.action === 'SWITCH_LANGUAGE' && result.targetLanguage) {
        const nextCode = result.targetLanguage;
        const nextName = CODE_TO_NAME[nextCode] || 'English';
        setLanguage(nextCode);
        updateSettings({ language: nextName });
        if (currentUser) {
          updateProfile(currentUser.id, { language: nextName });
        }
        speakLang = nextCode;
      } else if (result.action === 'GO_BACK') {
        if (window.history.length > 1) {
          navigate(-1);
        } else {
          navigate(currentUser ? ROLE_HOME_ROUTE[currentUser.role] || '/founder-hub' : '/');
        }
      } else if (
        (result.action === 'NAVIGATE' || result.action === 'AUTH_REQUIRED') &&
        result.route
      ) {
        navigate(result.route);
      }

      if (result.action === 'ACCESS_DENIED' || result.action === 'UNKNOWN') {
        setFeedbackText(result.spokenMessage);
        if (result.action === 'ACCESS_DENIED') {
          setErrorText(result.spokenMessage);
        }
        speakFeedback(result.spokenMessage, speakLang);
        return;
      }

      setFeedbackText(result.spokenMessage);
      speakFeedback(result.spokenMessage, speakLang);
    },
    [
      currentUser,
      businessDomain,
      location.pathname,
      location.search,
      activeLang,
      copy,
      setLanguage,
      updateSettings,
      updateProfile,
      navigate,
      speakFeedback,
    ]
  );

  const startListening = useCallback(async () => {
    clearTimers();
    stopSpeaking();
    setHudVisible(true);
    setErrorText('');
    setFeedbackText('');
    setTranscript('');
    cancelledRef.current = false;

    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setVoiceState('error');
      setErrorText(copy.micUnsupported);
      setShowCompactInput(true);
      return;
    }

    // Request / verify microphone permission explicitly before starting recognition
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        const name = err?.name || '';
        setVoiceState('error');
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setErrorText(copy.micNotFound);
        } else {
          setErrorText(copy.micDenied);
        }
        setShowCompactInput(true);
        return;
      }
    }

    if (cancelledRef.current) return;

    const recognition = new SpeechRecognition();
    recognition.lang = getSpeechLocaleForCode(activeLang);
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    let finalTranscript = '';
    let latestInterim = '';
    let handled = false;

    setVoiceState('listening');

    recognition.onresult = (event) => {
      let combined = '';
      let isFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i]?.[0]?.transcript || '';
        if (event.results[i].isFinal) isFinal = true;
      }
      const cleaned = combined.trim();
      if (cleaned) {
        latestInterim = cleaned;
        setTranscript(cleaned);
      }
      if (isFinal && cleaned && !handled) {
        handled = true;
        finalTranscript = cleaned;
        recognitionRef.current = null;
        executeNavigationResult(cleaned);
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error || 'unknown';
      if (cancelledRef.current || handled) return;
      recognitionRef.current = null;
      setVoiceState('error');
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setErrorText(copy.micDenied);
        setShowCompactInput(true);
      } else if (code === 'audio-capture') {
        setErrorText(copy.micNotFound);
        setShowCompactInput(true);
      } else if (code === 'no-speech') {
        setErrorText(copy.noSpeech);
      } else {
        setErrorText(`${copy.error} (${code})`);
        setShowCompactInput(true);
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      if (cancelledRef.current || handled) return;
      const fallbackText = (finalTranscript || latestInterim).trim();
      if (fallbackText) {
        handled = true;
        executeNavigationResult(fallbackText);
      } else {
        setVoiceState((prev) => (prev === 'listening' ? 'idle' : prev));
      }
    };

    try {
      recognition.start();
    } catch {
      setVoiceState('error');
      setErrorText(copy.micUnsupported);
      setShowCompactInput(true);
    }
  }, [activeLang, clearTimers, copy, executeNavigationResult, stopSpeaking]);

  const handleOrbClick = () => {
    if (voiceState === 'listening') {
      stopListening();
      return;
    }
    if (voiceState === 'speaking') {
      stopSpeaking();
      return;
    }
    startListening();
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const cleaned = manualCommand.trim();
    if (!cleaned) return;
    clearTimers();
    setTranscript(cleaned);
    setManualCommand('');
    executeNavigationResult(cleaned);
  };

  const activeLangMeta =
    VOICE_LANGUAGES.find((l) => l.code === activeLang) || VOICE_LANGUAGES[0];

  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2.5 sm:bottom-6 sm:right-6 pointer-events-none"
      aria-live="polite"
    >
      {/* Compact Voice Navigation HUD (NOT a chat window) */}
      {hudVisible && (
        <div
          role="region"
          aria-label={copy.title}
          className="pointer-events-auto w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl border p-3.5 shadow-xl backdrop-blur-md transition-all"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--surface) 95%, transparent)',
            borderColor:
              voiceState === 'error'
                ? 'var(--danger)'
                : voiceState === 'listening'
                ? 'var(--primary)'
                : 'var(--border-strong)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  voiceState === 'listening'
                    ? 'animate-pulse bg-[#315C49] text-white'
                    : voiceState === 'error'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-[#E8EFE9] text-[#315C49]'
                }`}
              >
                {voiceState === 'listening' ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : voiceState === 'processing' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : voiceState === 'speaking' ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : voiceState === 'error' ? (
                  <AlertCircle className="h-3.5 w-3.5" />
                ) : (
                  <Compass className="h-3.5 w-3.5" />
                )}
              </span>
              <span className="truncate text-xs font-semibold" style={{ color: 'var(--text)' }}>
                {voiceState === 'listening'
                  ? copy.listening
                  : voiceState === 'processing'
                  ? copy.processing
                  : voiceState === 'speaking'
                  ? copy.speaking
                  : voiceState === 'error'
                  ? copy.error
                  : copy.title}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase"
                style={{
                  backgroundColor: 'var(--soft-green)',
                  color: 'var(--primary)',
                }}
                title={activeLangMeta.name}
              >
                {activeLangMeta.code}
              </span>
              <button
                type="button"
                onClick={() => {
                  clearTimers();
                  setShowCompactInput((v) => !v);
                }}
                aria-label="Toggle quick command bar"
                className="rounded-md p-1 hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <Keyboard className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  clearTimers();
                  stopListening();
                  stopSpeaking();
                  setHudVisible(false);
                  setVoiceState('idle');
                }}
                aria-label="Close voice navigator"
                className="rounded-md p-1 hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Animated Audio Wave when Listening */}
          {voiceState === 'listening' && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#E8EFE9]/70 px-3 py-2">
              <div className="flex items-center gap-1" aria-hidden="true">
                <span className="h-3 w-1 rounded-full bg-[#315C49] animate-bounce" />
                <span
                  className="h-5 w-1 rounded-full bg-[#315C49] animate-bounce"
                  style={{ animationDelay: '120ms' }}
                />
                <span
                  className="h-4 w-1 rounded-full bg-[#315C49] animate-bounce"
                  style={{ animationDelay: '240ms' }}
                />
                <span
                  className="h-2.5 w-1 rounded-full bg-[#315C49] animate-bounce"
                  style={{ animationDelay: '360ms' }}
                />
              </div>
              <button
                type="button"
                onClick={stopListening}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                <span>{copy.stopListening}</span>
              </button>
            </div>
          )}

          {/* Transcript / Navigation Feedback */}
          {transcript && (
            <p className="mt-2 text-xs italic truncate" style={{ color: 'var(--text-muted)' }}>
              “{transcript}”
            </p>
          )}

          {errorText ? (
            <p className="mt-1.5 text-xs leading-snug" style={{ color: 'var(--danger)' }}>
              {errorText}
            </p>
          ) : feedbackText ? (
            <div className="mt-1.5 flex items-start justify-between gap-2">
              <p className="text-xs font-medium leading-snug" style={{ color: 'var(--text)' }}>
                {feedbackText}
              </p>
              {voiceState === 'speaking' && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  aria-label={copy.stopSpeaking}
                  className="shrink-0 rounded-md p-1 hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--primary)' }}
                >
                  <VolumeX className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            voiceState === 'idle' && (
              <p className="mt-1.5 text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                {copy.idleHint}
              </p>
            )
          )}

          {/* Compact 1-line command fallback for denied mic / keyboard use */}
          {showCompactInput && (
            <form onSubmit={handleManualSubmit} className="mt-2.5 flex items-center gap-1.5">
              <input
                type="text"
                value={manualCommand}
                onChange={(e) => setManualCommand(e.target.value)}
                onFocus={clearTimers}
                placeholder={copy.typePlaceholder}
                aria-label={copy.typePlaceholder}
                className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              <button
                type="submit"
                className="rounded-lg bg-[#315C49] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#264939] cursor-pointer"
              >
                Go
              </button>
            </form>
          )}
        </div>
      )}

      {/* Floating Voice Navigation Trigger Orb */}
      <button
        type="button"
        onClick={handleOrbClick}
        aria-label={
          voiceState === 'listening'
            ? copy.stopListening
            : voiceState === 'speaking'
            ? copy.stopSpeaking
            : `${copy.title} (${activeLangMeta.nativeName})`
        }
        title={`${copy.title} · ${activeLangMeta.nativeName}`}
        className={`pointer-events-auto group relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full shadow-lg transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
          voiceState === 'listening'
            ? 'bg-rose-600 text-white ring-4 ring-rose-400/40'
            : voiceState === 'error'
            ? 'bg-amber-600 text-white ring-4 ring-amber-400/30'
            : 'bg-gradient-to-br from-[#244738] to-[#315C49] text-white ring-2 ring-white/40 hover:ring-[#789783]'
        }`}
      >
        {voiceState === 'listening' && (
          <span
            className="absolute inset-0 rounded-full animate-ping bg-rose-500/40"
            aria-hidden="true"
          />
        )}
        {voiceState === 'listening' ? (
          <Square className="relative h-5 w-5 fill-current" />
        ) : voiceState === 'processing' ? (
          <Loader2 className="relative h-5 w-5 animate-spin" />
        ) : voiceState === 'speaking' ? (
          <Volume2 className="relative h-5 w-5 animate-pulse" />
        ) : (
          <div className="relative flex items-center justify-center">
            <Mic className="h-5 w-5 sm:h-6 sm:w-6" />
            <Compass className="absolute -bottom-1.5 -right-2 h-3.5 w-3.5 rounded-full bg-white text-[#315C49] p-0.5 shadow-xs" />
          </div>
        )}
      </button>
    </div>
  );
}
