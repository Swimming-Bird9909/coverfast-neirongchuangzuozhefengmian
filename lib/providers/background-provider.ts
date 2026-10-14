import type { PlanId, PlatformId, Quality, StyleId } from "@/lib/types";

/** fal.ai 上的 Qwen-Image 原版端点。浏览器不应直接调用。 */
export const FAL_QWEN_MODEL = "fal-ai/qwen-image";

export const LOCAL_TEMPLATE_PROVIDER_ID = "local-template" as const;
export const FAL_QWEN_PROVIDER_ID = "fal-qwen" as const;

export type BackgroundProviderId =
  | typeof LOCAL_TEMPLATE_PROVIDER_ID
  | typeof FAL_QWEN_PROVIDER_ID;

export interface BackgroundRequest {
  topic: string;
  styleId: StyleId;
  platformId: PlatformId;
  quality: Quality;
  brandColor?: string;
  plan: PlanId;
}

export interface BackgroundCapabilities {
  textToImage: boolean;
  imageToImage: boolean;
  maxEdge: number;
}

export type BackgroundFallbackReason =
  | "missing_key"
  | "vendor_credits"
  | "vendor_error"
  | "timeout"
  | "rate_limit"
  | "moderation"
  | "user_image";

export interface BackgroundSubmitResult {
  provider: BackgroundProviderId;
  requestId?: string;
  fallback?: boolean;
  reason?: BackgroundFallbackReason;
}

export type BackgroundJobState =
  | "queued"
  | "generating"
  | "moderating"
  | "ready"
  | "failed";

export interface BackgroundStatus {
  provider: BackgroundProviderId;
  status: BackgroundJobState;
  model?: string;
  seed?: number;
  width?: number;
  height?: number;
  moderation?: "passed" | "blocked" | "skipped";
  fallback?: boolean;
  reason?: BackgroundFallbackReason;
  /** 同源代理路径，可写入本地作品；不要写入供应商原图或密钥。 */
  backgroundPath?: string;
}

export interface BackgroundProvider {
  id: BackgroundProviderId;
  estimateCostUsd(input: BackgroundRequest): number;
  capabilities(): BackgroundCapabilities;
  submit(input: BackgroundRequest): Promise<BackgroundSubmitResult>;
  getStatus(requestId: string): Promise<BackgroundStatus>;
  cancel(requestId: string): Promise<void>;
}

/** 约 1MP，宽高为 8 的倍数，导出时再按平台画布裁切。 */
export function backgroundImageSize(platformId: PlatformId): {
  width: number;
  height: number;
  preset: "portrait_4_3" | "portrait_16_9" | "landscape_16_9";
} {
  switch (platformId) {
    case "xiaohongshu":
      return { width: 864, height: 1152, preset: "portrait_4_3" };
    case "shortvideo":
      return { width: 768, height: 1344, preset: "portrait_16_9" };
    case "wechat":
      return { width: 1536, height: 656, preset: "landscape_16_9" };
    case "thumbnail":
      return { width: 1280, height: 720, preset: "landscape_16_9" };
    default:
      return { width: 864, height: 1152, preset: "portrait_4_3" };
  }
}

export function estimateQwenCostUsd(platformId: PlatformId): number {
  const size = backgroundImageSize(platformId);
  const megapixels = (size.width * size.height) / 1_000_000;
  return Math.round(megapixels * 0.02 * 10_000) / 10_000;
}
