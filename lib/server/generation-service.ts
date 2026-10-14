import { estimateCredits } from "@/lib/billing/credits";
import {
  FAL_QWEN_MODEL,
  FAL_QWEN_PROVIDER_ID,
  LOCAL_TEMPLATE_PROVIDER_ID,
  type BackgroundFallbackReason,
  type BackgroundRequest,
} from "@/lib/providers/background-provider";
import { falKey, falQwenProvider } from "@/lib/server/fal-qwen";
import {
  rateSecret,
  readRateStamps,
  signRateStamps,
  takeRateSlot,
} from "@/lib/server/rate-limit";
import { guardPrompt } from "@/lib/server/safety";
import type { PlanId, PlatformId, Quality, StyleId } from "@/lib/types";

const STYLES = new Set<StyleId>([
  "knowledge",
  "lifestyle",
  "review",
  "poster",
  "business",
  "nighttech",
]);
const PLATFORMS = new Set<PlatformId>([
  "xiaohongshu",
  "shortvideo",
  "wechat",
  "thumbnail",
]);
const PLANS = new Set<PlanId>(["free", "creator", "pro"]);
const USER_ID = /^[A-Za-z0-9_-]{4,80}$/;

export interface GenerationStartInput {
  userId?: unknown;
  plan?: unknown;
  credits?: unknown;
  topic?: unknown;
  styleId?: unknown;
  platformId?: unknown;
  quality?: unknown;
  batch?: unknown;
  mode?: unknown;
  brandColor?: unknown;
  rateCookie?: string;
}

export interface GenerationHttpResult {
  status: number;
  body: Record<string, unknown>;
  setCookie?: string;
}

function fallback(reason: BackgroundFallbackReason): GenerationHttpResult {
  return {
    status: 200,
    body: {
      status: "ready",
      provider: LOCAL_TEMPLATE_PROVIDER_ID,
      fallback: true,
      reason,
    },
  };
}

function asPlan(value: unknown): PlanId {
  return typeof value === "string" && PLANS.has(value as PlanId) ? (value as PlanId) : "free";
}

export async function startGeneration(
  input: GenerationStartInput
): Promise<GenerationHttpResult> {
  const mode = input.mode === "image" ? "image" : "text";
  const styleId = input.styleId;
  const platformId = input.platformId;
  const quality: Quality = input.quality === "hd" ? "hd" : "standard";
  if (typeof styleId !== "string" || !STYLES.has(styleId as StyleId)) return fallback("vendor_error");
  if (typeof platformId !== "string" || !PLATFORMS.has(platformId as PlatformId)) {
    return fallback("vendor_error");
  }

  const guarded = guardPrompt(typeof input.topic === "string" ? input.topic : "");
  if (!guarded.ok) {
    return { status: 422, body: { error: "unsafe" } };
  }
  if (mode === "image") return fallback("user_image");

  const plan = asPlan(input.plan);
  const cost = estimateCredits({ quality, batch: input.batch === true });
  const credits = typeof input.credits === "number" ? input.credits : Number.NaN;
  if (!Number.isFinite(credits) || credits < cost) {
    return { status: 402, body: { error: "credits", cost } };
  }

  if (!falKey()) return fallback("missing_key");

  const userId = typeof input.userId === "string" && USER_ID.test(input.userId) ? input.userId : "anon";
  const secret = rateSecret();
  const slot = takeRateSlot({
    userId,
    plan,
    cookieStamps: readRateStamps(input.rateCookie, secret),
  });
  if (!slot.ok) return fallback("rate_limit");
  const setCookie = signRateStamps(slot.stamps, secret);

  const request: BackgroundRequest = {
    topic: guarded.topic,
    styleId: styleId as StyleId,
    platformId: platformId as PlatformId,
    quality,
    plan,
    brandColor: typeof input.brandColor === "string" ? input.brandColor : undefined,
  };

  const submitted = await falQwenProvider.submit(request);
  if (submitted.fallback || !submitted.requestId) {
    return { ...fallback(submitted.reason ?? "vendor_error"), setCookie };
  }

  console.info("[generations] queued", {
    provider: FAL_QWEN_PROVIDER_ID,
    model: FAL_QWEN_MODEL,
    estimateUsd: falQwenProvider.estimateCostUsd(request),
  });

  return {
    status: 202,
    setCookie,
    body: {
      status: "queued",
      id: submitted.requestId,
      provider: FAL_QWEN_PROVIDER_ID,
      model: FAL_QWEN_MODEL,
    },
  };
}

export async function readGeneration(id: string): Promise<GenerationHttpResult> {
  const status = await falQwenProvider.getStatus(id);
  return { status: 200, body: { ...status } };
}

export async function cancelGeneration(id: string): Promise<void> {
  await falQwenProvider.cancel(id);
}
