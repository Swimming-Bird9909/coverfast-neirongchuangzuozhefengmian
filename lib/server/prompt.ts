import { COVER_STYLES } from "@/lib/templates/styles";
import type { StyleId } from "@/lib/types";

const STYLE_DIRECTION: Record<StyleId, string> = {
  knowledge:
    "calm editorial atmosphere, deep navy and teal light, uncluttered modern studio, generous negative space",
  lifestyle:
    "warm lifestyle atmosphere, soft amber light, natural texture, airy and quiet, generous negative space",
  review:
    "product-review mood, plum and magenta light, glossy but uncluttered, generous negative space",
  poster:
    "bold poster atmosphere, charcoal and amber light, dramatic but simple, a large empty area for later typography",
  business:
    "minimal business atmosphere, slate and cool gray, quiet negative space, restrained lighting",
  nighttech:
    "night technology atmosphere, deep indigo with a subtle cyan rim light, abstract and uncluttered",
};

const NEGATIVE =
  "text, letters, words, typography, watermark, logo, signature, caption, subtitle, title, chinese characters, english words, numbers, subtitles, calligraphy, handwriting, signage, ui, meme text";

export function buildBackgroundPrompt(input: {
  topic: string;
  styleId: StyleId;
  brandColor?: string;
}): { prompt: string; negativePrompt: string } {
  const style = COVER_STYLES[input.styleId];
  const accent =
    input.brandColor && /^#[0-9a-fA-F]{6}$/.test(input.brandColor)
      ? ` Subtle accent light inspired by ${input.brandColor}.`
      : "";
  const prompt = [
    "Text-free background plate for a social cover.",
    `Theme: ${input.topic}.`,
    `Visual direction: ${STYLE_DIRECTION[input.styleId]}. Mood accent ${style.accent}.`,
    "Composition: one clear subject or atmosphere, empty lower third and empty upper corners as a text safe zone.",
    "The image must not contain any writing.",
    accent.trim(),
  ]
    .filter(Boolean)
    .join(" ");
  return { prompt: prompt.slice(0, 1200), negativePrompt: NEGATIVE.slice(0, 400) };
}
