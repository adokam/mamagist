// Debby voice call. Talk like a call, hands free: Debby greets her, then
// listens by itself. Where the browser can write speech live, her words
// type on screen as she talks and a short pause sends them. Other
// browsers record and send on quiet, also by themselves. Debby answers
// by voice with the phone's own voice, then listens again. Recordings
// stay in memory only and are dropped after sending. No chat text is
// logged or stored by this screen.
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Settings, Volume2, VolumeX } from "lucide-react";

import { touchActivity } from "@/config/session";
import { cn } from "@/lib/utils";

import {
  afterReplyAction,
  callStateLabel,
  canInterrupt,
  chooseListenMode,
  combineLiveTranscript,
  loadVoiceChoice,
  pickVoice,
  recognitionEndAction,
  recognitionErrorAction,
  saveVoiceChoice,
  silenceAction,
  splitSpeechText,
  voiceCallSupported,
  VOICE_CHOICES,
  type CallPhase,
  type VoiceChoice,
} from "./callVoice";
import { DebbyAvatar } from "./DebbyAvatar";
import { transcribeAudio } from "./transcribeAudio";
import type { ChatItem } from "./useDebbyChat";
import { pickRecordingMimeType, transcribeMessage } from "./voice";

type Caption = { id: string; from: "her" | "debby"; text: string; safety?: boolean };

const GREETING = "Hello, I am Debby. Tell me how you are feeling.";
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
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => RecognitionLike;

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
  onSend: (text: string) => boolean;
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
    new Set(
      items
        .filter((item) => item.from === "debby" && !item.pending)
        .map((item) => item.id),
    ),
  );
  const awaitingReplyRef = useRef(false);
  const safetySpeakingRef = useRef(false);
  const speechTokenRef = useRef(0);
  const listenTokenRef = useRef(0);
  const stopListeningRef = useRef<((mode: "send" | "cancel") => void) | null>(null);
  const captionSeqRef = useRef(0);
  /** Live words failed once: use the recording path for this call. */
  const recognitionFailedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const setPhaseBoth = useCallback((next: CallPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const addCaption = useCallback((from: "her" | "debby", text: string, safety = false) => {
    captionSeqRef.current += 1;
    const id = `caption-${captionSeqRef.current}`;
    setCaptions((current) => [...current.slice(-11), { id, from, text, safety }]);
  }, []);

  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [captions, phase, liveWords]);

  const stopSpeech = useCallback(() => {
    speechTokenRef.current += 1;
    safetySpeakingRef.current = false;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // No voice on this phone. Captions still show.
    }
  }, []);

  const endCall = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    setPhaseBoth("ended");
    stopSpeech();
    stopListeningRef.current?.("cancel");
    onCloseRef.current();
  }, [setPhaseBoth, stopSpeech]);

  const speak = useCallback(
    (text: string, options: { safety?: boolean; after: () => void }) => {
      if (!activeRef.current) return;
      const finish = () => {
        safetySpeakingRef.current = false;
        if (activeRef.current) options.after();
      };
      // A safety reply is always spoken in full, even with the speaker off.
      if ((!speakerRef.current && !options.safety) || !("speechSynthesis" in window)) {
        window.setTimeout(finish, 600);
        return;
      }
      const pieces = splitSpeechText(text);
      if (pieces.length === 0) {
        finish();
        return;
      }
      const token = ++speechTokenRef.current;
      safetySpeakingRef.current = Boolean(options.safety);
      setPhaseBoth("speaking");
      const synth = window.speechSynthesis;
      try {
        synth.cancel();
      } catch {
        // Keep going. Speaking may still work.
      }
      const voice = pickVoice(synth.getVoices(), choiceRef.current);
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
    [setPhaseBoth],
  );

  /** Send her finished words into the same chat and wait for the reply. */
  const sendHerText = useCallback(
    (text: string) => {
      setLiveWords("");
      setPhaseBoth("thinking");
      addCaption("her", text);
      awaitingReplyRef.current = true;
      if (!onSendRef.current(text)) {
        awaitingReplyRef.current = false;
        const line = limitedRef.current ? LIMIT_LINE : GONE_LINE;
        addCaption("debby", line);
        speak(line, { after: endCall });
      }
    },
    [addCaption, endCall, setPhaseBoth, speak],
  );

  const listen = useCallback(() => {
    if (!activeRef.current || mutedRef.current) return;
    const token = ++listenTokenRef.current;
    setPhaseBoth("listening");
    setNotice(null);
    setLiveWords("");
    touchActivity();

    // Live words turn. Returns false only when recognition cannot start,
    // so the recording path below takes over.
    function startLiveWords(Ctor: RecognitionCtor, turnToken: number): boolean {
      let recognition: RecognitionLike;
      try {
        recognition = new Ctor();
      } catch {
        return false;
      }
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-NG";
      recognition.maxAlternatives = 1;

      const startedAt = Date.now();
      let finalText = "";
      let interimText = "";
      let heardWords = false;
      let lastWordsAt = startedAt;
      let finished = false;

      const currentText = () => combineLiveTranscript(finalText, interimText);

      const cleanup = () => {
        window.clearInterval(quietTimer);
        if (stopListeningRef.current === stop) stopListeningRef.current = null;
      };

      const restart = () => {
        if (finished) return;
        finished = true;
        cleanup();
        setLiveWords("");
        try {
          recognition.abort();
        } catch {
          // Already stopped.
        }
        if (activeRef.current && !mutedRef.current) {
          window.setTimeout(() => listen(), 300);
        }
      };

      const stop = (mode: "send" | "cancel") => {
        if (finished) return;
        finished = true;
        listenTokenRef.current += 1;
        cleanup();
        const text = currentText();
        setLiveWords("");
        try {
          recognition.stop();
        } catch {
          try {
            recognition.abort();
          } catch {
            // Already stopped.
          }
        }
        if (mode === "cancel" || !activeRef.current) return;
        if (text) {
          sendHerText(text);
        } else if (!mutedRef.current) {
          // Tapped finish with no words yet: keep listening, hands free.
          window.setTimeout(() => listen(), 150);
        }
      };
      stopListeningRef.current = stop;

      recognition.onresult = (event) => {
        if (finished || !activeRef.current || turnToken !== listenTokenRef.current) return;
        const interimParts: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? "";
          if (!transcript.trim()) continue;
          if (result.isFinal) {
            finalText = combineLiveTranscript(finalText, transcript);
          } else {
            interimParts.push(transcript);
          }
        }
        interimText = interimParts.join(" ");
        const text = currentText();
        if (text) {
          heardWords = true;
          lastWordsAt = Date.now();
          setLiveWords(text);
        }
        touchActivity();
      };

      recognition.onerror = (event) => {
        if (finished || !activeRef.current) return;
        const action = recognitionErrorAction(event.error);
        if (action === "ignore") return;
        if (action === "restart") {
          restart();
          return;
        }
        finished = true;
        cleanup();
        setLiveWords("");
        if (action === "mute") {
          const line = transcribeMessage("permission")!;
          setNotice(line);
          addCaption("debby", line);
          setPhaseBoth("muted");
          setMuted(true);
          mutedRef.current = true;
          return;
        }
        // Live words broke: recording path for the rest of this call.
        recognitionFailedRef.current = true;
        if (!mutedRef.current) window.setTimeout(() => listen(), 150);
      };

      recognition.onend = () => {
        // The browser stopped by itself, often after quiet. Heard words
        // send at once. Silence listens again. No press needed either way.
        const action = recognitionEndAction({
          hasWords: currentText().length > 0,
          finished,
        });
        if (action === "send") stop("send");
        else if (action === "restart" && activeRef.current && !mutedRef.current) restart();
      };

      // Short pause after words ends her turn and sends, like a call.
      const quietTimer = window.setInterval(() => {
        if (!activeRef.current || finished) return;
        touchActivity();
        const now = Date.now();
        const action = silenceAction({
          heardSpeech: heardWords,
          silentMs: now - lastWordsAt,
          elapsedMs: now - startedAt,
        });
        if (action === "send") stop("send");
        else if (action === "restart") restart();
      }, 120);

      try {
        recognition.start();
      } catch {
        cleanup();
        return false;
      }
      return true;
    }

    // Hands free, live words path: the browser writes her words as she
    // talks. A short pause sends them. She presses nothing.
    const Ctor = recognitionCtor();
    if (chooseListenMode(Ctor !== null && !recognitionFailedRef.current) === "live-words" && Ctor) {
      const started = startLiveWords(Ctor, token);
      if (started) return;
      recognitionFailedRef.current = true;
    }

    void (async () => {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        if (!activeRef.current || token !== listenTokenRef.current) return;
        const line = transcribeMessage("permission")!;
        setNotice(line);
        addCaption("debby", line);
        setPhaseBoth("muted");
        setMuted(true);
        mutedRef.current = true;
        return;
      }
      if (!activeRef.current || token !== listenTokenRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const mimeType = pickRecordingMimeType((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      let recorder: MediaRecorder;
      try {
        recorder =
          mimeType !== null
            ? new MediaRecorder(stream, { mimeType })
            : new MediaRecorder(stream);
      } catch {
        stream.getTracks().forEach((track) => track.stop());
        if (activeRef.current) {
          setNotice("We could not start the microphone. Please type your message.");
          setPhaseBoth("muted");
        }
        return;
      }

      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };

      // Quiet detection: watch the sound level. After she speaks and goes
      // quiet for about a second, her turn ends by itself, like a call.
      let audioContext: AudioContext | null = null;
      let analyser: AnalyserNode | null = null;
      try {
        audioContext = new AudioContext();
        const source = audioContext.createMediaStreamSource(stream);
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        // The context can start asleep after the greeting. Wake it, or
        // the sound level stays at zero and quiet is never seen.
        if (audioContext.state === "suspended") {
          void audioContext.resume().catch(() => undefined);
        }
      } catch {
        analyser = null;
      }

      const startedAt = Date.now();
      let heardSpeech = false;
      let loudChecks = 0;
      let lastLoudAt = startedAt;
      let finished = false;

      const cleanup = () => {
        window.clearInterval(levelTimer);
        stream.getTracks().forEach((track) => track.stop());
        if (audioContext) void audioContext.close().catch(() => undefined);
        if (stopListeningRef.current === stop) stopListeningRef.current = null;
      };

      const stop = (mode: "send" | "cancel") => {
        if (finished) return;
        finished = true;
        listenTokenRef.current += 1;
        try {
          if (recorder.state === "recording") {
            recorder.onstop = () => {
              cleanup();
              if (mode === "cancel" || !activeRef.current) return;
              void handleRecording(new Blob(chunks, { type: recorder.mimeType || undefined }));
            };
            recorder.stop();
          } else {
            cleanup();
          }
        } catch {
          cleanup();
        }
      };
      stopListeningRef.current = stop;

      const levelTimer = window.setInterval(() => {
        if (!activeRef.current || finished) return;
        touchActivity();
        const now = Date.now();
        if (analyser) {
          const data = new Uint8Array(analyser.fftSize);
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (const value of data) {
            const centred = (value - 128) / 128;
            sum += centred * centred;
          }
          const rms = Math.sqrt(sum / data.length);
          if (rms > 0.015) {
            loudChecks += 1;
            lastLoudAt = now;
            if (loudChecks >= 2) heardSpeech = true;
          } else {
            loudChecks = 0;
          }
        }
        const action = silenceAction({
          heardSpeech,
          silentMs: now - lastLoudAt,
          elapsedMs: now - startedAt,
        });
        if (action === "send") stop("send");
        else if (action === "restart") {
          stop("cancel");
          if (activeRef.current && !mutedRef.current) {
            window.setTimeout(() => listen(), 150);
          }
        }
      }, 120);

      try {
        recorder.start();
      } catch {
        cleanup();
        if (activeRef.current) {
          setNotice("We could not start the microphone. Please type your message.");
          setPhaseBoth("muted");
        }
      }
    })();

    async function handleRecording(blob: Blob) {
      if (!activeRef.current) return;
      setPhaseBoth("thinking");
      const result = await transcribeAudio(blob);
      if (!activeRef.current) return;
      if (result.code === "ok" && result.text) {
        sendHerText(result.text);
        return;
      }
      const line = transcribeMessage(result.code) ?? "I did not hear anything. Please try again.";
      addCaption("debby", line);
      if (result.code === "limit") {
        speak(line, { after: endCall });
      } else {
        speak(line, { after: () => listen() });
      }
    }
  }, [addCaption, endCall, sendHerText, setPhaseBoth, speak]);

  // A new Debby bubble while the call waits for a reply: show it and speak it.
  useEffect(() => {
    if (!awaitingReplyRef.current) return;
    const fresh = items.filter(
      (item) =>
        item.from === "debby" && !item.pending && !spokenIdsRef.current.has(item.id),
    );
    const reply = fresh[fresh.length - 1];
    if (!reply || reply.from !== "debby") return;
    spokenIdsRef.current.add(reply.id);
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

  // Open the call: greet her, then listen. Limit and gone are said plainly
  // and the call ends after the words finish.
  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;
    // Voices can load late on some phones. Asking now warms the list up.
    try {
      window.speechSynthesis?.getVoices();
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
      addCaption("debby", GREETING);
      speak(GREETING, { after: () => listen() });
    }
  }, [addCaption, speak, listen, endCall]);

  // Leaving the screen stops everything: voice, microphone and timers.
  useEffect(() => {
    const activity = window.setInterval(() => touchActivity(), 30_000);
    return () => {
      activeRef.current = false;
      window.clearInterval(activity);
      speechTokenRef.current += 1;
      listenTokenRef.current += 1;
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Nothing to stop.
      }
      stopListeningRef.current?.("cancel");
    };
  }, []);

  const interrupt = () => {
    if (!canInterrupt(phaseRef.current, safetySpeakingRef.current)) return;
    stopSpeech();
    listen();
  };

  const micTap = () => {
    if (phase === "listening") {
      // Done talking: send what she said now.
      stopListeningRef.current?.("send");
    } else if (phase === "speaking") {
      interrupt();
    } else if (phase === "muted") {
      setMuted(false);
      mutedRef.current = false;
      listen();
    }
  };

  const toggleMute = () => {
    if (muted) {
      setMuted(false);
      mutedRef.current = false;
      if (phaseRef.current === "muted") listen();
    } else {
      setMuted(true);
      mutedRef.current = true;
      stopListeningRef.current?.("cancel");
      if (phaseRef.current === "listening") setPhaseBoth("muted");
    }
  };

  const toggleSpeaker = () => {
    const next = !speakerOn;
    setSpeakerOn(next);
    speakerRef.current = next;
    if (!next && phaseRef.current === "speaking" && !safetySpeakingRef.current) {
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
                <span aria-hidden className="animate-pulse"> …</span>
              </p>
            </div>
          ) : null}
          {phase === "listening" ? (
            <p className="text-center text-[14px] text-white/60">
              {liveWords
                ? "Keep talking. Pause when you finish and Debby will answer."
                : "Listening… talk now. Pause when you finish and Debby will answer."}
            </p>
          ) : phase === "thinking" ? (
            <p className="text-center text-[14px] text-white/60">Debby is thinking…</p>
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
