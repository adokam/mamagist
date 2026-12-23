// Opening Debby from outside a Debby screen: the bottom bar tab and the
// Home Ask Debby card. Both reopen her most recent chat when one exists,
// so coming back to the app continues the conversation. The lookup runs
// before navigating, so she never sees a flash of the new chat greeting.
// No chat yet, or a failed lookup, opens a new empty chat as before.
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useRef, useState } from "react";

import { useAuth } from "@/features/auth/AuthProvider";

import { debbyEntryAction, fetchLatestChatId } from "./debbyChats";

export function useOpenDebby(currentPath: string) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const openingRef = useRef(false);

  const openDebby = useCallback(() => {
    if (openingRef.current) return;
    if (debbyEntryAction(currentPath, null).kind === "stay") return;
    openingRef.current = true;
    setOpening(true);
    void fetchLatestChatId(user?.id ?? "")
      .then((latestChatId) => {
        const action = debbyEntryAction(currentPath, latestChatId);
        if (action.kind === "open-chat") {
          return navigate({ to: "/debby/$chatId", params: { chatId: action.chatId } });
        }
        if (action.kind === "new-chat") return navigate({ to: "/debby" });
        return undefined;
      })
      .finally(() => {
        openingRef.current = false;
        setOpening(false);
      });
  }, [currentPath, navigate, user?.id]);

  return { openDebby, opening } as const;
}
