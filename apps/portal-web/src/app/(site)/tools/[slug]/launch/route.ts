import { serviceUrl } from "@/features/integrations/services";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug !== "actual-budget" && slug !== "mealie") return new Response("Not found", { status: 404 });
  const url = serviceUrl(slug);
  if (!url)
    return new Response("独立服务尚未接通。请返回工具页查看状态。", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  return Response.redirect(url, 303);
}
