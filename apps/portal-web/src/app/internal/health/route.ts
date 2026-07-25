/**
 * 容器健康探针。仅供 Docker healthcheck 使用（容器内 localhost）。
 * Nginx 对 /internal/ 一律 deny，外部不可达（ADR-0006）。
 */
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ status: 'healthy' });
}
