// Voice mic for Debby. Pure helpers, no screen code. The recording itself
// stays in memory only — it is never saved, logged, or put in a URL.
export type TranscribeCode =
  | "ok"
  | "empty"
  | "too_short"
  | "too_big"
  | "bad_audio"
  | "limit"
  | "busy"
  | "error";

/** Recording types to try first, in order. */
export const RECORDING_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
] as const;

/** Stop automatically at 60 seconds, as if she tapped Done. */
export const MAX_RECORD_SECONDS = 60;
/** Under 1 second counts as too short and sends nothing. */
export const MIN_RECORD_SECONDS = 1;
/** How long a voice note shows under the input row. */
export const NOTICE_SECONDS = 5;

/** The first supported recording type, or null when none is supported. */
export function pickRecordingMimeType(
  isTypeSupported: (type: string) => boolean,
): string | null {
  for (const type of RECORDING_MIME_TYPES) {
    try {
      if (isTypeSupported(type)) return type;
    } catch {
      // A throwing check means "not supported" for that type.
    }
  }
  return null;
}

/** "0:07", "1:05". */
export function formatRecordSeconds(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** The small note under the input row for a transcribe result. Null on ok (the text goes into the input instead). */
export function transcribeMessage(code: TranscribeCode | "permission"): string | null {
  switch (code) {
    case "ok":
      return null;
    case "empty":
    case "too_short":
      return "I did not hear anything. Please try again.";
    case "too_big":
      return "That was too long. Please keep it under one minute.";
    case "limit":
      return "You have used all your messages for today.";
    case "busy":
      return "The voice service is busy. Please try again in a minute.";
    case "bad_audio":
    case "error":
      return "We could not write that down. Please type your message or try again.";
    case "permission":
      return "Please allow the microphone for Mamagist in your browser settings.";
  }
}

/** Add transcribed text to the input: a space first when it already has text. Never sends it. */
export function appendTranscription(existing: string, text: string): string {
  const base = existing.trimEnd();
  return base ? `${base} ${text}` : text;
}

/** True when this phone/browser can record: getUserMedia and MediaRecorder both exist. */
export function voiceSupported(hasGetUserMedia: boolean, hasMediaRecorder: boolean): boolean {
  return hasGetUserMedia && hasMediaRecorder;
}
