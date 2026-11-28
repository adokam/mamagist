// Which chat a Debby view belongs to, and when switching chats must start
// it clean. Pure functions, so they are easy to test.
//
// The screen state for one chat — its messages, input text, loading, error
// and limit state, scroll position — belongs to that chat only. Tapping New
// chat or choosing another chat must fully reset the view. The one change
// that is NOT a switch is the first reply of a new chat moving the address
// from /debby to /debby/:chatId: the view keeps its messages then, as the
// same messages come back from history (the function saved them before
// replying).

/**
 * True when the address change is the first reply of a new chat moving to
 * the address of the chat it just created — not a switch, so the view keeps
 * its messages. Every other change of chat is a switch.
 */
export function isFirstReplyMove(
  prevChatId: string | null,
  nextChatId: string | null,
  createdChatId: string | null,
): boolean {
  return (
    prevChatId === null &&
    nextChatId !== null &&
    createdChatId !== null &&
    nextChatId === createdChatId
  );
}

/** True when changing from one chat to another must fully reset the view. */
export function shouldResetChatView(
  prevChatId: string | null,
  nextChatId: string | null,
  createdChatId: string | null,
): boolean {
  if (prevChatId === nextChatId) return false;
  return !isFirstReplyMove(prevChatId, nextChatId, createdChatId);
}

/**
 * The chat a send belongs to: the open chat, or the chat the first reply
 * already created for a new chat, before the address has changed to it.
 * Using this for every send means one new chat is created for the first
 * message only — a message sent while the first reply is still on its way
 * reuses the created chat id instead of starting a second new chat.
 */
export function effectiveSendChatId(
  chatId: string | null,
  createdChatId: string | null,
): string | null {
  return chatId ?? createdChatId;
}

/**
 * True when a reply may still touch the open chat's view: it was sent from
 * the chat the view belongs to, and the view has not been reset since it
 * was sent. The view belongs to the open chat — or, for a new chat whose
 * first reply already created one, to that created chat, before the address
 * has changed to it. A reply that arrives after she switched chats, or
 * after she reset this view, must not appear there — it is saved in the
 * chat it was sent from, and she sees it when she opens that chat.
 */
export function shouldApplyReply(
  sentFromChatId: string | null,
  openChatId: string | null,
  generationAtSend: number,
  currentGeneration: number,
): boolean {
  return generationAtSend === currentGeneration && sentFromChatId === openChatId;
}
