import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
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
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SUGGESTED_QUESTIONS, UI_COPY } from './aiContent';
import {
  createChatThread,
  deriveThreadTitle,
  getVoiceCapabilities,
  loadActiveThreadId,
  loadChatThreads,
  requestAiGeneration,
  saveActiveThreadId,
  saveChatThreads,
  speakText,
  startVoiceRecognition,
  stopSpeaking,
} from './aiService';
import { FormattedText, TomorrowActionPlan } from './AiLayout';

function formatShortTime(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

export default function AiChatPage({ language, onModeDetected }) {
  const copy = UI_COPY[language] || UI_COPY.en;

  const [threads, setThreads] = useState(() => {
    const loaded = loadChatThreads(language);
    return loaded.length > 0 ? loaded : [createChatThread(language)];
  });

  const [activeThreadId, setActiveThreadId] = useState(() => {
    const loaded = loadChatThreads(language);
    const savedId = loadActiveThreadId();
    if (savedId && loaded.some((t) => t.id === savedId)) return savedId;
    return loaded[0]?.id || '';
  });

  // Slide-out sidebar state: open by default on desktop, closed on smaller screens
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [threadSearch, setThreadSearch] = useState('');

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceStage, setVoiceStage] = useState('');
  const [voiceInterim, setVoiceInterim] = useState('');
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [autoSpeakReply, setAutoSpeakReply] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [voiceCaps, setVoiceCaps] = useState(() => getVoiceCapabilities(language));

  const recognitionRef = useRef(null);
  const handleSendRef = useRef(null);
  const bottomRef = useRef(null);

  // Ensure activeThreadId always points to a valid thread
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
    saveChatThreads(threads);
  }, [threads]);

  useEffect(() => {
    if (activeThread?.id) {
      saveActiveThreadId(activeThread.id);
    }
  }, [activeThread?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeThread?.id]);

  useEffect(() => {
    const refreshCaps = () => setVoiceCaps(getVoiceCapabilities(language));
    refreshCaps();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshCaps);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshCaps);
      };
    }
  }, [language]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
      stopSpeaking();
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
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    updateThreadMessages(targetThreadId, () => nextHistory);
    if (typeof customText !== 'string') setInput('');
    setLoading(true);

    try {
      const response = await requestAiGeneration({
        task: 'chat',
        language,
        payload: { message: text },
        history: nextHistory,
      });

      onModeDetected?.(response.mode);

      const aiData = response.data || {};
      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: aiData.answer || 'I could not generate a response right now.',
        sources: Array.isArray(aiData.sources) ? aiData.sources : [],
        tomorrowActions: Array.isArray(aiData.tomorrowActions) ? aiData.tomorrowActions : [],
        isDemo: response.mode === 'demo' || Boolean(aiData.isDemo),
        timestamp: new Date().toISOString(),
      };

      updateThreadMessages(targetThreadId, (prevMsgs) => [...prevMsgs, assistantMsg]);

      if (options.fromVoice && autoSpeakReply && voiceCaps.ttsSupported) {
        const spokenSummary = [
          assistantMsg.text,
          assistantMsg.tomorrowActions?.length
            ? `${copy.tomorrowTitle}: ${assistantMsg.tomorrowActions.join('. ')}`
            : '',
        ]
          .filter(Boolean)
          .join('. ');

        const started = speakText({
          text: spokenSummary,
          languageCode: language,
          onEnd: () => setSpeakingMessageId(null),
          onError: () => setSpeakingMessageId(null),
        });
        if (started) {
          setSpeakingMessageId(assistantMsg.id);
        }
      }
    } catch (err) {
      setError(err?.message || 'Unable to reach AI service. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  handleSendRef.current = handleSend;

  function handleNewChat() {
    stopSpeaking();
    setSpeakingMessageId(null);
    setError('');
    setVoiceNotice('');

    // Reuse an existing empty chat if already on one
    const existingEmpty = threads.find((t) => t.messages.length === 0);
    if (existingEmpty) {
      setActiveThreadId(existingEmpty.id);
    } else {
      const fresh = createChatThread(language);
      setThreads((prev) => [fresh, ...prev]);
      setActiveThreadId(fresh.id);
    }

    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }

  function handleSelectThread(threadId) {
    stopSpeaking();
    setSpeakingMessageId(null);
    setError('');
    setVoiceNotice('');
    setActiveThreadId(threadId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }

  function handleDeleteThread(e, threadId) {
    e.stopPropagation();
    stopSpeaking();
    setSpeakingMessageId(null);

    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== threadId);
      if (remaining.length === 0) {
        const fresh = createChatThread(language);
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThreadId === threadId) {
        setActiveThreadId(remaining[0].id);
      }
      return remaining;
    });
  }

  function handleClearCurrent() {
    if (!activeThread) return;
    stopSpeaking();
    setSpeakingMessageId(null);
    setError('');
    setVoiceNotice('');
    updateThreadMessages(activeThread.id, () => []);
  }

  function handleClearAllChats() {
    stopSpeaking();
    setSpeakingMessageId(null);
    setError('');
    setVoiceNotice('');
    const fresh = createChatThread(language);
    setThreads([fresh]);
    setActiveThreadId(fresh.id);
  }

  function handleToggleMic() {
    setVoiceNotice('');
    setVoiceInterim('');
    if (voiceListening) {
      recognitionRef.current?.stop?.();
      setVoiceListening(false);
      setVoiceStage('');
      return;
    }

    if (!voiceCaps.recognitionSupported) {
      setVoiceNotice(
        'Voice mic is not supported in this browser. Open http://localhost:5173/ai/chat in Google Chrome or Microsoft Edge, or type your question below.'
      );
      return;
    }

    stopSpeaking();
    setSpeakingMessageId(null);
    setVoiceListening(true);
    setVoiceStage('requesting');

    recognitionRef.current = startVoiceRecognition({
      languageCode: language,
      onStatusChange: (stage) => {
        setVoiceStage(stage);
      },
      onInterimResult: (partial) => {
        setVoiceInterim(partial);
      },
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
    setVoiceNotice('');
    if (speakingMessageId === msg.id) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }

    const fullText = [
      msg.text,
      msg.tomorrowActions?.length
        ? `${copy.tomorrowTitle}: ${msg.tomorrowActions.join('. ')}`
        : '',
    ]
      .filter(Boolean)
      .join('. ');

    const started = speakText({
      text: fullText,
      languageCode: language,
      onEnd: () => setSpeakingMessageId(null),
      onError: (errMsg) => {
        setSpeakingMessageId(null);
        setVoiceNotice(errMsg);
      },
    });

    if (started) {
      setSpeakingMessageId(msg.id);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col rounded-2xl border border-[#315C49]/20 bg-[#F4FAF6] shadow-xs">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between border-b border-[#315C49]/15 px-3.5 py-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#315C49]" />
          <h2 className="text-sm font-semibold text-[#1E3529]">Past Chats</h2>
          <span className="rounded-full bg-[#E8F3EC] px-2 py-0.5 text-[11px] font-semibold text-[#315C49]">
            {savedThreadsCount}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close past chats sidebar"
          className="rounded-lg p-1 text-[#315C49] hover:bg-[#E8F3EC]"
        >
          <X className="h-4 w-4 lg:hidden" />
          <PanelLeftClose className="hidden h-4 w-4 lg:block" />
        </button>
      </div>

      {/* New Chat + Search */}
      <div className="space-y-2.5 p-3">
        <button
          type="button"
          onClick={handleNewChat}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#315C49] px-3 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#254738]"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>New Chat</span>
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#315C49]/70" />
          <input
            type="text"
            value={threadSearch}
            onChange={(e) => setThreadSearch(e.target.value)}
            placeholder="Search past chats..."
            className="w-full rounded-lg border border-[#315C49]/25 bg-white py-1.5 pr-3 pl-8 text-xs text-[#1E3529] placeholder:text-[#1E3529]/50 focus:border-[#315C49] focus:outline-none"
          />
        </div>
      </div>

      {/* Past Chats List */}
      <div className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
        {sortedPastThreads.length === 0 ? (
          <p className="rounded-xl bg-white p-3 text-center text-xs text-[#1E3529]/65">
            No matching past chats.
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
                    ? 'border-[#315C49] bg-[#E8F3EC] shadow-xs'
                    : 'border-[#315C49]/15 bg-white hover:border-[#315C49]/40 hover:bg-[#E8F3EC]/50'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#1E3529]">
                    {thread.title || 'New conversation'}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#1E3529]/65">
                    <span>{formatShortTime(thread.updatedAt)}</span>
                    <span>•</span>
                    <span>{thread.messages.length} msgs</span>
                    <span>•</span>
                    <span className="uppercase">{thread.language || 'en'}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleDeleteThread(e, thread.id)}
                  title="Delete conversation"
                  aria-label="Delete conversation"
                  className="shrink-0 rounded-md p-1 text-[#1E3529]/45 opacity-80 transition hover:bg-white hover:text-red-700 group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Footer: Clear All + Voice Status */}
      <div className="space-y-2.5 border-t border-[#315C49]/15 p-3">
        {savedThreadsCount > 0 && (
          <button
            type="button"
            onClick={handleClearAllChats}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#315C49]/25 bg-white px-2.5 py-1.5 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear all past chats</span>
          </button>
        )}

        <div className="rounded-xl border border-[#315C49]/15 bg-white p-2.5 text-[11px] text-[#1E3529]/80">
          <p className="font-semibold text-[#315C49]">Voice ({voiceCaps.locale})</p>
          <p className="mt-0.5">
            Mic:{' '}
            <span className="font-medium text-[#1E3529]">
              {voiceCaps.recognitionSupported ? 'Ready' : 'Browser unsupported'}
            </span>{' '}
            • Audio:{' '}
            <span className="font-medium text-[#1E3529]">
              {!voiceCaps.ttsSupported
                ? 'Unsupported'
                : voiceCaps.ttsLanguageSupported
                ? 'Ready'
                : voiceCaps.voicesLoaded
                ? 'No device voice'
                : 'Checking'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex gap-5">
      {/* Mobile Slide-Over Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-[#1E3529]/30 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* Slide-out Side Bar (Past Chats) */}
      <aside
        aria-label="Past chats sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-76 p-3 transition-transform duration-200 ease-out lg:static lg:z-auto lg:p-0 lg:transition-all ${
          sidebarOpen
            ? 'translate-x-0 lg:w-76 lg:shrink-0 lg:opacity-100'
            : '-translate-x-full lg:hidden'
        }`}
      >
        <div className="h-full lg:h-[640px]">{sidebarContent}</div>
      </aside>

      {/* Main Chat Panel */}
      <section className="flex min-h-[600px] min-w-0 flex-1 flex-col rounded-2xl border border-[#315C49]/20 bg-white shadow-xs lg:h-[640px]">
        {/* Chat Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl border-b border-[#315C49]/15 bg-[#F4FAF6] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#315C49]/30 bg-white px-2.5 py-1.5 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC]"
              >
                <PanelLeftOpen className="h-4 w-4" />
                <span>Past Chats ({savedThreadsCount})</span>
              </button>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-[#1E3529] sm:text-base">
                {activeThread?.messages?.length > 0
                  ? activeThread.title
                  : 'AI Co-Founder Assistant'}
              </h2>
              <p className="text-xs text-[#1E3529]/70">
                Type or tap the mic to ask questions. Past chats stay saved in the side bar.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#315C49]/30 bg-white px-2.5 py-1.5 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Chat</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearCurrent}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#315C49]/25 bg-white px-2.5 py-1.5 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearChat}</span>
              </button>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-white p-4 sm:p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F3EC] text-[#315C49]">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-[#1E3529]">
                Ask anything about starting or growing your business
              </h3>
              <p className="mt-1 max-w-md text-sm text-[#1E3529]/70">
                Use your microphone, type below, or pick a suggested question to begin.
              </p>

              <button
                type="button"
                onClick={handleToggleMic}
                className={`mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium shadow-xs transition ${
                  voiceListening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-[#315C49] text-white hover:bg-[#254738]'
                }`}
              >
                {voiceListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{voiceListening ? 'Listening... Tap to stop' : 'Ask a question with Mic'}</span>
              </button>

              <div className="mt-6 w-full max-w-2xl">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#315C49]">
                  {copy.suggestedTitle}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SUGGESTED_QUESTIONS.map((q) => {
                    const localized = q[language] || q.en;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        disabled={loading}
                        onClick={() => handleSend(localized)}
                        className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] px-3.5 py-2.5 text-left text-xs text-[#1E3529] transition hover:border-[#315C49] hover:bg-[#E8F3EC] disabled:opacity-50 sm:text-sm"
                      >
                        <div className="font-medium">{localized}</div>
                        {language !== 'en' && (
                          <div className="mt-0.5 text-[11px] text-[#1E3529]/65">{q.en}</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[85%] ${
                    msg.role === 'user'
                      ? 'bg-[#315C49] text-white'
                      : 'border border-[#315C49]/20 bg-[#F4FAF6] text-[#1E3529]'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[#315C49]">
                          AI Co-Founder {msg.isDemo ? '• Demo Sample' : ''}
                        </span>
                        {voiceCaps.ttsSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(msg)}
                            disabled={voiceCaps.voicesLoaded && !voiceCaps.ttsLanguageSupported}
                            title={
                              voiceCaps.voicesLoaded && !voiceCaps.ttsLanguageSupported
                                ? `No ${language.toUpperCase()} voice installed on device`
                                : copy.listen
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#315C49]/30 bg-white px-2 py-1 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {speakingMessageId === msg.id ? (
                              <>
                                <VolumeX className="h-3.5 w-3.5" />
                                <span>{copy.stopListeningTts}</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>{copy.listen}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <FormattedText text={msg.text} />

                      {msg.sources?.length > 0 && (
                        <div className="mt-3 border-t border-[#315C49]/15 pt-2.5">
                          <p className="text-xs font-semibold text-[#315C49]">Sources & Dates</p>
                          <ul className="mt-1 space-y-1">
                            {msg.sources.map((src, idx) => (
                              <li key={idx} className="text-xs text-[#1E3529]/85">
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-[#315C49] underline"
                                >
                                  {src.label}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                                {src.date ? ` (${src.date})` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <TomorrowActionPlan actions={msg.tomorrowActions} language={language} />
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#315C49]/20 bg-[#F4FAF6] px-4 py-3 text-sm text-[#315C49]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{copy.thinking}</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Live Listening Indicator */}
        {voiceListening && (
          <div className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-xl border border-[#315C49]/35 bg-[#E8F3EC] px-3.5 py-2.5 text-xs text-[#1E3529] sm:mx-5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#315C49]" />
              <span className="font-semibold text-[#315C49]">
                {voiceStage === 'requesting'
                  ? 'Checking mic permission...'
                  : voiceStage === 'hearing'
                  ? `Hearing your voice (${voiceCaps.locale})...`
                  : `Mic is ON (${voiceCaps.locale})...`}
              </span>
              <span className="text-[#1E3529]/85">
                {voiceInterim
                  ? `"${voiceInterim}"`
                  : voiceStage === 'requesting'
                  ? 'Allow microphone access if prompted'
                  : 'Speak your question clearly now'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleToggleMic}
              className="rounded-lg border border-[#315C49]/25 bg-white px-2.5 py-1 text-xs font-medium text-[#315C49] hover:bg-[#F4FAF6]"
            >
              Stop
            </button>
          </div>
        )}

        {/* Notices & Error */}
        {(error || voiceNotice) && (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 sm:mx-5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error || voiceNotice}</span>
          </div>
        )}

        {/* Quick Suggested Chips when already chatting */}
        {messages.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto border-t border-[#315C49]/10 bg-white px-3 py-2 sm:px-4">
            {SUGGESTED_QUESTIONS.map((q) => {
              const localized = q[language] || q.en;
              return (
                <button
                  key={q.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSend(localized)}
                  className="shrink-0 rounded-full border border-[#315C49]/25 bg-[#F4FAF6] px-3 py-1 text-xs font-medium text-[#315C49] transition hover:bg-[#E8F3EC] disabled:opacity-50"
                >
                  {localized}
                </button>
              );
            })}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="rounded-b-2xl border-t border-[#315C49]/15 bg-[#F4FAF6]/75 p-3 sm:p-4"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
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
              placeholder={copy.inputPlaceholder}
              className="flex-1 resize-none rounded-xl border border-[#315C49]/30 bg-white px-3.5 py-2.5 text-sm text-[#1E3529] placeholder:text-[#1E3529]/50 focus:border-[#315C49] focus:outline-none"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                disabled={loading}
                title={voiceListening ? copy.voiceStop : copy.voiceStart}
                className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition ${
                  voiceListening
                    ? 'border-red-500 bg-red-50 text-red-700'
                    : 'border-[#315C49]/35 bg-white text-[#315C49] hover:bg-[#E8F3EC]'
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                {voiceListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{voiceListening ? copy.voiceStop : 'Mic'}</span>
              </button>

              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#315C49] px-4 text-sm font-medium text-white transition hover:bg-[#254738] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              >
                <Send className="h-4 w-4" />
                <span>{copy.send}</span>
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1E3529]/70">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-1.5 select-none">
                <input
                  type="checkbox"
                  checked={autoSendVoice}
                  onChange={(e) => setAutoSendVoice(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#315C49]"
                />
                <span>Auto-send voice question</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 select-none">
                <input
                  type="checkbox"
                  checked={autoSpeakReply}
                  onChange={(e) => setAutoSpeakReply(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#315C49]"
                />
                <span>Speak reply aloud</span>
              </label>
            </div>
            <span className="hidden sm:inline">Press Enter to send</span>
          </div>
        </form>
      </section>
    </div>
  );
}
