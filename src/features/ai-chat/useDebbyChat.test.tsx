// Hook-level tests for switching chats: the view must start clean, the
// first reply moving the address must keep the messages, and a late reply
// must not land in the chat she switched to.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { useDebbyChat } from "./useDebbyChat";
import { askDebby } from "./debbyApi";
import type { DebbyReplyState } from "./debbyResponse";

vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
    session: null,
    loading: false,
    signOut: async () => {},
  }),
}));

vi.mock("@/features/daily-checklist/useToday", () => ({
  useToday: () => "2026-11-28",
}));

const profileData = {
  full_name: "Ada Obi",
  stage: "pregnant",
  last_period_date: null,
  due_date: null,
  baby_birth_date: null,
  timezone: "Africa/Lagos",
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: profileData, error: null }),
        }),
      }),
    }),
  },
}));

type HistoryRow = {
  id: string;
  role: "user" | "assistant";
  content: string;
  safety_triggered: boolean;
  created_at: string;
};

const historyRows = vi.hoisted(() => ({}) as Record<string, HistoryRow[]>);

vi.mock("./debbyChats", () => ({
  debbySupabase: {
    from: () => {
      let chatId: string | null = null;
      let before: string | null = null;
      let rangeFrom = 0;
      let rangeTo = Number.MAX_SAFE_INTEGER;
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.eq = (col: string, value: unknown) => {
        if (col === "chat_id") chatId = value as string;
        return chain;
      };
      chain.order = () => chain;
      chain.range = (from: number, to: number) => {
        rangeFrom = from;
        rangeTo = to;
        return chain;
      };
      chain.lt = (_col: string, value: unknown) => {
        before = value as string;
        return chain;
      };
      chain.then = (resolve: (value: unknown) => void) => {
        const rows = [...(chatId ? (historyRows[chatId] ?? []) : [])]
          .filter((row) => !before || row.created_at < before)
          .sort((a, b) =>
            a.created_at === b.created_at
              ? b.id.localeCompare(a.id)
              : b.created_at.localeCompare(a.created_at),
          )
          .slice(rangeFrom, rangeTo + 1);
        resolve({ data: rows, error: null });
      };
      return chain;
    },
  },
}));

vi.mock("./debbyApi", () => ({ askDebby: vi.fn(), askDebbyStream: vi.fn() }));

const mockAskDebby = askDebby as unknown as Mock;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function okReply(overrides: Partial<DebbyReplyState>): DebbyReplyState {
  return {
    kind: "ok",
    text: "Hello! How can I help?",
    tone: "normal",
    showRetry: false,
    limitReached: false,
    chatId: null,
    title: null,
    ...overrides,
  };
}

function renderChat(initialChatId: string | null, onReply = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const hook = renderHook(({ chatId }) => useDebbyChat(chatId, onReply), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
    initialProps: { chatId: initialChatId },
  });
  return { ...hook, onReply };
}

const texts = (hook: { current: { items: { text: string }[] } }) =>
  hook.current.items.map((item) => item.text);

beforeEach(() => {
  mockAskDebby.mockReset();
});

describe("useDebbyChat switching chats", () => {
  it("switching from an open chat to a new chat clears the messages", async () => {
    historyRows["chat-a"] = [
      {
        id: "m1",
        role: "user",
        content: "Old question",
        safety_triggered: false,
        created_at: "2026-11-28T09:00:00Z",
      },
      {
        id: "m2",
        role: "assistant",
        content: "Old answer",
        safety_triggered: false,
        created_at: "2026-11-28T09:01:00Z",
      },
    ];
    const hook = renderChat("chat-a");
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));
    expect(texts(hook.result)).toContain("Old question");
    expect(texts(hook.result)).toContain("Old answer");

    hook.rerender({ chatId: null });
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));
    expect(texts(hook.result)).not.toContain("Old question");
    expect(texts(hook.result)).not.toContain("Old answer");
  });

  it("the first reply changing the address keeps the messages, and later sends reuse the created chat", async () => {
    const hook = renderChat(null);
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));

    // What the function saved before replying.
    historyRows["chat-new"] = [
      {
        id: "m1",
        role: "user",
        content: "Hello Debby",
        safety_triggered: false,
        created_at: "2026-11-28T10:00:00Z",
      },
      {
        id: "m2",
        role: "assistant",
        content: "Hello! How can I help?",
        safety_triggered: false,
        created_at: "2026-11-28T10:00:01Z",
      },
    ];
    const reply = deferred<DebbyReplyState>();
    mockAskDebby.mockReturnValueOnce(reply.promise);
    act(() => {
      expect(hook.result.current.send("Hello Debby")).toBe(true);
    });
    expect(mockAskDebby).toHaveBeenCalledWith("Hello Debby", null);
    expect(texts(hook.result)).toContain("Hello Debby");

    await act(async () => {
      reply.resolve(okReply({ chatId: "chat-new", title: "New chat" }));
    });
    expect(texts(hook.result)).toContain("Hello! How can I help?");

    // A message sent while the address is still /debby reuses the chat the
    // first reply created — it must not start a second new chat.
    const second = deferred<DebbyReplyState>();
    mockAskDebby.mockReturnValueOnce(second.promise);
    act(() => {
      expect(hook.result.current.send("Second message")).toBe(true);
    });
    expect(mockAskDebby).toHaveBeenCalledWith("Second message", "chat-new");
    await act(async () => {
      second.resolve(okReply({ text: "Second answer", chatId: "chat-new" }));
    });
    expect(texts(hook.result)).toContain("Second answer");

    // What the function saved by now.
    historyRows["chat-new"] = [
      ...historyRows["chat-new"],
      {
        id: "m3",
        role: "user",
        content: "Second message",
        safety_triggered: false,
        created_at: "2026-11-28T10:01:00Z",
      },
      {
        id: "m4",
        role: "assistant",
        content: "Second answer",
        safety_triggered: false,
        created_at: "2026-11-28T10:01:01Z",
      },
    ];

    // The page moves the address to /debby/chat-new: the messages stay,
    // and none shows twice.
    hook.rerender({ chatId: "chat-new" });
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));
    expect(texts(hook.result)).toContain("Hello Debby");
    expect(texts(hook.result)).toContain("Hello! How can I help?");
    expect(texts(hook.result)).toContain("Second message");
    expect(texts(hook.result)).toContain("Second answer");
    expect(texts(hook.result).filter((text) => text === "Hello Debby")).toHaveLength(1);
    expect(texts(hook.result).filter((text) => text === "Hello! How can I help?")).toHaveLength(1);
  });

  it("a late reply is ignored after switching chats", async () => {
    historyRows["chat-a"] = [
      {
        id: "m1",
        role: "user",
        content: "Old question",
        safety_triggered: false,
        created_at: "2026-11-28T09:00:00Z",
      },
    ];
    historyRows["chat-b"] = [
      {
        id: "m2",
        role: "user",
        content: "Question in B",
        safety_triggered: false,
        created_at: "2026-11-28T09:05:00Z",
      },
      {
        id: "m3",
        role: "assistant",
        content: "Answer in B",
        safety_triggered: false,
        created_at: "2026-11-28T09:06:00Z",
      },
    ];
    const onReply = vi.fn();
    const hook = renderChat("chat-a", onReply);
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));

    const reply = deferred<DebbyReplyState>();
    mockAskDebby.mockReturnValueOnce(reply.promise);
    act(() => {
      expect(hook.result.current.send("New question in chat-a")).toBe(true);
    });
    expect(texts(hook.result)).toContain("New question in chat-a");

    // She switches to chat B while Debby's reply is still loading.
    hook.rerender({ chatId: "chat-b" });
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));
    expect(texts(hook.result)).toContain("Question in B");
    expect(texts(hook.result)).not.toContain("New question in chat-a");
    // The new chat is usable right away, not stuck loading.
    expect(hook.result.current.sending).toBe(false);

    // The late reply for chat-a arrives: it must not appear in chat B.
    await act(async () => {
      reply.resolve(okReply({ text: "Late answer for chat-a", chatId: "chat-a" }));
    });
    expect(texts(hook.result)).not.toContain("Late answer for chat-a");
    expect(texts(hook.result)).toContain("Question in B");
    expect(hook.result.current.sending).toBe(false);
    // The menu list still hears about it, so chat-a moves to the top there.
    expect(onReply).toHaveBeenCalledWith(expect.objectContaining({ chatId: "chat-a" }), false);
  });

  it("loadEarlier appends the next older page", async () => {
    historyRows["chat-long"] = Array.from({ length: 52 }, (_, index) => ({
      id: `m${index}`,
      role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
      content: `Message ${index}`,
      safety_triggered: false,
      created_at: new Date(Date.UTC(2026, 10, 28, 9, index)).toISOString(),
    }));
    const hook = renderChat("chat-long");
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));
    expect(hook.result.current.items).toHaveLength(50);
    expect(texts(hook.result)[0]).toBe("Message 2");
    expect(hook.result.current.canLoadEarlier).toBe(true);

    act(() => {
      hook.result.current.loadEarlier();
    });
    await waitFor(() => expect(hook.result.current.items).toHaveLength(52));
    expect(texts(hook.result)[0]).toBe("Message 0");
    expect(texts(hook.result)[51]).toBe("Message 51");
    expect(hook.result.current.canLoadEarlier).toBe(false);
    expect(hook.result.current.loadingEarlier).toBe(false);
    expect(hook.result.current.loadEarlierFailed).toBe(false);
  });
});
