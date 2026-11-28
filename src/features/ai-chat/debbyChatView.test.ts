import { describe, expect, it } from "vitest";

import {
  effectiveSendChatId,
  isFirstReplyMove,
  shouldApplyReply,
  shouldResetChatView,
} from "./debbyChatView";

describe("shouldResetChatView", () => {
  it("switching from an open chat to a new chat resets the view", () => {
    expect(shouldResetChatView("chat-a", null, null)).toBe(true);
  });

  it("switching from one open chat to another resets the view", () => {
    expect(shouldResetChatView("chat-a", "chat-b", null)).toBe(true);
  });

  it("opening an existing chat from a new chat resets the view", () => {
    expect(shouldResetChatView(null, "chat-a", null)).toBe(true);
  });

  it("staying on the same chat does not reset the view", () => {
    expect(shouldResetChatView("chat-a", "chat-a", null)).toBe(false);
    expect(shouldResetChatView(null, null, null)).toBe(false);
  });
});

describe("isFirstReplyMove", () => {
  it("the first reply changing the address to the created chat keeps the messages", () => {
    expect(isFirstReplyMove(null, "chat-new", "chat-new")).toBe(true);
  });

  it("moving to a different chat than the one just created is a switch", () => {
    expect(isFirstReplyMove(null, "chat-b", "chat-new")).toBe(false);
  });

  it("moving between open chats is never the first reply", () => {
    expect(isFirstReplyMove("chat-a", "chat-b", "chat-b")).toBe(false);
  });

  it("no created chat means no first reply move", () => {
    expect(isFirstReplyMove(null, "chat-a", null)).toBe(false);
  });
});

describe("effectiveSendChatId", () => {
  it("an open chat sends with its own id", () => {
    expect(effectiveSendChatId("chat-a", null)).toBe("chat-a");
    expect(effectiveSendChatId("chat-a", "chat-new")).toBe("chat-a");
  });

  it("a message sent while the first reply is still on its way reuses the created chat id", () => {
    expect(effectiveSendChatId(null, "chat-new")).toBe("chat-new");
  });

  it("the first message of a new chat sends with no chat id", () => {
    expect(effectiveSendChatId(null, null)).toBe(null);
  });
});

describe("shouldApplyReply", () => {
  it("a reply for the still-open chat applies", () => {
    expect(shouldApplyReply("chat-a", "chat-a", 0, 0)).toBe(true);
  });

  it("a reply for a new chat still open applies", () => {
    expect(shouldApplyReply(null, null, 0, 0)).toBe(true);
  });

  it("a late reply is ignored after switching chats", () => {
    expect(shouldApplyReply("chat-a", "chat-b", 0, 0)).toBe(false);
    expect(shouldApplyReply(null, "chat-b", 0, 0)).toBe(false);
  });

  it("a late reply is ignored after the view was reset", () => {
    expect(shouldApplyReply("chat-a", "chat-a", 0, 1)).toBe(false);
    expect(shouldApplyReply(null, null, 0, 1)).toBe(false);
  });
});
