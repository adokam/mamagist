// The only place that talks to Debby: the debby-chat edge function. No keys here.
import { FunctionsHttpError } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

import { debbyReplyState, parseDebbySse, type DebbyReplyState } from "./debbyResponse";

/**
 * Sends her message to the debby-chat edge function. chatId is the open
 * chat, or null for the first message of a new chat — the function creates
 * the chat then and sends its id and title back in the reply.
 */
export async function askDebby(message: string, chatId: string | null): Promise<DebbyReplyState> {
  try {
    const { data, error } = await supabase.functions.invoke("debby-chat", {
      body: { message, chat_id: chatId },
    });
    if (!error) return debbyReplyState(data);
    // A non-2xx answer may still carry Debby's JSON (for example a limit reply).
    if (error instanceof FunctionsHttpError) {
      const body: unknown = await (error.context as Response).json().catch(() => null);
      return debbyReplyState(body);
    }
    return debbyReplyState(null);
  } catch {
    return debbyReplyState(null);
  }
}

/** Sent before any streamed words, so speech waits for the safety check. */
export type DebbyStreamMeta = {
  safety_triggered: boolean;
  chat_id: string | null;
};

export type DebbyStreamHandlers = {
  onMeta?: (meta: DebbyStreamMeta) => void;
  /** Full reply text so far, growing as words arrive. */
  onDelta?: (textSoFar: string) => void;
  signal?: AbortSignal;
};

// Same public values as the generated Supabase client. The publishable
// key is public by design; her session token guards the call.
const SUPABASE_URL = "https://rgmsaopxjmirvxslrtxk.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_3Tr1e5nsTRXgbf6q02mVrQ_mR0JC6vA";

/**
 * Streaming voice turn. The function answers with server sent events:
 * meta first with the safety result, then delta events with reply text,
 * then done with the same JSON shape as a whole reply. If the deployed
 * function does not stream yet, it answers whole JSON and that whole
 * reply is used as before, with no second send. Nothing is logged.
 */
export async function askDebbyStream(
  message: string,
  chatId: string | null,
  handlers: DebbyStreamHandlers = {},
): Promise<DebbyReplyState> {
  let textSoFar = "";
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) return askDebby(message, chatId);
    const response = await fetch(`${SUPABASE_URL}/functions/v1/debby-chat`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ message, chat_id: chatId, stream: true, voice: true }),
      signal: handlers.signal,
    });
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/event-stream") || !response.body) {
      // Whole reply fallback: old function, limit, gone or an error JSON.
      const body: unknown = await response.json().catch(() => null);
      return debbyReplyState(body);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parsed = parseDebbySse(buffer);
      buffer = parsed.rest;
      for (const { event, data } of parsed.events) {
        const record = (data ?? {}) as Record<string, unknown>;
        if (event === "meta") {
          handlers.onMeta?.({
            safety_triggered: record.safety_triggered === true,
            chat_id: typeof record.chat_id === "string" ? record.chat_id : null,
          });
        } else if (event === "delta" && typeof record.text === "string") {
          textSoFar += record.text;
          handlers.onDelta?.(textSoFar);
        } else if (event === "done" || event === "error") {
          const state = debbyReplyState(
            typeof record.reply === "string" && record.reply.trim()
              ? record
              : { ...record, reply: textSoFar },
          );
          return state;
        }
      }
    }
    // Stream ended with no done event. Keep the words she already heard
    // as an error reply with retry, never resend by itself.
    if (textSoFar.trim()) {
      return debbyReplyState({ code: "error", reply: textSoFar, safety_triggered: false });
    }
    return debbyReplyState(null);
  } catch {
    if (handlers.signal?.aborted) {
      // She interrupted. Keep the partial words, no retry, no resend.
      return {
        kind: "unreachable",
        text: textSoFar,
        tone: "normal",
        showRetry: false,
        limitReached: false,
        chatId: null,
        title: null,
      };
    }
    if (textSoFar.trim()) {
      return debbyReplyState({ code: "error", reply: textSoFar, safety_triggered: false });
    }
    return debbyReplyState(null);
  }
}
