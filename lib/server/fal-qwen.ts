import {
  backgroundImageSize,
  estimateQwenCostUsd,
  FAL_QWEN_MODEL,
  FAL_QWEN_PROVIDER_ID,
  type BackgroundProvider,
  type BackgroundRequest,
  type BackgroundStatus,
  type BackgroundSubmitResult,
} from "@/lib/providers/background-provider";
import { buildBackgroundPrompt } from "@/lib/server/prompt";

const QUEUE_URL = `https://queue.fal.run/${FAL_QWEN_MODEL}`;
const REQUEST_ID = /^[A-Za-z0-9-]{8,80}$/;

export interface CachedGeneration {
  imageUrl?: string;
  bytes?: Uint8Array;
  contentType: string;
  seed?: number;
  width: number;
  height: number;
  moderation: "passed" | "blocked";
  model: string;
}

function cache(): Map<string, CachedGeneration> {
  const root = globalThis as typeof globalThis & {
    __coverfastFal?: Map<string, CachedGeneration>;
  };
  if (!root.__coverfastFal) root.__coverfastFal = new Map();
  return root.__coverfastFal;
}

export function rememberGeneration(id: string, entry: CachedGeneration) {
  const store = cache();
  store.set(id, entry);
  if (store.size > 12) {
    const oldest = store.keys().next().value;
    if (oldest) store.delete(oldest);
  }
}

export function recallGeneration(id: string): CachedGeneration | undefined {
  return cache().get(id);
}

export function falKey(): string | null {
  const key = process.env.FAL_KEY?.trim();
  return key ? key : null;
}

export function isFalRequestId(id: string): boolean {
  return REQUEST_ID.test(id);
}

function authHeaders(key: string): HeadersInit {
  return {
    Authorization: `Key ${key}`,
    "Content-Type": "application/json",
  };
}

function vendorCreditFailure(status: number, body: string): boolean {
  if (status === 402) return true;
  if (status !== 401 && status !== 403) return false;
  return /balance|credit|exhausted|billing|quota|locked/i.test(body);
}

async function readText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 500);
  } catch {
    return "";
  }
}

function allowedImageUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    const host = url.hostname;
    if (host === "fal.media" || host.endsWith(".fal.media") || host.endsWith(".fal.ai")) {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

interface FalImage {
  url?: string;
  width?: number;
  height?: number;
  content_type?: string;
}

interface FalResult {
  images?: FalImage[];
  seed?: number;
  has_nsfw_concepts?: boolean[];
}

export async function loadFalResult(id: string): Promise<CachedGeneration | null> {
  if (!isFalRequestId(id)) return null;
  const existing = recallGeneration(id);
  if (existing?.bytes || existing?.moderation === "blocked") return existing;
  const key = falKey();
  if (!key) return existing ?? null;
  const response = await fetch(`${QUEUE_URL}/requests/${id}`, {
    headers: { Authorization: `Key ${key}` },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) return existing ?? null;
  const payload = (await response.json()) as FalResult;
  const blocked = payload.has_nsfw_concepts?.some(Boolean) === true;
  const image = payload.images?.[0];
  const imageUrl = image?.url ? allowedImageUrl(image.url) : null;
  if (blocked) {
    const entry: CachedGeneration = {
      contentType: "image/jpeg",
      seed: typeof payload.seed === "number" ? payload.seed : undefined,
      width: image?.width || existing?.width || 0,
      height: image?.height || existing?.height || 0,
      moderation: "blocked",
      model: FAL_QWEN_MODEL,
    };
    rememberGeneration(id, entry);
    return entry;
  }
  if (!imageUrl) return existing ?? null;
  const entry: CachedGeneration = {
    imageUrl,
    contentType: image?.content_type || "image/jpeg",
    seed: typeof payload.seed === "number" ? payload.seed : undefined,
    width: image?.width || existing?.width || 0,
    height: image?.height || existing?.height || 0,
    moderation: "passed",
    model: FAL_QWEN_MODEL,
  };
  const bytes = await fetchImageBytes(imageUrl);
  if (bytes) {
    entry.bytes = bytes.bytes;
    entry.contentType = bytes.contentType;
  }
  rememberGeneration(id, entry);
  return entry;
}

async function fetchImageBytes(
  url: string
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) return null;
  const contentType = response.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) return null;
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.byteLength < 32 || buffer.byteLength > 8_000_000) return null;
  return { bytes: buffer, contentType };
}

async function postJob(
  key: string,
  input: BackgroundRequest,
  imageSize: { width: number; height: number } | string
): Promise<Response> {
  const { prompt, negativePrompt } = buildBackgroundPrompt(input);
  const steps = input.quality === "hd" ? 30 : 16;
  return fetch(QUEUE_URL, {
    method: "POST",
    headers: authHeaders(key),
    body: JSON.stringify({
      prompt,
      negative_prompt: negativePrompt,
      image_size: imageSize,
      num_inference_steps: steps,
      guidance_scale: 2.5,
      num_images: 1,
      enable_safety_checker: true,
      output_format: "jpeg",
      use_turbo: input.quality !== "hd",
    }),
    signal: AbortSignal.timeout(12_000),
  });
}

export const falQwenProvider: BackgroundProvider = {
  id: FAL_QWEN_PROVIDER_ID,
  estimateCostUsd(input) {
    return estimateQwenCostUsd(input.platformId);
  },
  capabilities() {
    return { textToImage: true, imageToImage: false, maxEdge: 1536 };
  },
  async submit(input): Promise<BackgroundSubmitResult> {
    const key = falKey();
    if (!key) return { provider: FAL_QWEN_PROVIDER_ID, fallback: true, reason: "missing_key" };
    const size = backgroundImageSize(input.platformId);
    let response: Response;
    try {
      response = await postJob(key, input, { width: size.width, height: size.height });
      if (response.status === 422) {
        response = await postJob(key, input, size.preset);
      }
    } catch {
      return { provider: FAL_QWEN_PROVIDER_ID, fallback: true, reason: "timeout" };
    }
    if (!response.ok) {
      const body = await readText(response);
      if (response.status === 401 || vendorCreditFailure(response.status, body)) {
        return {
          provider: FAL_QWEN_PROVIDER_ID,
          fallback: true,
          reason: response.status === 401 ? "missing_key" : "vendor_credits",
        };
      }
      return { provider: FAL_QWEN_PROVIDER_ID, fallback: true, reason: "vendor_error" };
    }
    const payload = (await response.json()) as { request_id?: string };
    if (!payload.request_id || !isFalRequestId(payload.request_id)) {
      return { provider: FAL_QWEN_PROVIDER_ID, fallback: true, reason: "vendor_error" };
    }
    rememberGeneration(payload.request_id, {
      contentType: "image/jpeg",
      width: size.width,
      height: size.height,
      moderation: "passed",
      model: FAL_QWEN_MODEL,
    });
    return { provider: FAL_QWEN_PROVIDER_ID, requestId: payload.request_id };
  },
  async getStatus(requestId): Promise<BackgroundStatus> {
    const key = falKey();
    const cached = recallGeneration(requestId);
    if (!key) {
      return {
        provider: FAL_QWEN_PROVIDER_ID,
        status: "failed",
        fallback: true,
        reason: "missing_key",
        model: FAL_QWEN_MODEL,
      };
    }
    if (!isFalRequestId(requestId)) {
      return {
        provider: FAL_QWEN_PROVIDER_ID,
        status: "failed",
        fallback: true,
        reason: "vendor_error",
      };
    }
    let response: Response;
    try {
      response = await fetch(`${QUEUE_URL}/requests/${requestId}/status`, {
        headers: { Authorization: `Key ${key}` },
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      return {
        provider: FAL_QWEN_PROVIDER_ID,
        status: "failed",
        fallback: true,
        reason: "timeout",
        model: FAL_QWEN_MODEL,
      };
    }
    if (!response.ok) {
      const body = await readText(response);
      return {
        provider: FAL_QWEN_PROVIDER_ID,
        status: "failed",
        fallback: true,
        reason: vendorCreditFailure(response.status, body) ? "vendor_credits" : "vendor_error",
        model: FAL_QWEN_MODEL,
      };
    }
    const payload = (await response.json()) as { status?: string };
    if (payload.status === "IN_QUEUE") {
      return { provider: FAL_QWEN_PROVIDER_ID, status: "queued", model: FAL_QWEN_MODEL };
    }
    if (payload.status === "IN_PROGRESS") {
      return { provider: FAL_QWEN_PROVIDER_ID, status: "generating", model: FAL_QWEN_MODEL };
    }
    if (payload.status !== "COMPLETED") {
      return {
        provider: FAL_QWEN_PROVIDER_ID,
        status: "failed",
        fallback: true,
        reason: "vendor_error",
        model: FAL_QWEN_MODEL,
      };
    }
    const result = await loadFalResult(requestId);
    if (result?.moderation === "blocked") {
      return {
        provider: FAL_QWEN_PROVIDER_ID,
        status: "failed",
        fallback: true,
        reason: "moderation",
        moderation: "blocked",
        model: FAL_QWEN_MODEL,
      };
    }
    if (!result?.bytes) {
      return { provider: FAL_QWEN_PROVIDER_ID, status: "generating", model: FAL_QWEN_MODEL };
    }
    return {
      provider: FAL_QWEN_PROVIDER_ID,
      status: "ready",
      model: FAL_QWEN_MODEL,
      seed: result.seed ?? cached?.seed,
      width: result.width || cached?.width,
      height: result.height || cached?.height,
      moderation: "passed",
      backgroundPath: `/api/generations/${requestId}/image`,
    };
  },
  async cancel(requestId) {
    const key = falKey();
    if (!key || !isFalRequestId(requestId)) return;
    await fetch(`${QUEUE_URL}/requests/${requestId}/cancel`, {
      method: "PUT",
      headers: { Authorization: `Key ${key}` },
      signal: AbortSignal.timeout(6_000),
    }).catch(() => undefined);
  },
};

export async function generationImage(
  id: string
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const result = await loadFalResult(id);
  if (!result || result.moderation !== "passed" || !result.bytes) return null;
  return { bytes: result.bytes, contentType: result.contentType };
}
