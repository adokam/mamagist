import { createFileRoute } from "@tanstack/react-router";

import { ProfilePage } from "@/features/profile/ProfilePage";

export const Route = createFileRoute("/_tabs/profile")({
  validateSearch: (search: Record<string, unknown>) =>
    ({
      view: ["menu", "pregnancy", "edit-public", "admin", "preview", "helper", "close-friends"].includes(String(search.view))
        ? (search.view as "menu" | "pregnancy" | "edit-public" | "admin" | "preview" | "helper" | "close-friends")
        : undefined,
    }) as { view?: "menu" | "pregnancy" | "edit-public" | "admin" | "preview" | "helper" | "close-friends" },
  head: () => ({
    meta: [
      { title: "Profile | Mamagist" },
      { name: "description", content: "Your Mamagist profile." },
      { property: "og:title", content: "Profile | Mamagist" },
      { property: "og:description", content: "Your Mamagist profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});
