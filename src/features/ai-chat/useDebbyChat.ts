// Data for the Ask Debby screen. Reads only her own rows. Messages are kept in memory only.
import { queryOptions, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/AuthProvider";
import { useToday } from "@/features/daily-checklist/useToday";
import { parseIsoDate } from "@/features/pregnancy-calculator/calendarDate";
import { privateProfileKey } from "@/features/profile/privateProfile";
import { supabase } from "@/integrations/supabase/client";

import { askDebby } from "./debbyApi";
import { debbySupabase } from "./debbyChats";
import {
  effectiveSendChatId,
  shouldApplyReply,
  shouldResetChatView,
} from "./debbyChatView";
import type { DebbyReplyState } from "./debbyResponse";
import { guideLine, MAX_MESSAGE_LENGTH, welcomeText } from "./debbyText";

const HISTORY_PAGE = 50;

export type ChatItem =
  | { id: string; from: "her"; text: string }
  | {
      id: string;
      from: "debby";
      text: string;
      tone: "normal" | "safety";
      /** Set when a "Try again" button should resend this message. */
      retryMessage: string | null;
      pending: boolean;
    };

const debbyProfileQuery = (userId: string) =>
  queryOptions({
    queryKey: [...privateProfileKey(userId), "debby"],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("private_profiles")
        .select("full_name, stage, last_period_date, due_date, baby_birth_date, timezone")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return (
        data ?? {
          full_name: null,
          stage: null,
          last_period_date: null,
          due_date: null,
          baby_birth_date: null,
          timezone: null,
        }
      );
    },
  });

type HistoryRow = {
  id: string;
  role: "user" | "assistant";
  content: string;
  safety_triggered: boolean;
  created_at: string;
};

/**
 * Data for one Ask Debby chat. chatId is the open chat, or null for a new
 * empty chat — a new chat only exists after the first message gets its
 * reply, and the function creates it. History is loaded for the open chat
 * only. onReply is called with every reply state (new chat id and title,
 * and code "gone" when the chat no longer exists).
 */
export function useDebbyChat(
  chatId: string | null,
  onReply?: (state: DebbyReplyState, appliesToOpenChat: boolean) => void,
) {
  const { user } = useAuth();
  const userId = user?.id ?? "";

  const profile = useQuery(debbyProfileQuery(userId));
  const today = useToday(profile.data?.timezone);

  // Newest 50 first, then 50 older per page, for this chat only. Not
  // refetched while open, so nothing shows twice. A new chat has no history.
  const history = useInfiniteQuery({
    queryKey: ["chat-messages", userId, chatId],
    enabled: Boolean(userId) && chatId !== null,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<HistoryRow[]> => {
      let query = debbySupabase
        .from("chat_messages")
        .select("id, role, content, safety_triggered, created_at")
        .eq("user_id", userId)
        .eq("chat_id", chatId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(HISTORY_PAGE);
      if (pageParam) query = query.lt("created_at", pageParam);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
    getNextPageParam: (last) =>
      last.length === HISTORY_PAGE ? (last[last.length - 1]?.created_at ?? undefined) : undefined,
  });

  const [local, setLocal] = useState<ChatItem[]>([]);
  const [sending, setSending] = useState(false);
  const [limitDay, setLimitDay] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  /** Chats with a reply still on its way. One per chat: a second send for
      the same chat waits, but switching chats never blocks the new chat. */
  const inFlightRef = useRef(new Set<string | null>());
  const nextId = useRef(0);
  const todayRef = useRef(today);
  todayRef.current = today;
  const onReplyRef = useRef(onReply);
  onReplyRef.current = onReply;
  const chatIdRef = useRef(chatId);
  chatIdRef.current = chatId;
  /** The chat the first reply just created for a new chat, before the
      address has changed to it. Later sends reuse it (see send). */
  const createdChatIdRef = useRef<string | null>(null);
  /** Bumped whenever this view is reset, so a reply still on its way from
      the old view cannot touch the new one. */
  const generationRef = useRef(0);

  // Opening another chat starts it fresh: drop this chat's unsaved bubbles,
  // the gone and limit flags, and any in-flight send state. The one change
  // that is not a switch — the first reply of a new chat moving the address
  // to its chat id — only drops the unsaved bubbles, because the same
  // messages come back from history, which the function saved before
  // replying; the limit and gone flags belong to this conversation and stay.
  // (Adjusting state during render, the React pattern for resetting state
  // when a prop changes.)
  const [chatKey, setChatKey] = useState(chatId);
  if (chatKey !== chatId) {
    setChatKey(chatId);
    setLocal([]);
    if (shouldResetChatView(chatKey, chatId, createdChatIdRef.current)) {
      setGone(false);
      setLimitDay(null);
      inFlightRef.current.clear();
      setSending(false);
      generationRef.current += 1;
    }
    createdChatIdRef.current = null;
  }

  /** Reset this view without navigating (New chat while already on /debby
      with messages). Invalidates any reply still on its way. */
  const resetView = useCallback(() => {
    setLocal([]);
    setGone(false);
    setLimitDay(null);
    inFlightRef.current.clear();
    setSending(false);
    generationRef.current += 1;
    createdChatIdRef.current = null;
  }, []);

  const limited = limitDay !== null && limitDay === today;

  const items = useMemo((): ChatItem[] | null => {
    if (!profile.data) return null;
    if (chatId !== null && !history.data) return null;
    const rows = (history.data?.pages.flat() ?? []).reverse();
    const saved: ChatItem[] = rows.map((row) =>
      row.role === "user"
        ? { id: row.id, from: "her", text: row.content }
        : {
            id: row.id,
            from: "debby",
            text: row.content,
            tone: row.safety_triggered ? "safety" : "normal",
            retryMessage: null,
            pending: false,
          },
    );
    const welcome: ChatItem[] =
      saved.length === 0
        ? [
            {
              id: "welcome",
              from: "debby",
              text: welcomeText(profile.data.full_name, profile.data.stage),
              tone: "normal",
              retryMessage: null,
              pending: false,
            },
          ]
        : [];
    return [...welcome, ...saved, ...local];
  }, [profile.data, history.data, local, chatId]);

  /**
   * Sends her message. With `retryOf`, replaces that failed Debby bubble and does not add her bubble again.
   * Returns false when nothing was sent (empty, too long, busy or limited), so the input is kept.
   */
  const send = useCallback(
    (raw: string, retryOf?: string): boolean => {
      const message = raw.trim();
      if (!message || message.length > MAX_MESSAGE_LENGTH) return false;
      if (limited || !userId) return false;
      // One new chat per conversation: a message sent while the first reply
      // is still on its way reuses the chat the reply already created.
      const target = effectiveSendChatId(chatId, createdChatIdRef.current);
      // A send is already on its way for this chat: do not send the same
      // message twice, and never start a second new chat for it.
      if (inFlightRef.current.has(target)) return false;

      inFlightRef.current.add(target);
      setSending(true);
      const generationAtSend = generationRef.current;
      const pendingId = `local-${nextId.current++}`;
      const herId = `local-${nextId.current++}`;
      setLocal((current) => [
        ...(retryOf
          ? current.filter((item) => item.id !== retryOf)
          : [...current, { id: herId, from: "her" as const, text: message }]),
        {
          id: pendingId,
          from: "debby",
          text: "",
          tone: "normal",
          retryMessage: null,
          pending: true,
        },
      ]);

      void askDebby(message, target).then((state) => {
        // The view belongs to the open chat — or, for a new chat whose first
        // reply already created one, to that created chat, before the
        // address has changed to it.
        const viewChatId = chatIdRef.current ?? createdChatIdRef.current;
        // The reply belongs to the chat it was sent from. If she has since
        // switched chats, or reset this view, it must not touch this chat's
        // bubbles, limit or gone state — it is saved in its own chat and
        // shows when she opens that chat. The menu list still needs it (a
        // new chat joins the top, any other reply moves its chat to the
        // top), and the address change only happens when the open chat is
        // still the new chat this reply belongs to.
        const applies = shouldApplyReply(
          target,
          viewChatId,
          generationAtSend,
          generationRef.current,
        );
        if (applies) {
          // Remember the chat the first reply created, before the list
          // update and the address change, so later sends reuse it. Only
          // for a reply that belongs to this view: a late reply from an
          // abandoned new chat must not claim this view's next sends.
          if (target === null && state.chatId) createdChatIdRef.current = state.chatId;
          setLocal((current) =>
            current.map((item) =>
              item.id === pendingId
                ? {
                    id: pendingId,
                    from: "debby",
                    text: state.text,
                    tone: state.tone,
                    retryMessage: state.showRetry ? message : null,
                    pending: false,
                  }
                : item,
            ),
          );
          if (state.limitReached) setLimitDay(todayRef.current);
          if (state.kind === "gone") setGone(true);
        }
        onReplyRef.current?.(state, applies);
        inFlightRef.current.delete(target);
        setSending(inFlightRef.current.size > 0);
      });
      return true;
    },
    [limited, userId, chatId],
  );

  const todayDate = parseIsoDate(today);
  const guide = profile.data && todayDate ? guideLine(profile.data, todayDate) : null;

  return {
    status:
      profile.isError || (chatId !== null && history.isError && !history.data)
        ? "error"
        : items
          ? "ready"
          : "loading",
    retryLoad: () => {
      if (profile.isError) void profile.refetch();
      if (history.isError) void history.refetch();
    },
    guide,
    stage: profile.data?.stage ?? null,
    /** Her full name, for the menu avatar. Null until the profile loads. */
    fullName: profile.data?.full_name ?? null,
    /** Her time zone, for grouping chats into Today, Yesterday, Earlier. */
    timezone: profile.data?.timezone ?? null,
    items: items ?? [],
    canLoadEarlier: history.hasNextPage,
    loadingEarlier: history.isFetchingNextPage,
    loadEarlierFailed: history.isFetchNextPageError,
    loadEarlier: () => void history.fetchNextPage(),
    sending,
    limited,
    gone,
    send,
    /** Reset this view without navigating (New chat while already on /debby). */
    resetView,
  } as const;
}
