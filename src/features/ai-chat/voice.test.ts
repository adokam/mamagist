import { describe, expect, it } from "vitest";

import {
  appendTranscription,
  formatRecordSeconds,
  pickRecordingMimeType,
  transcribeMessage,
  voiceSupported,
  type TranscribeCode,
} from "./voice";

describe("pickRecordingMimeType", () => {
  it("picks the first supported type, in order", () => {
    expect(
      pickRecordingMimeType((type) => type === "audio/webm"),
    ).toBe("audio/webm");
    expect(pickRecordingMimeType(() => true)).toBe("audio/webm;codecs=opus");
    expect(pickRecordingMimeType((type) => type === "audio/mp4")).toBe("audio/mp4");
  });

  it("returns null when nothing is supported", () => {
    expect(pickRecordingMimeType(() => false)).toBe(null);
    expect(
      pickRecordingMimeType(() => {
        throw new Error("no MediaRecorder");
      }),
    ).toBe(null);
  });
});

describe("formatRecordSeconds", () => {
  it("formats the timer like 0:07", () => {
    expect(formatRecordSeconds(0)).toBe("0:00");
    expect(formatRecordSeconds(7)).toBe("0:07");
    expect(formatRecordSeconds(59)).toBe("0:59");
    expect(formatRecordSeconds(60)).toBe("1:00");
    expect(formatRecordSeconds(65)).toBe("1:05");
  });
});

describe("transcribeMessage", () => {
  it("maps every code to the right note", () => {
    const cases: [TranscribeCode | "permission", string | null][] = [
      ["ok", null],
      ["empty", "I did not hear anything. Please try again."],
      ["too_short", "I did not hear anything. Please try again."],
      ["too_big", "That was too long. Please keep it under one minute."],
      ["limit", "You have used all your messages for today."],
      ["busy", "The voice service is busy. Please try again in a minute."],
      ["bad_audio", "We could not write that down. Please type your message or try again."],
      ["error", "We could not write that down. Please type your message or try again."],
      ["permission", "Please allow the microphone for Mamagist in your browser settings."],
    ];
    for (const [code, message] of cases) {
      expect(transcribeMessage(code)).toBe(message);
    }
  });
});

describe("appendTranscription", () => {
  it("puts the text into an empty input as it is", () => {
    expect(appendTranscription("", "Hello Debby")).toBe("Hello Debby");
  });

  it("adds a space before the new text when the input already has text", () => {
    expect(appendTranscription("I feel tired", "and my back hurts")).toBe(
      "I feel tired and my back hurts",
    );
  });

  it("does not double the space when the input ends with one", () => {
    expect(appendTranscription("I feel tired ", "and my back hurts")).toBe(
      "I feel tired and my back hurts",
    );
  });
});

describe("voiceSupported", () => {
  it("needs both getUserMedia and MediaRecorder", () => {
    expect(voiceSupported(true, true)).toBe(true);
    expect(voiceSupported(false, true)).toBe(false);
    expect(voiceSupported(true, false)).toBe(false);
    expect(voiceSupported(false, false)).toBe(false);
  });
});
