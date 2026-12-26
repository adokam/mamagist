import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

function makeRouter(path: string) {
  return createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

describe("App routing", () => {
  it("sends / to /home", async () => {
    const router = makeRouter("/");
    await router.load();
    expect(router.state.location.pathname).toBe("/home");
  });

  it("sends unknown addresses to /home", async () => {
    const router = makeRouter("/no-such-page");
    await router.load();
    expect(router.state.location.pathname).toBe("/home");
  });

  it.each([
    "/home",
    "/debby",
    "/community",
    "/daily",
    "/profile",
    "/login",
    "/signup",
    "/signup/period",
    "/signup/details",
    "/pregnancy-date",
    "/install",
    "/settings",
    "/forgot-password",
    "/reset-password",
    "/terms",
    "/privacy",
  ])("has a page at %s", (path) => {
    const router = makeRouter(path);
    const leaf = router.matchRoutes(path).at(-1)?.routeId;
    expect(leaf).not.toBe("/$");
    expect(leaf).not.toBe("__root__");
  });

  it("opens a saved chat at /debby/<id> with that chat id", () => {
    const router = makeRouter("/debby/chat-123");
    const leaf = router.matchRoutes("/debby/chat-123").at(-1);
    expect(leaf?.routeId).toBe("/_tabs/debby/$chatId");
    expect(leaf?.params).toEqual({ chatId: "chat-123" });
  });

  it.each([
    "/community?tab=friends",
    "/community?tab=circles&circles=discover",
    "/community?tab=circles&circle=daily-help&circleTab=members",
    "/community?tab=chat&chat=chat-1",
    "/community?tab=notifications",
    "/community?tab=saved",
    "/profile",
    "/profile?view=menu",
    "/profile?view=helper",
    "/profile?view=close-friends",
    "/settings",
    "/daily",
    "/tools/kick-counter",
  ])("refresh address %s stays on its route", async (path) => {
    const router = makeRouter(path);
    await router.load();
    expect(router.state.location.pathname).toBe(path.split("?")[0]);
    expect(router.state.location.searchStr).toBe(
      path.includes("?") ? `?${path.split("?")[1]}` : "",
    );
  });

  it("opens a new chat at /debby", () => {
    const router = makeRouter("/debby");
    const leaf = router.matchRoutes("/debby").at(-1);
    expect(leaf?.routeId).toBe("/_tabs/debby/");
  });
});
