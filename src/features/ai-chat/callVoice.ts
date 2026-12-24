// Debby voice call helpers. Pure functions, no screen code. The call uses
// the phone's own voices (speechSynthesis) — no paid service, and the reply
// text is spoken on the device. Nothing here logs or stores chat text.

export type VoiceChoice = "female" | "male" | "default";

/** localStorage key for her Debby voice choice. Device only, no database. */
export const DEBBY_VOICE_KEY = "mamagist:debby-voice";

export const VOICE_CHOICES: { value: VoiceChoice; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "default", label: "Phone default" },
];

/** Read a saved choice. Anything unknown means female, the default. */
export function parseVoiceChoice(value: string | null | undefined): VoiceChoice {
  return value === "male" || value === "default" ? value : "female";
}

export function loadVoiceChoice(
  storage: Pick<Storage, "getItem"> | null | undefined,
): VoiceChoice {
  try {
    return parseVoiceChoice(storage?.getItem(DEBBY_VOICE_KEY));
  } catch {
    return "female";
  }
}

export function saveVoiceChoice(
  storage: Pick<Storage, "setItem"> | null | undefined,
  choice: VoiceChoice,
): void {
  try {
    storage?.setItem(DEBBY_VOICE_KEY, choice);
  } catch {
    // Storage can be blocked. The choice just will not stick.
  }
}

/** The small part of a SpeechSynthesisVoice the picker needs. */
export type VoiceLike = {
  name: string;
  lang: string;
  default?: boolean;
};

const FEMALE_HINTS = [
  "female",
  "woman",
  "zira",
  "samantha",
  "google uk english female",
  "google us english",
  "aria",
  "jenny",
  "emma",
  "amy",
  "joanna",
  "salli",
  "kendra",
  "kimberly",
  "ivy",
  "nicole",
  "russell female",
  "fiona",
  "moira",
  "tessa",
  "veena",
  "lekha",
  "priya",
  "neerja",
  "heera",
  "kalpana",
  "catherine",
  "serena",
  "allison",
  "ava",
  "susan",
  "vicki",
  "karen",
  "melina",
  "luciana",
];

const MALE_HINTS = [
  "male",
  "man",
  "david",
  "daniel",
  "google uk english male",
  "alex",
  "fred",
  "thomas",
  "james",
  "ryan",
  "brian",
  "matthew",
  "justin",
  "joey",
  "christopher",
  "eric",
  "guy",
  "rishi",
  "prabhat",
  "ravi",
  "hemant",
  "george",
  "arthur",
  "oliver",
  "liam",
  "noah",
];

function hasHint(name: string, hints: string[]): boolean {
  const lower = name.toLowerCase();
  return hints.some((hint) => lower.includes(hint));
}

function isEnglish(voice: VoiceLike): boolean {
  return voice.lang.toLowerCase().startsWith("en");
}

/**
 * Pick the voice to speak with. Female and male look for a matching English
 * voice by name, then any English voice, then the phone default. The
 * "default" choice is the phone default voice, or the first voice.
 * Returns null when the phone lists no voices at all.
 */
export function pickVoice<T extends VoiceLike>(
  voices: readonly T[],
  choice: VoiceChoice,
): T | null {
  if (voices.length === 0) return null;
  const phoneDefault = voices.find((voice) => voice.default) ?? voices[0];
  if (choice === "default") return phoneDefault;

  const hints = choice === "female" ? FEMALE_HINTS : MALE_HINTS;
  const otherHints = choice === "female" ? MALE_HINTS : FEMALE_HINTS;
  const english = voices.filter(isEnglish);
  const pool = english.length > 0 ? english : [...voices];

  const named = pool.find(
    (voice) => hasHint(voice.name, hints) && !hasHint(voice.name, otherHints),
  );
  if (named) return named;
  // No clear match: an English voice with no opposite hint beats a wrong one.
  const neutral = pool.find((voice) => !hasHint(voice.name, otherHints));
  return neutral ?? pool[0] ?? phoneDefault;
}

/**
 * Split a reply into short pieces to speak one after another. Long single
 * utterances get cut off on some phones, so speak sentence by sentence and
 * keep every piece under about 180 characters. Nothing is dropped.
 */
export function splitSpeechText(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) ?? [clean];
  const pieces: string[] = [];
  for (const sentence of sentences) {
    let rest = sentence.trim();
    while (rest.length > 180) {
      const cut = rest.lastIndexOf(" ", 180);
      const at = cut > 60 ? cut : 180;
      pieces.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) pieces.push(rest);
  }
  return pieces.filter(Boolean);
}

/** Shown when the browser cannot do a voice call at all. */
export const VOICE_CALL_UNSUPPORTED_MESSAGE =
  "Voice call is not supported in this browser. Try Chrome.";

/**
 * True when this browser can do the call: phone voice, microphone and
 * recorder. The voices list is not checked: it can be empty until the
 * phone loads it, and speaking still works with the phone default voice.
 */
export function voiceCallSupported(input: {
  hasSpeechSynthesis: boolean;
  hasGetUserMedia: boolean;
  hasMediaRecorder: boolean;
}): boolean {
  return input.hasSpeechSynthesis && input.hasGetUserMedia && input.hasMediaRecorder;
}

/** Call screen phases. */
export type CallPhase =
  | "listening"
  | "thinking"
  | "speaking"
  | "muted"
  | "ended";

export function callStateLabel(phase: CallPhase): string {
  switch (phase) {
    case "listening":
      return "Listening";
    case "thinking":
      return "Thinking";
    case "speaking":
      return "Speaking";
    case "muted":
      return "Muted";
    case "ended":
      return "Call ended";
  }
}

/**
 * What the listening loop should do, from how long she has been quiet.
 * After she has spoken, about a second of quiet ends her turn and sends it.
 * With no speech at all for a while, restart listening so the recording
 * never grows stale. At the hard cap, send whatever was said.
 */
export function silenceAction(input: {
  heardSpeech: boolean;
  silentMs: number;
  elapsedMs: number;
}): "keep" | "send" | "restart" {
  const { heardSpeech, silentMs, elapsedMs } = input;
  if (elapsedMs >= 45_000) return heardSpeech ? "send" : "restart";
  if (heardSpeech && silentMs >= 1_200) return "send";
  if (!heardSpeech && elapsedMs >= 12_000) return "restart";
  return "keep";
}

/**
 * After Debby's reply has been spoken: a safety reply, a limit reply and a
 * gone chat end the call once fully spoken, so nothing important is talked
 * over. A normal reply goes back to listening.
 */
export function afterReplyAction(input: {
  safety: boolean;
  limited: boolean;
  gone: boolean;
}): "listen" | "end" {
  return input.limited || input.gone ? "end" : "listen";
}

/** Tap to interrupt is allowed while speaking, never over a safety reply. */
export function canInterrupt(phase: CallPhase, safetySpeaking: boolean): boolean {
  return phase === "speaking" && !safetySpeaking;
}

/** How her turn is heard: live words from the browser, or a recording. */
export type ListenMode = "live-words" | "recording";

/**
 * Live words first when the browser can write speech as she talks, so she
 * sees her words typing and a short pause sends them. Browsers without it
 * keep the recording path, which also starts and sends by itself.
 */
export function chooseListenMode(hasSpeechRecognition: boolean): ListenMode {
  return hasSpeechRecognition ? "live-words" : "recording";
}

/** Join finished words and still-typing words into one clean line. */
export function combineLiveTranscript(finalText: string, interimText: string): string {
  return `${finalText} ${interimText}`.replace(/\s+/g, " ").trim();
}

/**
 * The browser stopped listening by itself. Words already heard go to
 * Debby. No words yet means listen again, so she never has to press
 * anything to keep the call going.
 */
export function recognitionEndAction(input: {
  hasWords: boolean;
  finished: boolean;
}): "send" | "restart" | "none" {
  if (input.finished) return "none";
  return input.hasWords ? "send" : "restart";
}

/**
 * What to do when live words fail. Blocked microphone mutes plainly.
 * Silence with no words just listens again. Anything else falls back to
 * the recording path for the rest of the call.
 */
export function recognitionErrorAction(
  error: string,
): "mute" | "restart" | "fallback" | "ignore" {
  if (error === "not-allowed" || error === "service-not-allowed") return "mute";
  if (error === "no-speech") return "restart";
  if (error === "aborted") return "ignore";
  return "fallback";
}
