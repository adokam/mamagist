// Voice recorder tests, with a mocked MediaRecorder and microphone and
// fake timers: recording type, timer, 60 second limit, every code mapping,
// the mic hidden when unsupported, and the text going into the input without
// sending.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { useVoiceRecorder } from "./useVoiceRecorder";
import { transcribeAudio } from "./transcribeAudio";
import type { TranscribeCode } from "./voice";

vi.mock("./transcribeAudio", () => ({ transcribeAudio: vi.fn() }));

const mockTranscribe = transcribeAudio as unknown as Mock;

const stopTrack = vi.fn();
const fakeStream = { getTracks: () => [{ stop: stopTrack }] };
const mockGetUserMedia = vi.fn(() => Promise.resolve(fakeStream));

class MockMediaRecorder {
  static supportedTypes = new Set(["audio/webm;codecs=opus", "audio/webm"]);
  static isTypeSupported = (type: string) => MockMediaRecorder.supportedTypes.has(type);
  static instances: MockMediaRecorder[] = [];
  state: "inactive" | "recording" = "inactive";
  mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(
    public stream: unknown,
    options?: { mimeType?: string },
  ) {
    this.mimeType = options?.mimeType ?? "";
    MockMediaRecorder.instances.push(this);
  }

  start() {
    this.state = "recording";
  }

  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["audio"], { type: "audio/webm" }) });
    this.onstop?.();
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  MockMediaRecorder.instances = [];
  stopTrack.mockClear();
  mockGetUserMedia.mockClear();
  mockTranscribe.mockReset();
  Object.defineProperty(window.navigator, "mediaDevices", {
    value: { getUserMedia: mockGetUserMedia },
    configurable: true,
  });
  vi.stubGlobal("MediaRecorder", MockMediaRecorder);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function startRecording(onText = vi.fn()) {
  const hook = renderHook(() => useVoiceRecorder(onText));
  await act(async () => {
    await hook.result.current.start();
  });
  return hook;
}

describe("useVoiceRecorder", () => {
  it("starts recording with the first supported type and shows the timer", async () => {
    const hook = await startRecording();
    expect(hook.result.current.state).toBe("recording");
    expect(MockMediaRecorder.instances[0]?.mimeType).toBe("audio/webm;codecs=opus");
    expect(mockGetUserMedia).toHaveBeenCalledWith({ audio: true });
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(hook.result.current.seconds).toBe(7);
  });

  it("stops by itself at 60 seconds, as if Done was tapped", async () => {
    const onText = vi.fn();
    const hook = await startRecording(onText);
    const send = deferred<{ code: TranscribeCode; text: string | null }>();
    mockTranscribe.mockReturnValueOnce(send.promise);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(mockTranscribe).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state).toBe("transcribing");
    await act(async () => {
      send.resolve({ code: "ok", text: "I feel tired" });
    });
    expect(onText).toHaveBeenCalledWith("I feel tired");
    expect(hook.result.current.state).toBe("idle");
  });

  it("Done under 1 second sends nothing and says it heard nothing", async () => {
    const hook = await startRecording();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    act(() => {
      hook.result.current.done();
    });
    expect(mockTranscribe).not.toHaveBeenCalled();
    expect(hook.result.current.state).toBe("idle");
    expect(hook.result.current.notice).toBe("I did not hear anything. Please try again.");
  });

  it("Done puts the text into the input without sending the message", async () => {
    const onText = vi.fn();
    const hook = await startRecording(onText);
    const send = deferred<{ code: TranscribeCode; text: string | null }>();
    mockTranscribe.mockReturnValueOnce(send.promise);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    act(() => {
      hook.result.current.done();
    });
    expect(mockTranscribe).toHaveBeenCalledTimes(1);
    // The recording blob is the only thing sent; the hook never sends a chat message.
    expect(mockTranscribe.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
    await act(async () => {
      send.resolve({ code: "ok", text: "I feel tired" });
    });
    expect(onText).toHaveBeenCalledWith("I feel tired");
    expect(hook.result.current.state).toBe("idle");
  });

  it.each([
    ["empty", "I did not hear anything. Please try again."],
    ["too_short", "I did not hear anything. Please try again."],
    ["too_big", "That was too long. Please keep it under one minute."],
    ["limit", "You have used all your messages for today."],
    ["busy", "The voice service is busy. Please try again in a minute."],
    ["bad_audio", "We could not write that down. Please type your message or try again."],
    ["error", "We could not write that down. Please type your message or try again."],
  ] as [TranscribeCode, string][])(
    "shows the right note for code %s",
    async (code, message) => {
      const onText = vi.fn();
      const hook = await startRecording(onText);
      mockTranscribe.mockResolvedValueOnce({ code, text: null });
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      act(() => {
        hook.result.current.done();
      });
      await act(async () => {});
      expect(onText).not.toHaveBeenCalled();
      expect(hook.result.current.notice).toBe(message);
    },
  );

  it("Cancel stops the mic and sends nothing", async () => {
    const hook = await startRecording();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    act(() => {
      hook.result.current.cancel();
    });
    expect(stopTrack).toHaveBeenCalled();
    expect(mockTranscribe).not.toHaveBeenCalled();
    expect(hook.result.current.state).toBe("idle");
    expect(hook.result.current.notice).toBe(null);
  });

  it("permission refused shows the browser settings note", async () => {
    mockGetUserMedia.mockRejectedValueOnce(new Error("Permission denied"));
    const hook = renderHook(() => useVoiceRecorder(vi.fn()));
    await act(async () => {
      await hook.result.current.start();
    });
    expect(hook.result.current.state).toBe("idle");
    expect(hook.result.current.notice).toBe(
      "Please allow the microphone for Mamagist in your browser settings.",
    );
    expect(mockTranscribe).not.toHaveBeenCalled();
  });

  it("the mic is hidden when the browser cannot record", () => {
    vi.stubGlobal("MediaRecorder", undefined);
    const hook = renderHook(() => useVoiceRecorder(vi.fn()));
    expect(hook.result.current.supported).toBe(false);
  });

  it("stops every microphone track when the screen is left", async () => {
    const hook = await startRecording();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    hook.unmount();
    expect(stopTrack).toHaveBeenCalled();
    expect(mockTranscribe).not.toHaveBeenCalled();
  });
});
