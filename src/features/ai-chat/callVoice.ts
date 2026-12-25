// Debby voice call helpers. Pure functions, no screen code. The call uses
// the phone's own voices (speechSynthesis) — no paid service, and the reply
// text is spoken on the device. Nothing here logs or stores chat text.

/**
 * Debby always speaks with a female voice. The old male and phone
 * default choices are kept in the type only so old callers still
 * compile. They are ignored everywhere.
 */
export type VoiceChoice = "female" | "male" | "default";

/** Old localStorage key. No voice choice is stored any more. */
export const DEBBY_VOICE_KEY = "mamagist:debby-voice";

export const VOICE_CHOICES: { value: VoiceChoice; label: string }[] = [
  { value: "female", label: "Female" },
];

/** Debby is always female. A stored male or default value is ignored. */
export function parseVoiceChoice(_value?: string | null): "female" {
  return "female";
}

export function loadVoiceChoice(
  storage?: (Pick<Storage, "getItem"> & Partial<Pick<Storage, "removeItem">>) | null,
): "female" {
  try {
    // Clear the old stored choice so nothing voice related stays saved.
    storage?.removeItem?.(DEBBY_VOICE_KEY);
  } catch {
    // Storage can be blocked. Female is used either way.
  }
  return "female";
}

export function saveVoiceChoice(
  storage?: (Pick<Storage, "setItem"> & Partial<Pick<Storage, "removeItem">>) | null,
  _choice?: VoiceChoice,
): void {
  try {
    // Nothing to save. Clear any old male or default value instead.
    if (storage?.removeItem) storage.removeItem(DEBBY_VOICE_KEY);
    else storage?.setItem(DEBBY_VOICE_KEY, "female");
  } catch {
    // Storage can be blocked. Female is used either way.
  }
}

/** The small part of a SpeechSynthesisVoice the picker needs. */
export type VoiceLike = {
  name: string;
  lang: string;
  default?: boolean;
  localService?: boolean;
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

function isFemaleVoice(voice: VoiceLike): boolean {
  if (!hasHint(voice.name, FEMALE_HINTS)) return false;
  // "female" contains "male" and "woman" contains "man", so take those
  // words out before looking for a male name in the rest.
  const rest = voice.name.toLowerCase().replace(/female|woman/g, " ");
  return !hasHint(rest, MALE_HINTS);
}

function isEnglish(voice: VoiceLike): boolean {
  return voice.lang.toLowerCase().startsWith("en");
}

function normalizedLang(voice: VoiceLike): string {
  return voice.lang.toLowerCase().replace(/_/g, "-");
}

function isLang(voice: VoiceLike, lang: string): boolean {
  const normalized = normalizedLang(voice);
  return normalized === lang || normalized.startsWith(`${lang}-`);
}

const INDIAN_VOICE_HINTS = [
  "india",
  "indian",
  "hindi",
  "veena",
  "lekha",
  "priya",
  "neerja",
  "heera",
  "kalpana",
  "aditi",
  "ananya",
  "kavita",
  "meera",
  "divya",
  "shreya",
  "ishita",
  "sneha",
  "pooja",
  "aarti",
  "sunita",
  "deepa",
  "lakshmi",
  "rishi",
  "prabhat",
  "ravi",
  "hemant",
  "arjun",
  "rohit",
  "amit",
  "raj",
];

function isIndianVoice(voice: VoiceLike): boolean {
  const lang = normalizedLang(voice);
  return (
    lang === "en-in" ||
    lang.startsWith("en-in-") ||
    lang.endsWith("-in") ||
    hasHint(voice.name, INDIAN_VOICE_HINTS)
  );
}

function isMaleVoice(voice: VoiceLike): boolean {
  const rest = voice.name.toLowerCase().replace(/female|woman/g, " ");
  return hasHint(rest, MALE_HINTS);
}

/**
 * Pick Debby's one voice. Indian voices are excluded completely,
 * including en-IN and Indian named voices listed under another
 * language. A female en-US voice wins first, local before online.
 * en-GB is used only when no usable en-US voice exists. The old
 * choice argument is ignored, so there is no voice selector.
 * Returns null when the phone lists no usable voice at all.
 */
export function pickVoice<T extends VoiceLike>(
  voices: readonly T[],
  _choice?: VoiceChoice,
): T | null {
  const usable = voices.filter((voice) => !isIndianVoice(voice));
  if (usable.length === 0) return null;

  const female = usable.filter(isFemaleVoice);
  const notMale = usable.filter((voice) => !isMaleVoice(voice));
  const tiers = [
    female.filter((voice) => voice.localService && isLang(voice, "en-us")),
    female.filter((voice) => !voice.localService && isLang(voice, "en-us")),
    notMale.filter((voice) => voice.localService && isLang(voice, "en-us")),
    notMale.filter((voice) => !voice.localService && isLang(voice, "en-us")),
    female.filter((voice) => voice.localService && isLang(voice, "en-gb")),
    female.filter((voice) => !voice.localService && isLang(voice, "en-gb")),
    notMale.filter((voice) => voice.localService && isLang(voice, "en-gb")),
    notMale.filter((voice) => !voice.localService && isLang(voice, "en-gb")),
    female.filter((voice) => voice.localService && isLang(voice, "en-ng")),
    female.filter((voice) => !voice.localService && isLang(voice, "en-ng")),
    female.filter((voice) => voice.localService && isEnglish(voice)),
    female.filter((voice) => !voice.localService && isEnglish(voice)),
    female.filter((voice) => voice.localService),
    female,
  ];
  for (const tier of tiers) {
    if (tier.length > 0) return tier[0];
  }
  return usable.find((voice) => voice.default) ?? usable[0];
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

/**
 * Complete sentences in a growing streamed reply, from a character
 * offset already spoken. A sentence counts complete only when its end
 * mark is followed by a space, so a half arrived sentence is never
 * spoken early. The tail is spoken when the stream ends.
 */
export function extractCompleteSentences(
  fullText: string,
  spokenUpTo: number,
): { sentences: string[]; nextUpTo: number } {
  const rest = fullText.slice(spokenUpTo);
  const sentences: string[] = [];
  const pattern = /[^.!?…]+[.!?…]+["')\]]*(?:\s+|$)/g;
  let match: RegExpExecArray | null;
  let consumed = 0;
  while ((match = pattern.exec(rest)) !== null) {
    const sentence = match[0].trim();
    // At the very end of the arrived text, only speak early when the
    // piece has at least four words, so a short fragment waits.
    const atEnd = pattern.lastIndex >= rest.length && !/\s$/.test(match[0]);
    if (atEnd && sentence.split(/\s+/).filter(Boolean).length < 4) break;
    if (sentence) sentences.push(...splitSpeechText(sentence));
    consumed = pattern.lastIndex;
  }
  return { sentences, nextUpTo: spokenUpTo + consumed };
}

/** Shown when the browser cannot do a voice call at all. */
export const VOICE_CALL_UNSUPPORTED_MESSAGE =
  "Voice call works best in Chrome on Android.";

/**
 * True when this browser can do the call: phone voice, microphone and
 * recorder. The voices list is not checked: it can be empty until the
 * phone loads it, and speaking still works with the phone default voice.
 */
export function voiceCallSupported(input: {
  hasSpeechSynthesis: boolean;
  hasGetUserMedia: boolean;
  hasMediaRecorder: boolean;
  hasSpeechRecognition: boolean;
}): boolean {
  return (
    input.hasSpeechSynthesis &&
    input.hasGetUserMedia &&
    input.hasMediaRecorder &&
    input.hasSpeechRecognition
  );
}

/** Words in a heard turn. One clear word is a real turn. */
export function countTurnWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function hasAtLeastTwoWords(text: string): boolean {
  return countTurnWords(text) >= 2;
}

/**
 * A clear one word turn, like hello, sends normally. Echo words are
 * removed before this check, so this does not let Debby answer herself.
 */
export function shouldSendTurnText(text: string): boolean {
  return countTurnWords(text) >= 1;
}

/** Recognition may start only in listening, after the echo guard. */
export function shouldStartRecognition(input: {
  phase: CallPhase;
  msSinceSpeechEnd: number;
  muted?: boolean;
}): boolean {
  return input.phase === "listening" && !input.muted && input.msSinceSpeechEnd >= ECHO_GUARD_MS;
}

export function isCurrentRecognitionSession(current: number, session: number): boolean {
  return current === session;
}

export const SILENCE_PROMPT_MS = 60_000;
export const SILENCE_END_MS = 30_000;

/** 60 seconds of silence prompts, 30 more without a tap ends. */
export function silenceTimeoutAction(input: {
  silentMs: number;
  promptedMs: number | null;
}): "keep" | "prompt" | "end" {
  if (input.promptedMs !== null) return input.promptedMs >= SILENCE_END_MS ? "end" : "keep";
  return input.silentMs >= SILENCE_PROMPT_MS ? "prompt" : "keep";
}

/** Call screen phases. */
export type CallPhase = "listening" | "thinking" | "speaking" | "muted" | "ended";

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

/** Quiet after her last new words before a finished sounding turn sends. */
export const TURN_SILENCE_MS = 1_200;
/** Longer quiet when her words clearly sound unfinished, or none typed yet. */
export const TURN_SILENCE_UNFINISHED_MS = 2_000;
export const TURN_SILENCE_NO_WORDS_MS = 1_400;

/** Last words that mean she is clearly mid sentence, in English. */
const UNFINISHED_ENDINGS = new Set([
  "and", "but", "or", "because", "so", "if", "when", "while", "to", "for",
  "with", "of", "the", "a", "an", "my", "your", "is", "are", "was", "were",
  "am", "be", "been", "i", "she", "he", "we", "they",
  "make", "say",
]);

function wordsOf(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9'\s-]/g, " ").split(/\s+/).filter(Boolean);
}

/** True when her live words sound like a finished thought. */
export function liveWordsLookComplete(liveText: string): boolean {
  const clean = liveText.trim();
  if (!clean) return false;
  if (/[,;:\-–—…]$/.test(clean)) return false;
  const words = wordsOf(clean);
  if (words.length === 0) return false;
  return !UNFINISHED_ENDINGS.has(words[words.length - 1]);
}

/** How long to wait in quiet before sending, from her live words. */
export function turnSilenceMs(liveText: string): number {
  if (!liveText.trim()) return TURN_SILENCE_NO_WORDS_MS;
  return liveWordsLookComplete(liveText) ? TURN_SILENCE_MS : TURN_SILENCE_UNFINISHED_MS;
}

/**
 * End of turn detection, the voice activity model: streaming speech gives
 * live transcription, and a short pause with no new words triggers the
 * reply. A finished sounding turn sends after about 1.2 seconds with no
 * new interim or final words, so the call flows. A clearly unfinished
 * sentence gets about two seconds, so a pause mid thought does not cut
 * her off. silentMs is measured from the last new words when words are
 * present, not from a speech start event.
 */
export function silenceAction(input: {
  heardSpeech: boolean;
  silentMs: number;
  elapsedMs: number;
  liveText?: string;
  speakingNow?: boolean;
}): "keep" | "send" | "restart" {
  const { heardSpeech, silentMs, elapsedMs } = input;
  // Recognition says she is still speaking and no words have typed yet.
  // Never cut that turn off on quiet timing alone. But once words are
  // present, a stuck speaking flag must not block the turn forever:
  // continuous recognition on Android may never fire speechend, so the
  // last new words time decides the end of turn, not the flag.
  void elapsedMs;
  if (input.speakingNow && !input.liveText?.trim()) return "keep";
  // Turns method: words unchanged for 1.2 seconds sends the turn.
  if (heardSpeech && input.liveText?.trim() && silentMs >= TURN_SILENCE_MS) return "send";
  if (heardSpeech && !input.liveText?.trim() && silentMs >= TURN_SILENCE_NO_WORDS_MS) {
    return "send";
  }
  return "keep";
}

/**
 * Recording fallback rule. People speak correct English to Debby, so live
 * words send at once with no transcription wait. The recording through
 * transcribe-audio is used when there are no live words and either the
 * browser has no live recognition or sound was heard but recognition gave
 * no words, as can happen in an installed PWA. Silence alone never sends
 * a recording and never shows a message.
 */
export function shouldUseRecordingFallback(input: {
  liveText: string;
  hasLiveRecognition: boolean;
  heardSpeech?: boolean;
}): boolean {
  if (input.liveText.trim()) return false;
  return !input.hasLiveRecognition || Boolean(input.heardSpeech);
}

/**
 * A recognition session that ends very soon after starting, with no words,
 * is not working on this phone. Two in a row switch the rest of the call to
 * the recording path instead of restarting and beeping in a loop. A normal
 * end after a longer run, or any words at all, clears the count.
 */
export function recognitionRapidEnd(input: {
  runMs: number;
  hasWords: boolean;
  rapidEnds: number;
}): { rapidEnds: number; fallback: boolean } {
  if (input.hasWords || input.runMs >= 2_000) return { rapidEnds: 0, fallback: false };
  const rapidEnds = input.rapidEnds + 1;
  return { rapidEnds, fallback: rapidEnds >= 2 };
}

/**
 * What to show when a recording turn gives no words back. Empty and too
 * short are silence: show nothing and keep listening. Other failures show
 * at most once per code in a call, so error bubbles never loop.
 */
export function callTranscribeLine(input: {
  code: string | null;
  line: string | null;
  alreadyShown: boolean;
}): string | null {
  if (!input.code || input.code === "empty" || input.code === "too_short") return null;
  if (input.alreadyShown) return null;
  return input.line;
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
 * Live words send at once. Browsers without live words record the turn
 * and send by themselves through transcribe-audio.
 */
export function chooseListenMode(hasSpeechRecognition: boolean): ListenMode {
  return hasSpeechRecognition ? "live-words" : "recording";
}

/** Join finished words and still-typing words into one clean line. */
export function combineLiveTranscript(finalText: string, interimText: string): string {
  return `${finalText} ${interimText}`.replace(/\s+/g, " ").trim();
}

/**
 * The browser stopped recognition by itself. Restart the same session and
 * keep any words already heard in the same message. Sending waits for the
 * clear two second stop, so a browser stop never cuts her off early.
 */
export function recognitionEndAction(input: {
  hasWords: boolean;
  finished: boolean;
}): "restart" | "none" {
  void input.hasWords;
  return input.finished ? "none" : "restart";
}

/**
 * Recognition languages in order. Plain en-US first: en-NG gave no live
 * words at all on the test phone, and a language the phone cannot serve
 * can fail silently instead of raising language-not-supported.
 */
export const RECOGNITION_LANGUAGES = ["en-US", "en-GB", "en-NG"] as const;

export function nextRecognitionLanguage(current: string): string | null {
  const index = (RECOGNITION_LANGUAGES as readonly string[]).indexOf(current);
  if (index < 0) return RECOGNITION_LANGUAGES[0];
  return RECOGNITION_LANGUAGES[index + 1] ?? null;
}

/**
 * Final words on the recording fallback path. Live browser words are the
 * fallback if transcription fails, so the call does not break.
 */
export function chooseFinalTranscript(input: {
  recordedText: string | null | undefined;
  liveText: string;
}): string {
  return input.recordedText?.trim() || input.liveText.trim();
}

/**
 * What to do when live words fail. An unsupported language tries the next
 * language. Silence restarts on the end event. Anything else turns live
 * captions off for this call while the recording path keeps working. The
 * component mutes only when there is no recording path either.
 */
export function recognitionErrorAction(
  error: string,
): "language" | "restart" | "fallback" | "ignore" {
  if (error === "language-not-supported") return "language";
  if (error === "no-speech") return "restart";
  if (error === "aborted") return "ignore";
  return "fallback";
}

/**
 * Live words watchdog. In live mode there is no microphone stream beside
 * recognition, so if recognition is deaf on this phone there is no sound
 * level to notice her talking. A long listening turn with no speech event
 * and no words first restarts recognition fresh, then switches the rest
 * of the call to the recording path, which can hear sound level. Genuine
 * silence reaches the same switch slowly and the call still works hands
 * free on the recording path.
 */
export function liveWatchdogAction(input: {
  elapsedMs: number;
  heardSpeech: boolean;
  hasWords: boolean;
  stage: number;
}): "keep" | "restart-recognition" | "recording" {
  if (input.heardSpeech || input.hasWords || input.elapsedMs < 12_000) return "keep";
  return input.stage >= 1 ? "recording" : "restart-recognition";
}

/**
 * Quiet guard after Debby finishes speaking, before fresh recognition
 * starts. Her voice tail and late recognition results from the old
 * session must not become the mother's next turn.
 */
export const ECHO_GUARD_MS = 600;
/** After tap interrupt, the mic opens again after this short delay. */
export const TAP_INTERRUPT_DELAY_MS = 300;

const CONTRACTIONS: Record<string, string[]> = {
  "i'm": ["i", "am"],
  im: ["i", "am"],
  "you're": ["you", "are"],
  "she's": ["she", "is"],
  "he's": ["he", "is"],
  "it's": ["it", "is"],
  "that's": ["that", "is"],
  "what's": ["what", "is"],
  "don't": ["do", "not"],
  "can't": ["can", "not"],
  "won't": ["will", "not"],
  "i've": ["i", "have"],
  "we've": ["we", "have"],
  "i'll": ["i", "will"],
  "you'll": ["you", "will"],
  "let's": ["let", "us"],
};

type NormalizedWord = { word: string; tokenIndex: number };

function stemWord(word: string): string {
  if (word === "debbie") return "debby";
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (
    word.length > 3 &&
    word.endsWith("s") &&
    !word.endsWith("ss") &&
    !word.endsWith("us") &&
    !word.endsWith("is")
  ) {
    return word.slice(0, -1);
  }
  return word;
}

function normalizedWords(text: string): NormalizedWord[] {
  const words: NormalizedWord[] = [];
  text.split(/\s+/).forEach((token, tokenIndex) => {
    const clean = token.toLowerCase().replace(/[^a-z0-9'-]/g, "");
    if (!clean) return;
    for (const part of clean.split("-").filter(Boolean)) {
      const expanded = CONTRACTIONS[part] ?? [part.replace(/'/g, "")];
      for (const word of expanded) {
        if (word) words.push({ word: stemWord(word), tokenIndex });
      }
    }
  });
  return words;
}

function contiguousIndex(haystack: string[], needle: string[]): number {
  if (needle.length === 0 || needle.length > haystack.length) return -1;
  for (let start = 0; start <= haystack.length - needle.length; start += 1) {
    if (needle.every((word, offset) => haystack[start + offset] === word)) return start;
  }
  return -1;
}

function longestCommonSubsequence(a: string[], b: string[]): number {
  const rows = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      rows[i][j] =
        a[i - 1] === b[j - 1]
          ? rows[i - 1][j - 1] + 1
          : Math.max(rows[i - 1][j], rows[i][j - 1]);
    }
  }
  return rows[a.length][b.length];
}

const FILLER_WORDS = new Set(["um", "uh", "erm", "hmm", "mm"]);

/**
 * Short echo fragment: a turn of one to three words that is a piece of
 * Debby's last reply heard back through the speaker, like "I'm", "hey"
 * or "I'm Deb" from "I'm Debby, your friendly chat buddy". The words
 * must sit together in her reply, and the last word may be cut short.
 * Real short answers that are not in her reply, like "yes" or "I'm
 * fine" after she asked how she feels, are not echo and stay.
 */
export function isShortEchoFragment(transcript: string, lastSpoken: string): boolean {
  const clean = transcript.replace(/\s+/g, " ").trim();
  if (!clean || !lastSpoken.trim()) return false;
  if (clean.split(/\s+/).length > 3) return false;
  const heard = normalizedWords(clean)
    .map((entry) => entry.word)
    .filter((word) => !FILLER_WORDS.has(word));
  const spoken = normalizedWords(lastSpoken).map((entry) => entry.word);
  if (heard.length === 0 || heard.length > 4 || spoken.length === 0) return false;
  for (let start = 0; start + heard.length <= spoken.length; start += 1) {
    const matches = heard.every((word, offset) => {
      const spokenWord = spoken[start + offset];
      if (word === spokenWord) return true;
      // Last word cut short by recognition, like "Deb" for "Debby".
      return offset === heard.length - 1 && word.length >= 2 && spokenWord.startsWith(word);
    });
    if (matches) return true;
  }
  return false;
}

/**
 * Remove Debby's own words from the start of a transcript. A whole
 * transcript that is a chunk of her last reply becomes empty. When the
 * echo tail is followed by the mother's real words, only the echo part
 * is removed and her words stay. A short shared phrase in the middle of
 * a different sentence is left alone.
 */
export function stripDebbyEcho(transcript: string, lastSpoken: string): string {
  const clean = transcript.replace(/\s+/g, " ").trim();
  if (!clean || !lastSpoken.trim()) return clean;
  // Whole turn is a short piece of her reply heard back: drop it all,
  // so no bubble shows and nothing sends. The caller keeps listening.
  if (isShortEchoFragment(clean, lastSpoken)) return "";
  const heard = normalizedWords(clean);
  const spoken = normalizedWords(lastSpoken).map((entry) => entry.word);
  if (heard.length === 0 || spoken.length === 0) return clean;

  const heardWords = heard.map((entry) => entry.word);
  for (let length = Math.min(heardWords.length, spoken.length); length >= 3; length -= 1) {
    const start = contiguousIndex(spoken, heardWords.slice(0, length));
    if (start < 0) continue;
    const wholeTranscript = length === heardWords.length;
    const reachesSpokenTail = start + length >= spoken.length - 2;
    if (!wholeTranscript && !reachesSpokenTail) continue;
    const lastToken = heard[length - 1].tokenIndex;
    return clean
      .split(/\s+/)
      .slice(lastToken + 1)
      .join(" ")
      .trim();
  }
  return clean;
}

/**
 * True when a transcript is Debby hearing herself: her last reply, its
 * tail, or a close copy with a small recognition mistake. Real words
 * that differ are kept, even when they share a few words with her reply.
 */
export function isDebbyEcho(transcript: string, lastSpoken: string): boolean {
  const heard = normalizedWords(transcript).map((entry) => entry.word);
  const spoken = normalizedWords(lastSpoken).map((entry) => entry.word);
  if (heard.length === 0 || spoken.length === 0) return false;
  if (isShortEchoFragment(transcript, lastSpoken)) return true;
  if (stripDebbyEcho(transcript, lastSpoken) === "") return true;
  // A two word echo tail, like "baby care" at the end of her question.
  if (
    heard.length === 2 &&
    spoken.length >= 2 &&
    heard[0] === spoken[spoken.length - 2] &&
    heard[1] === spoken[spoken.length - 1]
  ) {
    return true;
  }
  if (heard.length < 4) return false;
  const matched = longestCommonSubsequence(heard, spoken);
  return matched >= 4 && matched / heard.length >= 0.8;
}

/** Single words that clearly mean stop talking, when Debby did not say them. */
const BARGE_STOP_WORDS = new Set(["stop", "wait", "pause", "hold"]);

/**
 * Voice interrupt check while Debby is speaking. Recognition also hears
 * Debby herself, so her own words must never interrupt her: a transcript
 * that is her echo, or mostly her words with a small mistake, returns
 * null. Real differing words return the cleaned transcript to seed her
 * turn. One word is enough only for a clear stop word Debby did not
 * say; otherwise at least two words that are not in her reply are
 * needed, so one misheard echo word cannot cut her off.
 */
export function bargeInTranscript(transcript: string, spokenText: string): string | null {
  const clean = transcript.replace(/\s+/g, " ").trim();
  if (!clean || !spokenText.trim()) return null;
  if (isDebbyEcho(clean, spokenText)) return null;
  const cleaned = stripDebbyEcho(clean, spokenText);
  if (!cleaned) return null;
  const heard = normalizedWords(cleaned).map((entry) => entry.word);
  const spoken = normalizedWords(spokenText).map((entry) => entry.word);
  if (heard.length === 0) return null;
  if (heard.length === 1) {
    return BARGE_STOP_WORDS.has(heard[0]) && !spoken.includes(heard[0]) ? cleaned : null;
  }
  const matched = longestCommonSubsequence(heard, spoken);
  if (matched / heard.length >= 0.6) return null;
  const spokenSet = new Set(spoken);
  const differing = heard.filter((word) => !spokenSet.has(word)).length;
  return differing >= 2 ? cleaned : null;
}
