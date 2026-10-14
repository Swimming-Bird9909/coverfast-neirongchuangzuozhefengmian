import { createHmac, timingSafeEqual } from "node:crypto";
import type { PlanId } from "@/lib/types";

const WINDOW_MS = 60 * 60 * 1000;

const HOURLY_LIMIT: Record<PlanId, number> = {
  free: 6,
  creator: 24,
  pro: 48,
};

const memory = new Map<string, number[]>();

export function rateSecret(): string {
  return (
    process.env.COVERFAST_RATE_SECRET?.trim() ||
    process.env.FAL_KEY?.trim() ||
    "coverfast-rate-v1"
  );
}

export function readRateStamps(raw: string | undefined, secret: string): number[] {
  if (!raw) return [];
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return [];
  const payload = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const actual = Buffer.from(sig);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return [];
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is number => typeof item === "number" && Number.isFinite(item))
      .slice(-48);
  } catch {
    return [];
  }
}

export function signRateStamps(stamps: number[], secret: string): string {
  const payload = Buffer.from(JSON.stringify(stamps.slice(-48))).toString("base64url");
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function takeRateSlot(input: {
  userId: string;
  plan: PlanId;
  cookieStamps: number[];
  now?: number;
}): { ok: boolean; stamps: number[] } {
  const now = input.now ?? Date.now();
  const start = now - WINDOW_MS;
  const remembered = memory.get(input.userId) ?? [];
  const merged = [...input.cookieStamps, ...remembered]
    .filter((stamp) => stamp >= start && stamp <= now + 1_000)
    .sort((a, b) => a - b);
  const unique: number[] = [];
  for (const stamp of merged) {
    if (unique.length === 0 || stamp - unique[unique.length - 1] > 500) unique.push(stamp);
  }
  const limit = HOURLY_LIMIT[input.plan] ?? HOURLY_LIMIT.free;
  if (unique.length >= limit) return { ok: false, stamps: unique };
  if (unique.length > 0 && now - unique[unique.length - 1] < 2_000) {
    return { ok: false, stamps: unique };
  }
  const next = [...unique, now].slice(-48);
  memory.set(input.userId, next);
  if (memory.size > 4_000) {
    const oldest = memory.keys().next().value;
    if (oldest) memory.delete(oldest);
  }
  return { ok: true, stamps: next };
}

export const RATE_COOKIE = "cf_gen_rl";
