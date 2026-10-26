import { processUpload } from "@/features/integrations/services";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;
export const POST = processUpload("auto-editor");
