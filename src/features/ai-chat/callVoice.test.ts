import { describe, expect, it } from "vitest";

import {
  afterReplyAction,
  bargeInTranscript,
  callStateLabel,
  chooseFinalTranscript,
  canInterrupt,
  chooseListenMode,
  combineLiveTranscript,
  DEBBY_VOICE_KEY,
  liveWordsLookComplete,
  loadVoiceChoice,
  shouldUseRecordingFallback,
  nextRecognitionLanguage,
  parseVoiceChoice,
  pickVoice,
  recognitionEndAction,
  recognitionErrorAction,
  recognitionRapidEnd,
  liveWatchdogAction,
  callTranscribeLine,
  ECHO_GUARD_MS,
  isDebbyEcho,
  isShortEchoFragment,
  stripDebbyEcho,
  saveVoiceChoice,
  silenceAction,
  splitSpeechText,
  extractCompleteSentences,
  turnSilenceMs,
  TURN_SILENCE_MS,
  TURN_SILENCE_NO_WORDS_MS,
  TURN_SILENCE_UNFINISHED_MS,
  voiceCallSupported,
  hasAtLeastTwoWords,
  shouldSendTurnText,
  shouldStartRecognition,
  isCurrentRecognitionSession,
  silenceTimeoutAction,
  TAP_INTERRUPT_DELAY_MS,
  VOICE_CALL_UNSUPPORTED_MESSAGE,
  type VoiceLike,
} from "./callVoice";

const voice = (name: string, lang = "en-US", isDefault = false): VoiceLike => ({
  name,
  lang,
  default: isDefault,
});

describe("voice choice storage", () => {
  it("is always female, stored male or default is ignored", () => {
    expect(parseVoiceChoice(null)).toBe("female");
    expect(parseVoiceChoice(undefined)).toBe("female");
    expect(parseVoiceChoice("robot")).toBe("female");
    expect(parseVoiceChoice("male")).toBe("female");
    expect(parseVoiceChoice("default")).toBe("female");
    expect(parseVoiceChoice("female")).toBe("female");
  });

  it("clears the old stored choice and stores nothing new", () => {
    const store = new Map<string, string>([[DEBBY_VOICE_KEY, "male"]]);
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    };
    expect(loadVoiceChoice(storage)).toBe("female");
    expect(store.has(DEBBY_VOICE_KEY)).toBe(false);
    saveVoiceChoice(storage, "male");
    expect(store.has(DEBBY_VOICE_KEY)).toBe(false);
    saveVoiceChoice(storage, "default");
    expect(store.has(DEBBY_VOICE_KEY)).toBe(false);
    expect(loadVoiceChoice(null)).toBe("female");
    expect(loadVoiceChoice()).toBe("female");
  });

  it("survives blocked storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadVoiceChoice(blocked)).toBe("female");
    expect(() => saveVoiceChoice(blocked, "male")).not.toThrow();
  });
});

describe("pickVoice", () => {
  const voices = [
    voice("Microsoft David - English (United States)"),
    voice("Microsoft Zira - English (United States)"),
    voice("Google UK English Female", "en-GB"),
    voice("Google UK English Male", "en-GB"),
    voice("Amelie", "fr-FR", true),
  ];

  it("picks a female English voice", () => {
    expect(pickVoice(voices)?.name).toContain("Zira");
  });

  it("ignores an old male or default choice", () => {
    expect(pickVoice(voices, "male")?.name).toContain("Zira");
    expect(pickVoice(voices, "default")?.name).toContain("Zira");
    expect(pickVoice(voices, "female")?.name).toContain("Zira");
  });

  it("recognises a voice named Female as female, not male", () => {
    expect(pickVoice([voice("Google UK English Male", "en-GB"), voice("Google UK English Female", "en-GB")])?.name).toBe(
      "Google UK English Female",
    );
  });

  it("uses an online female voice when no local female voice exists", () => {
    const list: VoiceLike[] = [
      { name: "Microsoft David", lang: "en-US", localService: true, default: true },
      { name: "Google UK English Female", lang: "en-GB", localService: false },
    ];
    expect(pickVoice(list)?.name).toBe("Google UK English Female");
  });

  it("falls back only when no female US or UK voice exists", () => {
    expect(pickVoice([voice("Microsoft David"), voice("English Voice"), voice("Amelie", "fr-FR", true)])?.name).toBe(
      "English Voice",
    );
    expect(pickVoice([voice("Voice One"), voice("Voice Two", "fr-FR")])?.name).toBe("Voice One");
    expect(pickVoice([voice("Voix", "fr-FR")])?.name).toBe("Voix");
    expect(pickVoice([])).toBe(null);
  });

  it("never picks an Indian voice", () => {
    const list: VoiceLike[] = [
      { name: "Google English India Female", lang: "en-IN", localService: true },
      { name: "Microsoft Neerja", lang: "en-US", localService: true },
      { name: "Priya", lang: "en-GB", localService: true },
      { name: "Google US English", lang: "en-US", localService: false },
    ];
    expect(pickVoice(list)?.name).toBe("Google US English");
    expect(
      pickVoice([
        { name: "Veena", lang: "en-IN", localService: true, default: true },
        { name: "Microsoft David", lang: "en-US", localService: true },
      ])?.name,
    ).toBe("Microsoft David");
    expect(pickVoice([{ name: "Veena", lang: "en-IN", localService: true }])).toBe(null);
  });

  it("picks local US female, then online US female, before UK female", () => {
    const ukLocal: VoiceLike = {
      name: "Google UK English Female",
      lang: "en-GB",
      localService: true,
    };
    const usOnline: VoiceLike = {
      name: "Google US English",
      lang: "en-US",
      localService: false,
    };
    const usLocal: VoiceLike = {
      name: "Microsoft Zira",
      lang: "en-US",
      localService: true,
    };
    expect(pickVoice([ukLocal, usOnline])?.name).toBe("Google US English");
    expect(pickVoice([usOnline, usLocal])?.name).toBe("Microsoft Zira");
    expect(pickVoice([ukLocal])?.name).toBe("Google UK English Female");
  });

  it("does not pick a neutral voice over a female voice", () => {
    const list = [voice("English Voice"), voice("Microsoft Zira")];
    expect(pickVoice(list)?.name).toBe("Microsoft Zira");
  });
});

describe("voiceCallSupported", () => {
  const all = { hasSpeechSynthesis: true, hasGetUserMedia: true, hasMediaRecorder: true, hasSpeechRecognition: true };

  it("needs phone voice, microphone and recorder", () => {
    expect(voiceCallSupported(all)).toBe(true);
    expect(voiceCallSupported({ ...all, hasSpeechSynthesis: false })).toBe(false);
    expect(voiceCallSupported({ ...all, hasGetUserMedia: false })).toBe(false);
    expect(voiceCallSupported({ ...all, hasMediaRecorder: false })).toBe(false);
    expect(voiceCallSupported({ ...all, hasSpeechRecognition: false })).toBe(false);
  });

  it("has a plain message for browsers that cannot call", () => {
    expect(VOICE_CALL_UNSUPPORTED_MESSAGE).toBe(
      "Voice call works best in Chrome on Android.",
    );
  });
});

describe("splitSpeechText", () => {
  it("splits sentences and keeps all words", () => {
    const pieces = splitSpeechText("Hello mama. How are you feeling today? Rest well.");
    expect(pieces).toEqual(["Hello mama.", "How are you feeling today?", "Rest well."]);
  });

  it("cuts very long text into pieces under the cap", () => {
    const long = `word `.repeat(120).trim();
    const pieces = splitSpeechText(long);
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.every((piece) => piece.length <= 180)).toBe(true);
    expect(pieces.join(" ")).toBe(long);
  });

  it("returns nothing for empty text", () => {
    expect(splitSpeechText("   ")).toEqual([]);
  });
});

describe("call state helpers", () => {
  it("labels every phase", () => {
    expect(callStateLabel("listening")).toBe("Listening");
    expect(callStateLabel("thinking")).toBe("Thinking");
    expect(callStateLabel("speaking")).toBe("Speaking");
    expect(callStateLabel("muted")).toBe("Muted");
    expect(callStateLabel("ended")).toBe("Call ended");
  });

  it("sends a finished sounding turn after about 1.2 seconds with no new words", () => {
    expect(TURN_SILENCE_MS).toBe(1_200);
    const done = "hello Debby how are you";
    expect(silenceAction({ heardSpeech: true, silentMs: 1_100, elapsedMs: 4_000, liveText: done })).toBe("keep");
    expect(silenceAction({ heardSpeech: true, silentMs: 1_200, elapsedMs: 4_000, liveText: done })).toBe("send");
    expect(silenceAction({ heardSpeech: false, silentMs: 12_000, elapsedMs: 12_000 })).toBe("keep");
    expect(silenceAction({ heardSpeech: false, silentMs: 45_000, elapsedMs: 45_000 })).toBe(
      "keep",
    );
  });

  it("sends when words unchanged 1.2 seconds, even if unfinished sounding", () => {
    expect(TURN_SILENCE_UNFINISHED_MS).toBe(2_000);
    expect(liveWordsLookComplete("I feel tired today")).toBe(true);
    expect(liveWordsLookComplete("I feel tired and")).toBe(false);
    expect(liveWordsLookComplete("I want to ask about my")).toBe(false);
    expect(liveWordsLookComplete("how are you")).toBe(true);
    expect(liveWordsLookComplete("")).toBe(false);
    expect(turnSilenceMs("hello Debby")).toBe(1_200);
    expect(turnSilenceMs("I feel tired and")).toBe(2_000);
    expect(turnSilenceMs("")).toBe(TURN_SILENCE_NO_WORDS_MS);
    const mid = "I feel tired and";
    expect(silenceAction({ heardSpeech: true, silentMs: 1_199, elapsedMs: 4_000, liveText: mid })).toBe("keep");
    expect(silenceAction({ heardSpeech: true, silentMs: 1_200, elapsedMs: 4_000, liveText: mid })).toBe("send");
  });

  it("sends live English words at once, recording only without live recognition", () => {
    expect(shouldUseRecordingFallback({ liveText: "hello Debby", hasLiveRecognition: true })).toBe(false);
    expect(shouldUseRecordingFallback({ liveText: "hello", hasLiveRecognition: true })).toBe(false);
    expect(shouldUseRecordingFallback({ liveText: "", hasLiveRecognition: true })).toBe(false);
    // Sound heard but no live words, as in an installed PWA: recording path.
    expect(
      shouldUseRecordingFallback({ liveText: "", hasLiveRecognition: true, heardSpeech: true }),
    ).toBe(true);
    expect(
      shouldUseRecordingFallback({ liveText: "hello", hasLiveRecognition: true, heardSpeech: true }),
    ).toBe(false);
    expect(shouldUseRecordingFallback({ liveText: "", hasLiveRecognition: false })).toBe(true);
    expect(shouldUseRecordingFallback({ liveText: "hello Debby", hasLiveRecognition: false })).toBe(false);
  });

  it("ends after limit or gone, listens after normal and safety replies", () => {
    expect(afterReplyAction({ safety: false, limited: false, gone: false })).toBe("listen");
    expect(afterReplyAction({ safety: true, limited: false, gone: false })).toBe("listen");
    expect(afterReplyAction({ safety: false, limited: true, gone: false })).toBe("end");
    expect(afterReplyAction({ safety: false, limited: false, gone: true })).toBe("end");
  });

  it("voice interrupt needs real differing words, never Debby echo", () => {
    const spoken = "Drink water often and rest when you feel tired during the day.";
    expect(bargeInTranscript("drink water often and rest", spoken)).toBe(null);
    expect(bargeInTranscript("rest when you feel tired", spoken)).toBe(null);
    expect(bargeInTranscript("feel tired today", spoken)).toBe(null);
    expect(bargeInTranscript("wait", spoken)).toBe("wait");
    expect(bargeInTranscript("rest", spoken)).toBe(null);
    expect(bargeInTranscript("wait that is not my question", spoken)).toBe(
      "wait that is not my question",
    );
    expect(bargeInTranscript("I feel dizzy and weak", spoken)).toBe("I feel dizzy and weak");
    expect(bargeInTranscript("", spoken)).toBe(null);
  });

  it("never allows interrupting a safety reply", () => {
    expect(canInterrupt("speaking", false)).toBe(true);
    expect(canInterrupt("speaking", true)).toBe(false);
    expect(canInterrupt("listening", false)).toBe(false);
  });
});

describe("hands free listening", () => {
  it("uses live words when the browser has them, recording when not", () => {
    expect(chooseListenMode(true)).toBe("live-words");
    expect(chooseListenMode(false)).toBe("recording");
  });

  it("joins finished and still typing words cleanly", () => {
    expect(combineLiveTranscript("I feel tired", "today")).toBe("I feel tired today");
    expect(combineLiveTranscript("", "  hello   Debby ")).toBe("hello Debby");
    expect(combineLiveTranscript("hello", "")).toBe("hello");
    expect(combineLiveTranscript("", "")).toBe("");
  });

  it("restarts recognition without sending when the browser stops it", () => {
    expect(recognitionEndAction({ hasWords: true, finished: false })).toBe("restart");
    expect(recognitionEndAction({ hasWords: false, finished: false })).toBe("restart");
    expect(recognitionEndAction({ hasWords: true, finished: true })).toBe("none");
  });

  it("tries plain English first, since en-NG gave no live words on the test phone", () => {
    expect(nextRecognitionLanguage("en-US")).toBe("en-GB");
    expect(nextRecognitionLanguage("en-GB")).toBe("en-NG");
    expect(nextRecognitionLanguage("en-NG")).toBe(null);
    expect(nextRecognitionLanguage("fr-FR")).toBe("en-US");
  });

  it("never cuts a turn with no words while recognition says she is still speaking", () => {
    expect(
      silenceAction({ heardSpeech: true, silentMs: 5_000, elapsedMs: 6_000, speakingNow: true }),
    ).toBe("keep");
  });

  it("sends on no new words even when speechend never fires and speaking stays stuck", () => {
    const done = "hello Debby how are you";
    expect(
      silenceAction({
        heardSpeech: true,
        silentMs: 1_100,
        elapsedMs: 6_000,
        liveText: done,
        speakingNow: true,
      }),
    ).toBe("keep");
    expect(
      silenceAction({
        heardSpeech: true,
        silentMs: 1_200,
        elapsedMs: 6_000,
        liveText: done,
        speakingNow: true,
      }),
    ).toBe("send");
    const mid = "I feel tired and";
    expect(
      silenceAction({
        heardSpeech: true,
        silentMs: 1_200,
        elapsedMs: 6_000,
        liveText: mid,
        speakingNow: true,
      }),
    ).toBe("send");
    expect(
      silenceAction({
        heardSpeech: true,
        silentMs: 2_000,
        elapsedMs: 6_000,
        liveText: mid,
        speakingNow: true,
      }),
    ).toBe("send");
  });

  it("watchdog restarts deaf recognition once, then uses recording", () => {
    const base = { heardSpeech: false, hasWords: false };
    expect(liveWatchdogAction({ ...base, elapsedMs: 5_000, stage: 0 })).toBe("keep");
    expect(liveWatchdogAction({ ...base, elapsedMs: 12_000, stage: 0 })).toBe("restart-recognition");
    expect(liveWatchdogAction({ ...base, elapsedMs: 12_000, stage: 1 })).toBe("recording");
    expect(liveWatchdogAction({ elapsedMs: 20_000, heardSpeech: true, hasWords: false, stage: 1 })).toBe("keep");
    expect(liveWatchdogAction({ elapsedMs: 20_000, heardSpeech: false, hasWords: true, stage: 1 })).toBe("keep");
  });

  it("uses recorded words for the final message, live words as fallback", () => {
    expect(
      chooseFinalTranscript({ recordedText: "I no dey feel well", liveText: "I know the" }),
    ).toBe("I no dey feel well");
    expect(chooseFinalTranscript({ recordedText: null, liveText: "hello Debby" })).toBe(
      "hello Debby",
    );
    expect(chooseFinalTranscript({ recordedText: "  ", liveText: "" })).toBe("");
  });

  it("switches to recording after two rapid recognition ends with no words", () => {
    expect(recognitionRapidEnd({ runMs: 300, hasWords: false, rapidEnds: 0 })).toEqual({
      rapidEnds: 1,
      fallback: false,
    });
    expect(recognitionRapidEnd({ runMs: 300, hasWords: false, rapidEnds: 1 })).toEqual({
      rapidEnds: 2,
      fallback: true,
    });
    expect(recognitionRapidEnd({ runMs: 5_000, hasWords: false, rapidEnds: 1 })).toEqual({
      rapidEnds: 0,
      fallback: false,
    });
    expect(recognitionRapidEnd({ runMs: 300, hasWords: true, rapidEnds: 1 })).toEqual({
      rapidEnds: 0,
      fallback: false,
    });
  });

  it("never shows a bubble for silence and shows other errors once only", () => {
    const line = "I did not hear anything. Please try again.";
    expect(callTranscribeLine({ code: "empty", line, alreadyShown: false })).toBe(null);
    expect(callTranscribeLine({ code: "too_short", line, alreadyShown: false })).toBe(null);
    expect(callTranscribeLine({ code: null, line, alreadyShown: false })).toBe(null);
    expect(callTranscribeLine({ code: "busy", line: "busy line", alreadyShown: false })).toBe(
      "busy line",
    );
    expect(callTranscribeLine({ code: "busy", line: "busy line", alreadyShown: true })).toBe(null);
  });

  it("drops Debby hearing her own last words, keeps real differing words", () => {
    const spoken = "Hey there. How are you feeling today? Any questions about pregnancy or baby care?";
    expect(ECHO_GUARD_MS).toBe(600);
    expect(isDebbyEcho("how are you feeling today", spoken)).toBe(true);
    expect(isDebbyEcho("any question about pregnancy or baby care", spoken)).toBe(true);
    expect(isDebbyEcho("baby care", spoken)).toBe(true);
    expect(isDebbyEcho("um any questions about pregnancy or baby care", spoken)).toBe(true);
    expect(isDebbyEcho("I am feeling dizzy today", spoken)).toBe(false);
    expect(isDebbyEcho("I have a question about pregnancy", spoken)).toBe(false);
    expect(isDebbyEcho("I am fine", "Hello, I am Debby. Tell me how you are feeling.")).toBe(
      false,
    );
    expect(isDebbyEcho("pregnancy care", spoken)).toBe(false);
  });

  it("strips an echo tail and keeps the mother's real words after it", () => {
    const spoken = "Hey there. How are you feeling today? Any questions about pregnancy or baby care?";
    expect(stripDebbyEcho("any questions about pregnancy or baby care", spoken)).toBe("");
    expect(
      stripDebbyEcho("any questions about pregnancy or baby care I feel dizzy", spoken),
    ).toBe("I feel dizzy");
    expect(stripDebbyEcho("I feel dizzy today", spoken)).toBe("I feel dizzy today");
    expect(stripDebbyEcho("Hello Debbie", "Hello, I am Debby. Tell me how you are feeling.")).toBe(
      "Hello Debbie",
    );
  });

  it("drops short echo fragments of her reply, keeps real short answers", () => {
    const spoken = "I'm Debby, your friendly chat buddy. How can I help you today, Daniel?";
    // The loop from the phone test: her "I'm ..." heard back as a turn.
    expect(isShortEchoFragment("I'm", spoken)).toBe(true);
    expect(isDebbyEcho("I'm", spoken)).toBe(true);
    expect(stripDebbyEcho("I'm", spoken)).toBe("");
    expect(isDebbyEcho("I am", spoken)).toBe(true);
    expect(isDebbyEcho("im", spoken)).toBe(true);
    expect(isDebbyEcho("I'm Deb", spoken)).toBe(true);
    expect(isDebbyEcho("I'm Debby", spoken)).toBe(true);
    expect(isDebbyEcho("your friendly chat", spoken)).toBe(true);
    expect(isDebbyEcho("hey", "Hey there. How are you feeling today?")).toBe(true);
    expect(bargeInTranscript("I'm", spoken)).toBe(null);
    expect(bargeInTranscript("I'm Deb", spoken)).toBe(null);
    // Real short answers not in her reply stay.
    expect(isDebbyEcho("I'm fine", "How are you feeling today, Daniel?")).toBe(false);
    expect(stripDebbyEcho("I'm fine", "How are you feeling today, Daniel?")).toBe("I'm fine");
    expect(isDebbyEcho("yes", spoken)).toBe(false);
    expect(isDebbyEcho("no", spoken)).toBe(false);
    expect(bargeInTranscript("stop", spoken)).toBe("stop");
  });

  it("changes language when needed, else keeps recording without live words", () => {
    expect(recognitionErrorAction("language-not-supported")).toBe("language");
    expect(recognitionErrorAction("not-allowed")).toBe("fallback");
    expect(recognitionErrorAction("service-not-allowed")).toBe("fallback");
    expect(recognitionErrorAction("no-speech")).toBe("restart");
    expect(recognitionErrorAction("aborted")).toBe("ignore");
    expect(recognitionErrorAction("network")).toBe("fallback");
    expect(recognitionErrorAction("audio-capture")).toBe("fallback");
  });
});

describe("extractCompleteSentences", () => {
  it("speaks complete sentences and holds the half arrived tail", () => {
    const first = extractCompleteSentences("Hello mama. How are you fee", 0);
    expect(first.sentences).toEqual(["Hello mama."]);
    const second = extractCompleteSentences(
      "Hello mama. How are you feeling today? Rest",
      first.nextUpTo,
    );
    expect(second.sentences).toEqual(["How are you feeling today?"]);
  });

  it("holds a short piece, speaks first piece at four words with end mark", () => {
    expect(extractCompleteSentences("Hello mama.", 0).sentences).toEqual([]);
    expect(extractCompleteSentences("You are doing well.", 0).sentences).toEqual([
      "You are doing well.",
    ]);
  });
});

describe("turns method", () => {
  it("mic starts only in listening after speech end plus 600ms", () => {
    expect(shouldStartRecognition({ phase: "speaking", msSinceSpeechEnd: 5_000 })).toBe(false);
    expect(shouldStartRecognition({ phase: "thinking", msSinceSpeechEnd: 5_000 })).toBe(false);
    expect(shouldStartRecognition({ phase: "listening", msSinceSpeechEnd: 599 })).toBe(false);
    expect(shouldStartRecognition({ phase: "listening", msSinceSpeechEnd: 600 })).toBe(true);
    expect(TAP_INTERRUPT_DELAY_MS).toBe(300);
  });

  it("old recognition sessions are ignored", () => {
    expect(isCurrentRecognitionSession(4, 3)).toBe(false);
    expect(isCurrentRecognitionSession(4, 4)).toBe(true);
  });

  it("tap interrupt only while speaking, never safety", () => {
    expect(canInterrupt("speaking", false)).toBe(true);
    expect(canInterrupt("speaking", true)).toBe(false);
    expect(canInterrupt("listening", false)).toBe(false);
  });

  it("sends one clear word like hello instead of clearing it", () => {
    expect(hasAtLeastTwoWords("hello")).toBe(false);
    expect(shouldSendTurnText("hello")).toBe(true);
    expect(shouldSendTurnText("hey Debby")).toBe(true);
    expect(shouldSendTurnText("")).toBe(false);
    expect(shouldSendTurnText("   ")).toBe(false);
  });

  it("60 second silence prompts, 30 more ends", () => {
    expect(silenceTimeoutAction({ silentMs: 59_999, promptedMs: null })).toBe("keep");
    expect(silenceTimeoutAction({ silentMs: 60_000, promptedMs: null })).toBe("prompt");
    expect(silenceTimeoutAction({ silentMs: 80_000, promptedMs: 29_999 })).toBe("keep");
    expect(silenceTimeoutAction({ silentMs: 90_000, promptedMs: 30_000 })).toBe("end");
  });

  it("prefers local voice before network voice", () => {
    const list: VoiceLike[] = [
      { name: "Google UK English Female", lang: "en-GB", localService: false },
      { name: "Local Female", lang: "en-US", localService: true },
    ];
    expect(pickVoice(list)?.name).toBe("Local Female");
    expect(pickVoice(list, "male")?.name).toBe("Local Female");
  });

  it("simulated 10 turn fake echo gives 0 self replies", () => {
    let selfReplies = 0;
    for (let turn = 0; turn < 10; turn += 1) {
      const debby = "I am Debby, your friendly chat buddy. How are you feeling today?";
      // Mic closed while speaking, so echo can only arrive as a late
      // fragment in listening. Safety net drops it, nothing sends.
      const heard = turn % 2 === 0 ? "I'm" : "I'm Deb";
      const cleaned = isDebbyEcho(heard, debby) ? "" : stripDebbyEcho(heard, debby);
      if (shouldSendTurnText(cleaned)) selfReplies += 1;
    }
    expect(selfReplies).toBe(0);
  });
});
