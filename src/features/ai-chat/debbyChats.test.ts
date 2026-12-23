import { describe, expect, it } from "vitest";

import { debbyEntryAction } from "./debbyChats";

describe("debbyEntryAction", () => {
  it("tapping Debby while already on a Debby screen does nothing", () => {
    expect(debbyEntryAction("/debby", "chat-1")).toEqual({ kind: "stay" });
    expect(debbyEntryAction("/debby/abc-123", "chat-1")).toEqual({ kind: "stay" });
    expect(debbyEntryAction("/debby", null)).toEqual({ kind: "stay" });
  });

  it("from another screen it reopens her most recent chat", () => {
    expect(debbyEntryAction("/home", "chat-1")).toEqual({
      kind: "open-chat",
      chatId: "chat-1",
    });
    expect(debbyEntryAction("/daily", "chat-1")).toEqual({
      kind: "open-chat",
      chatId: "chat-1",
    });
    expect(debbyEntryAction("/profile", "chat-1")).toEqual({
      kind: "open-chat",
      chatId: "chat-1",
    });
    expect(debbyEntryAction("/community", "chat-1")).toEqual({
      kind: "open-chat",
      chatId: "chat-1",
    });
  });

  it("with no chats yet it opens a new empty chat", () => {
    expect(debbyEntryAction("/home", null)).toEqual({ kind: "new-chat" });
    expect(debbyEntryAction("/daily", null)).toEqual({ kind: "new-chat" });
  });

  it("a failed latest chat lookup opens a new empty chat", () => {
    // fetchLatestChatId returns null on error, same as having no chats.
    expect(debbyEntryAction("/profile", null)).toEqual({ kind: "new-chat" });
  });
});
