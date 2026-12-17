import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { REPURPOSE_TEMPLATES, type BrandProduct } from './src/data/repurposeTemplates.ts';

class GeminiRouteError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiRouteError(
      503,
      'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableGeminiMessage(raw: string): string {
  let msg = (raw || '').trim();
  for (let i = 0; i < 2; i++) {
    if (msg.startsWith('{')) {
      try {
        const parsed = JSON.parse(msg) as { error?: { message?: string }; message?: string };
        const inner = parsed?.error?.message || parsed?.message;
        if (typeof inner === 'string' && inner.trim()) {
          msg = inner.trim();
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }
  return msg || 'Gemini API request failed.';
}

function handleGeminiError(err: unknown, res: Response) {
  if (err instanceof GeminiRouteError) {
    return res.status(err.status).json({ error: err.message });
  }

  const anyErr = err as { status?: number; statusCode?: number; message?: string };
  const rawMessage = anyErr?.message || 'Gemini API request failed.';
  const cleanMessage = extractReadableGeminiMessage(rawMessage);
  const status = Number(anyErr?.status || anyErr?.statusCode) || 500;

  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return res.status(status === 400 ? 400 : 403).json({
      error: 'Gemini API key error. Please check your GEMINI_API_KEY in Settings > Secrets.',
    });
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      error: 'Gemini API quota or rate limit reached. Please wait a moment or check Settings > Secrets.',
    });
  }

  if (status === 503 || rawMessage.includes('UNAVAILABLE')) {
    return res.status(503).json({
      error: 'Gemini AI is temporarily busy (high demand). Please try regenerating again in a few seconds.',
    });
  }

  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return res.status(404).json({
      error: 'The requested Gemini model is unavailable.',
    });
  }

  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: cleanMessage,
  });
}

const TEXT_MODEL = 'gemini-4-hydrogen';
const FALLBACK_TEXT_MODEL = 'gemini-3.1-flash-lite';

function isTransientModelError(err: unknown): boolean {
  const anyErr = err as { status?: number; statusCode?: number; message?: string };
  const status = Number(anyErr?.status || anyErr?.statusCode) || 0;
  const msg = String(anyErr?.message || '');
  return (
    status === 503 ||
    status === 500 ||
    status === 502 ||
    status === 504 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded')
  );
}

async function generateTextWithRetry(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  try {
    return await ai.models.generateContent({ ...params, model: TEXT_MODEL });
  } catch (firstErr) {
    if (!isTransientModelError(firstErr)) throw firstErr;
    await new Promise((r) => setTimeout(r, 550));
    try {
      return await ai.models.generateContent({ ...params, model: TEXT_MODEL });
    } catch (secondErr) {
      if (!isTransientModelError(secondErr)) throw secondErr;
      // Seamless free-tier fallback model when primary model experiences demand spikes
      return await ai.models.generateContent({ ...params, model: FALLBACK_TEXT_MODEL });
    }
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/gemini/generate-carousel', async (req: Request, res: Response) => {
    try {
      const {
        text,
        slideCount = 6,
        tone = 'Educational & Insightful',
        handle = '@wonderpads',
        brandVoice = '',
        targetAudience = 'Wonder Pads community',
      } = req.body ?? {};

      if (typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Source text passage is required.' });
      }

      const safeSlideCount = Math.min(12, Math.max(3, Number(slideCount) || 6));
      const safeTone = typeof tone === 'string' && tone.trim() ? tone.trim() : 'Educational & Insightful';
      const safeHandle = typeof handle === 'string' && handle.trim() ? handle.trim() : '@wonderpads';
      const safeVoice = typeof brandVoice === 'string' && brandVoice.trim() ? brandVoice.trim() : '';
      const safeAudience =
        typeof targetAudience === 'string' && targetAudience.trim() ? targetAudience.trim() : 'Wonder Pads community';

      const ai = getGeminiClient();

      const prompt = `You are a world-class social media strategist and copywriter.
Convert the following plain text passage into a structured, highly engaging Instagram carousel script (${safeSlideCount} slides).

Tone: ${safeTone}
Handle: ${safeHandle}
Target Audience: ${safeAudience}
${safeVoice ? `Brand Voice Guidance: ${safeVoice}` : ''}

Source passage:
"""
${text}
"""

Requirements:
1. Slide 1 MUST be a viral, scroll-stopping HOOK cover slide. Give it a curious, bold eyebrow tag and a high-converting headline title.
2. Middle slides (${safeSlideCount - 2} slides) should break down the core ideas, steps, key arguments, quotes, or stats logically. Keep text punchy, crisp, and easy to read on a mobile screen.
3. Slide ${safeSlideCount} MUST be a strong Call to Action (CTA) slide encouraging saves, shares, and follows.
4. Highlight 1-3 key emphasis words per slide for visual callouts.
5. Provide a viral Instagram Caption for the post body, complete with hook line, value bullet points, and 5-8 trending relevant hashtags.
6. Provide 3 alternative hook title variations for Slide 1.

Return JSON in this structure:
{
  "title": "Main topic title",
  "slides": [
    {
      "type": "hook|content|quote|stat|cta",
      "eyebrow": "MUST READ / STEP 01 / KEY LESSON",
      "title": "Punchy slide headline",
      "body": "Clear, concise supporting text or bullet points",
      "highlightWords": ["word1", "word2"],
      "statValue": "optional stat e.g. 80% or $100K",
      "statLabel": "optional label",
      "quoteAuthor": "optional author",
      "imagePrompt": "A detailed descriptive prompt for an AI image background matching this slide topic"
    }
  ],
  "caption": "Full Instagram post caption text...",
  "hashtags": ["#productivity", "#creator", "#design"],
  "hookVariations": [
    "Hook variation 1",
    "Hook variation 2",
    "Hook variation 3"
  ]
}`;

      const response = await generateTextWithRetry(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING, description: 'hook, content, quote, stat, or cta' },
                    eyebrow: { type: Type.STRING },
                    title: { type: Type.STRING },
                    body: { type: Type.STRING },
                    highlightWords: { type: Type.ARRAY, items: { type: Type.STRING } },
                    statValue: { type: Type.STRING },
                    statLabel: { type: Type.STRING },
                    quoteAuthor: { type: Type.STRING },
                    imagePrompt: { type: Type.STRING },
                  },
                  required: ['type', 'eyebrow', 'title', 'body'],
                },
              },
              caption: { type: Type.STRING },
              hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
              hookVariations: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['title', 'slides', 'caption', 'hashtags', 'hookVariations'],
          },
        },
      });

      const parsedData = JSON.parse(response.text || '{}');
      const rawSlides = Array.isArray(parsedData.slides) ? parsedData.slides : [];
      const formattedSlides = rawSlides.map((s: Record<string, unknown>, idx: number) => ({
        id: `slide-${idx + 1}-${Date.now()}`,
        slideNumber: idx + 1,
        type:
          typeof s.type === 'string' && s.type
            ? s.type
            : idx === 0
            ? 'hook'
            : idx === rawSlides.length - 1
            ? 'cta'
            : 'content',
        eyebrow: typeof s.eyebrow === 'string' && s.eyebrow ? s.eyebrow : `SLIDE 0${idx + 1}`,
        title: typeof s.title === 'string' ? s.title : '',
        body: typeof s.body === 'string' ? s.body : '',
        highlightWords: Array.isArray(s.highlightWords) ? s.highlightWords : [],
        statValue: typeof s.statValue === 'string' && s.statValue ? s.statValue : undefined,
        statLabel: typeof s.statLabel === 'string' && s.statLabel ? s.statLabel : undefined,
        quoteAuthor: typeof s.quoteAuthor === 'string' && s.quoteAuthor ? s.quoteAuthor : undefined,
        bgType: 'theme',
        footerHandle: safeHandle,
      }));

      return res.json({
        title: typeof parsedData.title === 'string' && parsedData.title ? parsedData.title : 'Untitled Carousel',
        slides: formattedSlides,
        caption: typeof parsedData.caption === 'string' ? parsedData.caption : '',
        hashtags: Array.isArray(parsedData.hashtags) ? parsedData.hashtags : [],
        hookVariations: Array.isArray(parsedData.hookVariations) ? parsedData.hookVariations : [],
      });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/gemini/generate-hooks', async (req: Request, res: Response) => {
    try {
      const { topicText, tone = 'Bold & Curiosity-driven' } = req.body ?? {};
      if (typeof topicText !== 'string' || !topicText.trim()) {
        return res.json({ hooks: [] });
      }

      const safeTone = typeof tone === 'string' && tone.trim() ? tone.trim() : 'Bold & Curiosity-driven';
      const ai = getGeminiClient();

      const prompt = `Generate 5 viral, scroll-stopping Instagram carousel hook headlines for Slide 1 based on this text/topic:
"""
${topicText}
"""
Tone: ${safeTone}.
Return JSON array of strings:
{ "hooks": ["Hook 1", "Hook 2", "Hook 3", "Hook 4", "Hook 5"] }`;

      const response = await generateTextWithRetry(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hooks: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['hooks'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{"hooks":[]}');
      return res.json({ hooks: Array.isArray(parsed.hooks) ? parsed.hooks : [] });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/gemini/rephrase-slide', async (req: Request, res: Response) => {
    try {
      const {
        title = '',
        body = '',
        instruction = 'Make punchier and shorter for mobile',
        brandVoice = '',
      } = req.body ?? {};
      if (typeof title !== 'string' || typeof body !== 'string') {
        return res.status(400).json({ error: 'Slide title and body must be strings.' });
      }
      const safeInstruction =
        typeof instruction === 'string' && instruction.trim()
          ? instruction.trim()
          : 'Make punchier and shorter for mobile';
      const safeVoice = typeof brandVoice === 'string' && brandVoice.trim() ? brandVoice.trim() : '';

      const ai = getGeminiClient();
      const prompt = `Rewrite this Instagram slide text with noticeably fresh, improved phrasing following this instruction: "${safeInstruction}".
${safeVoice ? `Brand Voice: ${safeVoice}\n` : ''}Do not copy the original wording verbatim — craft clear, engaging wording that improves the slide while preserving the true meaning.

Original Title: "${title}"
Original Body: "${body}"

Return JSON:
{
  "title": "Rewritten Title",
  "body": "Rewritten Body",
  "highlightWords": ["word1"]
}`;

      const response = await generateTextWithRetry(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              body: { type: Type.STRING },
              highlightWords: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['title', 'body'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({
        title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : title,
        body: typeof parsed.body === 'string' && parsed.body.trim() ? parsed.body.trim() : body,
        highlightWords: Array.isArray(parsed.highlightWords) ? parsed.highlightWords : [],
      });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/gemini/rephrase-text', async (req: Request, res: Response) => {
    try {
      const { text, instruction } = req.body ?? {};
      if (typeof text !== 'string') {
        return res.status(400).json({ error: 'Text must be a string.' });
      }
      if (!text.trim()) {
        return res.json({ text });
      }
      const safeInstruction =
        typeof instruction === 'string' && instruction.trim()
          ? instruction.trim()
          : 'Rewrite this text to be clearer and more engaging';

      const ai = getGeminiClient();
      const prompt = `Rewrite the following text with visibly fresh phrasing according to the instruction: "${safeInstruction}".
Return ONLY the modified text, without quotes, markdown formatting, or explanations.

Original Text:
"""
${text}
"""`;

      const response = await generateTextWithRetry(ai, {
        contents: prompt,
      });

      return res.json({ text: response.text?.trim() || text });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/gemini/generate-caption', async (req: Request, res: Response) => {
    try {
      const { slides, tone = 'Educational & Insightful' } = req.body ?? {};
      if (!Array.isArray(slides) || slides.length === 0) {
        return res.json({ caption: '', hashtags: [] });
      }
      const safeTone = typeof tone === 'string' && tone.trim() ? tone.trim() : 'Educational & Insightful';

      const ai = getGeminiClient();
      const deckSummary = slides
        .map(
          (s: { title?: unknown; body?: unknown }, idx: number) =>
            `Slide ${idx + 1}: ${typeof s?.title === 'string' ? s.title : ''} - ${
              typeof s?.body === 'string' ? s.body : ''
            }`
        )
        .join('\n');

      const prompt = `Write a viral, high-converting Instagram caption for the following carousel deck.
Tone: ${safeTone}.
Include an engaging hook first line, summary bullet points of the value provided, a clear Call to Action at the end, and 5-8 relevant hashtags.

Carousel Slides:
${deckSummary}

Return JSON:
{
  "caption": "Full caption text without hashtags...",
  "hashtags": ["#tag1", "#tag2"]
}`;

      const response = await generateTextWithRetry(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              caption: { type: Type.STRING },
              hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['caption', 'hashtags'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({
        caption: typeof parsed.caption === 'string' ? parsed.caption : '',
        hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
      });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });


  app.post('/api/gemini/repurpose', async (req: Request, res: Response) => {
    try {
      const {
        input,
        platforms,
        counts = {},
        autoPlatforms = {},
        voices = [],
        platformTones = {},
        product = null,
        variantIndex = 0
      } = req.body ?? {};

      if (typeof input !== 'string' || !input.trim()) {
        return res.status(400).json({ error: 'Input copy is required.' });
      }
      if (!Array.isArray(platforms) || platforms.length === 0) {
        return res.status(400).json({ error: 'At least one target platform is required.' });
      }

      const safePlatforms = platforms.filter((p): p is string => typeof p === 'string' && p.trim().length > 0);
      const safeCounts: Record<string, number> =
        counts && typeof counts === 'object' ? (counts as Record<string, number>) : {};
      const safeAuto: Record<string, boolean> =
        autoPlatforms && typeof autoPlatforms === 'object'
          ? (autoPlatforms as Record<string, boolean>)
          : {};
      const safeVoices = Array.isArray(voices)
        ? voices.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        : [];
      const incomingPlatformTones: Record<string, string> =
        platformTones && typeof platformTones === 'object'
          ? (platformTones as Record<string, string>)
          : {};
      const safeProduct = product && typeof product === 'object' ? (product as BrandProduct) : null;
      const safeVariantIndex = Number(variantIndex) || 0;

      const ai = getGeminiClient();

      const autoCarousel = Boolean(safeAuto['instagram-carousel']) || !safeCounts['instagram-carousel'];

      const {
        VOICE_RULES,
        assignTonesToPlatforms
      } = await import('./src/data/repurposeTemplates.ts');

      const resolvedTones = assignTonesToPlatforms(
        safePlatforms,
        safeVoices,
        incomingPlatformTones,
        true
      );
      const toneGuidanceMap = new Map(VOICE_RULES.map((r) => [r.label, r.guidance]));

      const platformInstructions = safePlatforms
        .map((p) => {
          const tmpl = REPURPOSE_TEMPLATES[p];
          const assignedTone = resolvedTones[p] || 'Relatable';
          const toneGuidance =
            toneGuidanceMap.get(assignedTone) ||
            `Write strongly in a ${assignedTone} tone with a fresh angle.`;

          if (p === 'instagram-carousel' && autoCarousel) {
            return `- Platform: "${p}" (${tmpl?.label || p})
  * MANDATORY TONE: ${assignedTone} — ${toneGuidance}
  * FORMAT HINT: Choose the optimal slide count (3 to 10 slides) to match the depth of the source idea. Slide 1: Scroll-stopping Hook in a ${assignedTone} voice. Middle slides: Distinct key takeaways. Final slide: Strong CTA.`;
          }
          const count = safeCounts[p] || tmpl?.defaultCount || 6;
          return `- Platform: "${p}" (${tmpl?.label || p})
  * MANDATORY TONE: ${assignedTone} — ${toneGuidance}
  * FORMAT HINT: ${tmpl?.hint?.replace(/\bN\b/g, String(count)) || ''}`;
        })
        .join('\n');

      const productContext = safeProduct
        ? `Feature this linked brand product: "${safeProduct.name}" (${safeProduct.absorbency}) - ${safeProduct.description}. Price: $${safeProduct.price}. Tagline: "${safeProduct.tagline}".`
        : 'Brand: Wonder Pads (Handmade custom-fit reusable organic cloth pads crafted by a small maker in Singapore — warm, honest, zero-shame period care).';

      const carouselCount = safeCounts['instagram-carousel'] || 6;
      const storyCount = safeCounts['story-frames'] || 4;

      const prompt = `You are an elite brand voice copywriter and social strategist for Wonder Pads.
Repurpose the Source Idea into genuinely DIFFERENT posts across the requested platforms — NOT the same content rewritten slightly, and NOT all in the same tone!
Instead, each platform MUST take a completely different TONE and creative ANGLE into the topic (Variant pass #${safeVariantIndex + 1}).

CRITICAL ANTI-REPETITION & MULTI-TONE RULES:
- DO NOT copy-paste the Source Idea verbatim or write the same argument twice.
- Each platform MUST fully embody its assigned MANDATORY TONE:
  * Educational: Informative, clear, structured "how/why it works" facts or comparisons.
  * Funny: Playful punchlines, relatable comedic timing, witty everyday contrast (never cringe or corporate).
  * Relatable: Intimate "tell me I'm not the only one" everyday moment, conversational & grounded.
  * Satirical: Sharp, cheeky tongue-in-cheek roast of plastic-pad marketing, blue liquid commercials, or outdated period taboos.
  * Questioning: Opens with and explores genuinely curious, perspective-shifting questions ("Wait, why do we...") that spark comments.
  * Storytelling: Vivid mini-narrative or studio maker moment.
  * Myth-Busting: Flips a common misconception on its head with calm proof.
  * Candid & Warm: Gentle, shame-free reassurance straight from a thoughtful maker.
- DO NOT reuse the same opening hook, joke, metaphor, or bullet list across any two platforms.
- Stay faithful to the actual subject of the Source Idea (sewing, maker studio life, custom sizing, wash care, comfort, etc.) while attacking it from a different comedic, educational, satirical, questioning, or personal angle per platform.

Brand Guardrails (always true underneath every tone):
- Honest, human, zero shame around periods, leaks, or bodies.
- No stiff corporate jargon.

${productContext}

Source Idea:
"""
${input}
"""

Requested Platforms & Assigned Tones:
${platformInstructions}

Platform-Specific Native Formats:
- "instagram-carousel": ${
        autoCarousel
          ? 'Automatically choose the best slide count (between 3 and 10 slides) based on how rich the Source Idea is (3–5 slides for crisp single thoughts, 6–10 slides for multi-point ideas).'
          : `Write exact ${carouselCount} slides: Slide 1 (Hook), Slides 2–${carouselCount - 1} (Takeaways), Slide ${carouselCount} (CTA).`
      } Use tight, scannable slide copy (<20 words per Body) written in this card's MANDATORY TONE. Format strictly with "Slide 1: [Short Title]\\nTag: [EYEBROW]\\nBody: [Concise text]".
- "instagram-caption": Written strictly in this platform's MANDATORY TONE. Distinct opening hook, clean line breaks, 3–4 punchy lines/takeaways, comment prompt, and 5–8 relevant hashtags.
- "tiktok-hook": Fast, spoken-aloud 30-second video script written in this platform's MANDATORY TONE — natural contractions, [HOOK - 0-3s], [ON SCREEN TEXT], [SPOKEN SCRIPT], and [LOOP QUESTION].
- "facebook-post": Longer-form community post written in this platform's MANDATORY TONE; minimal hashtags (0–2 max), ends with an open discussion prompt.
- "youtube-shorts": High-retention vertical video voiceover written in this platform's MANDATORY TONE with [VISUAL OPENER: 0-3s], [VOICEOVER], [MID-VIDEO CUE], and [CTA].
- "story-frames": Sequential tap-through Instagram Story cards (Frame 1 through Frame ${storyCount}) in this platform's MANDATORY TONE with visual cue, overlay text, and interactive sticker (POLL / SLIDER / QUESTION / LINK).
- "website-blurb": Polished 2–3 sentence web editorial blurb honoring this platform's MANDATORY TONE — NO emojis, NO hashtags, NO "comment below" CTAs.
- "reel-hook": 3 distinct opening hooks written in this platform's MANDATORY TONE with matching on-screen text overlays.

Return JSON mapping each platform key to its complete, distinct post string.`;

      const schemaProperties: Record<string, { type: Type }> = {};
      for (const p of safePlatforms) {
        schemaProperties[p] = { type: Type.STRING };
      }

      const response = await generateTextWithRetry(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: schemaProperties,
            required: safePlatforms,
          },
        },
      });

      const json = JSON.parse(response.text || '{}');
      const results: Record<string, string> = {};
      for (const p of safePlatforms) {
        if (typeof json[p] === 'string' && json[p].trim()) {
          results[p] = json[p].trim();
        }
      }

      return res.json({ results, platformTones: resolvedTones });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/gemini/repurpose-tones', async (req: Request, res: Response) => {
    try {
      const { input, tones = [], product = null, variantIndex = 0 } = req.body ?? {};

      if (typeof input !== 'string' || !input.trim()) {
        return res.status(400).json({ error: 'Input copy is required.' });
      }
      const safeTones: string[] = Array.isArray(tones)
        ? tones.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        : [];
      if (safeTones.length === 0) {
        return res.status(400).json({ error: 'At least one tone is required.' });
      }
      const safeProduct = product && typeof product === 'object' ? (product as BrandProduct) : null;
      const safeVariantIndex = Number(variantIndex) || 0;

      const { VOICE_RULES } = await import('./src/data/repurposeTemplates.ts');
      const guidanceMap = new Map(VOICE_RULES.map((r) => [r.label, r.guidance]));

      const toneInstructions = safeTones
        .map((t) => `- "${t}": ${guidanceMap.get(t) || `Write clearly in a ${t} tone.`}`)
        .join('\n');

      const productContext = safeProduct
        ? `Linked product (mention only if it fits the source): "${safeProduct.name}" (${safeProduct.absorbency}) - ${safeProduct.description}.`
        : 'Brand: Wonder Pads (handmade custom-fit reusable cloth pads made by a small solo maker in Singapore).';

      const prompt = `You are a brand voice copywriter for Wonder Pads.
Rewrite the Source Text once for EACH tone below (rewrite pass #${safeVariantIndex + 1}).

RULES:
- Keep the SAME message, facts and meaning in every version. Only the tone, wording and emphasis change.
- Do NOT turn it into platform-specific formats: no slide labels, no video script cues, no hashtags unless the source already has them.
- Keep roughly the same length and structure as the Source Text (about 0.8x to 1.3x).
- Keep the first-person maker voice if the source uses it.
- Do NOT invent personal stories, numbers, prices or facts that are not in the Source Text.
- Each version must open differently and must not reuse the same joke or phrase as another version.
- Warm, honest, zero shame around periods and bodies. No stiff corporate jargon.

${productContext}

Source Text:
"""
${input}
"""

Tones:
${toneInstructions}

Return JSON mapping each tone name exactly as written above to its rewritten text.`;

      const schemaProperties: Record<string, { type: Type }> = {};
      for (const t of safeTones) {
        schemaProperties[t] = { type: Type.STRING };
      }

      const ai = getGeminiClient();
      const response = await generateTextWithRetry(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: schemaProperties,
            required: safeTones,
          },
        },
      });

      const json = JSON.parse(response.text || '{}');
      const results: Record<string, string> = {};
      for (const t of safeTones) {
        if (typeof json[t] === 'string' && json[t].trim()) {
          results[t] = json[t].trim();
        }
      }

      return res.json({ results });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/gemini/ideas', async (_req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      const prompt = `Generate 6 fresh, viral content ideas for Wonder Pads (sustainable reusable cloth menstrual pads brand).
Angles to cover: spotlight, education, faq, seasonal, personal, tip.

Return JSON:
{
  "ideas": [
    {
      "angle": "education",
      "title": "Short punchy idea headline",
      "seed": "2-3 sentence concept to start writing from..."
    }
  ]
}`;

      const response = await generateTextWithRetry(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ideas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    angle: { type: Type.STRING },
                    title: { type: Type.STRING },
                    seed: { type: Type.STRING },
                  },
                  required: ['angle', 'title', 'seed'],
                },
              },
            },
            required: ['ideas'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      const ideas = Array.isArray(parsed.ideas)
        ? parsed.ideas.map((item: { angle?: string; title?: string; seed?: string }, idx: number) => ({
            id: `ai-idea-${idx}-${Date.now()}`,
            angle: item.angle || 'education',
            title: item.title || 'Untitled Idea',
            seed: item.seed || '',
          }))
        : [];

      return res.json({ ideas });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/gemini/launch-pack', async (req: Request, res: Response) => {
    try {
      const {
        product,
        angle = 'Brand new product launch',
        heroFact = '',
        carouselCount = 6,
        storyCount = 4,
      } = req.body ?? {};

      if (!product || typeof product !== 'object') {
        return res.status(400).json({ error: 'Product information is required.' });
      }

      const safeProd = product as BrandProduct;
      const safeCarousel = Math.min(10, Math.max(3, Number(carouselCount) || 6));
      const safeStory = Math.min(8, Math.max(2, Number(storyCount) || 4));
      const ai = getGeminiClient();

      const prompt = `You are the founder copywriter for Wonder Pads Reusables (handmade reusable cloth menstrual pads: honest, warm, body-positive, zero shame, zero synthetic plastic).
Create a complete 8-piece Launch Pack for this product:
- Product: "${safeProd.name}" (${safeProd.absorbency}, $${safeProd.price})
- Description: ${safeProd.description}
- Tagline: ${safeProd.tagline}
- Launch Angle: ${angle}
${heroFact ? `- Hero Detail / Offer: ${heroFact}` : ''}

Return JSON with all 8 keys:
{
  "announcement": "Warm launch announcement paragraph",
  "instagram_caption": "Engaging Instagram caption with bullet highlights, CTA, and 6 hashtags",
  "carousel": "Slide 1: Hook title\\nBody: supporting text\\n\\nSlide 2: ... through Slide ${safeCarousel}",
  "tiktok_hook": "One punchy 3-second scroll-stopping spoken hook line",
  "tiktok_script": "30-45 second conversational spoken script with [Visual cue] brackets",
  "facebook_post": "Warm community-oriented storytelling Facebook post with discussion question",
  "story_frames": "Frame 1: ... through Frame ${safeStory} with interactive sticker/poll idea",
  "website_blurb": "2-3 sentence shop product intro blurb"
}`;

      const response = await generateTextWithRetry(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({ outputs: parsed });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  const httpServer = http.createServer(app);

  const distDir = path.resolve(process.cwd(), 'dist');
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event !== 'dev' && fs.existsSync(path.join(distDir, 'index.html')));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
