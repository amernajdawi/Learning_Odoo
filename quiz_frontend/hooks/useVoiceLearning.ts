'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

export type LivePhase = 'idle' | 'listening' | 'processing' | 'speaking';

export type TutorVoiceOption = {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function langPrefix(lang: string): string {
  return (lang || 'en').split('-')[0].toLowerCase();
}

function storageKeyForLang(lang: string): string {
  return `learning.tts.voice.${langPrefix(lang)}`;
}

function readSavedVoiceURI(lang: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(storageKeyForLang(lang));
  } catch {
    return null;
  }
}

function writeSavedVoiceURI(lang: string, voiceURI: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKeyForLang(lang), voiceURI);
  } catch {
    // ignore quota / private mode
  }
}

function filterVoicesForLang(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice[] {
  const prefix = langPrefix(lang);
  return voices.filter((v) => langPrefix(v.lang) === prefix);
}

function pickDefaultVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0;
    const name = v.name.toLowerCase();
    if (v.localService) s += 3;
    if (name.includes('google')) s += 4;
    if (name.includes('microsoft')) s += 3;
    if (name.includes('natural') || name.includes('neural')) s += 2;
    if (v.default) s += 1;
    return s;
  };
  return [...voices].sort((a, b) => score(b) - score(a))[0] ?? null;
}

function toVoiceOption(v: SpeechSynthesisVoice): TutorVoiceOption {
  return {
    voiceURI: v.voiceURI,
    name: v.name,
    lang: v.lang,
    localService: v.localService,
    default: v.default,
  };
}

export function useVoiceLearning(options?: {
  lang?: string;
  /** Called when the learner finishes a spoken turn in live mode */
  onSpokenTurn?: (text: string) => void;
  /** When true, mic stays in conversation loop */
  busy?: boolean;
}) {
  const lang = options?.lang ?? 'en-US';
  const onSpokenTurn = options?.onSpokenTurn;
  const busy = options?.busy ?? false;

  const [speechSupported, setSpeechSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [liveMode, setLiveMode] = useState(false);
  const [phase, setPhase] = useState<LivePhase>('idle');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const liveModeRef = useRef(false);
  const busyRef = useRef(false);
  const speakingRef = useRef(false);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finalBufferRef = useRef('');
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSpokenTurnRef = useRef(onSpokenTurn);
  const selectedVoiceURIRef = useRef<string | null>(null);
  const allVoicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    onSpokenTurnRef.current = onSpokenTurn;
  }, [onSpokenTurn]);

  useEffect(() => {
    selectedVoiceURIRef.current = selectedVoiceURI;
  }, [selectedVoiceURI]);

  useEffect(() => {
    allVoicesRef.current = allVoices;
  }, [allVoices]);

  useEffect(() => {
    busyRef.current = busy;
    if (busy && liveModeRef.current) {
      setPhase((p) => (p === 'listening' ? 'processing' : p));
    }
  }, [busy]);

  useEffect(() => {
    setSpeechSupported(Boolean(getSpeechRecognitionCtor()));
    setTtsSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);
  }, []);

  // Load browser voices (Chrome often populates them asynchronously)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const load = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length) setAllVoices(list);
    };

    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    // Some browsers fire voiceschanged late; also poll once shortly after mount
    const t = setTimeout(load, 250);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', load);
      clearTimeout(t);
    };
  }, []);

  const voices = useMemo(
    () => filterVoicesForLang(allVoices, lang).map(toVoiceOption),
    [allVoices, lang]
  );

  // Restore / default selection when language or available voices change
  useEffect(() => {
    const matched = filterVoicesForLang(allVoices, lang);
    if (!matched.length) {
      setSelectedVoiceURIState(null);
      return;
    }

    const saved = readSavedVoiceURI(lang);
    const savedVoice = saved ? matched.find((v) => v.voiceURI === saved) : null;
    const next = savedVoice ?? pickDefaultVoice(matched);
    setSelectedVoiceURIState(next?.voiceURI ?? null);
  }, [allVoices, lang]);

  const setSelectedVoiceURI = useCallback(
    (voiceURI: string | null) => {
      setSelectedVoiceURIState(voiceURI);
      if (voiceURI) writeSavedVoiceURI(lang, voiceURI);
    },
    [lang]
  );

  const resolveVoice = useCallback((): SpeechSynthesisVoice | null => {
    const matched = filterVoicesForLang(allVoicesRef.current, lang);
    if (!matched.length) return null;
    const uri = selectedVoiceURIRef.current;
    if (uri) {
      const found = matched.find((v) => v.voiceURI === uri);
      if (found) return found;
    }
    return pickDefaultVoice(matched);
  }, [lang]);

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    speakingRef.current = false;
  }, []);

  const abortRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onend = null;
    recognition.onresult = null;
    recognition.onerror = null;
    try {
      recognition.abort();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  }, []);

  const commitSpokenTurn = useCallback((text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    finalBufferRef.current = '';
    setInterimTranscript('');
    clearTimers();
    abortRecognition();
    setPhase('processing');
    onSpokenTurnRef.current?.(cleaned);
  }, [abortRecognition, clearTimers]);

  const startListeningInternal = useCallback(() => {
    if (!liveModeRef.current) return;
    if (busyRef.current || speakingRef.current) return;

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError('Speech recognition needs Chrome or Edge.');
      return;
    }

    setVoiceError(null);
    abortRecognition();

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      if (!liveModeRef.current || busyRef.current || speakingRef.current) return;

      let interim = '';
      let finals = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finals += `${transcript} `;
        } else {
          interim += transcript;
        }
      }

      if (finals.trim()) {
        finalBufferRef.current = `${finalBufferRef.current} ${finals}`.trim();
      }
      setInterimTranscript(interim || finalBufferRef.current);

      // End-of-utterance: wait briefly after a final chunk so natural pauses still group words
      if (finalBufferRef.current) {
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = setTimeout(() => {
          if (!liveModeRef.current || busyRef.current || speakingRef.current) return;
          const turn = finalBufferRef.current.trim();
          if (turn) commitSpokenTurn(turn);
        }, 900);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;
      if (event.error === 'no-speech') {
        // Keep live mode alive; Chrome ends the session after silence
        return;
      }
      if (event.error === 'not-allowed') {
        setVoiceError('Microphone permission denied. Allow mic access and try again.');
        liveModeRef.current = false;
        setLiveMode(false);
        setPhase('idle');
        return;
      }
      setVoiceError(`Microphone error: ${event.error}`);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      if (!liveModeRef.current) {
        setPhase('idle');
        return;
      }
      // Restart listening unless tutor is speaking / request in flight
      if (!busyRef.current && !speakingRef.current) {
        restartTimerRef.current = setTimeout(() => {
          if (liveModeRef.current && !busyRef.current && !speakingRef.current) {
            startListeningInternal();
          }
        }, 250);
      }
    };

    try {
      recognition.start();
      setPhase('listening');
    } catch {
      restartTimerRef.current = setTimeout(() => {
        if (liveModeRef.current && !busyRef.current && !speakingRef.current) {
          startListeningInternal();
        }
      }, 400);
    }
  }, [abortRecognition, commitSpokenTurn, lang]);

  const speak = useCallback(
    (text: string, onDone?: () => void, opts?: { force?: boolean }) => {
      if (!text.trim()) {
        onDone?.();
        return;
      }
      const allow = opts?.force || autoSpeak;
      if (!allow || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onDone?.();
        return;
      }

      stopSpeaking();
      abortRecognition();
      speakingRef.current = true;
      setPhase('speaking');

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = 1.15;
      utterance.pitch = 1;

      const voice = resolveVoice();
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang || lang;
      }

      const finish = () => {
        speakingRef.current = false;
        onDone?.();
        if (liveModeRef.current && !busyRef.current) {
          startListeningInternal();
        } else if (!liveModeRef.current) {
          setPhase('idle');
        }
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    },
    [abortRecognition, autoSpeak, lang, resolveVoice, startListeningInternal, stopSpeaking]
  );

  const previewVoice = useCallback(() => {
    const sample =
      langPrefix(lang) === 'de'
        ? 'Hallo, ich bin dein Tutor.'
        : "Hi, I'm your tutor.";
    speak(sample, undefined, { force: true });
  }, [lang, speak]);

  const startLiveConversation = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError('Live conversation needs Chrome or Edge with microphone access.');
      return;
    }
    setVoiceError(null);
    liveModeRef.current = true;
    setLiveMode(true);
    finalBufferRef.current = '';
    setInterimTranscript('');
    stopSpeaking();
    startListeningInternal();
  }, [startListeningInternal, stopSpeaking]);

  const stopLiveConversation = useCallback(() => {
    liveModeRef.current = false;
    setLiveMode(false);
    clearTimers();
    abortRecognition();
    stopSpeaking();
    finalBufferRef.current = '';
    setInterimTranscript('');
    setPhase('idle');
  }, [abortRecognition, clearTimers, stopSpeaking]);

  const toggleLiveConversation = useCallback(() => {
    if (liveModeRef.current) {
      stopLiveConversation();
    } else {
      startLiveConversation();
    }
  }, [startLiveConversation, stopLiveConversation]);

  // When busy clears after a failed request (no speak), resume listening in live mode
  useEffect(() => {
    if (!busy && liveMode && phase === 'processing' && !speakingRef.current) {
      const t = setTimeout(() => {
        if (liveModeRef.current && !busyRef.current && !speakingRef.current) {
          startListeningInternal();
        }
      }, 300);
      return () => clearTimeout(t);
    }
  }, [busy, liveMode, phase, startListeningInternal]);

  useEffect(() => {
    return () => {
      liveModeRef.current = false;
      clearTimers();
      abortRecognition();
      stopSpeaking();
    };
  }, [abortRecognition, clearTimers, stopSpeaking]);

  return {
    speechSupported,
    ttsSupported,
    liveMode,
    phase,
    listening: phase === 'listening',
    speaking: phase === 'speaking',
    interimTranscript,
    voiceError,
    autoSpeak,
    setAutoSpeak,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    previewVoice,
    startLiveConversation,
    stopLiveConversation,
    toggleLiveConversation,
    speak,
    stopSpeaking,
  };
}
