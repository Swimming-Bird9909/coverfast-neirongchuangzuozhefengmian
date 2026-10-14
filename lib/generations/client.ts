import { appError } from "@/lib/app-error";
import type { PlanId, PlatformId, Quality, StyleId } from "@/lib/types";

const POLL_MS = 1500;
const BUDGET_MS = 55_000;

export interface BackgroundImage {
  kind: "image";
  id: string;
  path: string;
  model: string;
  seed?: number;
  width?: number;
  height?: number;
}

export interface BackgroundFallback {
  kind: "fallback";
  reason: string;
}

export type BackgroundOutcome = BackgroundImage | BackgroundFallback;

interface StartBody {
  status?: string;
  id?: string;
  provider?: string;
  model?: string;
  fallback?: boolean;
  reason?: string;
  error?: string;
  cost?: number;
  backgroundPath?: string;
  seed?: number;
  width?: number;
  height?: number;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function imageFrom(body: StartBody, id: string): BackgroundImage | null {
  if (body.status !== "ready" || !body.backgroundPath) return null;
  return {
    kind: "image",
    id,
    path: body.backgroundPath,
    model: body.model || "fal-ai/qwen-image",
    seed: body.seed,
    width: body.width,
    height: body.height,
  };
}

export async function obtainBackground(input: {
  userId: string;
  plan: PlanId;
  credits: number;
  topic: string;
  styleId: StyleId;
  platformId: PlatformId;
  quality: Quality;
  batch?: boolean;
  mode: "text" | "image";
  brandColor?: string;
}): Promise<BackgroundOutcome> {
  let response: Response;
  try {
    response = await fetch("/api/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    return { kind: "fallback", reason: "vendor_error" };
  }

  const body = (await response.json().catch(() => null)) as StartBody | null;
  if (!body) return { kind: "fallback", reason: "vendor_error" };
  if (response.status === 422 && body.error === "unsafe") throw appError("unsafe");
  if (response.status === 402 && body.error === "credits") {
    throw appError("credits", body.cost);
  }
  if (!response.ok && response.status !== 202) {
    return { kind: "fallback", reason: body.reason || "vendor_error" };
  }
  if (body.fallback || body.provider === "local-template") {
    return { kind: "fallback", reason: body.reason || "fallback" };
  }
  const immediate = body.id ? imageFrom(body, body.id) : null;
  if (immediate) return immediate;
  if (!body.id) return { kind: "fallback", reason: "vendor_error" };

  const started = Date.now();
  while (Date.now() - started < BUDGET_MS) {
    await wait(POLL_MS);
    let statusResponse: Response;
    try {
      statusResponse = await fetch(`/api/generations/${body.id}`);
    } catch {
      continue;
    }
    if (!statusResponse.ok) continue;
    const status = (await statusResponse.json().catch(() => null)) as StartBody | null;
    if (!status) continue;
    const ready = imageFrom(status, body.id);
    if (ready) return ready;
    if (status.status === "failed" || status.fallback) {
      return { kind: "fallback", reason: status.reason || "vendor_error" };
    }
  }

  void fetch(`/api/generations/${body.id}`, { method: "DELETE" }).catch(() => undefined);
  return { kind: "fallback", reason: "timeout" };
}
