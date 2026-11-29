// The only place that talks to the transcribe-audio edge function. The
// recording is sent once and dropped right after — it is never saved, stored
// in a URL, or logged. No keys here.
import { supabase } from "@/integrations/supabase/client";

import type { TranscribeCode } from "./voice";

export type TranscribeResult = { code: TranscribeCode; text: string | null };

const CODES: TranscribeCode[] = [
  "ok",
  "empty",
  "too_short",
  "too_big",
  "bad_audio",
  "limit",
  "busy",
  "error",
];

/**
 * Sends the recording to transcribe-audio as one `audio` field in a
 * FormData body. The reply is { code, text }; text is only there when the
 * code is ok. Anything unexpected counts as an error.
 */
export async function transcribeAudio(audio: Blob): Promise<TranscribeResult> {
  try {
    const formData = new FormData();
    formData.append("audio", audio);
    const { data, error } = await supabase.functions.invoke("transcribe-audio", {
      body: formData,
    });
    if (error) return { code: "error", text: null };
    const body = data as { code?: unknown; text?: unknown } | null;
    const code: TranscribeCode =
      typeof body?.code === "string" && (CODES as string[]).includes(body.code)
        ? (body.code as TranscribeCode)
        : "error";
    if (code !== "ok") return { code, text: null };
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    // Ok with no words to show is the same as hearing nothing.
    return text ? { code: "ok", text } : { code: "empty", text: null };
  } catch {
    return { code: "error", text: null };
  }
}
