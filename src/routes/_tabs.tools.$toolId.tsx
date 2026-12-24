import { createFileRoute } from "@tanstack/react-router";
import { ToolsPage } from "@/features/tools/ToolsPage";
import { isToolId } from "@/features/tools/tools";

export const Route = createFileRoute("/_tabs/tools/$toolId")({
  head: () => ({ meta: [{ title: "Tools | Mamagist" }, { name: "description", content: "Simple mother tools saved on your phone." }] }),
  component: ToolRoute,
});
function ToolRoute() {
  const { toolId } = Route.useParams();
  return isToolId(toolId) ? <ToolsPage toolId={toolId} /> : <main className="page-shell"><h1 className="text-[28px] font-extrabold">Tool not found</h1></main>;
}
