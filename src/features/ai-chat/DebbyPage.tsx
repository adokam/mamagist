import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";

import type { InfiniteData } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, Menu, Mic, Phone, X } from "lucide-react";

import { OutlineButton, PrimaryButton } from "@/components/Buttons";
import { LoadError } from "@/components/LoadError";
import { LogoMark } from "@/components/Logo";
import { TextInput } from "@/components/TextInput";
import { Skeleton } from "@/components/ui/skeleton";
import { FormError } from "@/features/auth/FormField";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { hasVoiceCallConsent, saveVoiceCallConsent } from "@/legal/privacyNotice";

import { applyReplyToChatList } from "./chatListUpdates";
import { VOICE_CALL_UNSUPPORTED_MESSAGE } from "./callVoice";
import { callSupported, DebbyCall, hasSpeechRecognition } from "./DebbyCall";
import { DebbyMenuPanel } from "./DebbyMenuPanel";
import type { ChatRow } from "./debbyChats";
import { isFirstReplyMove } from "./debbyChatView";
import { MAX_MESSAGE_LENGTH, SHOW_COUNTER_AFTER, startGreeting } from "./debbyText";
import { useDebbyChat, type ChatItem } from "./useDebbyChat";
import { CHAT_LIST_PAGE_SIZE, useDebbyChatList } from "./useDebbyChatList";
import { useKeyboardViewport } from "./useKeyboardViewport";
import { useVoiceRecorder } from "./useVoiceRecorder";
import { appendTranscription, formatRecordSeconds } from "./voice";

/** One Debby chat. chatId is the open chat, or null for a new empty chat. */
export function DebbyPage({ chatId }: { chatId: string | null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  /** The chat the first reply just created for a new chat, so the address
      change that follows is recognised as a move, not a switch. */
  const createdRef = useRef<string | null>(null);
  const callOpenRef = useRef(false);
  /** Chat created by the first reply during a call, to open when it ends. */
  const pendingCallNavRef = useRef<string | null>(null);
  const chat = useDebbyChat(chatId, (state, appliesToOpenChat) => {
    // First reply of a new chat: the function created the chat. Move to its
    // address without adding a history entry, so a refresh keeps the chat.
    // Only when the reply belongs to the chat still open — a late reply
    // from a chat she has left must not move her there.
    if (appliesToOpenChat && chatId === null && state.chatId) {
      createdRef.current = state.chatId;
      // During a voice call the address change waits until the call ends:
      // moving now would remount this screen and drop the call.
      if (callOpenRef.current) {
        pendingCallNavRef.current = state.chatId;
      } else {
        void navigate({
          to: "/debby/$chatId",
          params: { chatId: state.chatId },
          replace: true,
        });
      }
    }
    // Keep the menu list fresh: a new chat joins the top with its title,
    // every other reply moves its chat to the top, a gone chat leaves it.
    if (userId) {
      queryClient.setQueryData<InfiniteData<ChatRow[]>>(
        ["debby-chats", userId],
        (old) => {
          if (!old) return old;
          const flat = old.pages.flat();
          const updated = applyReplyToChatList(flat, state, userId);
          if (updated === flat) return old;
          const pages: ChatRow[][] = [];
          for (let i = 0; i < updated.length; i += CHAT_LIST_PAGE_SIZE) {
            pages.push(updated.slice(i, i + CHAT_LIST_PAGE_SIZE));
          }
          return { ...old, pages, pageParams: pages.map((_, i) => i) };
        },
      );
    }
  });
  const keyboard = useKeyboardViewport();
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  // The mic puts the transcribed words into the input and focuses it. It
  // never sends the message — she reads it and taps Go herself.
  const voice = useVoiceRecorder((text) => {
    setDraft((current) => appendTranscription(current, text));
    inputRef.current?.focus();
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [voiceConsentOpen, setVoiceConsentOpen] = useState(false);
  const [callNotice, setCallNotice] = useState<string | null>(null);
  const [speechRecognitionAvailable, setSpeechRecognitionAvailable] = useState(true);
  useEffect(() => {
    setSpeechRecognitionAvailable(hasSpeechRecognition());
  }, []);
  // The call button always shows. Some in-app browsers cannot do the
  // call, so the tap explains plainly instead of the button hiding.
  const startCall = () => {
    setCallNotice(null);
    callOpenRef.current = true;
    setCallOpen(true);
  };
  const openCall = () => {
    if (!callSupported()) {
      setCallNotice(VOICE_CALL_UNSUPPORTED_MESSAGE);
      return;
    }
    // First voice call on this device for this user: explain browser voice
    // handling before DebbyCall mounts, so the mic cannot start early.
    if (!hasVoiceCallConsent(window.localStorage, userId)) {
      setVoiceConsentOpen(true);
      return;
    }
    startCall();
  };
  const continueVoiceCall = () => {
    saveVoiceCallConsent(window.localStorage, userId);
    setVoiceConsentOpen(false);
    startCall();
  };
  const closeCall = () => {
    callOpenRef.current = false;
    setCallOpen(false);
    const pending = pendingCallNavRef.current;
    pendingCallNavRef.current = null;
    if (pending && chatId === null) {
      void navigate({ to: "/debby/$chatId", params: { chatId: pending }, replace: true });
    }
  };
  const chatList = useDebbyChatList();
  const scrollRef = useRef<HTMLDivElement>(null);
  const keepPosition = useRef<number | null>(null);

  // Newest message in view after every change; keep her place when earlier messages are added.
  useLayoutEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    if (keepPosition.current !== null) {
      box.scrollTop = box.scrollHeight - keepPosition.current;
      keepPosition.current = null;
    } else {
      box.scrollTop = box.scrollHeight;
    }
  }, [chat.items, chat.status, keyboard?.height]);

  // Switching chats resets the input text and the scroll position. The chat
  // itself resets in useDebbyChat; the draft and the scroll position live
  // here. The first reply moving the address to its chat id is not a
  // switch: the draft is already empty (sending cleared it) and the
  // messages stay. Runs after the scroll effect above, so the new chat's
  // messages still end up in view once they load.
  const prevChatIdRef = useRef(chatId);
  useLayoutEffect(() => {
    if (prevChatIdRef.current !== chatId) {
      const movedFrom = prevChatIdRef.current;
      prevChatIdRef.current = chatId;
      const continuation = isFirstReplyMove(movedFrom, chatId, createdRef.current);
      createdRef.current = null;
      if (!continuation) {
        setDraft("");
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
      }
    }
  }, [chatId]);

  const loadEarlier = () => {
    const box = scrollRef.current;
    keepPosition.current = box ? box.scrollHeight - box.scrollTop : null;
    chat.loadEarlier();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (chat.send(draft)) setDraft("");
  };

  // A new chat has no messages of its own, so an empty list means an empty chat.
  const isEmptyNewChat = chatId === null && !chat.sending && chat.items.length === 0;

  // New chat from the menu panel (which closes itself first). Already in an
  // empty new chat: nothing to do. Already on /debby with messages: reset
  // this view without navigating, since the address is already /debby.
  // Otherwise go to /debby, which resets the view through the chat change.
  const handleNewChat = () => {
    if (chatId === null) {
      if (isEmptyNewChat) return;
      chat.resetView();
      setDraft("");
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      return;
    }
    void navigate({ to: "/debby" });
  };

  const inputOff =
    chat.sending || chat.limited || chat.gone || chat.status !== "ready" || voice.state === "transcribing";

  // The menu panel is a sibling of <main>, not a child of it: <main> is a
  // fixed box that ends above the bottom bar, and a panel nested inside it
  // would end there too, hiding its footer behind the bar. As a sibling, the
  // panel's fixed inset-0 covers the whole screen including the bar.
  return (
    <>
      <main
        className={cn(
          "fixed inset-x-0 mx-auto flex w-full max-w-[430px] flex-col bg-background",
          keyboard ? "z-50" : "top-0 h-[calc(100dvh-79px-env(safe-area-inset-bottom))]",
        )}
        style={keyboard ? { top: keyboard.top, height: keyboard.height } : undefined}
      >
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-5 pt-4 pb-3">
        <button
          type="button"
          onClick={() => {
            chatList.refetch();
            setMenuOpen(true);
          }}
          aria-label="Open chat menu"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-foreground"
        >
          <Menu aria-hidden className="h-6 w-6" />
        </button>
        <span
          aria-hidden
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-[20px] font-extrabold text-primary-contrast"
        >
          D
        </span>
        <div className="min-w-0">
          <h1 className="text-[22px] leading-tight font-extrabold tracking-tight text-foreground">
            Ask Debby
          </h1>
          {chat.guide ? (
            <p className="text-[14px] leading-snug text-foreground">{chat.guide}</p>
          ) : (
            <Skeleton className="mt-1 h-4 w-48" />
          )}
        </div>
        <span className="flex-1" aria-hidden />
        {speechRecognitionAvailable ? (
          <button
            type="button"
            onClick={openCall}
            aria-label="Call Debby by voice"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-contrast focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Phone className="h-5 w-5" aria-hidden />
          </button>
        ) : (
          <p className="max-w-[150px] shrink-0 text-right text-[13px] leading-snug font-semibold text-foreground">
            Voice call works best in Chrome on Android.
          </p>
        )}
      </header>

      {callNotice ? (
        <p
          className="shrink-0 border-b border-border bg-surface px-5 py-3 text-center text-[14px] font-semibold text-foreground"
          aria-live="polite"
        >
          {callNotice}
        </p>
      ) : null}

      <div
        ref={scrollRef}
        role="log"
        aria-label="Chat with Debby"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
      >
        {chat.status === "error" ? (
          <LoadError onRetry={chat.retryLoad} />
        ) : chat.status === "loading" ? (
          <ChatSkeleton />
        ) : chat.items.length === 0 && !chat.gone ? (
          // The start screen is not a message and is never saved: the logo
          // mark, the greeting for this time of day in her time zone, and
          // the note that Debby is an AI guide, not a doctor. It disappears
          // as soon as she sends her first message.
          <div className="flex min-h-full flex-col items-center justify-center px-6 py-8 text-center">
            <LogoMark />
            <p className="mt-5 text-center text-[26px] leading-snug font-bold text-foreground">
              {startGreeting(chat.fullName, chat.timezone)}
            </p>
            <p className="mt-2 text-center text-[13px] text-muted">
              Debby is an AI guide, not a doctor.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {chat.canLoadEarlier ? (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={loadEarlier}
                  disabled={chat.loadingEarlier}
                  className="min-h-11 rounded-full border-[1.5px] border-primary px-5 text-[15px] font-bold text-foreground disabled:opacity-50"
                >
                  {chat.loadingEarlier ? "Loading…" : "Load earlier messages"}
                </button>
              </div>
            ) : null}
            {chat.loadEarlierFailed ? (
              <FormError message="We couldn't load earlier messages. Please try again." />
            ) : null}

            {chat.items.map((item) => (
              <Bubble key={item.id} item={item} onRetry={(id, msg) => chat.send(msg, id)} />
            ))}

            {chat.gone ? (
              <div className="flex justify-start">
                <button
                  type="button"
                  onClick={() => void navigate({ to: "/debby" })}
                  className="min-h-11 rounded-full border-[1.5px] border-primary px-5 text-[15px] font-bold text-foreground"
                >
                  Start a new chat
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="shrink-0 px-5 pt-2 pb-2">
        <p className="mb-2 text-center text-[13px] text-foreground">
          Debby gives general guidance, not a diagnosis.
        </p>
        {voice.state === "recording" ? (
          <div className="flex h-12 items-center gap-3" role="group" aria-label="Recording">
            <span
              aria-hidden
              className="h-3 w-3 shrink-0 animate-pulse rounded-full bg-alert"
            />
            <span className="text-base font-bold text-foreground">
              {formatRecordSeconds(voice.seconds)}
            </span>
            <span className="flex-1" aria-hidden />
            <button
              type="button"
              onClick={voice.cancel}
              aria-label="Cancel recording"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-card text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={voice.done}
              aria-label="Done recording"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-contrast focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Check className="h-5 w-5" aria-hidden />
            </button>
          </div>
        ) : voice.state === "transcribing" ? (
          <div
            className="flex h-12 items-center gap-2"
            role="status"
            aria-label="Writing it down"
          >
            <span className="text-base font-semibold text-foreground">Writing it down...</span>
            <span className="flex gap-1" aria-hidden>
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
            </span>
          </div>
        ) : (
          <form onSubmit={submit} className="flex items-center gap-2">
            <TextInput
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              disabled={inputOff}
              placeholder={chat.limited ? "Debby will be back tomorrow" : "Tell Debby how you feel"}
              aria-label="Message to Debby"
              enterKeyHint="send"
              autoComplete="off"
              className="min-w-0 flex-1 disabled:opacity-60"
            />
            {draft.trim() === "" && voice.supported ? (
              <button
                type="button"
                onClick={() => void voice.start()}
                disabled={inputOff}
                aria-label="Record a voice message"
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-contrast focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
              >
                <Mic className="h-5 w-5" aria-hidden />
              </button>
            ) : (
              <PrimaryButton type="submit" disabled={inputOff} className="h-12 w-12 shrink-0 px-0">
                Go
              </PrimaryButton>
            )}
          </form>
        )}
        {voice.notice ? (
          <p className="mt-1 px-5 text-[13px] text-foreground" aria-live="polite">
            {voice.notice}
          </p>
        ) : null}
        {draft.length > SHOW_COUNTER_AFTER ? (
          <p className="mt-1 px-5 text-[13px] text-foreground" aria-live="polite">
            {draft.length}/{MAX_MESSAGE_LENGTH}
          </p>
        ) : null}
      </div>
      </main>

      {voiceConsentOpen ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="voice-call-consent-title"
        >
          <div className="w-full max-w-[390px] rounded-[24px] bg-card p-5 shadow-xl">
            <h2
              id="voice-call-consent-title"
              className="text-[20px] leading-tight font-extrabold text-foreground"
            >
              Before your first voice call
            </h2>
            <p className="mt-3 text-base leading-relaxed text-foreground">
              Your voice is turned into words by your browser, which may send it to Google.
              Continue?
            </p>
            <div className="mt-5 space-y-3">
              <PrimaryButton type="button" onClick={continueVoiceCall}>
                Continue
              </PrimaryButton>
              <OutlineButton type="button" onClick={() => setVoiceConsentOpen(false)}>
                Cancel
              </OutlineButton>
            </div>
          </div>
        </div>
      ) : null}

      {callOpen ? (
        <DebbyCall
          items={chat.items}
          limited={chat.limited}
          gone={chat.gone}
          onSend={(text, handlers) =>
            chat.send(text, undefined, {
              stream: true,
              signal: handlers.signal,
              onStreamMeta: handlers.onMeta,
              onStreamDelta: handlers.onDelta,
              onStreamDone: handlers.onDone,
            })
          }
          onClose={closeCall}
        />
      ) : null}

      <DebbyMenuPanel
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        chats={chatList.chats}
        openChatId={chatId}
        fullName={chat.fullName}
        timeZone={chat.timezone}
        isLoading={chatList.isLoading}
        isError={chatList.isError}
        onRetry={chatList.retry}
        hasMore={chatList.hasMore}
        loadingMore={chatList.loadingMore}
        onLoadMore={chatList.loadMore}
        onSelectChat={(id) => void navigate({ to: "/debby/$chatId", params: { chatId: id } })}
        onNewChat={handleNewChat}
        onProfile={() => void navigate({ to: "/profile" })}
      />
    </>
  );
}

const bubbleText = "text-[15px] leading-relaxed whitespace-pre-wrap break-words";

/** Text only. Replies are never read as HTML or markdown. */
function Bubble({
  item,
  onRetry,
}: {
  item: ChatItem;
  onRetry: (id: string, message: string) => void;
}) {
  if (item.from === "her") {
    return (
      <div className="flex justify-end">
        <p
          className={cn(
            bubbleText,
            "max-w-[85%] rounded-[20px] rounded-br-[4px] bg-primary px-4 py-3 text-primary-contrast",
          )}
        >
          {item.text}
        </p>
      </div>
    );
  }

  if (item.pending) {
    return (
      <div className="flex justify-start">
        <div
          role="status"
          aria-label="Debby is typing"
          className="flex h-12 items-center gap-1.5 rounded-[20px] rounded-bl-[4px] border border-border bg-surface px-4"
        >
          <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary" />
          <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
          <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start">
      <p
        className={cn(
          bubbleText,
          "max-w-[85%] rounded-[20px] rounded-bl-[4px] px-4 py-3 text-foreground",
          item.tone === "safety"
            ? "border-2 border-alert-border bg-alert"
            : "border border-line bg-surface",
        )}
      >
        {item.text}
      </p>
      {item.retryMessage !== null ? (
        <button
          type="button"
          onClick={() => onRetry(item.id, item.retryMessage ?? "")}
          className="mt-2 min-h-11 rounded-full border-[1.5px] border-primary px-5 text-[15px] font-bold text-foreground"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}

function ChatSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="ml-auto h-12 w-3/5 rounded-[20px]" />
      <Skeleton className="h-24 w-4/5 rounded-[20px]" />
      <Skeleton className="ml-auto h-12 w-1/2 rounded-[20px]" />
    </div>
  );
}
