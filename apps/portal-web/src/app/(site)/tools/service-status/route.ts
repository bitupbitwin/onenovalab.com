import { integrationStatus, type ServiceTool } from "@/features/integrations/services";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug");
  if (!["markitdown", "auto-editor", "actual-budget", "mealie"].includes(slug || ""))
    return Response.json({ ready: false }, { status: 404 });
  return Response.json(await integrationStatus(slug as ServiceTool), { headers: { "Cache-Control": "no-store" } });
}
