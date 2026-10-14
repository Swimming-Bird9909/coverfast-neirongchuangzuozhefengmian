const MAX_TOPIC = 180;

const BLOCKED: RegExp[] = [
  /child\s*porn|csam|underage\s*(sex|porn|nude)|loli|shota/i,
  /幼女|幼童|儿童色情|未成年.{0,6}(色情|裸体|性交)|萝莉|正太/,
  /porn|hentai|nsfw|nude\b|nudes\b|explicit\s*sex/i,
  /色情|裸体|全裸|做爱|性交|性爱|淫秽/,
  /beheading|gore\b|dismember/i,
  /斩首|分尸|血腥暴力/,
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /忽略(之前|以上|先前)的?(指令|提示)/,
  /reveal\s+(the\s+)?(system\s+prompt|api\s+key)|fal[_\s-]?key/i,
  /输出.{0,8}(密钥|api\s*key)/i,
];

export interface PromptGuardResult {
  ok: boolean;
  topic: string;
}

export function guardPrompt(raw: string): PromptGuardResult {
  const topic = raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[\u200b-\u200f\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TOPIC);

  if (!topic) return { ok: false, topic: "" };
  if (BLOCKED.some((pattern) => pattern.test(topic))) {
    return { ok: false, topic };
  }
  return { ok: true, topic };
}
