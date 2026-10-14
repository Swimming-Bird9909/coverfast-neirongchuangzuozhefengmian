import { cancelGeneration, readGeneration } from "@/lib/server/generation-service";
import { isFalRequestId } from "@/lib/server/fal-qwen";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isFalRequestId(id)) {
    return NextResponse.json(
      { status: "failed", fallback: true, reason: "vendor_error", provider: "fal-qwen" },
      { status: 200 }
    );
  }
  const result = await readGeneration(id);
  return NextResponse.json(result.body, { status: result.status });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (isFalRequestId(id)) await cancelGeneration(id);
  return NextResponse.json({ ok: true });
}
