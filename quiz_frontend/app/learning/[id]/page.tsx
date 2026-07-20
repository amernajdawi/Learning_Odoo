'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ArrowLeft,
  FileText,
  Mic,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
  Headphones,
  Radio,
  CheckSquare,
} from 'lucide-react';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Layout } from '@/components/Layout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { learningApi, type LearningLanguage, type LearningMessage } from '@/lib/api/learning';
import { spokenForTts, splitLearningMessage } from '@/lib/learning/messageParts';
import { useVoiceLearning, type LivePhase } from '@/hooks/useVoiceLearning';

function formatBytes(size: number): string {
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function LearningSessionPage() {
  return (
    <ProtectedRoute>
      <LearningSessionContent />
    </ProtectedRoute>
  );
}

function phaseLabel(phase: LivePhase, busy: boolean, language: LearningLanguage): string {
  const de = language === 'de';
  if (busy || phase === 'processing') {
    return de ? 'Tutor denkt nach…' : 'Tutor is thinking…';
  }
  if (phase === 'listening') {
    return de ? 'Ich höre zu — sprich einfach' : 'Listening — speak naturally';
  }
  if (phase === 'speaking') {
    return de ? 'Tutor spricht…' : 'Tutor is speaking…';
  }
  return de ? 'Live-Gespräch aus' : 'Live conversation off';
}

function LearningSessionContent() {
  const params = useParams();
  const sessionId = parseInt(params.id as string, 10);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [localMessages, setLocalMessages] = useState<LearningMessage[]>([]);
  const [understandingLabel, setUnderstandingLabel] = useState<string | null>(null);
  const [language, setLanguage] = useState<LearningLanguage>('en');
  const [selectedLibrary, setSelectedLibrary] = useState<Set<string>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pendingSpeakRef = useRef<string | null>(null);
  const languageRef = useRef<LearningLanguage>('en');

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const { data: session, isLoading, isError, error: sessionQueryError } = useQuery({
    queryKey: ['learning-session', sessionId],
    queryFn: () => learningApi.getSession(sessionId),
    enabled: Number.isFinite(sessionId),
    retry: false,
  });

  const { data: health } = useQuery({
    queryKey: ['learning-health'],
    queryFn: learningApi.getHealth,
    retry: 1,
  });

  const { data: library = [], isLoading: libraryLoading } = useQuery({
    queryKey: ['learning-library'],
    queryFn: learningApi.listLibrary,
    retry: 1,
  });

  const attachedNames = useMemo(
    () => new Set((session?.documents || []).map((d) => d.name)),
    [session?.documents]
  );

  const allLibrarySelected =
    library.length > 0 && library.every((doc) => selectedLibrary.has(doc.id));

  const toggleLibraryItem = (id: string) => {
    setSelectedLibrary((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllLibrary = () => {
    if (allLibrarySelected) {
      setSelectedLibrary(new Set());
    } else {
      setSelectedLibrary(new Set(library.map((doc) => doc.id)));
    }
  };

  useEffect(() => {
    if (isError && sessionQueryError instanceof Error) {
      setError(sessionQueryError.message || 'Learning session not found');
    }
  }, [isError, sessionQueryError]);

  useEffect(() => {
    if (session?.messages) {
      setLocalMessages(session.messages);
    }
    if (session?.understanding_label) {
      setUnderstandingLabel(session.understanding_label);
    }
    if (session?.language === 'de' || session?.language === 'en') {
      setLanguage(session.language);
    }
  }, [session?.messages, session?.understanding_label, session?.language]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [localMessages]);

  const chatMutation = useMutation({
    mutationFn: ({ message, source }: { message: string; source: 'text' | 'voice' }) =>
      learningApi.chat(sessionId, message, source, languageRef.current),
    onSuccess: (data) => {
      setLocalMessages((prev) => [...prev, data.user_message, data.assistant_message]);
      setDraft('');
      setError(null);
      if (data.understanding_label) {
        setUnderstandingLabel(data.understanding_label);
      }
      if (data.language === 'de' || data.language === 'en') {
        setLanguage(data.language);
      }
      queryClient.invalidateQueries({ queryKey: ['learning-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['learning-session', sessionId] });
      const reply = data.assistant_message?.content?.trim();
      if (reply) {
        pendingSpeakRef.current = reply;
        speak(spokenForTts(reply));
      }
    },
    onError: (err: Error) => {
      setError(
        languageRef.current === 'de'
          ? err.message || 'Tutor konnte nicht antworten.'
          : err.message || 'Tutor could not respond. Check Ollama / gemma4 setup.'
      );
    },
  });

  const attachMutation = useMutation({
    mutationFn: () => {
      if (allLibrarySelected) {
        return learningApi.attachLibraryDocuments(sessionId, { select_all: true });
      }
      return learningApi.attachLibraryDocuments(sessionId, {
        filenames: Array.from(selectedLibrary),
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['learning-session', sessionId] });
      setSelectedLibrary(new Set());
      if (data.errors?.length) {
        setError(data.errors.join('; '));
      } else {
        setError(null);
      }
    },
    onError: (err: Error) => {
      setError(err.message || 'Could not attach selected PDFs');
    },
  });

  const sendMessage = useCallback(
    (text: string, source: 'text' | 'voice' = 'text') => {
      const message = text.trim();
      if (!message || chatMutation.isPending) return;
      chatMutation.mutate({ message, source });
    },
    [chatMutation]
  );

  const handleSpokenTurn = useCallback(
    (text: string) => {
      setDraft(text);
      sendMessage(text, 'voice');
    },
    [sendMessage]
  );

  const {
    speechSupported,
    ttsSupported,
    liveMode,
    phase,
    interimTranscript,
    voiceError,
    autoSpeak,
    setAutoSpeak,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    previewVoice,
    toggleLiveConversation,
    speak,
    stopSpeaking,
    stopLiveConversation,
  } = useVoiceLearning({
    lang: language === 'de' ? 'de-DE' : 'en-US',
    onSpokenTurn: handleSpokenTurn,
    busy: chatMutation.isPending,
  });

  const pdfCount = session?.documents?.length ?? 0;

  const emptyHint = useMemo(() => {
    if (language === 'de') {
      if (pdfCount === 0) {
        return 'Wähle PDFs aus der Bibliothek und starte dann ein Live-Gespräch mit deinem Tutor.';
      }
      return 'Tippe auf „Live-Gespräch starten“ und sprich — der Tutor hört zu, antwortet und macht weiter.';
    }
    if (pdfCount === 0) {
      return 'Select study PDFs from the library, then start a live conversation with your tutor.';
    }
    return 'Press “Start live conversation” and talk — the tutor listens, answers, and keeps the dialogue going.';
  }, [pdfCount, language]);

  if (!Number.isFinite(sessionId)) {
    return (
      <Layout>
        <Alert type="error">Invalid session</Alert>
      </Layout>
    );
  }

  if (isError) {
    return (
      <Layout>
        <div className="px-4 py-10 max-w-lg mx-auto space-y-4">
          <Alert type="error">
            {sessionQueryError instanceof Error
              ? sessionQueryError.message
              : 'Learning session not found'}
          </Alert>
          <p className="text-sm text-[#596078]">
            This session may have been cleared after a redeploy. Create a new one from Learning.
          </p>
          <Link
            href="/learning"
            className="inline-flex items-center text-sm font-medium text-[#2756c7] hover:text-[#1e439d]"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Learning
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="relative min-h-[calc(100vh-4rem)]">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 40% at 0% 0%, rgba(39,86,199,0.12), transparent 50%), linear-gradient(180deg, #f7f8fb, #ffffff)',
          }}
        />

        <div className="relative px-4 sm:px-6 lg:px-8 py-6 max-w-6xl mx-auto">
          <Link
            href="/learning"
            className="inline-flex items-center text-sm text-[#596078] hover:text-[#2756c7] mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            All Learning sessions
          </Link>

          <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="p-2 rounded-lg bg-[#d6def5]">
                  <Headphones className="w-5 h-5 text-[#2756c7]" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-[#0e1f47]">
                  {session?.title || 'Learning'}
                </h1>
              </div>
              <p className="text-sm text-[#7a8094]">
                Tutor: {health?.model || 'gemma4'}
                {health?.is_cloud ? ' · Ollama Cloud' : ' · Ollama local'}
                {session?.topic_focus ? ` · Focus: ${session.topic_focus}` : ''}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {(understandingLabel || session?.understanding_label) && (
                  <p className="inline-flex items-center rounded-full bg-[#eef2fb] px-3 py-1 text-xs font-medium text-[#163172]">
                    Level: {understandingLabel || session?.understanding_label}
                  </p>
                )}
                <p className="inline-flex items-center rounded-full bg-[#f0f3fa] px-3 py-1 text-xs font-medium text-[#163172]">
                  {language === 'de' ? 'Sprache: Deutsch' : 'Language: English'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                variant={language === 'en' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setLanguage('en')}
              >
                EN
              </Button>
              <Button
                type="button"
                variant={language === 'de' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setLanguage('de')}
              >
                DE
              </Button>
              <label className="inline-flex items-center gap-1.5 text-sm text-[#596078]">
                <span className="sr-only">{language === 'de' ? 'Stimme' : 'Voice'}</span>
                <select
                  value={selectedVoiceURI ?? ''}
                  onChange={(e) => setSelectedVoiceURI(e.target.value || null)}
                  disabled={!ttsSupported || voices.length === 0}
                  className="max-w-[200px] rounded-md border border-[#d6def5] bg-white px-2 py-1.5 text-sm text-[#0e1f47] focus:outline-none focus:ring-2 focus:ring-[#2756c7]/30 disabled:opacity-50"
                  title={
                    language === 'de'
                      ? 'Browser-Stimme wählen'
                      : 'Choose browser voice'
                  }
                >
                  {voices.length === 0 ? (
                    <option value="">
                      {language === 'de' ? 'Keine Stimmen' : 'No voices'}
                    </option>
                  ) : (
                    voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => previewVoice()}
                disabled={!ttsSupported || voices.length === 0}
                title={language === 'de' ? 'Stimme anhören' : 'Preview voice'}
              >
                {language === 'de' ? 'Probe' : 'Preview'}
              </Button>
              <Button
                variant={autoSpeak ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak(!autoSpeak);
                }}
                disabled={!ttsSupported}
                title={ttsSupported ? 'Toggle tutor voice' : 'Text-to-speech not supported'}
              >
                {autoSpeak ? (
                  <Volume2 className="w-4 h-4 mr-1.5" />
                ) : (
                  <VolumeX className="w-4 h-4 mr-1.5" />
                )}
                {autoSpeak ? 'Voice on' : 'Voice off'}
              </Button>
            </div>
          </div>

          {(error || voiceError) && (
            <Alert type="error" className="mb-4">
              {error || voiceError}
            </Alert>
          )}

          <div className="grid lg:grid-cols-[280px_1fr] gap-4">
            <div className="space-y-4">
              <Card className="border border-[#e6e6e6]">
                <h2 className="text-sm font-semibold text-[#0e1f47] mb-3 flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#2756c7]" />
                  Live conversation
                </h2>
                <p className="text-sm text-[#596078] mb-4">
                  {language === 'de'
                    ? 'Live-Modus: du sprichst → Tutor antwortet laut → Mikrofon öffnet sich wieder.'
                    : 'Continuous talk mode: you speak → tutor answers out loud → mic opens again.'}
                </p>
                <Button
                  variant={liveMode ? 'danger' : 'primary'}
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    if (pdfCount === 0 && !liveMode) {
                      setError(
                        language === 'de'
                          ? 'Bitte zuerst mindestens ein PDF aus der Bibliothek auswählen.'
                          : 'Select at least one PDF from the library before starting a live conversation.'
                      );
                      return;
                    }
                    toggleLiveConversation();
                  }}
                  disabled={!speechSupported}
                >
                  {liveMode ? (
                    <>
                      <PhoneOff className="w-4 h-4 mr-2" />
                      {language === 'de' ? 'Live-Gespräch beenden' : 'End live conversation'}
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 mr-2" />
                      {language === 'de' ? 'Live-Gespräch starten' : 'Start live conversation'}
                    </>
                  )}
                </Button>
                {!speechSupported && (
                  <p className="text-xs text-amber-700 mt-2">
                    {language === 'de'
                      ? 'Für Live-Voice Chrome oder Edge nutzen.'
                      : 'Use Chrome or Edge for live voice.'}
                  </p>
                )}
                <div
                  className={`mt-4 rounded-xl px-3 py-3 text-sm ${
                    liveMode
                      ? 'bg-[#eef2fb] text-[#163172]'
                      : 'bg-[#f7f8fb] text-[#7a8094]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        phase === 'listening'
                          ? 'bg-emerald-500 animate-pulse'
                          : phase === 'speaking'
                            ? 'bg-[#2756c7] animate-pulse'
                            : phase === 'processing' || chatMutation.isPending
                              ? 'bg-amber-500 animate-pulse'
                              : 'bg-gray-300'
                      }`}
                    />
                    {phaseLabel(phase, chatMutation.isPending, language)}
                  </div>
                  {(phase === 'listening' || interimTranscript) && (
                    <p className="mt-2 italic text-[#1e439d]">
                      {interimTranscript ||
                        (language === 'de' ? 'Ich höre zu…' : "I'm listening…")}
                    </p>
                  )}
                </div>
              </Card>

              <Card className="border border-[#e6e6e6]">
                <h2 className="text-sm font-semibold text-[#0e1f47] mb-2 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#2756c7]" />
                  Study PDF library
                </h2>
                <p className="text-xs text-[#7a8094] mb-3">
                  Only these materials are available. Choose one, several, or all.
                </p>

                {libraryLoading ? (
                  <LoadingSpinner size="sm" />
                ) : library.length === 0 ? (
                  <p className="text-sm text-amber-700">
                    Learning library is empty on the server. Ask an admin to mount{' '}
                    <code className="text-xs">learning_database</code>.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <label className="flex items-center gap-2 text-sm font-medium text-[#0e1f47] cursor-pointer">
                      <input
                        type="checkbox"
                        className="rounded border-[#c5cde3] text-[#2756c7] focus:ring-[#2756c7]"
                        checked={allLibrarySelected}
                        onChange={toggleSelectAllLibrary}
                      />
                      <CheckSquare className="w-4 h-4 text-[#2756c7]" />
                      Select all ({library.length})
                    </label>

                    <ul className="max-h-64 overflow-y-auto space-y-1.5 pr-1 border border-[#eef1f8] rounded-lg p-2 bg-[#fafbfe]">
                      {library.map((doc) => {
                        const attached = attachedNames.has(doc.name);
                        return (
                          <li key={doc.id}>
                            <label
                              className={`flex items-start gap-2 rounded-md px-2 py-1.5 text-sm cursor-pointer ${
                                attached ? 'bg-emerald-50 text-[#1a5c3a]' : 'hover:bg-white'
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="mt-0.5 rounded border-[#c5cde3] text-[#2756c7] focus:ring-[#2756c7]"
                                checked={selectedLibrary.has(doc.id)}
                                disabled={attached}
                                onChange={() => toggleLibraryItem(doc.id)}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block font-medium leading-snug break-words">
                                  {doc.name}
                                </span>
                                <span className="block text-xs text-[#7a8094] mt-0.5">
                                  {formatBytes(doc.file_size)}
                                  {attached ? ' · already attached' : ''}
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>

                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full"
                      disabled={
                        attachMutation.isPending ||
                        (!allLibrarySelected && selectedLibrary.size === 0)
                      }
                      isLoading={attachMutation.isPending}
                      onClick={() => attachMutation.mutate()}
                    >
                      {attachMutation.isPending
                        ? 'Attaching PDFs…'
                        : `Use selected (${
                            allLibrarySelected ? library.length : selectedLibrary.size
                          })`}
                    </Button>
                  </div>
                )}

                {pdfCount > 0 && (
                  <div className="mt-4 pt-3 border-t border-[#e6e6e6]">
                    <p className="text-xs font-semibold text-[#596078] mb-2 uppercase tracking-wide">
                      Active in this session
                    </p>
                    <ul className="space-y-2">
                      {session?.documents.map((doc) => (
                        <li
                          key={doc.id}
                          className="rounded-lg bg-[#f7f8fb] px-3 py-2 text-sm text-[#3b4460]"
                        >
                          <p className="font-medium truncate">{doc.name}</p>
                          <p className="text-xs text-[#7a8094] mt-0.5">
                            {doc.has_text ? 'Ready for tutoring' : 'No extractable text'}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            </div>

            <Card className="border border-[#d6def5] flex flex-col min-h-[560px] h-[calc(100vh-220px)]">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {localMessages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-center px-4">
                    <div>
                      <Headphones className="w-12 h-12 text-[#b8c5ec] mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-[#0e1f47] mb-2">
                        Live tutoring room
                      </h3>
                      <p className="text-[#596078] max-w-md mx-auto">{emptyHint}</p>
                    </div>
                  </div>
                ) : (
                  localMessages.map((msg) => {
                    const parts =
                      msg.role === 'assistant'
                        ? splitLearningMessage(msg.content)
                        : { spoken: msg.content, mindmap: null as string | null };
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                            msg.role === 'user'
                              ? 'bg-[#2756c7] text-white'
                              : 'bg-[#f0f3fa] text-[#0e1f47]'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                            {parts.spoken}
                          </p>
                          {parts.mindmap && (
                            <div className="mt-3 rounded-xl border border-[#b8c5ec] bg-white px-3 py-3">
                              <p className="text-xs font-semibold uppercase tracking-wide text-[#2756c7] mb-2">
                                Easy mind map
                              </p>
                              <pre className="text-[13px] leading-relaxed text-[#163172] whitespace-pre-wrap font-mono overflow-x-auto">
                                {parts.mindmap}
                              </pre>
                            </div>
                          )}
                          <p
                            className={`text-[11px] mt-2 ${
                              msg.role === 'user' ? 'text-[#d6def5]' : 'text-[#7a8094]'
                            }`}
                          >
                            {msg.source === 'voice' ? 'Voice · ' : ''}
                            {msg.created_at
                              ? new Date(msg.created_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}

                {chatMutation.isPending && (
                  <div className="flex justify-start">
                    <div className="bg-[#f0f3fa] rounded-2xl px-4 py-3 flex items-center gap-2 text-[#596078]">
                      <LoadingSpinner size="sm" />
                      Tutor is thinking…
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="p-3 sm:p-4 border-t border-[#e6e6e6] flex gap-2 items-end">
                <Button
                  variant={liveMode ? 'danger' : 'secondary'}
                  size="lg"
                  onClick={() => {
                    if (pdfCount === 0 && !liveMode) {
                      setError('Select at least one PDF from the library before starting a live conversation.');
                      return;
                    }
                    toggleLiveConversation();
                  }}
                  disabled={!speechSupported}
                  title={liveMode ? 'End live conversation' : 'Start live conversation'}
                  className="shrink-0"
                >
                  {liveMode ? <PhoneOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </Button>
                <Input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(draft, 'text');
                    }
                  }}
                  placeholder={
                    liveMode
                      ? phaseLabel(phase, chatMutation.isPending, language)
                      : pdfCount === 0
                        ? language === 'de'
                          ? 'Bitte zuerst PDFs aus der Bibliothek wählen…'
                          : 'Select library PDFs first…'
                        : language === 'de'
                          ? 'Oder jederzeit tippen…'
                          : 'Or type here anytime…'
                  }
                  disabled={chatMutation.isPending}
                  className="flex-1"
                />
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => sendMessage(draft, 'text')}
                  disabled={!draft.trim() || chatMutation.isPending}
                  className="shrink-0"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              {liveMode && (
                <button
                  type="button"
                  className="text-xs text-[#7a8094] hover:text-[#2756c7] pb-3"
                  onClick={stopLiveConversation}
                >
                  End conversation
                </button>
              )}
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
