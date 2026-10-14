import { generationImage, isFalRequestId } from "@/lib/server/fal-qwen";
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
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const image = await generationImage(id);
  if (!image) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return new NextResponse(Buffer.from(image.bytes), {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
