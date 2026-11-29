// The Debby voice mic. The recording lives in memory only: chunks are
// dropped as soon as the recording is sent, and every microphone track is
// stopped when recording ends, is cancelled, fails, or the screen is left.
// onText receives the transcribed words — it never sends the message.
import { useCallback, useEffect, useRef, useState } from "react";

import { touchActivity } from "@/config/session";

import { transcribeAudio } from "./transcribeAudio";
import {
  MAX_RECORD_SECONDS,
  MIN_RECORD_SECONDS,
  NOTICE_SECONDS,
  pickRecordingMimeType,
  transcribeMessage,
  voiceSupported,
} from "./voice";

export type VoiceRecorderState = "idle" | "recording" | "transcribing";

export function useVoiceRecorder(onText: (text: string) => void) {
  const [supported] = useState(
    () =>
      typeof navigator !== "undefined" &&
      voiceSupported(
        Boolean(navigator.mediaDevices?.getUserMedia),
        typeof MediaRecorder !== "undefined",
      ),
  );
  const [state, setState] = useState<VoiceRecorderState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const secondsRef = useRef(0);
  const finishRef = useRef<"done" | "cancel" | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  /** True while the microphone is being asked for, so a double tap cannot request it twice. */
  const startingRef = useRef(false);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(
      () => setNotice(null),
      NOTICE_SECONDS * 1000,
    );
  }, []);

  const stopRecording = useCallback((finish: "done" | "cancel") => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return;
    finishRef.current = finish;
    try {
      recorder.stop();
    } catch {
      // Already stopped: the tracks are stopped by the cleanup below.
      stopTracks();
    }
  }, []);
  const stopRef = useRef(stopRecording);
  stopRef.current = stopRecording;

  const start = useCallback(async () => {
    if (startingRef.current || recorderRef.current?.state === "recording") return;
    if (!supported) return;
    startingRef.current = true;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      startingRef.current = false;
      showNotice(transcribeMessage("permission")!);
      return;
    }
    streamRef.current = stream;
    touchActivity();
    const mimeType = pickRecordingMimeType((type) => MediaRecorder.isTypeSupported(type));
    let recorder: MediaRecorder;
    try {
      recorder =
        mimeType !== null
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
    } catch {
      startingRef.current = false;
      stopTracks();
      showNotice(transcribeMessage("error")!);
      return;
    }
    recorderRef.current = recorder;
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onerror = () => {
      stopTracks();
      recorderRef.current = null;
      setState("idle");
      setSeconds(0);
      secondsRef.current = 0;
      showNotice(transcribeMessage("error")!);
    };
    recorder.onstop = () => {
      stopTracks();
      const chunks = chunksRef.current;
      chunksRef.current = [];
      const finish = finishRef.current;
      finishRef.current = null;
      const tookSeconds = (Date.now() - startedAtRef.current) / 1000;
      if (finish === "cancel" || tookSeconds < MIN_RECORD_SECONDS) {
        setState("idle");
        setSeconds(0);
        secondsRef.current = 0;
        if (finish !== "cancel") showNotice(transcribeMessage("too_short")!);
        return;
      }
      setState("transcribing");
      // The recording is sent once here, then dropped: chunks and the blob
      // go out of scope and are never stored anywhere.
      const blob = new Blob(chunks, { type: recorder.mimeType || undefined });
      void transcribeAudio(blob).then((result) => {
        setState("idle");
        setSeconds(0);
        secondsRef.current = 0;
        if (result.code === "ok" && result.text) {
          onTextRef.current(result.text);
        } else {
          showNotice(transcribeMessage(result.code)!);
        }
      });
    };
    startedAtRef.current = Date.now();
    secondsRef.current = 0;
    setSeconds(0);
    setState("recording");
    try {
      recorder.start();
    } catch {
      stopTracks();
      recorderRef.current = null;
      setState("idle");
      showNotice(transcribeMessage("error")!);
    } finally {
      startingRef.current = false;
    }
  }, [supported, showNotice, stopTracks]);

  const cancel = useCallback(() => stopRecording("cancel"), [stopRecording]);
  const done = useCallback(() => stopRecording("done"), [stopRecording]);

  // Timer while recording: counts up, counts as activity, and stops by
  // itself at 60 seconds, as if she tapped Done.
  useEffect(() => {
    if (state !== "recording") return;
    const timer = window.setInterval(() => {
      const next = secondsRef.current + 1;
      secondsRef.current = next;
      setSeconds(next);
      touchActivity();
      if (next >= MAX_RECORD_SECONDS) stopRef.current("done");
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state]);

  // Always stop every microphone track when the screen is left.
  useEffect(() => {
    return () => {
      const recorder = recorderRef.current;
      if (recorder && recorder.state === "recording") {
        finishRef.current = "cancel";
        try {
          recorder.stop();
        } catch {
          // Already stopped.
        }
      }
      stopTracks();
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, [stopTracks]);

  return {
    supported,
    state,
    seconds,
    notice,
    start,
    cancel,
    done,
  } as const;
}
