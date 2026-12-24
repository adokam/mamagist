// Debby voice call. Talk like a call, hands free: the call opens
// listening by itself, with no greeting to wait through. Live words run alone: while browser speech
// recognition works, no getUserMedia stream, recorder or sound checker
// runs beside it, because holding the microphone that way can stop
// Android recognition giving interim words. Recognition is a fresh
// session in en-US first. While Debby speaks a non safety reply it
// listens only for a voice interrupt: real differing words stop her
// and start her turn, while her own echo words never interrupt her.
// It is stopped and aborted while Debby thinks, then started fresh
// after a short echo guard, so she does not hear her own last words
// and reply to herself.
// Its words type live and send at once, with no transcription wait, so
// the call flows. People speak correct English to Debby. Only when
// recognition truly fails does the call open the microphone and use a
// recording, kept in memory only, sent to transcribe-audio hands free,
// as can happen in an installed PWA. Silence never shows a message:
// listening just continues. End of turn is voice activity based, like
// ChatGPT voice mode: streaming speech, live transcription, and a short
// pause with no new words triggers the reply. A finished sounding turn
// sends after about 1.2 seconds with no new words; a clearly unfinished
// sentence gets about two. She can interrupt Debby by voice or by
// tapping, never over a safety reply.
// No chat text is logged or stored by this screen.
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Settings, Volume2, VolumeX } from "lucide-react";

import { touchActivity } from "@/config/session";
import { cn } from "@/lib/utils";

import {
  afterReplyAction,
  bargeInTranscript,
  callStateLabel,
  canInterrupt,
  chooseFinalTranscript,
  combineLiveTranscript,
  loadVoiceChoice,
  shouldUseRecordingFallback,
  nextRecognitionLanguage,
  pickVoice,
  recognitionEndAction,
  recognitionErrorAction,
  recognitionRapidEnd,
  liveWatchdogAction,
  callTranscribeLine,
  ECHO_GUARD_MS,
  isDebbyEcho,
  stripDebbyEcho,
  RECOGNITION_LANGUAGES,
  saveVoiceChoice,
  silenceAction,
  splitSpeechText,
  extractCompleteSentences,
  voiceCallSupported,
  VOICE_CHOICES,
  type CallPhase,
  type VoiceChoice,
} from "./callVoice";
import { DebbyAvatar } from "./DebbyAvatar";
import { transcribeAudio } from "./transcribeAudio";
import type { DebbyStreamMeta } from "./debbyApi";
import type { DebbyReplyState } from "./debbyResponse";
import type { ChatItem } from "./useDebbyChat";
import { pickRecordingMimeType, transcribeMessage } from "./voice";

type Caption = { id: string; from: "her" | "debby"; text: string; safety?: boolean };

const LIMIT_LINE = "You have used all your messages for today. Debby will be back tomorrow.";
const GONE_LINE = "This chat is no longer here. Please start a new chat.";

/** The small part of browser speech recognition the call needs. */
type RecognitionResultLike = {
  isFinal: boolean;
  0: { transcript: string };
};
type RecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<RecognitionResultLike>;
};
type RecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  onsoundstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onsoundend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => RecognitionLike;

/** One of her turns: live words, recording segment and quiet timing. */
type Turn = {
  token: number;
  startedAt: number;
  acceptAfter: number;
  finalText: string;
  interimText: string;
  heardSpeech: boolean;
  speakingNow: boolean;
  flushing: boolean;
  /** First turn after Debby spoke: drop her echo, keep real words. */
  echoCheck: boolean;
  echoDropped: boolean;
  loudChecks: number;
  lastSpeechAt: number;
  /** When the live words last changed. End of turn counts from here. */
  lastWordsAt: number;
  lastWordsText: string;
  recorder: MediaRecorder | null;
  chunks: Blob[];
  finished: boolean;
};

/** Live words constructor, standard or webkit name, or null. */
function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const holder = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return holder.SpeechRecognition ?? holder.webkitSpeechRecognition ?? null;
}

/**
 * True when this phone can do the call: microphone, recorder and phone
 * voice. Some in-app browsers miss one of these, so the call button stays
 * visible and the tap explains instead of the button hiding. The voices
 * list is not checked: it can load late, and an empty list still speaks
 * with the phone default voice.
 */
export function callSupported(): boolean {
  return voiceCallSupported({
    hasSpeechSynthesis:
      typeof window !== "undefined" &&
      typeof window.speechSynthesis !== "undefined" &&
      typeof SpeechSynthesisUtterance !== "undefined",
    hasGetUserMedia:
      typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia),
    hasMediaRecorder: typeof MediaRecorder !== "undefined",
  });
}

export function DebbyCall({
  items,
  limited,
  gone,
  onSend,
  onClose,
}: {
  items: ChatItem[];
  limited: boolean;
  gone: boolean;
  onSend: (
    text: string,
    handlers: {
      onMeta: (meta: DebbyStreamMeta) => void;
      onDelta: (textSoFar: string) => void;
      onDone: (state: DebbyReplyState, streamed: boolean) => void;
      signal: AbortSignal;
    },
  ) => boolean;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<CallPhase>("thinking");
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [muted, setMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [voiceChoice, setVoiceChoice] = useState<VoiceChoice>(() =>
    loadVoiceChoice(typeof window !== "undefined" ? window.localStorage : null),
  );
  const [voicePanelOpen, setVoicePanelOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Her words typing live while she talks, before they send. */
  const [liveWords, setLiveWords] = useState("");

  const activeRef = useRef(true);
  const phaseRef = useRef<CallPhase>("thinking");
  const mutedRef = useRef(false);
  const speakerRef = useRef(true);
  const choiceRef = useRef(voiceChoice);
  const limitedRef = useRef(limited);
  limitedRef.current = limited;
  const goneRef = useRef(gone);
  goneRef.current = gone;
  const onSendRef = useRef(onSend);
  onSendRef.current = onSend;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  /** Debby bubbles already spoken or already on screen when the call opened. */
  const spokenIdsRef = useRef<Set<string>>(
    new Set(items.filter((item) => item.from === "debby" && !item.pending).map((item) => item.id)),
  );
  const awaitingReplyRef = useRef(false);
  /** Streaming reply state for the open voice turn. */
  const streamAbortRef = useRef<AbortController | null>(null);
  const streamHandledRef = useRef(false);
  const streamTextRef = useRef("");
  const streamSpokenUpToRef = useRef(0);
  const streamSafetyRef = useRef<boolean | null>(null);
  const streamCaptionIdRef = useRef<string | null>(null);
  const streamDoneRef = useRef(false);
  const streamFinishedRef = useRef(false);
  const streamUtterancesLeftRef = useRef(0);
  const streamSpeechTokenRef = useRef(0);
  const streamFinalRef = useRef<{ safety: boolean; limited: boolean; gone: boolean }>({
    safety: false,
    limited: false,
    gone: false,
  });
  const safetySpeakingRef = useRef(false);
  const speechTokenRef = useRef(0);
  const captionSeqRef = useRef(0);
  /** Phone voices loaded early, so the first reply sentence speaks at once. */
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // One microphone stream and one recognition session for the whole call.
  const micStreamRef = useRef<MediaStream | null>(null);
  const micPromiseRef = useRef<Promise<boolean> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const recognitionRunningRef = useRef(false);
  const recognitionWantedRef = useRef(false);
  const recognitionFailedRef = useRef(false);
  const recognitionLangRef = useRef<string>(RECOGNITION_LANGUAGES[0]);
  const recognitionRestartRef = useRef<number | null>(null);
  const recognitionStartedAtRef = useRef(0);
  const recognitionRapidEndsRef = useRef(0);
  const suppressRecognitionEndRef = useRef(false);
  const flushResolveRef = useRef<(() => void) | null>(null);
  /** Session number: results from an older session are always ignored. */
  const recognitionSessionRef = useRef(0);
  /** Debby's last spoken reply and when the echo guard ends. */
  const lastSpokenRef = useRef("");
  const echoGuardUntilRef = useRef(0);
  const listenTimerRef = useRef<number | null>(null);
  const liveWatchdogStageRef = useRef(0);
  /** Transcribe error codes already shown in this call, shown once only. */
  const shownTranscribeCodesRef = useRef<Set<string>>(new Set());
  const turnRef = useRef<Turn | null>(null);
  /** Starts voice interrupt listening while Debby speaks. Set below. */
  const startBargeRef = useRef<(token: number, spokenText: string) => void>(() => undefined);
  const listenRef = useRef<(seedText?: string) => void>(() => undefined);
  const turnTokenRef = useRef(0);
  const permissionFailedRef = useRef(false);

  const setPhaseBoth = useCallback((next: CallPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const addCaption = useCallback((from: "her" | "debby", text: string, safety = false) => {
    captionSeqRef.current += 1;
    const id = `caption-${captionSeqRef.current}`;
    setCaptions((current) => [...current.slice(-11), { id, from, text, safety }]);
    return id;
  }, []);

  const updateCaption = useCallback((id: string, text: string, safety = false) => {
    setCaptions((current) =>
      current.map((caption) => (caption.id === id ? { ...caption, text, safety } : caption)),
    );
  }, []);

  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [captions, phase, liveWords]);

  const stopSpeech = useCallback(() => {
    speechTokenRef.current += 1;
    safetySpeakingRef.current = false;
    // Interrupting still leaves her voice tail in the room. Fresh
    // recognition waits for the echo guard before it starts.
    if (phaseRef.current === "speaking") {
      echoGuardUntilRef.current = Date.now() + ECHO_GUARD_MS;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // No voice on this phone. Captions still show.
    }
  }, []);

  /**
   * Stop and abort recognition and forget its session. Used while Debby
   * speaks or thinks, on mute and on call end, so no result from a
   * session started before or during her speech can land in her turn.
   */
  const stopRecognition = useCallback(() => {
    recognitionWantedRef.current = false;
    recognitionSessionRef.current += 1;
    if (recognitionRestartRef.current !== null) {
      window.clearTimeout(recognitionRestartRef.current);
      recognitionRestartRef.current = null;
    }
    try {
      recognitionRef.current?.abort();
    } catch {
      // Already stopped.
    }
    recognitionRef.current = null;
    recognitionRunningRef.current = false;
    if (flushResolveRef.current) {
      const resolve = flushResolveRef.current;
      flushResolveRef.current = null;
      resolve();
    }
  }, []);

  const clearListenTimer = useCallback(() => {
    if (listenTimerRef.current !== null) {
      window.clearTimeout(listenTimerRef.current);
      listenTimerRef.current = null;
    }
  }, []);

  /** Release microphone, recognition and sound checker. Call end only. */
  const releaseAudio = useCallback(() => {
    clearListenTimer();
    stopRecognition();
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    micPromiseRef.current = null;
    analyserRef.current = null;
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => undefined);
      audioContextRef.current = null;
    }
  }, [clearListenTimer, stopRecognition]);

  const endCall = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    setPhaseBoth("ended");
    streamAbortRef.current?.abort();
    stopSpeech();
    const turn = turnRef.current;
    if (turn) {
      turn.finished = true;
      try {
        if (turn.recorder?.state === "recording") turn.recorder.stop();
      } catch {
        // Already stopped.
      }
      turnRef.current = null;
    }
    releaseAudio();
    onCloseRef.current();
  }, [releaseAudio, setPhaseBoth, stopSpeech]);

  const speak = useCallback(
    (text: string, options: { safety?: boolean; after: () => void }) => {
      if (!activeRef.current) return;
      // Any older session is aborted here, so no stale result can land
      // in her turn. Voice interrupt listening starts fresh below.
      stopRecognition();
      const pieces = splitSpeechText(text);
      const willSpeak =
        pieces.length > 0 &&
        (speakerRef.current || Boolean(options.safety)) &&
        "speechSynthesis" in window;
      const finish = () => {
        safetySpeakingRef.current = false;
        // Voice interrupt listening ends with her speech. The listening
        // turn starts its own fresh session after the echo guard.
        stopRecognition();
        if (willSpeak) {
          lastSpokenRef.current = text;
          echoGuardUntilRef.current = Date.now() + ECHO_GUARD_MS;
        }
        if (activeRef.current) options.after();
      };
      // A safety reply is always spoken in full, even with the speaker off.
      if (!willSpeak) {
        lastSpokenRef.current = "";
        echoGuardUntilRef.current = 0;
        window.setTimeout(finish, 600);
        return;
      }
      lastSpokenRef.current = text;
      const token = ++speechTokenRef.current;
      safetySpeakingRef.current = Boolean(options.safety);
      setPhaseBoth("speaking");
      // Listen for her voice over Debby, never over a safety reply.
      // Echo of Debby's own words is filtered in bargeInTranscript.
      if (!options.safety && !mutedRef.current) startBargeRef.current(token, text);
      const synth = window.speechSynthesis;
      try {
        synth.cancel();
      } catch {
        // Keep going. Speaking may still work.
      }
      const loaded = voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices();
      const voice = pickVoice(loaded, choiceRef.current);
      let left = pieces.length;
      // Some phones pause long speech by themselves. Nudge it along.
      const keepAlive = window.setInterval(() => {
        if (token !== speechTokenRef.current) {
          window.clearInterval(keepAlive);
          return;
        }
        try {
          synth.resume();
        } catch {
          // Nothing to resume.
        }
      }, 10_000);
      const doneOne = () => {
        left -= 1;
        if (left <= 0) {
          window.clearInterval(keepAlive);
          if (token === speechTokenRef.current) finish();
        }
      };
      for (const piece of pieces) {
        const utterance = new SpeechSynthesisUtterance(piece);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang ?? "en";
        utterance.rate = 0.98;
        utterance.onend = doneOne;
        utterance.onerror = doneOne;
        synth.speak(utterance);
      }
    },
    [setPhaseBoth, stopRecognition],
  );

  /** Abort the open streamed reply, on interrupt or call end. */
  const abortStream = useCallback(() => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
  }, []);

  /** After a streamed reply finishes speaking, listen again or end. */
  const finishStreamSpeech = useCallback(() => {
    if (streamFinishedRef.current || !activeRef.current) return;
    streamFinishedRef.current = true;
    stopRecognition();
    if (streamTextRef.current) {
      lastSpokenRef.current = streamTextRef.current;
      echoGuardUntilRef.current = Date.now() + ECHO_GUARD_MS;
    }
    const final = streamFinalRef.current;
    const action = afterReplyAction({
      safety: final.safety,
      limited: final.limited || limitedRef.current,
      gone: final.gone || goneRef.current,
    });
    if (action === "end") endCall();
    else if (mutedRef.current) setPhaseBoth("muted");
    else listenRef.current();
  }, [endCall, setPhaseBoth, stopRecognition]);

  /**
   * Queue complete streamed sentences on the phone voice. The first
   * sentence starts while Groq still writes the rest. Voice interrupt
   * listening runs over it, with echo filtered against all words so far.
   */
  const enqueueStreamSentences = useCallback(
    (sentences: string[]) => {
      if (!activeRef.current || sentences.length === 0) return;
      if (!speakerRef.current || !("speechSynthesis" in window)) return;
      const synth = window.speechSynthesis;
      if (streamUtterancesLeftRef.current === 0 && phaseRef.current !== "speaking") {
        stopRecognition();
        streamSpeechTokenRef.current = ++speechTokenRef.current;
        safetySpeakingRef.current = false;
        setPhaseBoth("speaking");
        if (!mutedRef.current) {
          startBargeRef.current(streamSpeechTokenRef.current, streamTextRef.current);
        }
      }
      const token = streamSpeechTokenRef.current;
      const loaded = voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices();
      const voice = pickVoice(loaded, choiceRef.current);
      lastSpokenRef.current = streamTextRef.current;
      for (const sentence of sentences) {
        const utterance = new SpeechSynthesisUtterance(sentence);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang ?? "en";
        utterance.rate = 0.98;
        streamUtterancesLeftRef.current += 1;
        const doneOne = () => {
          if (token !== speechTokenRef.current) return;
          streamUtterancesLeftRef.current = Math.max(0, streamUtterancesLeftRef.current - 1);
          if (streamDoneRef.current && streamUtterancesLeftRef.current === 0) {
            finishStreamSpeech();
          }
        };
        utterance.onend = doneOne;
        utterance.onerror = doneOne;
        synth.speak(utterance);
      }
    },
    [finishStreamSpeech, setPhaseBoth, stopRecognition],
  );

  /** Speak any complete sentences that have arrived and are safe. */
  const speakArrivedSentences = useCallback(() => {
    if (streamSafetyRef.current !== false) return;
    const { sentences, nextUpTo } = extractCompleteSentences(
      streamTextRef.current,
      streamSpokenUpToRef.current,
    );
    streamSpokenUpToRef.current = nextUpTo;
    enqueueStreamSentences(sentences);
  }, [enqueueStreamSentences]);

  /** Send her finished words into the same chat and wait for the reply. */
  const sendHerText = useCallback(
    (text: string) => {
      // Thinking too: recognition stays off until Debby has spoken her
      // reply and the echo guard has passed.
      stopRecognition();
      lastSpokenRef.current = "";
      echoGuardUntilRef.current = 0;
      setLiveWords("");
      setPhaseBoth("thinking");
      addCaption("her", text);
      awaitingReplyRef.current = true;
      streamHandledRef.current = false;
      streamTextRef.current = "";
      streamSpokenUpToRef.current = 0;
      streamSafetyRef.current = null;
      streamCaptionIdRef.current = null;
      streamDoneRef.current = false;
      streamFinishedRef.current = false;
      streamUtterancesLeftRef.current = 0;
      streamFinalRef.current = { safety: false, limited: false, gone: false };
      const controller = new AbortController();
      streamAbortRef.current = controller;
      const sent = onSendRef.current(text, {
        signal: controller.signal,
        onMeta: (meta) => {
          if (!activeRef.current || controller.signal.aborted) return;
          streamHandledRef.current = true;
          streamSafetyRef.current = meta.safety_triggered;
          // Safety known and clear: sentences already arrived can speak.
          speakArrivedSentences();
        },
        onDelta: (textSoFar) => {
          if (!activeRef.current || controller.signal.aborted) return;
          streamHandledRef.current = true;
          streamTextRef.current = textSoFar;
          if (streamCaptionIdRef.current) {
            updateCaption(streamCaptionIdRef.current, textSoFar, streamSafetyRef.current === true);
          } else {
            streamCaptionIdRef.current = addCaption(
              "debby",
              textSoFar,
              streamSafetyRef.current === true,
            );
          }
          speakArrivedSentences();
        },
        onDone: (state, streamed) => {
          if (!streamed || !activeRef.current || controller.signal.aborted) return;
          streamAbortRef.current = null;
          const safety = state.tone === "safety" || streamSafetyRef.current === true;
          streamFinalRef.current = {
            safety,
            limited: state.limitReached,
            gone: state.kind === "gone",
          };
          if (state.text) {
            streamTextRef.current = state.text;
            if (streamCaptionIdRef.current) {
              updateCaption(streamCaptionIdRef.current, state.text, safety);
            } else {
              streamCaptionIdRef.current = addCaption("debby", state.text, safety);
            }
          }
          streamDoneRef.current = true;
          if (safety) {
            // Safety reply: held until complete, spoken in full.
            speak(state.text, {
              safety: true,
              after: () => {
                streamFinishedRef.current = false;
                finishStreamSpeech();
              },
            });
            return;
          }
          if (state.kind === "limit" || state.kind === "gone") {
            speak(state.text, { after: endCall });
            return;
          }
          const tail = splitSpeechText(state.text.slice(streamSpokenUpToRef.current));
          streamSpokenUpToRef.current = state.text.length;
          enqueueStreamSentences(tail);
          if (streamUtterancesLeftRef.current === 0) {
            window.setTimeout(finishStreamSpeech, speakerRef.current ? 0 : 600);
          }
        },
      });
      if (!sent) {
        awaitingReplyRef.current = false;
        streamAbortRef.current = null;
        const line = limitedRef.current ? LIMIT_LINE : GONE_LINE;
        addCaption("debby", line);
        speak(line, { after: endCall });
      }
    },
    [
      addCaption,
      endCall,
      enqueueStreamSentences,
      finishStreamSpeech,
      setPhaseBoth,
      speak,
      speakArrivedSentences,
      stopRecognition,
      updateCaption,
    ],
  );

  /**
   * Open the microphone for the recording fallback only, once for the
   * rest of the call. The stream feeds the turn recorder and the sound
   * level checker. Echo cancellation helps Debby's own voice stay out
   * of her recording.
   */
  const ensureMic = useCallback((): Promise<boolean> => {
    const existing = micStreamRef.current;
    if (existing && existing.getAudioTracks().some((track) => track.readyState === "live")) {
      return Promise.resolve(true);
    }
    if (micPromiseRef.current) return micPromiseRef.current;
    micPromiseRef.current = (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (!activeRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return false;
        }
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !mutedRef.current;
        });
        micStreamRef.current = stream;
        permissionFailedRef.current = false;
        try {
          const context = new AudioContext();
          const source = context.createMediaStreamSource(stream);
          const analyser = context.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          audioContextRef.current = context;
          analyserRef.current = analyser;
          if (context.state === "suspended") {
            void context.resume().catch(() => undefined);
          }
        } catch {
          analyserRef.current = null;
        }
        return true;
      } catch {
        permissionFailedRef.current = true;
        return false;
      } finally {
        micPromiseRef.current = null;
      }
    })();
    return micPromiseRef.current;
  }, []);

  /**
   * Start a fresh recognition session for her listening turn. It runs
   * alone in live mode and only while listening: Debby speaking or
   * thinking stops and aborts it, and the next session starts only
   * after the echo guard, so her own voice cannot become her words.
   */

  const ensureRecognition = useCallback(() => {
    if (
      !activeRef.current ||
      mutedRef.current ||
      phaseRef.current !== "listening" ||
      recognitionFailedRef.current ||
      recognitionRunningRef.current
    ) {
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) {
      recognitionFailedRef.current = true;
      return;
    }
    // A fresh recognition object for every start. Reusing one object
    // after it ended can fail silently on Android, giving no words.
    let recognition: RecognitionLike;
    try {
      recognition = new Ctor();
    } catch {
      recognitionFailedRef.current = true;
      return;
    }
    recognitionRef.current = recognition;
    const session = ++recognitionSessionRef.current;
    const isCurrentSession = () =>
      recognitionSessionRef.current === session && recognitionRef.current === recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    {
      recognition.onresult = (event) => {
        const turn = turnRef.current;
        // Gate: only this fresh session, in her listening turn, accepts
        // words. A result from a session started before or during
        // Debby speaking is ignored, even if it arrives late.
        if (
          !isCurrentSession() ||
          !activeRef.current ||
          mutedRef.current ||
          (phaseRef.current !== "listening" && !turn?.flushing) ||
          !turn ||
          turn.finished ||
          Date.now() < turn.acceptAfter
        ) {
          return;
        }
        const interimParts: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result?.[0]?.transcript ?? "";
          if (!transcript.trim()) continue;
          // First turn after Debby spoke: drop her echo words, keep
          // any real words after them.
          const cleaned = turn.echoCheck
            ? stripDebbyEcho(transcript, lastSpokenRef.current)
            : transcript;
          if (turn.echoCheck && cleaned !== transcript.trim()) turn.echoDropped = true;
          if (!cleaned) continue;
          if (result?.isFinal) {
            // Each finished piece joins the same message. Pause, continue,
            // and the words keep building instead of sending early.
            turn.finalText = combineLiveTranscript(turn.finalText, cleaned);
          } else {
            interimParts.push(cleaned);
          }
        }
        turn.interimText = interimParts.join(" ");
        const text = combineLiveTranscript(turn.finalText, turn.interimText);
        if (text) {
          recognitionRapidEndsRef.current = 0;
          // Voice activity: only new or changed words count as activity.
          // A repeated result with the same words does not hold the turn
          // open, and speechend may never fire in continuous recognition,
          // so this time, not the speaking flag, ends the turn.
          if (text !== turn.lastWordsText) {
            turn.lastWordsText = text;
            turn.lastWordsAt = Date.now();
            turn.lastSpeechAt = turn.lastWordsAt;
          }
          turn.heardSpeech = true;
          setLiveWords(text);
        } else if (turn.echoDropped) {
          // Only Debby's echo was heard. It is not her speech: keep
          // listening quietly, with no bubble and no send.
          turn.heardSpeech = false;
          turn.speakingNow = false;
          turn.lastWordsText = "";
          setLiveWords("");
        }
        touchActivity();
      };

      // Activity comes from recognition itself in live mode, since no
      // microphone stream runs beside it for a sound level check.
      const speechStarted = () => {
        const turn = turnRef.current;
        if (
          !isCurrentSession() ||
          !activeRef.current ||
          mutedRef.current ||
          phaseRef.current !== "listening" ||
          !turn ||
          turn.finished ||
          Date.now() < turn.acceptAfter
        ) {
          return;
        }
        turn.heardSpeech = true;
        turn.speakingNow = true;
        turn.lastSpeechAt = Date.now();
        touchActivity();
      };
      const speechEnded = () => {
        const turn = turnRef.current;
        if (!isCurrentSession() || !turn || turn.finished) return;
        turn.speakingNow = false;
        if (turn.echoDropped && !combineLiveTranscript(turn.finalText, turn.interimText)) {
          turn.heardSpeech = false;
        }
        if (turn.heardSpeech) turn.lastSpeechAt = Date.now();
      };
      recognition.onsoundstart = speechStarted;
      recognition.onspeechstart = speechStarted;
      recognition.onspeechend = speechEnded;
      recognition.onsoundend = speechEnded;

      recognition.onerror = (event) => {
        if (!isCurrentSession()) return;
        if (!activeRef.current) return;
        const action = recognitionErrorAction(event.error);
        if (action === "ignore" || action === "restart") return;
        if (action === "language") {
          const next = nextRecognitionLanguage(recognitionLangRef.current);
          if (next) {
            recognitionLangRef.current = next;
            // Restart once in the next language. The end event below
            // restarts the session because it is still wanted.
            suppressRecognitionEndRef.current = true;
            try {
              recognition?.abort();
            } catch {
              // Already stopped.
            }
            return;
          }
        }
        // Live captions off for this call. The recording still gives final
        // words, unless there is no microphone either.
        recognitionFailedRef.current = true;
        stopRecognition();
        if (phaseRef.current === "listening") {
          // Recognition truly failed. Open the microphone now and keep
          // listening on the recording path, hands free, no bubble.
          const turn = turnRef.current;
          if (turn) turn.finished = true;
          turnRef.current = null;
          setLiveWords("");
          window.setTimeout(() => {
            if (phaseRef.current === "listening") listenRef.current();
          }, 150);
        }
      };

      recognition.onend = () => {
        if (!isCurrentSession()) return;
        recognitionRunningRef.current = false;
        if (flushResolveRef.current) {
          const resolve = flushResolveRef.current;
          flushResolveRef.current = null;
          resolve();
        }
        if (suppressRecognitionEndRef.current) {
          suppressRecognitionEndRef.current = false;
        } else if (recognitionWantedRef.current && !recognitionFailedRef.current) {
          // Ending again and again with no words means recognition is
          // blocked here, as in some installed PWAs. Switch the rest of
          // the call to recording plus transcribe-audio, hands free.
          const rapid = recognitionRapidEnd({
            runMs: Date.now() - recognitionStartedAtRef.current,
            hasWords: Boolean(
              turnRef.current &&
              combineLiveTranscript(turnRef.current.finalText, turnRef.current.interimText),
            ),
            rapidEnds: recognitionRapidEndsRef.current,
          });
          recognitionRapidEndsRef.current = rapid.rapidEnds;
          if (rapid.fallback) {
            recognitionFailedRef.current = true;
            stopRecognition();
            if (phaseRef.current === "listening" && !turnRef.current?.flushing) {
              const turn = turnRef.current;
              if (turn) turn.finished = true;
              turnRef.current = null;
              setLiveWords("");
              window.setTimeout(() => {
                if (phaseRef.current === "listening") listenRef.current();
              }, 150);
            }
            return;
          }
        }
        const action = recognitionEndAction({
          hasWords: Boolean(
            turnRef.current &&
            combineLiveTranscript(turnRef.current.finalText, turnRef.current.interimText),
          ),
          finished: !recognitionWantedRef.current || recognitionFailedRef.current,
        });
        if (
          action !== "restart" ||
          !activeRef.current ||
          mutedRef.current ||
          phaseRef.current !== "listening"
        ) {
          return;
        }
        if (recognitionRestartRef.current !== null) return;
        recognitionRestartRef.current = window.setTimeout(() => {
          recognitionRestartRef.current = null;
          // Never restart into Debby speaking or thinking.
          if (phaseRef.current === "listening") ensureRecognition();
        }, 250);
      };
    }
    recognition.lang = recognitionLangRef.current;
    recognitionWantedRef.current = true;
    recognitionStartedAtRef.current = Date.now();
    try {
      recognition.start();
      recognitionRunningRef.current = true;
    } catch {
      // Already running on some browsers. Treat it as running, no beep retry.
      recognitionRunningRef.current = true;
    }
  }, [stopRecognition]);

  /**
   * Prepare listening. Live mode is recognition alone, started when her
   * turn starts, with no microphone stream beside it. The microphone
   * opens only when recognition is absent or has truly failed.
   */
  const ensureAudioSession = useCallback(async () => {
    if (!recognitionFailedRef.current && !recognitionCtor()) {
      recognitionFailedRef.current = true;
    }
    if (recognitionFailedRef.current) await ensureMic();
  }, [ensureMic]);

  const finishTurnRef = useRef<(mode: "send" | "cancel") => void>(() => undefined);

  /** Finish her turn. Live words send at once; recording is fallback only. */
  const finishTurn = useCallback(
    (mode: "send" | "cancel") => {
      const turn = turnRef.current;
      if (!turn || turn.finished) return;
      const rawLiveText = combineLiveTranscript(turn.finalText, turn.interimText);
      const liveText =
        turn.echoCheck && rawLiveText
          ? isDebbyEcho(rawLiveText, lastSpokenRef.current)
            ? ""
            : stripDebbyEcho(rawLiveText, lastSpokenRef.current)
          : rawLiveText;
      if (mode === "send" && rawLiveText && !liveText) {
        // Only Debby's echo. Never send it and never switch to the
        // recording path for it: keep listening quietly for real words.
        turn.finished = true;
        turnRef.current = null;
        setLiveWords("");
        try {
          if (turn.recorder?.state === "recording") turn.recorder.stop();
        } catch {
          // Already stopped.
        }
        turn.chunks = [];
        window.setTimeout(() => listenRef.current(), 150);
        return;
      }
      if (mode === "send" && !turn.heardSpeech && !liveText) {
        // Tapped finish with nothing heard yet: keep listening, hands free.
        return;
      }
      if (
        mode === "send" &&
        !turn.flushing &&
        !recognitionFailedRef.current &&
        recognitionRunningRef.current &&
        turn.heardSpeech &&
        !liveText
      ) {
        // Sound was heard but no words have landed yet. Android can
        // deliver final words late, after the quiet timer fires. Stop
        // recognition to flush them and wait a short moment before
        // deciding live words failed. Words already typing skip this,
        // so the fast path stays fast and recognition keeps running.
        turn.flushing = true;
        turn.speakingNow = false;
        setPhaseBoth("thinking");
        recognitionWantedRef.current = false;
        void new Promise<void>((resolve) => {
          flushResolveRef.current = resolve;
          window.setTimeout(resolve, 1_400);
          try {
            recognitionRef.current?.stop();
          } catch {
            resolve();
          }
        }).then(() => {
          flushResolveRef.current = null;
          if (!activeRef.current || turn.finished || turnRef.current !== turn) return;
          turn.flushing = false;
          finishTurnRef.current("send");
        });
        return;
      }
      turn.finished = true;
      turnRef.current = null;
      if (mode === "cancel" || !activeRef.current) {
        setLiveWords("");
        try {
          if (turn.recorder?.state === "recording") turn.recorder.stop();
        } catch {
          // Already stopped.
        }
        return;
      }
      if (!liveText && turn.echoDropped && !recognitionFailedRef.current) {
        // Recognition heard Debby's echo and gave no real words. It is
        // working, so do not judge it failed: keep listening quietly.
        setLiveWords("");
        window.setTimeout(() => listenRef.current(), 150);
        return;
      }
      // Fast path: live English words go straight to Debby. Waiting for
      // transcription here was the thinking pause she felt. The recording
      // is dropped unsent. It is used below only when live words gave
      // nothing for sound that was heard.
      const useRecording = shouldUseRecordingFallback({
        liveText,
        hasLiveRecognition: !recognitionFailedRef.current,
        heardSpeech: turn.heardSpeech,
      });
      if (useRecording && !liveText && turn.heardSpeech && !recognitionFailedRef.current) {
        // Sound was heard but live words gave nothing. Recognition is not
        // working on this phone, so the rest of the call uses recording
        // plus transcribe-audio, hands free, instead of repeating this.
        recognitionFailedRef.current = true;
        stopRecognition();
      }
      if (!useRecording) {
        try {
          if (turn.recorder?.state === "recording") turn.recorder.stop();
        } catch {
          // Already stopped.
        }
        turn.chunks = [];
        if (liveText) {
          sendHerText(liveText);
        } else {
          // Silence only. No bubble, no spoken line: keep listening.
          setLiveWords("");
          window.setTimeout(() => listenRef.current(), 150);
        }
        return;
      }
      setPhaseBoth("thinking");
      void (async () => {
        let blob: Blob | null = null;
        const recorder = turn.recorder;
        if (recorder && recorder.state === "recording") {
          blob = await new Promise<Blob | null>((resolve) => {
            recorder.onstop = () => {
              resolve(
                turn.chunks.length > 0
                  ? new Blob(
                      turn.chunks,
                      recorder.mimeType ? { type: recorder.mimeType } : undefined,
                    )
                  : null,
              );
            };
            try {
              recorder.stop();
            } catch {
              resolve(null);
            }
          });
        } else if (turn.chunks.length > 0) {
          blob = new Blob(
            turn.chunks,
            recorder?.mimeType ? { type: recorder.mimeType } : undefined,
          );
        }
        if (!activeRef.current) return;
        // Fallback only: live words gave nothing, so final words come
        // from the recording.
        let recordedText: string | null = null;
        let transcribeCode: string | null = null;
        if (blob && blob.size > 0) {
          const result = await transcribeAudio(blob);
          if (!activeRef.current) return;
          transcribeCode = result.code;
          if (result.code === "ok") recordedText = result.text;
        }
        const rawText = chooseFinalTranscript({ recordedText, liveText });
        const text =
          turn.echoCheck && rawText
            ? isDebbyEcho(rawText, lastSpokenRef.current)
              ? ""
              : stripDebbyEcho(rawText, lastSpokenRef.current)
            : rawText;
        if (text) {
          sendHerText(text);
          return;
        }
        setLiveWords("");
        // Silence gives empty or too_short: no bubble, keep listening.
        // Other failures show once per code in this call, never in a loop.
        const line = callTranscribeLine({
          code: transcribeCode,
          line: transcribeCode
            ? transcribeMessage(transcribeCode as Parameters<typeof transcribeMessage>[0])
            : null,
          alreadyShown: transcribeCode
            ? shownTranscribeCodesRef.current.has(transcribeCode)
            : false,
        });
        if (!line) {
          window.setTimeout(() => listenRef.current(), 150);
          return;
        }
        if (transcribeCode) shownTranscribeCodesRef.current.add(transcribeCode);
        addCaption("debby", line);
        if (transcribeCode === "limit") {
          speak(line, { after: endCall });
        } else {
          speak(line, { after: () => listenRef.current() });
        }
      })();
    },
    [addCaption, endCall, sendHerText, setPhaseBoth, speak, stopRecognition],
  );

  finishTurnRef.current = finishTurn;

  /** Start her turn. Live mode: recognition alone. Recording only on fallback. */
  const listen = useCallback(
    (seedText = "") => {
      if (!activeRef.current || mutedRef.current) return;
      clearListenTimer();
      setPhaseBoth("listening");
      setNotice(null);
      setLiveWords(seedText);
      touchActivity();
      // Her turn exists before recognition starts, so the first interim
      // words are never dropped for arriving too early. Fresh recognition
      // or recording starts only after the echo guard following Debby's
      // speech, so her voice tail is never captured as her turn.
      const now = Date.now();
      const guardDelayMs = Math.max(0, echoGuardUntilRef.current - now);
      const turn: Turn = {
        token: ++turnTokenRef.current,
        startedAt: now,
        acceptAfter: now + guardDelayMs,
        // Words that interrupted Debby seed the turn, so they are not lost.
        finalText: seedText,
        interimText: "",
        heardSpeech: Boolean(seedText),
        speakingNow: false,
        flushing: false,
        echoCheck: Boolean(lastSpokenRef.current) && now <= echoGuardUntilRef.current + 12_000,
        echoDropped: false,
        loudChecks: 0,
        lastSpeechAt: now,
        // Seeded words count from the end of the echo guard, so she has
        // the full pause to continue before the turn sends by itself.
        lastWordsAt: now + guardDelayMs,
        lastWordsText: seedText,
        recorder: null,
        chunks: [],
        finished: false,
      };
      turnRef.current = turn;
      const startAudio = async () => {
        await ensureAudioSession();
        if (!activeRef.current || mutedRef.current || turn.finished || turnRef.current !== turn) {
          return;
        }
        if (!recognitionFailedRef.current) {
          // Live mode: recognition alone, no microphone stream or recorder
          // beside it to block interim words.
          ensureRecognition();
          return;
        }
        // Recording fallback only: recognition absent or truly failed.
        if (!micStreamRef.current) {
          const line = transcribeMessage("permission")!;
          setNotice(line);
          addCaption("debby", line);
          setPhaseBoth("muted");
          setMuted(true);
          mutedRef.current = true;
          return;
        }
        const stream = micStreamRef.current;
        try {
          const mimeType = pickRecordingMimeType((type) => MediaRecorder.isTypeSupported(type));
          const recorder =
            mimeType !== null ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
          recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) turn.chunks.push(event.data);
          };
          recorder.start();
          turn.recorder = recorder;
        } catch {
          turn.recorder = null;
        }
      };
      if (guardDelayMs > 0) {
        listenTimerRef.current = window.setTimeout(() => {
          listenTimerRef.current = null;
          void startAudio();
        }, guardDelayMs);
      } else {
        void startAudio();
      }
    },
    [addCaption, clearListenTimer, ensureAudioSession, ensureRecognition, setPhaseBoth],
  );
  listenRef.current = listen;

  /**
   * Voice interrupt: while Debby speaks a non safety reply, recognition
   * listens for the mother talking over her. Her own echo is filtered
   * by bargeInTranscript, so Debby never interrupts herself. Real
   * differing words stop the speech and seed her listening turn with
   * those words. A failure here never marks live words failed: tap
   * interrupt still works and the next listening turn is untouched.
   */
  const startBarge = useCallback(
    (token: number, spokenText: string) => {
      if (
        !activeRef.current ||
        mutedRef.current ||
        recognitionFailedRef.current ||
        safetySpeakingRef.current
      ) {
        return;
      }
      const Ctor = recognitionCtor();
      if (!Ctor) return;
      let finalText = "";
      let restarts = 0;
      let triggered = false;
      const stillSpeaking = () =>
        activeRef.current &&
        !triggered &&
        !mutedRef.current &&
        !safetySpeakingRef.current &&
        phaseRef.current === "speaking" &&
        token === speechTokenRef.current;
      const start = () => {
        if (!stillSpeaking()) return;
        let recognition: RecognitionLike;
        try {
          recognition = new Ctor();
        } catch {
          return;
        }
        recognitionRef.current = recognition;
        const session = ++recognitionSessionRef.current;
        const isCurrentSession = () =>
          recognitionSessionRef.current === session && recognitionRef.current === recognition;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.lang = recognitionLangRef.current;
        recognition.onresult = (event) => {
          if (!isCurrentSession() || !stillSpeaking()) return;
          const interimParts: string[] = [];
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const transcript = result?.[0]?.transcript ?? "";
            if (!transcript.trim()) continue;
            if (result?.isFinal) {
              finalText = combineLiveTranscript(finalText, transcript);
            } else {
              interimParts.push(transcript);
            }
          }
          const heard = combineLiveTranscript(finalText, interimParts.join(" "));
          const seed = bargeInTranscript(heard, lastSpokenRef.current || spokenText);
          if (!seed || !canInterrupt(phaseRef.current, safetySpeakingRef.current)) return;
          triggered = true;
          abortStream();
          awaitingReplyRef.current = false;
          stopRecognition();
          stopSpeech();
          listen(seed);
        };
        recognition.onerror = () => {
          // Barge listening is best effort only. Never break live mode.
        };
        recognition.onend = () => {
          if (!isCurrentSession()) return;
          recognitionRunningRef.current = false;
          if (!stillSpeaking() || restarts >= 3) return;
          restarts += 1;
          window.setTimeout(start, 250);
        };
        recognitionWantedRef.current = true;
        recognitionStartedAtRef.current = Date.now();
        try {
          recognition.start();
          recognitionRunningRef.current = true;
        } catch {
          recognitionRunningRef.current = false;
        }
      };
      start();
    },
    [abortStream, listen, stopRecognition, stopSpeech],
  );
  startBargeRef.current = startBarge;

  // Sound level and end of turn timing for the open turn. Loud sound
  // counts as speech even when browser voice typing misses words. With
  // live words present, quiet counts from the last new words, so a pause
  // of about 1.2 seconds sends by itself even if speechend never fires
  // and the speaking flag stays stuck. A clearly unfinished sentence
  // gets about two seconds, so pauses do not cut her off.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const turn = turnRef.current;
      if (!activeRef.current || !turn || turn.finished || phaseRef.current !== "listening") {
        return;
      }
      touchActivity();
      const now = Date.now();
      const analyser = analyserRef.current;
      if (analyser && !mutedRef.current && now >= turn.acceptAfter) {
        const data = new Uint8Array(analyser.fftSize);
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const value of data) {
          const centred = (value - 128) / 128;
          sum += centred * centred;
        }
        const rms = Math.sqrt(sum / data.length);
        if (rms > 0.015) {
          turn.loudChecks += 1;
          if (turn.loudChecks >= 2) {
            turn.heardSpeech = true;
            turn.lastSpeechAt = now;
          }
        } else {
          turn.loudChecks = 0;
        }
      }
      const liveTextNow = combineLiveTranscript(turn.finalText, turn.interimText);
      if (!recognitionFailedRef.current) {
        const watchdog = liveWatchdogAction({
          elapsedMs: now - turn.startedAt,
          heardSpeech: turn.heardSpeech,
          hasWords: Boolean(liveTextNow),
          stage: liveWatchdogStageRef.current,
        });
        if (watchdog === "restart-recognition") {
          liveWatchdogStageRef.current = 1;
          turn.startedAt = now;
          turn.lastSpeechAt = now;
          stopRecognition();
          ensureRecognition();
          return;
        }
        if (watchdog === "recording") {
          // Recognition gave no speech event and no words for a long
          // turn. It is deaf here: recording path for the rest of the
          // call, hands free, no bubble.
          recognitionFailedRef.current = true;
          stopRecognition();
          finishTurn("cancel");
          window.setTimeout(() => listenRef.current(), 150);
          return;
        }
        if (turn.heardSpeech || liveTextNow) liveWatchdogStageRef.current = 0;
      }
      const action = silenceAction({
        heardSpeech: turn.heardSpeech,
        silentMs: liveTextNow ? now - turn.lastWordsAt : now - turn.lastSpeechAt,
        elapsedMs: now - turn.startedAt,
        liveText: liveTextNow,
        speakingNow: turn.speakingNow,
      });
      if (action === "send") {
        finishTurn("send");
      } else if (action === "restart") {
        // Long silence: roll the turn only, no bubble.
        finishTurn("cancel");
        window.setTimeout(() => listenRef.current(), 150);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [ensureRecognition, finishTurn, stopRecognition]);

  // A new Debby bubble while the call waits for a reply: show it and speak it.
  useEffect(() => {
    if (!awaitingReplyRef.current) return;
    const fresh = items.filter(
      (item) => item.from === "debby" && !item.pending && !spokenIdsRef.current.has(item.id),
    );
    const reply = fresh[fresh.length - 1];
    if (!reply || reply.from !== "debby") return;
    spokenIdsRef.current.add(reply.id);
    if (streamHandledRef.current) {
      // Caption and speech already came from the stream. Never speak twice.
      awaitingReplyRef.current = false;
      return;
    }
    awaitingReplyRef.current = false;
    const safety = reply.tone === "safety";
    addCaption("debby", reply.text, safety);
    speak(reply.text, {
      safety,
      after: () => {
        const action = afterReplyAction({
          safety,
          limited: limitedRef.current,
          gone: goneRef.current,
        });
        if (action === "end" || mutedRef.current) {
          if (action === "end") endCall();
          else setPhaseBoth("muted");
        } else {
          listen();
        }
      },
    });
  }, [items, addCaption, speak, listen, endCall, setPhaseBoth]);

  // Open the call listening at once, no greeting. Limit and gone are
  // said plainly and end after.
  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;
    try {
      const synth = window.speechSynthesis;
      const loadVoices = () => {
        voicesRef.current = synth?.getVoices() ?? [];
      };
      loadVoices();
      // Voices often arrive late. Cache them when they land so speaking a
      // reply never waits on the phone voice list.
      synth?.addEventListener?.("voiceschanged", loadVoices);
    } catch {
      // Captions still work without a voice.
    }
    if (goneRef.current) {
      addCaption("debby", GONE_LINE);
      speak(GONE_LINE, { after: endCall });
    } else if (limitedRef.current) {
      addCaption("debby", LIMIT_LINE);
      speak(LIMIT_LINE, { after: endCall });
    } else {
      listen();
    }
  }, [addCaption, ensureAudioSession, speak, listen, endCall]);

  // Leaving the screen stops everything: voice, microphone and timers.
  useEffect(() => {
    const activity = window.setInterval(() => touchActivity(), 30_000);
    return () => {
      activeRef.current = false;
      streamAbortRef.current?.abort();
      window.clearInterval(activity);
      speechTokenRef.current += 1;
      const turn = turnRef.current;
      if (turn) {
        turn.finished = true;
        try {
          if (turn.recorder?.state === "recording") turn.recorder.stop();
        } catch {
          // Already stopped.
        }
        turnRef.current = null;
      }
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Nothing to stop.
      }
      releaseAudio();
    };
  }, [releaseAudio]);

  const interrupt = () => {
    if (phaseRef.current === "thinking") {
      // Tap while Debby is still writing: stop the stream and talk.
      // Never once a safety reply is known.
      if (streamSafetyRef.current === true || !streamAbortRef.current) return;
      abortStream();
      awaitingReplyRef.current = false;
      stopRecognition();
      listen();
      return;
    }
    if (!canInterrupt(phaseRef.current, safetySpeakingRef.current)) return;
    abortStream();
    awaitingReplyRef.current = false;
    stopRecognition();
    stopSpeech();
    listen();
  };

  const micTap = () => {
    if (phase === "listening") {
      // Done talking: send what she said now.
      finishTurn("send");
    } else if (phase === "speaking" || phase === "thinking") {
      interrupt();
    } else if (phase === "muted") {
      setMuted(false);
      mutedRef.current = false;
      micStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
      listen();
    }
  };

  const toggleMute = () => {
    if (muted) {
      setMuted(false);
      mutedRef.current = false;
      micStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
      if (phaseRef.current === "muted") listen();
      else void ensureAudioSession();
    } else {
      setMuted(true);
      mutedRef.current = true;
      clearListenTimer();
      finishTurn("cancel");
      stopRecognition();
      micStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
      if (phaseRef.current === "listening") setPhaseBoth("muted");
    }
  };

  const toggleSpeaker = () => {
    const next = !speakerOn;
    setSpeakerOn(next);
    speakerRef.current = next;
    if (!next && phaseRef.current === "speaking" && !safetySpeakingRef.current) {
      abortStream();
      awaitingReplyRef.current = false;
      stopRecognition();
      stopSpeech();
      listen();
    }
  };

  const chooseVoice = (choice: VoiceChoice) => {
    setVoiceChoice(choice);
    choiceRef.current = choice;
    saveVoiceChoice(window.localStorage, choice);
    setVoicePanelOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Voice call with Debby"
      className="fixed inset-0 z-50 mx-auto flex w-full max-w-[430px] flex-col bg-[#0d1712] text-white"
    >
      <header className="relative shrink-0 px-5 pt-5 pb-2">
        <button
          type="button"
          onClick={() => setVoicePanelOpen((open) => !open)}
          aria-label="Debby voice settings"
          className="absolute top-5 left-5 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
        >
          <Settings className="h-5 w-5" aria-hidden />
        </button>

        {/* Side control pill: mute and speaker only. The one red end
            call button is at the bottom right. */}
        <div className="absolute top-5 right-4 flex flex-col items-center gap-1 rounded-full bg-white/10 px-1.5 py-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute microphone" : "Mute microphone"}
            aria-pressed={muted}
            className={cn(
              "grid h-11 w-11 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
              muted ? "bg-white text-[#0d1712]" : "text-white",
            )}
          >
            {muted ? (
              <MicOff className="h-6 w-6" aria-hidden />
            ) : (
              <Mic className="h-6 w-6" aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={toggleSpeaker}
            aria-label={speakerOn ? "Turn Debby voice off" : "Turn Debby voice on"}
            aria-pressed={speakerOn}
            className="grid h-11 w-11 place-items-center rounded-full text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            {speakerOn ? (
              <Volume2 className="h-6 w-6" aria-hidden />
            ) : (
              <VolumeX className="h-6 w-6" aria-hidden />
            )}
          </button>
        </div>

        <div className="flex flex-col items-center">
          <div className="h-32 w-32 overflow-hidden rounded-full bg-[#dcefe3] shadow-lg ring-4 ring-white/10">
            <DebbyAvatar phase={phase} />
          </div>
          <div className="-mt-5 rounded-[24px] bg-[#1d2a22] px-8 py-2.5 text-center shadow-lg">
            <p className="text-[20px] leading-tight font-extrabold">Debby</p>
            <p className="text-[14px] text-white/70" aria-live="polite">
              {callStateLabel(phase)}
              {phase === "listening" ? " — talk now" : ""}
            </p>
          </div>
        </div>
      </header>

      {voicePanelOpen ? (
        <div className="mx-5 mt-2 shrink-0 rounded-[20px] bg-white/10 p-4">
          <p className="text-[15px] font-bold">Debby voice</p>
          <div className="mt-3 flex gap-2" role="group" aria-label="Debby voice">
            {VOICE_CHOICES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => chooseVoice(option.value)}
                aria-pressed={voiceChoice === option.value}
                className={cn(
                  "min-h-11 flex-1 rounded-full px-2 text-[14px] font-bold focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
                  voiceChoice === option.value
                    ? "bg-primary text-primary-contrast"
                    : "bg-white/10 text-white",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[13px] text-white/70">
            The voice comes from your phone. You can also change it in Settings.
          </p>
        </div>
      ) : null}

      <div
        ref={scrollRef}
        onClick={interrupt}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
        aria-label="Call words. Tap while Debby speaks to talk."
      >
        <div className="flex min-h-full flex-col justify-end gap-3">
          {captions.map((caption) =>
            caption.from === "her" ? (
              <div key={caption.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-[22px] rounded-br-[6px] bg-primary px-4 py-3 text-[19px] leading-snug font-semibold text-primary-contrast">
                  {caption.text}
                </p>
              </div>
            ) : (
              <div key={caption.id} className="flex justify-start">
                <p
                  className={cn(
                    "max-w-[85%] rounded-[22px] rounded-bl-[6px] px-4 py-3 text-[19px] leading-snug font-semibold text-white",
                    caption.safety ? "border-2 border-[#f0c4ac] bg-[#3a231b]" : "bg-white/12",
                  )}
                >
                  {caption.text}
                </p>
              </div>
            ),
          )}
          {liveWords ? (
            <div className="flex justify-end" aria-live="polite">
              <p className="max-w-[85%] rounded-[22px] rounded-br-[6px] bg-primary/80 px-4 py-3 text-[19px] leading-snug font-semibold text-primary-contrast">
                {liveWords}
                <span aria-hidden className="animate-pulse">
                  {" "}
                  …
                </span>
              </p>
            </div>
          ) : null}
          {phase === "listening" ? (
            <p className="text-center text-[14px] text-white/60">
              {liveWords
                ? "Keep talking. You can pause and continue. Stop when you finish and Debby will answer."
                : "Listening… talk now. Stop when you finish and Debby will answer."}
            </p>
          ) : phase === "speaking" && !safetySpeakingRef.current ? (
            <p className="text-center text-[14px] text-white/60">Tap to talk over Debby.</p>
          ) : null}
          {notice ? (
            <p className="text-center text-[14px] font-semibold text-white" aria-live="polite">
              {notice}
            </p>
          ) : null}
        </div>
      </div>

      <div className="shrink-0 px-5 pt-2 pb-[calc(20px+env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center">
          <span aria-hidden />
          <button
            type="button"
            onClick={micTap}
            aria-label={
              phase === "listening"
                ? "Done talking, send to Debby"
                : phase === "speaking"
                  ? "Talk over Debby"
                  : "Talk to Debby"
            }
            className={cn(
              "grid h-[72px] w-[72px] place-items-center rounded-full bg-primary text-primary-contrast shadow-lg focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
              phase === "listening" && "animate-pulse",
              phase === "thinking" && "opacity-60",
            )}
          >
            {phase === "muted" ? (
              <MicOff className="h-8 w-8" aria-hidden />
            ) : (
              <Mic className="h-8 w-8" aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={endCall}
            aria-label="End call"
            className="grid h-14 w-14 place-items-center justify-self-end rounded-full bg-[#d92d20] text-white shadow-lg focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            <PhoneOff className="h-7 w-7" aria-hidden />
          </button>
        </div>
        <p className="mt-3 text-center text-[12px] text-white/50">
          <PhoneOff className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
          Tap the red button to end the call. Debby is an AI guide, not a doctor.
        </p>
      </div>
    </div>
  );
}
