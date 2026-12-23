import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_tabs/debby")({
  head: () => ({
    meta: [
      { title: "Ask Debby | Mamagist" },
      { name: "description", content: "Ask Debby, your Mamagist pregnancy assistant." },
      { property: "og:title", content: "Ask Debby | Mamagist" },
      { property: "og:description", content: "Ask Debby, your Mamagist pregnancy assistant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <Outlet />,
});
