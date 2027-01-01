import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Bot,
  History,
  Loader2,
  MessageSquarePlus,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SUGGESTED_QUESTIONS, UI_COPY } from './aiContent';
import {
  clearAllAiConversationsApi,
  createChatThread,
  deleteAiConversationApi,
  deriveThreadTitle,
  executeConfirmedAiActionApi,
  fetchAiConversationsApi,
  fetchBusinessIntelligenceContextApi,
  generateSarvamTtsAudio,
  getVoiceCapabilities,
  loadActiveThreadId,
  saveActiveThreadId,
  saveChatThreads,
  sendChatMessage,
  speakWithBrowserFallback,
  startBrowserSpeechRecognition,
  startSarvamAudioRecording,
  stopBrowserSpeaking,
} from './aiService';
import { FormattedText, TomorrowActionPlan } from './AiLayout';

function formatShortTime(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

export default function AiChatPage({ userId = '', language, backendStatus, onProviderUsed }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const copy = UI_COPY[language] || UI_COPY.en;
  const [bizContext, setBizContext] = useState(null);
  const [executedActions, setExecutedActions] = useState({});
  const [actionBusyKey, setActionBusyKey] = useState('');

  useEffect(() => {
    let active = true;
    if (!userId) return undefined;
    fetchBusinessIntelligenceContextApi()
      .then((ctx) => {
        if (active && ctx) setBizContext(ctx);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    const incoming = location.state?.initialPrompt;
    if (incoming && typeof incoming === 'string') {
      setInput(incoming);
    }
  }, [location.state?.initialPrompt]);

  async function handleConfirmSuggestedAction(actionKey, action) {
    if (!action || action.type === 'navigate') {
      if (action?.route) navigate(action.route);
      return;
    }
    setActionBusyKey(actionKey);
    try {
      await executeConfirmedAiActionApi({
        actionType: action.type,
        payload: action.payload || {},
      });
      setExecutedActions((prev) => ({ ...prev, [actionKey]: 'done' }));
    } catch (err) {
      setError(err?.message || 'Unable to execute confirmed action.');
    } finally {
      setActionBusyKey('');
    }
  }

  const localizedQuestions = useMemo(
    () => [
      { id: 'snacks', text: t('ai.questions.snacks') },
      { id: 'start', text: t('ai.questions.start') },
      { id: 'practical', text: t('ai.questions.practical') },
      { id: 'investment', text: t('ai.questions.investment') },
      { id: 'sales', text: t('ai.questions.sales') },
      { id: 'schemes', text: t('ai.questions.schemes') },
    ],
    [t]
  );

  // Start clean per authenticated user; load authoritative private history from Supabase
  const [threads, setThreads] = useState(() => [createChatThread(language)]);
  const [activeThreadId, setActiveThreadId] = useState('');
  const [historyLoading, setHistoryLoading] = useState(Boolean(userId));

  // Fetch ONLY the authenticated user's conversations from Supabase
  useEffect(() => {
    let active = true;
    if (!userId) {
      const fresh = createChatThread(language);
      setThreads([fresh]);
      setActiveThreadId(fresh.id);
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    fetchAiConversationsApi()
      .then((serverConversations) => {
        if (!active) return;
        const fresh = createChatThread(language);
        if (serverConversations.length === 0) {
          setThreads([fresh]);
          setActiveThreadId(fresh.id);
          return;
        }
        setThreads(serverConversations);
        const savedId = loadActiveThreadId(userId);
        if (savedId && serverConversations.some((c) => c.id === savedId)) {
          setActiveThreadId(savedId);
        } else {
          setActiveThreadId(serverConversations[0].id);
        }
      })
      .catch(() => {
        if (!active) return;
        const fresh = createChatThread(language);
        setThreads([fresh]);
        setActiveThreadId(fresh.id);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1440 : false
  );
  const [threadSearch, setThreadSearch] = useState('');

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceStage, setVoiceStage] = useState('');
  const [voiceInterim, setVoiceInterim] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [autoSpeakReply, setAutoSpeakReply] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [ttsLoadingId, setTtsLoadingId] = useState(null);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [audioUrlsByMsg, setAudioUrlsByMsg] = useState({});
  const [voiceCaps, setVoiceCaps] = useState(() => getVoiceCapabilities(language));

  const recorderRef = useRef(null);
  const audioPlayerRef = useRef(null);
  const timerRef = useRef(null);
  const handleSendRef = useRef(null);
  const bottomRef = useRef(null);

  const sarvamSttReady = Boolean(backendStatus?.voice?.sttConfigured);
  const sarvamTtsReady = Boolean(backendStatus?.voice?.ttsConfigured);

  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || threads[0];
  }, [threads, activeThreadId]);

  const messages = activeThread?.messages || [];

  useEffect(() => {
    if (activeThread && activeThread.id !== activeThreadId) {
      setActiveThreadId(activeThread.id);
    }
  }, [activeThread, activeThreadId]);

  useEffect(() => {
    if (userId) saveChatThreads(threads, userId);
  }, [threads, userId]);

  useEffect(() => {
    if (userId && activeThread?.id) {
      saveActiveThreadId(activeThread.id, userId);
    }
  }, [activeThread?.id, userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeThread?.id]);

  useEffect(() => {
    const refreshCaps = () => setVoiceCaps(getVoiceCapabilities(language));
    refreshCaps();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshCaps);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', refreshCaps);
    }
  }, [language]);

  useEffect(() => {
    if (voiceListening && voiceStage === 'recording') {
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [voiceListening, voiceStage]);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop?.();
      stopBrowserSpeaking();
      audioPlayerRef.current?.pause?.();
    };
  }, []);

  const sortedPastThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return [...threads]
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
      .filter((t) => {
        if (!q) return true;
        const hay = `${t.title} ${t.messages.map((m) => m.text).join(' ')}`.toLowerCase();
        return hay.includes(q);
      });
  }, [threads, threadSearch]);

  const savedThreadsCount = useMemo(
    () => threads.filter((t) => t.messages.length > 0).length,
    [threads]
  );

  function updateThreadMessages(threadId, updater) {
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        const nextMessages = updater(t.messages);
        return {
          ...t,
          title: deriveThreadTitle(nextMessages),
          language: t.messages.length === 0 ? language : t.language,
          updatedAt: new Date().toISOString(),
          messages: nextMessages.slice(-50),
        };
      })
    );
  }

  async function playAssistantAudio(msg) {
    const replyLang = msg.detectedLanguage || language;
    setVoiceNotice('');
    const fullText = [
      msg.text,
      msg.tomorrowActions?.length
        ? `${(UI_COPY[replyLang] || copy).tomorrowTitle}: ${msg.tomorrowActions.join('. ')}`
        : '',
    ]
      .filter(Boolean)
      .join('. ');

    if (sarvamTtsReady) {
      try {
        setTtsLoadingId(msg.id);
        let audioUrl = audioUrlsByMsg[msg.id];
        if (!audioUrl) {
          const tts = await generateSarvamTtsAudio({ text: fullText, languageCode: replyLang });
          audioUrl = tts.audioUrl;
          setAudioUrlsByMsg((prev) => ({ ...prev, [msg.id]: audioUrl }));
        }
        setSpeakingMessageId(msg.id);
        if (audioPlayerRef.current) audioPlayerRef.current.pause();
        const audio = new Audio(audioUrl);
        audioPlayerRef.current = audio;
        audio.onended = () => setSpeakingMessageId(null);
        audio.onerror = () => {
          setSpeakingMessageId(null);
          setVoiceNotice(t('ai.audioPlayError'));
        };
        await audio.play();
      } catch (err) {
        setSpeakingMessageId(null);
        setVoiceNotice(err?.message || t('ai.ttsError'));
      } finally {
        setTtsLoadingId(null);
      }
      return;
    }

    const started = speakWithBrowserFallback({
      text: fullText,
      languageCode: replyLang,
      onEnd: () => setSpeakingMessageId(null),
      onError: (errMsg) => {
        setSpeakingMessageId(null);
        setVoiceNotice(errMsg);
      },
    });
    if (started) setSpeakingMessageId(msg.id);
  }

  function stopAnyAudioPlayback() {
    stopBrowserSpeaking();
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
    }
    setSpeakingMessageId(null);
  }

  async function handleSend(customText, options = {}) {
    const text = (typeof customText === 'string' ? customText : input).trim();
    if (!text || loading || !activeThread) return;

    const targetThreadId = activeThread.id;
    setError('');
    setVoiceNotice('');

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      viaVoice: Boolean(options.fromVoice),
      timestamp: new Date().toISOString(),
    };

    const streamMsgId = `a-${Date.now()}`;
    const nextHistory = [...messages, userMsg];
    updateThreadMessages(targetThreadId, () => [
      ...nextHistory,
      {
        id: streamMsgId,
        role: 'assistant',
        text: '',
        sources: [],
        tomorrowActions: [],
        verificationNote: '',
        isStreaming: true,
        timestamp: new Date().toISOString(),
      },
    ]);
    if (typeof customText !== 'string') setInput('');
    setLoading(true);

    try {
      const response = await sendChatMessage({
        message: text,
        language,
        history: nextHistory,
        conversationId: targetThreadId,
      });

      // If backend assigned/resolved a conversationId (e.g. legacy fallback), keep thread ID in sync
      const resolvedConvId = response?.conversationId || targetThreadId;
      if (resolvedConvId !== targetThreadId) {
        setThreads((prev) =>
          prev.map((th) =>
            th.id === targetThreadId ? { ...th, id: resolvedConvId, isLocalDraft: false } : th
          )
        );
        setActiveThreadId(resolvedConvId);
      } else {
        setThreads((prev) =>
          prev.map((th) => (th.id === targetThreadId ? { ...th, isLocalDraft: false } : th))
        );
      }

      const answerText =
        response?.answer ||
        response?.data?.answer ||
        t('ai.emptyReplyError');

      const providerUsed = response?.provider || response?.providerUsed || 'gemini';
      const modelUsed = response?.provider || response?.modelUsed || 'gemini-3.5-flash-lite';

      onProviderUsed?.({
        providerUsed,
        modelUsed,
        fallbackUsed: Boolean(response?.fallbackUsed),
      });

      const finalMsg = {
        id: streamMsgId,
        role: 'assistant',
        text: answerText,
        sources: Array.isArray(response?.data?.sources) ? response.data.sources : [],
        tomorrowActions: Array.isArray(response?.data?.tomorrowActions)
          ? response.data.tomorrowActions
          : [],
        verificationNote: response?.data?.verificationNote || '',
        isPreview: Boolean(response?.isPreview),
        isStreaming: false,
        detectedLanguage: response?.language || response?.detectedLanguage || language,
        suggestedActions: Array.isArray(response?.suggestedActions) ? response.suggestedActions : [],
        contextUsed: Boolean(response?.contextUsed),
        providerUsed,
        modelUsed,
        fallbackUsed: Boolean(response?.fallbackUsed),
        retrievalMethod: response?.retrievalMethod,
        timestamp: new Date().toISOString(),
      };

      updateThreadMessages(resolvedConvId, (prevMsgs) =>
        prevMsgs.map((m) => (m.id === streamMsgId ? finalMsg : m))
      );

      if (options.fromVoice && autoSpeakReply && (sarvamTtsReady || voiceCaps.ttsSupported)) {
        playAssistantAudio(finalMsg);
      }
    } catch (err) {
      updateThreadMessages(targetThreadId, (prevMsgs) =>
        prevMsgs.filter((m) => !(m.id === streamMsgId && !m.text))
      );
      setError(err?.message || t('ai.serviceError'));
    } finally {
      setLoading(false);
    }
  }

  handleSendRef.current = handleSend;

  function handleNewChat() {
    stopAnyAudioPlayback();
    setError('');
    setVoiceNotice('');
    const existingEmpty = threads.find((t) => t.messages.length === 0);
    if (existingEmpty) {
      setActiveThreadId(existingEmpty.id);
    } else {
      const fresh = createChatThread(language);
      setThreads((prev) => [fresh, ...prev]);
      setActiveThreadId(fresh.id);
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) setSidebarOpen(false);
  }

  function handleSelectThread(threadId) {
    stopAnyAudioPlayback();
    setError('');
    setVoiceNotice('');
    setActiveThreadId(threadId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) setSidebarOpen(false);
  }

  async function handleDeleteThread(e, threadId) {
    e.stopPropagation();
    stopAnyAudioPlayback();
    const target = threads.find((th) => th.id === threadId);
    if (target && !target.isLocalDraft && target.messages.length > 0) {
      try {
        await deleteAiConversationApi(threadId);
      } catch (err) {
        setError(err?.message || 'Unable to delete conversation.');
        return;
      }
    }
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== threadId);
      if (remaining.length === 0) {
        const fresh = createChatThread(language);
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThreadId === threadId) setActiveThreadId(remaining[0].id);
      return remaining;
    });
  }

  async function handleClearCurrent() {
    if (!activeThread) return;
    stopAnyAudioPlayback();
    setError('');
    setVoiceNotice('');
    if (!activeThread.isLocalDraft && activeThread.messages.length > 0) {
      try {
        await deleteAiConversationApi(activeThread.id);
      } catch (err) {
        setError(err?.message || 'Unable to clear conversation.');
        return;
      }
    }
    updateThreadMessages(activeThread.id, () => []);
  }

  async function handleClearAllChats() {
    stopAnyAudioPlayback();
    setError('');
    setVoiceNotice('');
    try {
      await clearAllAiConversationsApi();
    } catch (err) {
      setError(err?.message || 'Unable to clear conversations.');
      return;
    }
    const fresh = createChatThread(language);
    setThreads([fresh]);
    setActiveThreadId(fresh.id);
  }

  function handleToggleMic() {
    setVoiceNotice('');
    setVoiceInterim('');
    if (voiceListening) {
      recorderRef.current?.stop?.();
      if (!sarvamSttReady) {
        setVoiceListening(false);
        setVoiceStage('');
      }
      return;
    }

    stopAnyAudioPlayback();
    setVoiceListening(true);

    if (sarvamSttReady) {
      recorderRef.current = startSarvamAudioRecording({
        languageCode: language,
        mode: 'transcribe',
        onStatusChange: (stage) => setVoiceStage(stage),
        onTranscript: (sttResult) => {
          setVoiceListening(false);
          setVoiceStage('');
          if (autoSendVoice) {
            handleSendRef.current?.(sttResult.transcript, { fromVoice: true });
          } else {
            setInput((prev) =>
              prev ? `${prev} ${sttResult.transcript}` : sttResult.transcript
            );
          }
        },
        onError: (msg) => {
          setVoiceNotice(msg);
          setVoiceListening(false);
          setVoiceStage('');
        },
      });
      return;
    }

    recorderRef.current = startBrowserSpeechRecognition({
      languageCode: language,
      onStatusChange: (stage) => setVoiceStage(stage),
      onInterimResult: (partial) => setVoiceInterim(partial),
      onResult: (transcript) => {
        setVoiceInterim('');
        setVoiceStage('');
        setVoiceListening(false);
        if (autoSendVoice) {
          handleSendRef.current?.(transcript, { fromVoice: true });
        } else {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      },
      onError: (msg) => {
        setVoiceInterim('');
        setVoiceStage('');
        setVoiceNotice(msg);
        setVoiceListening(false);
      },
      onEnd: () => {
        setVoiceInterim('');
        setVoiceStage('');
        setVoiceListening(false);
      },
    });
  }

  function handleToggleSpeak(msg) {
    if (speakingMessageId === msg.id) {
      stopAnyAudioPlayback();
      return;
    }
    playAssistantAudio(msg);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col rounded-2xl border border-[#315C49]/15 bg-[#F4FAF6] shadow-sm">
      <div className="flex items-center justify-between border-b border-[#315C49]/15 px-3.5 py-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#315C49]" />
          <h2 className="text-sm font-semibold text-[#1E3529]">{t('ai.pastChats')}</h2>
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#315C49] border border-[#315C49]/15">
            {savedThreadsCount}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label={t('ai.closeSidebar')}
          className="rounded-lg p-1 text-[#315C49] hover:bg-[#E8F3EC]"
        >
          <X className="h-4 w-4 lg:hidden" />
          <PanelLeftClose className="hidden h-4 w-4 lg:block" />
        </button>
      </div>

      <div className="space-y-2.5 p-3">
        <button
          type="button"
          onClick={handleNewChat}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#315C49] px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#254738]"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>{t('ai.startNewChat')}</span>
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#315C49]/70" />
          <input
            type="text"
            value={threadSearch}
            onChange={(e) => setThreadSearch(e.target.value)}
            placeholder={t('ai.searchPlaceholder')}
            className="w-full rounded-xl border border-[#315C49]/20 bg-white py-1.5 pr-3 pl-8 text-xs text-[#1E3529] placeholder:text-[#1E3529]/50 focus:border-[#315C49] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
        {historyLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl bg-white p-3 text-xs text-[#315C49]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{t('common.loading')}</span>
          </div>
        ) : sortedPastThreads.length === 0 ? (
          <p className="rounded-xl bg-white p-3 text-center text-xs text-[#1E3529]/65">
            {t('ai.noPastChats')}
          </p>
        ) : (
          sortedPastThreads.map((thread) => {
            const isActive = thread.id === activeThread?.id;
            return (
              <div
                key={thread.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectThread(thread.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectThread(thread.id);
                  }
                }}
                className={`group flex cursor-pointer items-start justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                  isActive
                    ? 'border-[#315C49] bg-white shadow-xs ring-1 ring-[#315C49]/20'
                    : 'border-transparent bg-white/75 hover:border-[#315C49]/30 hover:bg-white'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#1E3529]">
                    {thread.title && thread.title !== 'New conversation'
                      ? thread.title
                      : t('ai.newConversation')}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#1E3529]/60">
                    <span>{formatShortTime(thread.updatedAt)}</span>
                    <span>•</span>
                    <span>{t('ai.msgsCount', { count: thread.messages.length })}</span>
                    <span>•</span>
                    <span className="uppercase">{thread.language || language}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleDeleteThread(e, thread.id)}
                  title={t('ai.deleteConversation')}
                  aria-label={t('ai.deleteConversation')}
                  className="shrink-0 rounded-md p-1 text-[#1E3529]/45 opacity-80 transition hover:bg-[#F4FAF6] hover:text-red-700 group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="space-y-2 border-t border-[#315C49]/15 p-3">
        {savedThreadsCount > 0 && (
          <button
            type="button"
            onClick={handleClearAllChats}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#315C49]/20 bg-white px-2.5 py-1.5 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t('ai.clearAllChats')}</span>
          </button>
        )}

        <div className="rounded-xl border border-[#315C49]/15 bg-white p-2.5 text-[11px] text-[#1E3529]/80">
          <p className="font-semibold text-[#315C49]">{t('ai.voiceStatusTitle')}</p>
          <p className="mt-0.5">
            STT: <span className="font-medium">{t('ai.browserFallback')}</span>
          </p>
          <p className="mt-0.5">
            TTS: <span className="font-medium">{t('ai.browserFallback')}</span>
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex gap-4">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-[#1E3529]/30 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        aria-label={t('ai.pastChats')}
        className={`fixed inset-y-0 left-0 z-40 w-64 p-3 transition-transform duration-200 ease-out lg:static lg:z-auto lg:p-0 lg:transition-all ${
          sidebarOpen
            ? 'translate-x-0 lg:w-64 lg:shrink-0 lg:opacity-100'
            : '-translate-x-full lg:hidden'
        }`}
      >
        <div className="h-full lg:h-[640px]">{sidebarContent}</div>
      </aside>

      {/* Main Chat Card */}
      <section className="flex min-h-[580px] min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#315C49]/15 bg-white shadow-sm lg:h-[640px]">
        {/* Chat Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#315C49]/15 bg-[#F4FAF6] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#315C49]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#315C49] shadow-2xs transition hover:bg-[#E8F3EC]"
              >
                <PanelLeftOpen className="h-4 w-4" />
                <span>{t('ai.pastChatsCount', { count: savedThreadsCount })}</span>
              </button>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-[#1E3529] sm:text-base">
                {activeThread?.messages?.length > 0 ? activeThread.title : t('ai.askTitle')}
              </h2>
              <p className="truncate text-xs text-[#1E3529]/65">
                {t('ai.chatSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#315C49]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#315C49] transition hover:bg-[#E8F3EC]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('ai.newChat')}</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearCurrent}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#315C49]/20 bg-white px-2.5 py-1.5 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('ai.clearChat')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact Connected Business Context Strip */}
        {bizContext?.business && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-[#315C49]/10 bg-[#F7FBF8] px-4 py-2 text-[11px] text-[#1E3529]">
            <span className="font-semibold text-[#315C49]">
              Connected: {bizContext.business.name}
            </span>
            {bizContext.business.domainLabel && (
              <span className="rounded-full bg-[#E8F3EC] px-2 py-0.5 text-[#315C49]">
                {bizContext.business.domainLabel}
              </span>
            )}
            {bizContext.financials?.hasData && (
              <span className="rounded-full bg-white border border-[#315C49]/15 px-2 py-0.5">
                Net Profit: ₹{Number(bizContext.financials.netProfit || 0).toLocaleString('en-IN')}
              </span>
            )}
            {bizContext.inventory?.lowStockCount > 0 && (
              <button
                type="button"
                onClick={() => handleSend('Review my low stock items and suggest restocking priorities.')}
                className="cursor-pointer rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-medium text-amber-900 hover:bg-amber-100"
              >
                {bizContext.inventory.lowStockCount} Low Stock
              </button>
            )}
            {bizContext.compliance?.pendingMandatoryCount > 0 && (
              <button
                type="button"
                onClick={() => handleSend('Which mandatory compliance items are pending for my business?')}
                className="cursor-pointer rounded-full border border-[#315C49]/25 bg-white px-2 py-0.5 font-medium text-[#315C49] hover:bg-[#E8F3EC]"
              >
                {bizContext.compliance.pendingMandatoryCount} Compliance Pending
              </button>
            )}
          </div>
        )}

        {/* Scrollable Message Thread */}
        <div className="flex-1 space-y-5 overflow-y-auto bg-white px-4 py-5 sm:px-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-4 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F3EC] text-[#315C49] shadow-xs">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-semibold text-[#1E3529]">
                {t('ai.welcomeTitle')}
              </h3>
              <p className="mt-1 max-w-lg text-sm text-[#1E3529]/70">
                {t('ai.welcomeDesc')}
              </p>

              <button
                type="button"
                onClick={handleToggleMic}
                className={`mt-5 inline-flex cursor-pointer items-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold shadow-sm transition ${
                  voiceListening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-[#315C49] text-white hover:bg-[#254738]'
                }`}
              >
                {voiceListening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>
                  {voiceListening
                    ? voiceStage === 'transcribing'
                      ? t('ai.transcribing')
                      : t('ai.listeningSeconds', { seconds: recordingSeconds })
                    : t('ai.voiceStart')}
                </span>
              </button>

              <div className="mt-7 w-full max-w-2xl text-left">
                <p className="mb-2.5 text-center text-xs font-semibold uppercase tracking-wider text-[#315C49]">
                  {t('ai.suggestedTitle')}
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {localizedQuestions.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      disabled={loading}
                      onClick={() => handleSend(q.text)}
                      className="cursor-pointer rounded-xl border border-[#315C49]/15 bg-[#F4FAF6] px-4 py-3 text-left text-xs text-[#1E3529] transition hover:border-[#315C49]/45 hover:bg-[#E8F3EC] disabled:opacity-50 sm:text-sm"
                    >
                      <div className="font-medium text-[#1E3529]">{q.text}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mt-0.5 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#315C49] text-white sm:flex">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3.5 sm:max-w-[82%] ${
                    msg.role === 'user'
                      ? 'rounded-tr-sm bg-[#315C49] text-white shadow-xs'
                      : 'rounded-tl-sm border border-[#315C49]/15 bg-[#F4FAF6] text-[#1E3529]'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div>
                      <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                      {msg.viaVoice && (
                        <span className="mt-1 inline-block text-[10px] text-white/75">
                          {t('ai.sentViaVoice')}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div>
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#315C49]">
                            {t('ai.assistantName')}
                          </span>
                          {msg.detectedLanguage && msg.detectedLanguage !== 'unknown' && (
                            <span className="rounded-full border border-[#315C49]/20 bg-[#E8EFE9] px-2 py-0.5 text-[10px] font-semibold text-[#315C49]">
                              {({
                                en: 'English',
                                ta: 'தமிழ்',
                                te: 'తెలుగు',
                                kn: 'ಕನ್ನಡ',
                                hi: 'हिन्दी',
                              })[msg.detectedLanguage] || msg.detectedLanguage}
                            </span>
                          )}
                          {msg.providerUsed && (
                            <span className="rounded-full border border-[#315C49]/20 bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#315C49]">
                              {msg.isPreview
                                ? t('ai.previewLabel')
                                : `${msg.providerUsed.toUpperCase()}${msg.fallbackUsed ? ` (${t('ai.fallbackLabel')})` : ''}`}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleSpeak(msg)}
                          disabled={ttsLoadingId === msg.id}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#315C49]/25 bg-white px-2.5 py-1 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC] disabled:opacity-50"
                        >
                          {ttsLoadingId === msg.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>{t('ai.preparingAudio')}</span>
                            </>
                          ) : speakingMessageId === msg.id ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5" />
                              <span>{t('ai.stopAudio')}</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>{t('ai.listen')}</span>
                            </>
                          )}
                        </button>
                      </div>

                      {audioUrlsByMsg[msg.id] && (
                        <audio
                          controls
                          src={audioUrlsByMsg[msg.id]}
                          className="mb-3 h-8 w-full"
                        />
                      )}

                      {msg.text ? (
                        <FormattedText text={msg.text} />
                      ) : (
                        <div className="inline-flex items-center gap-2 text-sm text-[#315C49]">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>{t('ai.thinking')}</span>
                        </div>
                      )}

                      {msg.verificationNote && (
                        <p className="mt-3 rounded-xl border border-[#315C49]/15 bg-white px-3 py-2 text-xs text-[#1E3529]/80">
                          <strong className="text-[#315C49]">{t('ai.noteLabel')} </strong>
                          {msg.verificationNote}
                        </p>
                      )}

                      {msg.sources?.length > 0 && (
                        <div className="mt-3 border-t border-[#315C49]/15 pt-2.5">
                          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#315C49]">
                            {t('ai.referencedSchemes')} ({msg.retrievalMethod || 'RAG'})
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.sources.map((src, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#315C49]/20 bg-white px-2.5 py-1 text-xs font-medium text-[#315C49]"
                              >
                                <span>{src.label}</span>
                                {src.date && (
                                  <span className="text-[10px] text-[#1E3529]/55">
                                    ({src.date})
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <TomorrowActionPlan
                        actions={msg.tomorrowActions}
                        language={msg.detectedLanguage || language}
                      />

                      {Array.isArray(msg.suggestedActions) && msg.suggestedActions.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-[#315C49]/15 pt-2.5">
                          {msg.suggestedActions.map((act, idx) => {
                            const actionKey = `${msg.id}-${idx}`;
                            const done = executedActions[actionKey] === 'done';
                            const busy = actionBusyKey === actionKey;
                            return (
                              <button
                                key={actionKey}
                                type="button"
                                disabled={done || busy}
                                onClick={() => handleConfirmSuggestedAction(actionKey, act)}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                                  done
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : act.type === 'navigate'
                                    ? 'border-[#315C49]/25 bg-white text-[#315C49] hover:bg-[#E8F3EC]'
                                    : 'border-[#315C49] bg-[#315C49] text-white hover:bg-[#254738]'
                                } disabled:opacity-60`}
                              >
                                <span>
                                  {done
                                    ? 'Confirmed & Saved'
                                    : busy
                                    ? 'Saving...'
                                    : act.type === 'navigate'
                                    ? act.label
                                    : `Confirm: ${act.label}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && !messages.some((m) => m.isStreaming) && (
            <div className="flex items-start gap-2.5">
              <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#315C49] text-white sm:flex">
                <Bot className="h-4 w-4" />
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#315C49]/15 bg-[#F4FAF6] px-4 py-3 text-sm text-[#315C49]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t('ai.thinking')}</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Live Recording Status */}
        {(voiceListening || voiceStage === 'transcribing') && (
          <div className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-xl border border-[#315C49]/30 bg-[#E8F3EC] px-3.5 py-2.5 text-xs text-[#1E3529] sm:mx-5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#315C49]" />
              <span className="font-semibold text-[#315C49]">
                {voiceStage === 'transcribing'
                  ? t('ai.transcribing')
                  : voiceStage === 'requesting'
                  ? t('ai.allowMic')
                  : t('ai.recordingStatus', { seconds: recordingSeconds })}
              </span>
              {voiceInterim && <span className="text-[#1E3529]/85">"{voiceInterim}"</span>}
            </div>
            {voiceStage !== 'transcribing' && (
              <button
                type="button"
                onClick={handleToggleMic}
                className="cursor-pointer rounded-lg border border-[#315C49]/25 bg-white px-2.5 py-1 text-xs font-semibold text-[#315C49] hover:bg-[#F4FAF6]"
              >
                {t('ai.stopAndSend')}
              </button>
            )}
          </div>
        )}

        {(error || voiceNotice) && (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 sm:mx-5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error || voiceNotice}</span>
          </div>
        )}

        {/* Quick Prompts Strip while chatting */}
        {messages.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto border-t border-[#315C49]/10 bg-white px-3 py-2 sm:px-4">
            {localizedQuestions.map((q) => (
              <button
                key={q.id}
                type="button"
                disabled={loading}
                onClick={() => handleSend(q.text)}
                className="shrink-0 cursor-pointer rounded-full border border-[#315C49]/20 bg-[#F4FAF6] px-3 py-1 text-xs font-medium text-[#315C49] transition hover:border-[#315C49]/40 hover:bg-[#E8F3EC] disabled:opacity-50"
              >
                {q.text}
              </button>
            ))}
          </div>
        )}

        {/* Clean Composer Dock */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="border-t border-[#315C49]/15 bg-[#F4FAF6] p-3 sm:p-4"
        >
          <div className="flex flex-col gap-2 rounded-2xl border border-[#315C49]/20 bg-white p-2 shadow-2xs sm:flex-row sm:items-end">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={t('ai.inputPlaceholder')}
              className="flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-[#1E3529] placeholder:text-[#1E3529]/50 focus:outline-none"
            />

            <div className="flex items-center gap-2 px-1 pb-0.5 sm:px-0 sm:pb-0">
              <button
                type="button"
                onClick={handleToggleMic}
                disabled={loading || voiceStage === 'transcribing'}
                title={voiceListening ? t('ai.voiceStop') : t('ai.voiceStart')}
                className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition ${
                  voiceListening
                    ? 'border-red-500 bg-red-50 text-red-700'
                    : 'border-[#315C49]/25 bg-[#F4FAF6] text-[#315C49] hover:bg-[#E8F3EC]'
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                {voiceListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{voiceListening ? t('ai.voiceStop') : t('ai.mic')}</span>
              </button>

              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#315C49] px-5 text-sm font-semibold text-white transition hover:bg-[#254738] disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none"
              >
                <Send className="h-4 w-4" />
                <span>{t('ai.send')}</span>
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#1E3529]/70">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-1.5 select-none">
                <input
                  type="checkbox"
                  checked={autoSendVoice}
                  onChange={(e) => setAutoSendVoice(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#315C49]"
                />
                <span>{t('ai.autoSendVoice')}</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 select-none">
                <input
                  type="checkbox"
                  checked={autoSpeakReply}
                  onChange={(e) => setAutoSpeakReply(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#315C49]"
                />
                <span>{t('ai.speakReply')}</span>
              </label>
            </div>
            <span className="hidden sm:inline">{t('ai.composerHint')}</span>
          </div>
        </form>
      </section>
    </div>
  );
}
