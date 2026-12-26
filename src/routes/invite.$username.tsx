import { createFileRoute } from "@tanstack/react-router";

import { InvitePage } from "@/features/community/InvitePage";

export const Route = createFileRoute("/invite/$username")({
  validateSearch: (search: Record<string, unknown>) => ({
    circle: typeof search.circle === "string" && search.circle ? search.circle : undefined,
  }),
  head: () => ({
    meta: [
      { title: "You are invited | Mamagist" },
      {
        name: "description",
        content:
          "A mother invited you to Mamagist, a safe place for mothers to support each other.",
      },
      { property: "og:title", content: "You are invited to Mamagist" },
      {
        property: "og:description",
        content: "Join Mamagist for pregnancy guidance and mother to mother support.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InviteRoute,
});

function InviteRoute() {
  const { username } = Route.useParams();
  const { circle } = Route.useSearch();
  return <InvitePage username={username} circleSlug={circle} />;
}
