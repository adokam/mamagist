// Types and pure helpers for Ask Debby multi-chat.
// src/integrations/supabase/types.ts is generated — do not edit it by hand —
// so the chat tables live here and the chat code uses debbySupabase, the
// same client with the chat tables added. The backend (chats table,
// chat_messages.chat_id, chat_summaries) was applied by hand in Supabase;
// the history is recorded in supabase/migrations/20261128120000_*.
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ChatRow = {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type ChatMessageRow = {
  id: string;
  user_id: string;
  chat_id: string | null;
  role: "user" | "assistant";
  content: string;
  safety_triggered: boolean;
  created_at: string;
};

export type ChatSummaryRow = {
  user_id: string;
  summary: string | null;
  updated_at: string;
};

export type DebbyChatTables = {
  chats: {
    Row: ChatRow;
    Insert: { id?: string; user_id: string; title: string; created_at?: string; updated_at?: string };
    Update: Partial<{ title: string; updated_at: string }>;
    Relationships: [];
  };
  chat_messages: {
    Row: ChatMessageRow;
    Insert: {
      id?: string;
      user_id: string;
      chat_id?: string | null;
      role: "user" | "assistant";
      content: string;
      safety_triggered?: boolean;
      created_at?: string;
    };
    Update: Partial<{ content: string; safety_triggered: boolean }>;
    Relationships: [];
  };
  chat_summaries: {
    Row: ChatSummaryRow;
    Insert: { user_id: string; summary?: string | null; updated_at?: string };
    Update: Partial<{ summary: string | null; updated_at: string }>;
    Relationships: [];
  };
};

export type DebbyChatDatabase = {
  __InternalSupabase: Database["__InternalSupabase"];
  public: {
    Tables: Database["public"]["Tables"] & DebbyChatTables;
    Views: Database["public"]["Views"];
    Functions: Database["public"]["Functions"];
    Enums: Database["public"]["Enums"];
    CompositeTypes: Database["public"]["CompositeTypes"];
  };
};

/** The shared Supabase client, typed with the chat tables added. */
export const debbySupabase = supabase as unknown as SupabaseClient<DebbyChatDatabase>;

/**
 * What opening Debby should do. On a Debby screen, tapping Debby changes
 * nothing. From any other screen it reopens her most recent chat, so coming
 * back to the app continues the conversation instead of landing in a blank
 * new chat. With no chat yet, or when the latest chat lookup failed (null),
 * it opens a new empty chat. Starting fresh stays explicit: the New chat
 * pill in the menu panel.
 */
export type DebbyEntryAction =
  | { kind: "stay" }
  | { kind: "open-chat"; chatId: string }
  | { kind: "new-chat" };

export function debbyEntryAction(
  currentPath: string,
  latestChatId: string | null,
): DebbyEntryAction {
  if (currentPath === "/debby" || currentPath.startsWith("/debby/")) {
    return { kind: "stay" };
  }
  if (latestChatId) return { kind: "open-chat", chatId: latestChatId };
  return { kind: "new-chat" };
}

/**
 * The id of her most recent chat, or null when she has none or the lookup
 * fails. Reads only the id and updated_at of her own newest chats row.
 * No message text is read for this.
 */
export async function fetchLatestChatId(userId: string): Promise<string | null> {
  if (!userId) return null;
  try {
    const { data, error } = await debbySupabase
      .from("chats")
      .select("id, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return null;
    return data?.id ?? null;
  } catch {
    return null;
  }
}
